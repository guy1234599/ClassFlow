import { aiFetch } from '../lib/aiApi';
import { useState } from 'react';
import type { CSSProperties } from 'react';

const FILE_MAX = 80_000;
const extAllowed = /\.(java|py|ts|tsx|js|txt|md)$/i;
const section: CSSProperties = {
  background: '#f8fafc', borderRadius: 14, padding: 20,
  border: '1px solid #cbd5e1', margin: '16px 0',
};
const button: CSSProperties = { minHeight: 44, marginTop: 8, marginRight: 10 };

type Review = { review: string; model: string; status: string; note: string };

export default function GeminiHomeworkPanel() {
  const [first, setFirst] = useState<File | null>(null);
  const [second, setSecond] = useState<File | null>(null);
  const [rubric, setRubric] = useState('');
  const [language, setLanguage] = useState<'he' | 'en'>('he');
  const [permission, setPermission] = useState(false);
  const [report, setReport] = useState<Review | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  function setFile(file: File | null, setter: (f: File | null) => void) {
    setReport(null);
    setError('');
    if (file && (!extAllowed.test(file.name) || file.size > FILE_MAX)) {
      setError('Choose a UTF-8 text/code file up to 80 KB.');
      setter(null);
      return;
    }
    setter(file);
  }

  async function run() {
    if (!first || !second || !permission || !rubric.trim() || pending) return;
    setError(''); setReport(null); setPending(true);
    const data = new FormData();
    data.append('submission_a', first);
    data.append('submission_b', second);
    data.append('rubric', rubric);
    data.append('language', language);
    data.append('permission_confirmed', 'true');
    try {
      const response = await aiFetch('/api/gemini/homework-review', {
        method: 'POST', body: data,
      });
      const obj: unknown = await response.json();
      if (!response.ok) {
        throw new Error(obj && typeof obj === 'object' && 'detail' in obj
          ? String(obj.detail) : `HTTP ${response.status}`);
      }
      if (!obj || typeof obj !== 'object' || !('review' in obj) ||
          typeof obj.review !== 'string') {
        throw new Error('Invalid review response.');
      }
      setReport(obj as Review);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Review failed.');
    } finally { setPending(false); }
  }

  function download() {
    if (!report) return;
    const blob = new Blob([report.review], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'homework-review-draft.txt';
    document.body.appendChild(a);
    a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <section style={section} aria-label="Gemini homework comparison">
    <h3>AI homework review and comparison — Gemini</h3>
    <p>Compare your own solution and a permitted reference, or two approved solutions, against one rubric.
      Findings are advisory; Gemini does not execute code.</p>
    <p><small>The files are sent to Google Gemini and may be used under its
      free-tier data policy. Do not upload real, identifiable, confidential
      homework without appropriate permission. Results are not stored.</small></p>
    <label htmlFor="work-a">Submission A — single UTF-8 source file</label>
    <input id="work-a" type="file" accept=".java,.py,.ts,.tsx,.js,.txt,.md"
      style={{ display: 'block', margin: '8px 0 14px' }}
      onChange={e => setFile(e.target.files?.[0] ?? null, setFirst)}/>
    <label htmlFor="work-b">Submission B — single UTF-8 source file</label>
    <input id="work-b" type="file" accept=".java,.py,.ts,.tsx,.js,.txt,.md"
      style={{ display: 'block', margin: '8px 0 14px' }}
      onChange={e => setFile(e.target.files?.[0] ?? null, setSecond)}/>
    <label htmlFor="work-rubric">Requirements / grading rubric</label>
    <textarea id="work-rubric" rows={5} maxLength={4000} value={rubric}
      onChange={e => { setRubric(e.target.value); setReport(null); }}
      style={{ display: 'block', boxSizing: 'border-box', width: '100%',
        padding: 12, fontSize: 16, margin: '8px 0 14px' }}/>
    <label htmlFor="work-language">Report language</label>
    <select id="work-language" value={language}
      onChange={e => setLanguage(e.target.value as 'he' | 'en')}
      style={{ display: 'block', padding: 10, margin: '8px 0' }}>
      <option value="he">Hebrew</option><option value="en">English</option>
    </select>
    <label style={{ display: 'block', margin: '14px 0' }}>
      <input type="checkbox" checked={permission}
        onChange={e => setPermission(e.target.checked)}/>{' '}
      Both source files are synthetic or I have permission to process and
      compare them with Gemini, including its free-tier data-use terms.
    </label>
    <button type="button" style={button}
      disabled={!first || !second || !rubric.trim() || !permission || pending}
      onClick={() => { void run(); }}>
      {pending ? 'Reviewing…' : 'Compare the two solutions'}
    </button>
    {error && <p role="alert" style={{ color: '#b91c1c' }}>{error}</p>}
    {report && <article style={{ marginTop: 16 }}>
      <h4>Draft comparison</h4>
      <p><small>{report.model}. Review findings before relying on them; no compilation or
        automatic grading was performed.</small></p>
      <pre style={{ fontFamily: 'inherit', whiteSpace: 'pre-wrap',
        overflowWrap: 'anywhere', padding: 12, borderRadius: 8,
        background: '#fff', lineHeight: 1.6, maxHeight: 600, overflow: 'auto' }}>
        {report.review}
      </pre>
      <button type="button" style={button} onClick={download}>
        Download draft review .txt
      </button>
    </article>}
  </section>;
}