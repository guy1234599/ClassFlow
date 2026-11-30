import { errorMessage } from './lib/errorMessage';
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
  const [newCourse, setNewCourse] = useState('');
  const [newSessionTitle, setNewSessionTitle] = useState('');
  const [creatingSession, setCreatingSession] = useState(false);
  const [studentReviewOpen, setStudentReviewOpen] = useState(false);
  const [lecturerTab, setLecturerTab] = useState<'classroom' | 'attendance' | 'ai'>('classroom');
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

  async function createSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (role !== 'lecturer' || !session || !newCourse.trim() || !newSessionTitle.trim()) return;
    setCreatingSession(true);
    setMessage('');
    try {
      const created = await supabase.from('class_sessions').insert({
        course_name: newCourse.trim(),
        session_title: newSessionTitle.trim(),
        starts_at: new Date().toISOString(),
        status: 'scheduled',
      }).select('id').single();
      if (created.error) throw created.error;
      await loadData(session.user.id);
      setSelectedSessionId(created.data.id);
      setLecturerTab('classroom');
      setNewCourse('');
      setNewSessionTitle('');
      setMessage('New class session created. Open it to start attendance and polls.');
    } catch (error: unknown) {
      setMessage(errorMessage(error));
    } finally {
      setCreatingSession(false);
    }
  }

  async function handleLogout() {
    setLoading(true);
    const { error } = await supabase.auth.signOut();
    if (error) {
      setMessage(error.message);
    } else {
      setSession(null);
      setRole('');
      setStudentReviewOpen(false);
      setSessions([]);
      setSelectedSessionId(null);
      setJoinSessionId(null);
      setLecturerTab('classroom');
      setApprovedHeadcount(null);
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
          {role === 'lecturer' && <form onSubmit={createSession} style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: 16, background: '#fff', maxWidth: 600 }}>
            <h3>Create a session</h3>
            <label htmlFor="new-course-name">Course</label>
            <input id="new-course-name" value={newCourse} maxLength={120}
              onChange={e => setNewCourse(e.target.value)} required />
            <label htmlFor="new-session-title">Session title</label>
            <input id="new-session-title" value={newSessionTitle} maxLength={160}
              onChange={e => setNewSessionTitle(e.target.value)} required />
            <button disabled={creatingSession} type="submit">{creatingSession ? 'Creating…' : 'Create session'}</button>
          </form>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            {sessions.map(item => (
              <article key={item.id} style={{ flex: '1 1 240px' }}>
                <h3>{item.session_title}</h3>
                <p>Course: {item.course_name}</p>
                <p>Status: {item.status}</p>
                <button type="button"
                  onClick={() => {
                    setSelectedSessionId(item.id);
                    setLecturerTab('classroom');
                    setApprovedHeadcount(null);
                  }}>
                  {selectedSessionId === item.id ? 'Selected' : 'Open classroom'}
                </button>
              </article>
            ))}
          </div>
          {selectedSessionId && role === 'lecturer' && (
            <nav aria-label="Lecturer features" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 24 }}>
              {(['classroom', 'attendance', 'ai'] as const).map(tab => (
                <button type="button" key={tab} aria-current={lecturerTab === tab ? 'page' : undefined}
                  style={{ background: lecturerTab === tab ? '#1d4ed8' : '#475569', minHeight: 44 }}
                  onClick={() => setLecturerTab(tab)}>
                  {tab === 'classroom' ? 'Classroom & polls' : tab === 'attendance' ? 'Attendance & QR' : 'AI tools'}
                </button>
              ))}
            </nav>
          )}
          {selectedSessionId && (role === 'student' || (role === 'lecturer' && lecturerTab === 'classroom')) && (
            <ClassroomWorkflows key={selectedSessionId}
              sessionId={selectedSessionId} role={role as 'student' | 'lecturer'}
              userId={session.user.id}
              onStatusChange={(id, status) => setSessions(previous => previous.map(item => item.id === id ? { ...item, status } : item))}
              joinToken={selectedSessionId === joinSessionId ? joinToken : null}/>
          )}
          {selectedSessionId && role === 'lecturer' && lecturerTab === 'attendance' && <>
              <HeadcountPanel key={'headcount-' + selectedSessionId}
                sessionId={selectedSessionId}
                onCountConfirmed={(raw, confirmed) => setApprovedHeadcount(prev => ({
                  raw, confirmed, updateId: (prev?.updateId ?? 0) + 1,
                }))}/>
            <AttendanceControlPanel key={'gate-' + selectedSessionId}
              sessionId={selectedSessionId}
              status={sessions.find(s => s.id === selectedSessionId)?.status ?? 'unknown'}
              headcount={approvedHeadcount}/>
          </>}
          {selectedSessionId && role === 'lecturer' && lecturerTab === 'ai' && <>
              <GeminiLecturePanel key={'lecture-' + selectedSessionId}/>
              <GeminiHomeworkPanel key={'homework-' + selectedSessionId}/>
          </>}
          {role === 'student' && <section style={{marginTop: 20}}>
            <button type="button" aria-expanded={studentReviewOpen}
              onClick={() => setStudentReviewOpen(v => !v)}>Homework review</button>
            {studentReviewOpen && <GeminiHomeworkPanel key={'student-homework-' + session.user.id}/>}
          </section>}
          {!sessions.length && <p>No class sessions yet.</p>}
        </section>
      )}

      {message && <p role="status">{message}</p>}
    </main>
  );
}

export default App;
