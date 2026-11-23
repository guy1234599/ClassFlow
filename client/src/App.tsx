
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';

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
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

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
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single();

    const sessionsResult = await supabase
      .from('class_sessions')
      .select('id, course_name, session_title, status');

    if (profileResult.error || sessionsResult.error) {
      setMessage(
        profileResult.error?.message ??
        sessionsResult.error?.message ??
        'Unknown error'
      );
      return;
    }

    setRole(profileResult.data.role);
    setSessions(sessionsResult.data ?? []);
    setMessage('Data loaded successfully');
  }

  useEffect(() => {
    if (!session) return;

    const channel = supabase
      .channel('class-sessions-test')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'class_sessions'
        },
        () => {
          void loadData(session.user.id);
        }
      )
      .subscribe((status) => {
        console.log('Realtime status:', status);
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [session?.user.id]);



  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage('');

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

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
      setPassword('');
      setMessage('Signed out successfully');
    }

    setLoading(false);
  }

  return (
    <main style={{ maxWidth: 650, margin: '40px auto', padding: 20 }}>
      <h1>ClassFlow</h1>
      <p>Supabase Integration Test</p>

      {loading && <p>Loading...</p>}

      {!session && !loading && (
        <form onSubmit={handleLogin}>
          <h2>Sign In</h2>

          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
          />

          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
          />

          <button type="submit">Sign In</button>
        </form>
      )}

      {session && (
        <section>
          <h2>Welcome!</h2>
          <p>Signed in as: {session.user.email}</p>
          <p>Role: {role || 'Not loaded'}</p>

          <button onClick={handleLogout} disabled={loading}>
            Sign Out
          </button>

          <h2>Class Sessions</h2>

          {sessions.map(item => (
            <article key={item.id}>
              <h3>{item.session_title}</h3>
              <p>Course: {item.course_name}</p>
              <p>Status: {item.status}</p>
            </article>
          ))}
        </section>
      )}

      {message && <p role="status">{message}</p>}
    </main>
  );
}

export default App;
