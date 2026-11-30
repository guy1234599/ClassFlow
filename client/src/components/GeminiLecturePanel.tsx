import { aiFetch } from '../lib/aiApi';
import { useState } from 'react';
import type { CSSProperties } from 'react';

type LectureResult = {
  summary: string;
  model: string;
  language: string;
  status: string;
  note: string;
};

const MAX_BYTES = 25 * 1024 * 1024;
const root: CSSProperties = {
  background: '#f8fafc', border: '1px solid #cbd5e1',
  borderRadius: 14, padding: 20, margin: '16px 0',
};
const button: CSSProperties = { minHeight: 44, margin: '8px 10px 8px 0' };

export default function GeminiLecturePanel() {
  const [video, setVideo] = useState<File | null>(null);
  const [permission, setPermission] = useState(false);
  const [language, setLanguage] = useState<'he' | 'en'>('he');
  const [result, setResult] = useState<LectureResult | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  function chooseFile(file: File | null) {
    setResult(null);
    setError('');
    if (!file) { setVideo(null); return; }
    if (!file.name.toLowerCase().endsWith('.mp4') ||
        !['video/mp4', 'application/octet-stream'].includes(file.type)) {
      setError('Upload an MP4 video.');
      setVideo(null);
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('For this demo, the video must be no larger than 25 MB.');
      setVideo(null);
      return;
    }
    setVideo(file);
  }

  async function summarize() {
    if (!video || !permission || pending) return;
    setError('');
    setResult(null);
    setPending(true);
    const body = new FormData();
    body.append('video', video);
    body.append('language', language);
    body.append('permission_confirmed', 'true');
    try {
      const response = await aiFetch('/api/gemini/lecture-summary', {
        method: 'POST', body,
      });
      const content: unknown = await response.json();
      if (!response.ok) {
        const detail = content && typeof content === 'object' &&
          'detail' in content ? String(content.detail) : 'Server error';
        throw new Error(detail);
      }
      if (!content || typeof content !== 'object' || !('summary' in content) ||
          typeof content.summary !== 'string') {
        throw new Error('Invalid summary returned by the server.');
      }
      setResult(content as LectureResult);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not summarize the lecture.');
    } finally {
      setPending(false);
    }
  }

  function download() {
    if (!result) return;
    const file = new Blob([result.summary], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'lecture-summary-draft.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section style={root} aria-label="Gemini lecture summarization">
      <h3>AI lecture summary — Gemini</h3>
      <p>Upload a permitted MP4 video. Gemini prepares a summary and possible
        timestamp references for lecturer review.</p>
      <p><small>The video is sent through the configured AI service to Google Gemini,
        and Google&apos;s free-tier data-use terms apply. Do not upload real
        student recordings without permission. No file or summary is stored in
        ClassFlow.</small></p>
      <label htmlFor="lecture-video">Lecture recording (MP4, max 25 MB for demo)</label>
      <input id="lecture-video" type="file" accept="video/mp4,.mp4"
        style={{ display: 'block', margin: '10px 0', maxWidth: '100%' }}
        onChange={e => chooseFile(e.target.files?.[0] ?? null)} />
      <label htmlFor="summary-language">Summary language</label>
      <select id="summary-language" value={language} style={{ display: 'block', padding: 10, margin: '8px 0' }}
        onChange={e => setLanguage(e.target.value as 'he' | 'en')}>
        <option value="he">Hebrew</option>
        <option value="en">English</option>
      </select>
      <label style={{ display: 'block', margin: '12px 0' }}>
        <input type="checkbox" checked={permission}
          onChange={e => setPermission(e.target.checked)} />{' '}
        I have permission to process this recording with Gemini and understand
        the free-tier data-use terms.
      </label>
      <button type="button" disabled={!video || !permission || pending}
        onClick={() => { void summarize(); }} style={button}>
        {pending ? 'Uploading and summarizing…' : 'Summarize lecture'}
      </button>
      {pending && <p role="status">This may take a few minutes for longer videos.</p>}
      {error && <p role="alert" style={{ color: '#b91c1c' }}>{error}</p>}
      {result && <article style={{ marginTop: 16 }}>
        <h4>Draft summary</h4>
        <p><small>Model: {result.model}. Verify every important claim and timestamp
          before sharing.</small></p>
        <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere',
          fontFamily: 'inherit', lineHeight: 1.6, maxHeight: 600,
          overflow: 'auto', background: '#fff', padding: 12, borderRadius: 8 }}>
          {result.summary}
        </pre>
        <button type="button" style={button} onClick={download}>Download draft .txt</button>
      </article>}
    </section>
  );
}