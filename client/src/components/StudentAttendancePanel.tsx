import { errorMessage } from '../lib/errorMessage';
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { supabase } from '../lib/supabase';

type CorrectionRequest = { id: string; desired_present: boolean; reason: string; status: string; created_at: string };
type AttendanceStatus = {
  configured: boolean; registered_count: number; confirmed_count?: number;
  remaining?: number; checked_in?: boolean; over_capacity?: boolean;
};
const btn: CSSProperties = { minHeight: 44, margin: '8px 8px 8px 0', padding: '8px 12px' };
const input: CSSProperties = { padding: 10, display: 'block', width: '100%', boxSizing: 'border-box', maxWidth: 430, margin: '8px 0' };

const responses: Record<string, string> = {
  registered: 'Attendance registered successfully.',
  already_registered: 'You have already checked in. No duplicate record was created.',
  capacity_full: 'The lecturer-confirmed attendance capacity is full. Ask the lecturer to review it.',
  expired_or_invalid: 'This QR has expired or was replaced. Scan the current code displayed by the lecturer.',
  closed: 'This session is closed.',
  inaccurate_location: 'GPS location is missing or insufficiently accurate. Try near a window, or ask the lecturer for a manual correction.',
  outside_location: 'Your reported GPS location is outside the configured classroom radius. Ask the lecturer if GPS is incorrect.',
  venue_not_configured: 'The lecturer has not configured the classroom venue.',
  cancelled: 'Your check-in was cancelled. The action was logged.',
  not_registered: 'You have no active check-in to cancel.',
};

export default function StudentAttendancePanel({ sessionId, joinToken, sessionStatus, userId, onUpdated }: {
  sessionId: string; joinToken?: string | null; sessionStatus: string; userId: string; onUpdated?: () => void;
}) {
  const [state, setState] = useState<AttendanceStatus | null>(null);
  const [name, setName] = useState('');
  const [requests, setRequests] = useState<CorrectionRequest[]>([]);
  const [correctionReason, setCorrectionReason] = useState('');
  const [desiredPresent, setDesiredPresent] = useState(true);
  const [cancelReason, setCancelReason] = useState('Registered by mistake');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [locationNotice, setLocationNotice] = useState('');

  async function refresh() {
    const [a, p, r] = await Promise.all([
      supabase.rpc('classflow_attendance_status', { p_session_id: sessionId }),
      supabase.from('profiles').select('display_name').eq('id', userId).single(),
      supabase.from('attendance_correction_requests')
        .select('id,desired_present,reason,status,created_at')
        .eq('session_id', sessionId).eq('student_id', userId)
        .order('created_at', { ascending: false }).limit(10),
    ]);
    if (a.error) throw a.error;
    if (p.error) throw p.error;
    if (r.error) throw r.error;
    setRequests((r.data ?? []) as CorrectionRequest[]);
    setState(a.data as AttendanceStatus);
    setName(String(p.data?.display_name || ''));
  }
  useEffect(() => { void refresh().catch(e => setError(errorMessage(e))); }, [sessionId, userId]);

  async function execute(cb: () => Promise<string>) {
    if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try { setMessage(await cb()); await refresh(); onUpdated?.(); }
    catch (e: unknown) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  }

  function checkIn() {
    if (!joinToken) { setError('Scan the current classroom QR with your phone camera first.'); return; }
    if (!window.isSecureContext || !navigator.geolocation) {
      setError('Your browser cannot access GPS here. Open ClassFlow via HTTPS, or ask the lecturer for an audited manual check-in.'); return;
    }
    setLocationNotice('Requesting your location after consent. Your precise GPS coordinates are sent only for proximity checking, not saved in ClassFlow.');
    navigator.geolocation.getCurrentPosition(p => {
      const position = p.coords;
      setLocationNotice(`Reported GPS accuracy: approximately ${Math.round(position.accuracy)}m.`);
      void execute(async () => {
        const { data, error: e } = await supabase.rpc('classflow_check_in_qr', {
          p_token: joinToken, p_latitude: position.latitude, p_longitude: position.longitude,
          p_accuracy_m: position.accuracy,
        });
        if (e) throw e;
        const status = String((data as { status?: string } | null)?.status ?? 'unknown');
        return responses[status] || `Attendance status: ${status}`;
      });
    }, e => {
      setError(`Location permission or GPS unavailable: ${e.message}. Contact the lecturer for manual check-in.`);
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  }

  function cancel() {
    if (cancelReason.trim().length < 3) { setError('Enter a reason for cancellation.'); return; }
    void execute(async () => {
      const { data, error: e } = await supabase.rpc('classflow_cancel_my_checkin', {
        p_session_id: sessionId, p_reason: cancelReason.trim(),
      });
      if (e) throw e;
      const status = String((data as { status?: string })?.status ?? 'unknown');
      return responses[status] || status;
    });
  }

  function requestCorrection() {
    if (correctionReason.trim().length < 3) { setError('Explain the correction request (3+ characters).'); return; }
    void execute(async () => {
      const { data, error: e } = await supabase.rpc('classflow_student_request_correction', {
        p_session_id: sessionId, p_desired_present: desiredPresent, p_reason: correctionReason.trim(),
      });
      if (e) throw e;
      setCorrectionReason('');
      return `Correction request: ${String((data as { status?: string })?.status ?? 'submitted')}. The lecturer will review it.`;
    });
  }

  function saveName() {
    if (name.trim().length < 1 || name.trim().length > 120) { setError('Enter a valid display name (1–120 characters).'); return; }
    void execute(async () => {
      const { error: e } = await supabase.from('profiles').update({ display_name: name.trim() }).eq('id', userId);
      if (e) throw e;
      return 'Your display name was saved for the authorized lecturer attendance report.';
    });
  }

  return <section style={{ background: '#eef6ff', border: '1px solid #93c5fd', borderRadius: 12, padding: 16, margin: '14px 0' }} aria-label="QR and GPS student attendance">
    <h3>QR + GPS attendance</h3>
    {error && <p role="alert" style={{ color: '#a32626' }}>{error}</p>}
    {message && <p role="status">{message}</p>}
    <p>{state?.checked_in ? <strong>You are checked in.</strong> : 'Scan the lecturer’s QR code with your phone camera to register.'}</p>
    {state?.configured && <p>Registered: {state.registered_count} / approved limit: {state.confirmed_count}. Remaining: {state.remaining}.</p>}
    {joinToken ? <p>QR invitation detected. You can request GPS check-in.</p> : <p><small>There is no QR token in this link. Choose the lecturer’s current QR invitation.</small></p>}
    {locationNotice && <p><small>{locationNotice}</small></p>}
    <button type="button" style={btn} disabled={busy || !joinToken || sessionStatus !== 'open' || Boolean(state?.checked_in)} onClick={checkIn}>
      {busy ? 'Working…' : state?.checked_in ? 'Already checked in' : 'Check in with QR + GPS'}
    </button>
    {state?.checked_in && sessionStatus === 'open' && <>
      <label htmlFor="cancel-reason">Reason for cancelling</label>
      <input id="cancel-reason" style={input} value={cancelReason} onChange={e => setCancelReason(e.target.value)} />
      <button type="button" style={btn} disabled={busy} onClick={cancel}>Cancel my attendance</button>
    </>}
    <h4>Request an attendance correction</h4>
    <label htmlFor="desired-present">Desired attendance status</label>
    <select id="desired-present" style={input} value={desiredPresent ? 'present' : 'absent'} onChange={e => setDesiredPresent(e.target.value === 'present')}>
      <option value="present">I was present</option><option value="absent">I was absent</option>
    </select>
    <label htmlFor="request-reason">Explain your request</label>
    <textarea id="request-reason" style={input} rows={2} maxLength={1000} value={correctionReason} onChange={e => setCorrectionReason(e.target.value)} />
    <button type="button" style={btn} disabled={busy || correctionReason.trim().length < 3 || requests.some(r => r.status === 'pending')} onClick={requestCorrection}>Send request to lecturer</button>
    {requests.length > 0 && <div aria-label="My correction requests">
      <h4>My correction requests</h4>
      <ul>{requests.map(r => <li key={r.id}>{r.desired_present ? 'Request present' : 'Request absent'} · {r.status} · {r.reason}</li>)}</ul>
    </div>}
    <h4>Details for attendance report</h4>
    <label htmlFor="my-display-name">My display name</label>
    <input id="my-display-name" style={input} maxLength={120} value={name} onChange={e => setName(e.target.value)} />
    <button type="button" style={btn} disabled={busy} onClick={saveName}>Save my name</button>
    <p><small>GPS is an approximate proximity signal; indoor accuracy may be unreliable. The lecturer can review an audited manual correction. QR/GPS is not proof of physical presence.</small></p>
  </section>;
}