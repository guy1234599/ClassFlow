import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import ClassroomWorkflows from './components/ClassroomWorkflows';
import HeadcountPanel from './components/HeadcountPanel';
import GeminiLecturePanel from './components/GeminiLecturePanel';
import GeminiHomeworkPanel from './components/GeminiHomeworkPanel';
import AttendanceControlPanel from './components/AttendanceControlPanel';
import type { ApprovedHeadcount } from './components/AttendanceControlPanel';

type ClassSession = {
  id: string;
  course_name: string;
  session_title: string;
  status: string;
};

function App() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState('');
  const [sessions, setSessions] = useState<ClassSession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [approvedHeadcount, setApprovedHeadcount] = useState<ApprovedHeadcount | null>(null);
  const [joinSessionId, setJoinSessionId] = useState<string | null>(null);
  const joinToken = new URLSearchParams(window.location.search).get('join');

  useEffect(() => {
    async function restoreSession() {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        setMessage(error.message);
      } else if (data.session) {
        setSession(data.session);
        await loadData(data.session.user.id);
      }
      setLoading(false);
    }
    void restoreSession();
  }, []);

  async function loadData(userId: string) {
    const profileResult = await supabase
      .from('profiles').select('role').eq('id', userId).single();
    const sessionsResult = await supabase.from('class_sessions')
      .select('id, course_name, session_title, status');
    if (profileResult.error || sessionsResult.error) {
      setMessage(profileResult.error?.message ??
        sessionsResult.error?.message ?? 'Unknown error');
      return;
    }
    setRole(profileResult.data.role);
    setSessions(sessionsResult.data ?? []);
    setMessage('Classroom data loaded');
  }

  useEffect(() => {
    if (!session) return;
    const channel = supabase
      .channel('class-sessions-test')
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'class_sessions',
      }, () => { void loadData(session.user.id); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [session]);

  useEffect(() => {
    if (!session || role !== 'student' || !joinToken) return;
    let active = true;
    void supabase.rpc('classflow_get_join_session', { p_token: joinToken })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) { setMessage('QR invitation error: ' + error.message); return; }
        const response = data as { status?: string; session_id?: string } | null;
        if (response?.status === 'ok' && response.session_id) {
          setSelectedSessionId(response.session_id);
          setJoinSessionId(response.session_id);
          setMessage('QR invitation verified. Request location check-in below.');
        } else {
          setMessage('QR invitation expired or invalid. Ask the lecturer to generate a new one.');
        }
      });
    return () => { active = false; };
  }, [session, role, joinToken]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage('');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setMessage(error.message);
    } else if (data.session) {
      setSession(data.session);
      setPassword('');
      await loadData(data.session.user.id);
    }
    setLoading(false);
  }

  async function handleLogout() {
    setLoading(true);
    const { error } = await supabase.auth.signOut();
    if (error) {
      setMessage(error.message);
    } else {
      setSession(null);
      setRole('');
      setSessions([]);
      setSelectedSessionId(null);
      setJoinSessionId(null);
      setPassword('');
      setMessage('Signed out successfully');
    }
    setLoading(false);
  }

  return (
    <main style={{ maxWidth: 900, margin: '24px auto', padding: '0 16px 32px' }}>
      <h1>ClassFlow</h1>
      <p>Classroom participation and teaching tools</p>
      {loading && <p role="status">Loading...</p>}

      {!session && !loading && (
        <form onSubmit={handleLogin} style={{ maxWidth: 480 }}>
          <h2>Sign in</h2>
          <label htmlFor="email">Email</label>
          <input id="email" type="email" value={email}
            onChange={e => setEmail(e.target.value)} required autoComplete="username"/>
          <label htmlFor="password">Password</label>
          <input id="password" type="password" value={password}
            onChange={e => setPassword(e.target.value)} required autoComplete="current-password"/>
          <button type="submit">Sign in</button>
        </form>
      )}

      {session && (
        <section>
          <p>Signed in as: {session.user.email}</p>
          <p>Role: <strong>{role || 'Loading...'}</strong></p>
          <button type="button" onClick={handleLogout} disabled={loading}>Sign out</button>
          <h2>Class sessions</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            {sessions.map(item => (
              <article key={item.id} style={{ flex: '1 1 240px' }}>
                <h3>{item.session_title}</h3>
                <p>Course: {item.course_name}</p>
                <p>Status: {item.status}</p>
                <button type="button"
                  onClick={() => setSelectedSessionId(item.id)}>
                  {selectedSessionId === item.id ? 'Selected' : 'Open classroom'}
                </button>
              </article>
            ))}
          </div>
          {selectedSessionId && (role === 'student' || role === 'lecturer') && (
            <ClassroomWorkflows key={selectedSessionId}
              sessionId={selectedSessionId}
              role={role}
              userId={session.user.id}
              joinToken={selectedSessionId === joinSessionId ? joinToken : null}/>
          )}
          {(import.meta.env.DEV || import.meta.env.VITE_CLASSFLOW_ENABLE_LOCAL_AI === 'true') && selectedSessionId && role === 'lecturer' && (
            <HeadcountPanel key={'headcount-' + selectedSessionId}
              sessionId={selectedSessionId}
              onCountConfirmed={(raw, confirmed) => setApprovedHeadcount(prev => ({
                raw, confirmed, updateId: (prev?.updateId ?? 0) + 1,
              }))}/>
          )}
          {selectedSessionId && role === 'lecturer' && (
            <AttendanceControlPanel key={'gate-' + selectedSessionId}
              sessionId={selectedSessionId}
              status={sessions.find(s => s.id === selectedSessionId)?.status ?? 'unknown'}
              headcount={approvedHeadcount}/>
          )}
          {(import.meta.env.DEV || import.meta.env.VITE_CLASSFLOW_ENABLE_LOCAL_AI === 'true') && selectedSessionId && role === 'lecturer' && (
            <GeminiLecturePanel key={'lecture-' + selectedSessionId}/>
          )}
          {(import.meta.env.DEV || import.meta.env.VITE_CLASSFLOW_ENABLE_LOCAL_AI === 'true') && selectedSessionId && role === 'lecturer' && (
            <GeminiHomeworkPanel key={'homework-' + selectedSessionId}/>
          )}
          {!sessions.length && <p>No class sessions yet.</p>}
        </section>
      )}

      {message && <p role="status">{message}</p>}
    </main>
  );
}

export default App;
