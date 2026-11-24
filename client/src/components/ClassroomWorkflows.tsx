import { useCallback, useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { supabase } from '../lib/supabase';
import { downloadAttendanceCsv } from '../utils/csv';

// This is a candidate for a single-class demo. DB migration required first.
type Role = 'lecturer' | 'student';
type ClassStatus = 'scheduled' | 'open' | 'closed';
type ClassSession = { id: string; course_name: string; session_title: string; status: ClassStatus };
type Attendance = { id: string; student_id: string; checked_in_at: string; method: string };
type Feedback = { id: string; content: string; created_at: string };
type Poll = { id: string; question: string; status: 'draft' | 'open' | 'closed' };
type PollOption = { id: string; poll_id: string; label: string; position: number };
type Vote = { id: string; poll_id: string; option_id: string; student_id: string };

const panel: CSSProperties = {
  background: '#fff', border: '1px solid #d6deea', borderRadius: 12,
  padding: 16, margin: '14px 0',
};
const control: CSSProperties = {
  display: 'block', width: '100%', boxSizing: 'border-box',
  padding: 12, fontSize: 16, margin: '8px 0',
};
const actions: CSSProperties = {
  display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 8,
};
const btn: CSSProperties = { minHeight: 44 };

type Props = { sessionId: string; role: Role; userId: string };

export default function ClassroomWorkflows({ sessionId, role, userId }: Props) {
  const [details, setDetails] = useState<ClassSession | null>(null);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [feedback, setFeedback] = useState<Feedback[]>([]);
  const [polls, setPolls] = useState<Poll[]>([]);
  const [options, setOptions] = useState<PollOption[]>([]);
  const [votes, setVotes] = useState<Vote[]>([]);
  const [feedbackDraft, setFeedbackDraft] = useState('');
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollChoices, setPollChoices] = useState('Yes\nNo');
  const [selection, setSelection] = useState('');
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState('');
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const [s, a, f, p] = await Promise.all([
        supabase.from('class_sessions')
          .select('id,course_name,session_title,status').eq('id', sessionId).single(),
        supabase.from('attendance_records')
          .select('id,student_id,checked_in_at,method')
          .eq('session_id', sessionId).order('checked_in_at'),
        supabase.from('feedback_messages')
          .select('id,content,created_at').eq('session_id', sessionId)
          .order('created_at', { ascending: false }),
        supabase.from('polls')
          .select('id,question,status').eq('session_id', sessionId)
          .order('created_at', { ascending: false }),
      ]);
      const failure = s.error ?? a.error ?? f.error ?? p.error;
      if (failure) throw failure;
      const foundPolls = (p.data ?? []) as Poll[];
      setDetails(s.data as ClassSession);
      setAttendance((a.data ?? []) as Attendance[]);
      setFeedback((f.data ?? []) as Feedback[]);
      setPolls(foundPolls);
      if (foundPolls.length) {
        const ids = foundPolls.map(x => x.id);
        const [o, v] = await Promise.all([
          supabase.from('poll_options').select('id,poll_id,label,position')
            .in('poll_id', ids).order('position'),
          supabase.from('poll_votes').select('id,poll_id,option_id,student_id')
            .in('poll_id', ids),
        ]);
        if (o.error ?? v.error) throw o.error ?? v.error;
        setOptions((o.data ?? []) as PollOption[]);
        setVotes((v.data ?? []) as Vote[]);
      } else {
        setOptions([]);
        setVotes([]);
      }
      setError('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [sessionId]);

  useEffect(() => {
    void refresh();
    const channel = supabase.channel('workflows-' + sessionId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'class_sessions',
        filter: 'id=eq.' + sessionId }, () => { void refresh(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance_records',
        filter: 'session_id=eq.' + sessionId }, () => { void refresh(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'feedback_messages',
        filter: 'session_id=eq.' + sessionId }, () => { void refresh(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'polls',
        filter: 'session_id=eq.' + sessionId }, () => { void refresh(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'poll_votes' },
        () => { void refresh(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'poll_options' },
        () => { void refresh(); }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [refresh, sessionId]);

  async function action(run: () => Promise<string>) {
    if (busy) return;
    setBusy(true);
    setInfo('');
    setError('');
    try {
      const result = await run();
      setInfo(result);
      await refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  function updateStatus(status: ClassStatus) {
    if (role !== 'lecturer') return;
    void action(async () => {
      const { error: e } = await supabase.from('class_sessions')
        .update({ status }).eq('id', sessionId);
      if (e) throw e;
      return 'Session is now ' + status;
    });
  }

  function checkIn() {
    if (role !== 'student' || details?.status !== 'open') return;
    void action(async () => {
      const { error: e } = await supabase.from('attendance_records').insert({
        session_id: sessionId, student_id: userId, method: 'web',
      });
      if (e?.code === '23505') return 'Already checked in. No second record was added.';
      if (e) throw e;
      return 'Attendance registered.';
    });
  }

  function sendFeedback() {
    const content = feedbackDraft.trim();
    if (role !== 'student' || details?.status !== 'open') return;
    if (!content || content.length > 1000) {
      setError('Feedback must contain 1–1000 characters.');
      return;
    }
    void action(async () => {
      const { error: e } = await supabase.from('feedback_messages').insert({
        session_id: sessionId, student_id: userId, content,
      });
      if (e) throw e;
      setFeedbackDraft('');
      return 'Feedback sent.';
    });
  }

  function createPoll() {
    if (role !== 'lecturer' || details?.status !== 'open') return;
    const choices = pollChoices.split(/\r?\n/u).map(x => x.trim()).filter(Boolean);
    const unique = new Set(choices.map(x => x.toLowerCase()));
    if (pollQuestion.trim().length < 3 || choices.length < 2 ||
      choices.length > 6 || unique.size !== choices.length ||
      choices.some(x => x.length > 120)) {
      setError('Write a question of 3+ characters with 2–6 distinct answer lines.');
      return;
    }
    void action(async () => {
      // A failed option insert leaves only a draft, never a visible open poll.
      // Prefer an atomic database RPC for production.
      const created = await supabase.from('polls').insert({
        session_id: sessionId, question: pollQuestion.trim(), status: 'draft',
      }).select('id').single();
      if (created.error) throw created.error;
      const pollId: string = created.data.id;
      const inserted = await supabase.from('poll_options').insert(
        choices.map((label, i) => ({ poll_id: pollId, label, position: i + 1 })),
      );
      if (inserted.error) throw inserted.error;
      const opened = await supabase.from('polls')
        .update({ status: 'open' }).eq('id', pollId);
      if (opened.error) throw opened.error;
      setPollQuestion('');
      return 'Poll opened.';
    });
  }

  function submitVote(pollId: string) {
    const option = options.find(x => x.id === selection && x.poll_id === pollId);
    if (role !== 'student' || details?.status !== 'open' || !option) {
      setError('Select a valid option for this poll.');
      return;
    }
    void action(async () => {
      const { error: e } = await supabase.from('poll_votes').insert({
        poll_id: pollId, option_id: option.id, student_id: userId,
      });
      if (e?.code === '23505') return 'You have already voted.';
      if (e) throw e;
      setSelection('');
      return 'Vote accepted.';
    });
  }

  function closePoll(pollId: string) {
    if (role !== 'lecturer') return;
    void action(async () => {
      const { error: e } = await supabase.from('polls')
        .update({ status: 'closed' }).eq('id', pollId);
      if (e) throw e;
      return 'Poll closed.';
    });
  }

  const checkedIn = attendance.some(x => x.student_id === userId);
  const poll = polls.find(x => x.status === 'open');
  const voted = Boolean(poll && votes.some(x =>
    x.poll_id === poll.id && x.student_id === userId));
  const choiceOptions = options.filter(x => x.poll_id === poll?.id);

  return (
    <div style={{ maxWidth: 800 }}>
      <div style={actions}>
        <button type="button" style={btn} disabled={busy}
          onClick={() => { void refresh(); }}>Refresh data</button>
      </div>
      {error && <p role="alert" style={{ color: '#ac2424' }}>{error}</p>}
      {info && <p role="status" style={{ color: '#17612c' }}>{info}</p>}
      <section style={panel} aria-label="Session status">
        <h3>{details?.session_title ?? 'Loading...'}</h3>
        <p>Course: {details?.course_name} · Status: <strong>{details?.status ?? 'unknown'}</strong></p>
        {role === 'lecturer' && <div style={actions}>
          <button type="button" style={btn}
            disabled={busy || details?.status === 'open'}
            onClick={() => updateStatus('open')}>Open session</button>
          <button type="button" style={btn}
            disabled={busy || details?.status !== 'open'}
            onClick={() => updateStatus('closed')}>Close session</button>
        </div>}
      </section>

      <section style={panel} aria-label="Attendance">
        <h3>Attendance</h3>
        {role === 'student' ? <>
          <p>{checkedIn ? 'You are checked in.' : 'Check in for this session.'}</p>
          <button type="button" style={btn}
            disabled={busy || checkedIn || details?.status !== 'open'}
            onClick={checkIn}>{checkedIn ? 'Checked in' : 'Check in'}</button>
        </> : <>
          <p><strong>{attendance.length}</strong> authenticated check-ins</p>
          <button type="button" style={btn} onClick={() =>
            downloadAttendanceCsv(attendance.map(row => ({
              studentId: row.student_id, checkedInAt: row.checked_in_at,
              method: row.method,
            })), 'attendance-' + sessionId.slice(0, 8) + '.csv')
          }>Export CSV</button>
          <p><small>Exports Auth IDs, not student names. Authorized roster mapping is not yet implemented. Photo headcount is a separate estimate.</small></p>
        </>}
      </section>

      <section style={panel} aria-label="Feedback">
        <h3>Student feedback</h3>
        {role === 'student' ? <>
          <label htmlFor="feedback-text">Comment or suggestion</label>
          <textarea id="feedback-text" rows={3} maxLength={1000}
            value={feedbackDraft} onChange={e => setFeedbackDraft(e.target.value)}
            style={control}/>
          <button type="button" style={btn}
            disabled={busy || details?.status !== 'open' || !feedbackDraft.trim()}
            onClick={sendFeedback}>Send feedback</button>
        </> : feedback.length ? <ul>
          {feedback.map(x => <li key={x.id}>{x.content} <small>({new Date(x.created_at).toLocaleString()})</small></li>)}
        </ul> : <p>No feedback yet.</p>}
      </section>

      <section style={panel} aria-label="Instant poll">
        <h3>Instant poll</h3>
        {role === 'lecturer' && details?.status === 'open' && <div>
          <label htmlFor="poll-q">New question</label>
          <input id="poll-q" style={control} value={pollQuestion}
            onChange={e => setPollQuestion(e.target.value)}/>
          <label htmlFor="poll-options">Answers (one per line)</label>
          <textarea id="poll-options" style={control} rows={4}
            value={pollChoices} onChange={e => setPollChoices(e.target.value)}/>
          <button type="button" style={btn} disabled={busy} onClick={createPoll}>
            Create and open poll
          </button>
        </div>}
        {poll ? <>
          <h4>{poll.question}</h4>
          {role === 'student' ? <>
            <fieldset disabled={busy || voted || details?.status !== 'open'}>
              <legend>Choose one answer</legend>
              {choiceOptions.map(x => <label key={x.id}
                style={{ display: 'block', padding: '8px 0' }}>
                <input type="radio" name={'poll-' + poll.id}
                  checked={selection === x.id}
                  onChange={() => setSelection(x.id)}/>{' '}{x.label}
              </label>)}
            </fieldset>
            <button type="button" style={btn}
              disabled={busy || voted || !selection || details?.status !== 'open'}
              onClick={() => submitVote(poll.id)}>
              {voted ? 'Already voted' : 'Submit vote'}
            </button>
          </> : <>
            <ul>{choiceOptions.map(x => <li key={x.id}>
              {x.label}: {votes.filter(v => v.poll_id === poll.id &&
                v.option_id === x.id).length}
            </li>)}</ul>
            <button type="button" style={btn} disabled={busy}
              onClick={() => closePoll(poll.id)}>Close poll</button>
          </>}
        </> : <p>No open poll right now.</p>}
      </section>
    </div>
  );
}
