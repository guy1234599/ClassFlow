import { aiFetch } from '../lib/aiApi';
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';

type HeadBox = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  confidence: number;
};

type HeadcountResult = {
  model: string;
  width: number;
  height: number;
  confidence_threshold: number;
  estimated_count: number;
  boxes: HeadBox[];
  note: string;
};

const container: CSSProperties = {
  padding: 20, background: '#f8fafc', border: '1px solid #cbd5e1',
  borderRadius: 14, margin: '16px 0',
};
const button: CSSProperties = { minHeight: 44, marginRight: 8, marginTop: 8 };
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];

function csvCell(value: string | number): string {
  const text = String(value);
  const safe = /^[\s\u0000-\u001f]*[=+\-@]/u.test(text) ? "'" + text : text;
  return '"' + safe.replace(/"/g, '""') + '"';
}

export default function HeadcountPanel({ sessionId, onCountConfirmed }: { sessionId: string; onCountConfirmed?: (raw: number, approved: number) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [threshold, setThreshold] = useState(0.25);
  const [result, setResult] = useState<HeadcountResult | null>(null);
  const [corrected, setCorrected] = useState('');
  const [analyzedAt, setAnalyzedAt] = useState('');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!file) {
      setPreview('');
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  function selectFile(next: File | null) {
    setError('');
    setResult(null);
    setCorrected('');
    setAnalyzedAt('');
    if (!next) {
      setFile(null);
    } else if (!ALLOWED.includes(next.type)) {
      setFile(null);
      setError('Choose a JPEG, PNG or WebP image.');
    } else if (next.size > MAX_FILE_BYTES) {
      setFile(null);
      setError('Image must be no larger than 10 MB.');
    } else {
      setFile(next);
    }
  }

  async function analyze() {
    if (!file || processing) return;
    setProcessing(true);
    setError('');
    setResult(null);
    setCorrected('');
    const payload = new FormData();
    payload.append('image', file);
    payload.append('confidence', String(threshold));
    try {
      const response = await aiFetch('/api/headcount', { method: 'POST', body: payload });
      const data: unknown = await response.json();
      if (!response.ok) {
        const message = typeof data === 'object' && data !== null && 'detail' in data
          ? String(data.detail) : `Server returned HTTP ${response.status}`;
        throw new Error(message);
      }
      const parsed = data as HeadcountResult;
      if (!Number.isInteger(parsed.estimated_count) || !Array.isArray(parsed.boxes)) {
        throw new Error('Invalid headcount response.');
      }
      setResult(parsed);
      setCorrected(String(parsed.estimated_count));
      setAnalyzedAt(new Date().toISOString());
    } catch (failure: unknown) {
      setError(failure instanceof Error ? failure.message : 'Detection failed.');
    } finally {
      setProcessing(false);
    }
  }

  const correctionValid = /^\d{1,4}$/u.test(corrected)
    && Number.isInteger(Number(corrected)) && Number(corrected) <= 999;
  const finalCount = correctionValid ? Number(corrected) : null;

  function exportCsv() {
    if (!result || finalCount === null) return;
    const header = [
      'session_id', 'analyzed_at', 'model', 'confidence_threshold',
      'raw_headcount', 'lecturer_confirmed_headcount', 'manual_adjustment',
    ];
    const values = [
      sessionId, analyzedAt, result.model, result.confidence_threshold,
      result.estimated_count, finalCount, finalCount - result.estimated_count,
    ];
    const csv = '\uFEFF' + [header, values].map(cells => cells.map(csvCell).join(','))
      .join('\r\n') + '\r\n';
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `headcount-${sessionId.slice(0, 8)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section style={container} aria-label="YOLO head counting experiment">
      <h3>AI classroom headcount — YOLOv8s</h3>
      <p>Upload a classroom photo to count visible heads. This is an <strong>anonymous estimate</strong>, not proof of individual attendance.</p>
      <p><small>Use only synthetic or authorized classroom photos. Images are processed by the configured Python service; no face identification is performed. Model licensing must be reviewed before deployment.</small></p>
      <label htmlFor="headcount-image">Classroom photo (JPEG, PNG, WebP; max 10 MB)</label>
      <input id="headcount-image" type="file" accept="image/jpeg,image/png,image/webp"
        style={{ display: 'block', margin: '12px 0', maxWidth: '100%' }}
        onChange={event => selectFile(event.target.files?.[0] ?? null)}/>
      <label htmlFor="headcount-threshold">Confidence threshold: {threshold.toFixed(2)}</label>
      <input id="headcount-threshold" type="range" min="0.05" max="0.95" step="0.05"
        value={threshold} onChange={event => {
          setThreshold(Number(event.target.value));
          setResult(null);
          setCorrected('');
        }} style={{ display: 'block', width: '100%', maxWidth: 350 }}/>
      <button type="button" style={button} disabled={!file || processing} onClick={() => { void analyze(); }}>
        {processing ? 'Analyzing image…' : 'Count heads'}
      </button>
      {error && <p role="alert" style={{ color: '#b91c1c' }}>{error}<br />Check that the configured AI service is available.</p>}
      {preview && <div style={{ position: 'relative', maxWidth: 760, marginTop: 16 }}>
        <img src={preview} alt="Selected classroom photo" style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 8 }}/>
        {result && <svg viewBox={`0 0 ${result.width} ${result.height}`}
          preserveAspectRatio="xMidYMid meet" aria-label="YOLO head bounding boxes"
          style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
          {result.boxes.map((box, index) => (
            <rect key={index} x={box.x1} y={box.y1}
              width={Math.max(0, box.x2 - box.x1)} height={Math.max(0, box.y2 - box.y1)}
              stroke="#10b981" strokeWidth={Math.max(2, result.width / 650)} fill="none"/>
          ))}
        </svg>}
      </div>}
      {result && <div style={{ marginTop: 16 }}>
        <p><strong>Detected heads: {result.estimated_count}</strong> at confidence ≥ {result.confidence_threshold.toFixed(2)}</p>
        <label htmlFor="corrected-headcount">Lecturer-confirmed count (editable)</label>
        <input id="corrected-headcount" type="number" min={0} max={999} step={1}
          value={corrected} onChange={event => setCorrected(event.target.value)}
          style={{ display: 'block', width: 130, padding: 10, fontSize: 18 }}/>
        {finalCount === null ? <p role="alert">Enter a whole number from 0 to 999.</p> :
          <p>Final count: <strong>{finalCount}</strong> ({finalCount - result.estimated_count >= 0 ? '+' : ''}{finalCount - result.estimated_count} correction)</p>}
        <button type="button" style={button} disabled={finalCount === null}
          onClick={exportCsv}>Download headcount CSV</button>
        {onCountConfirmed && <button type="button" style={button} disabled={finalCount === null}
          onClick={() => { if (finalCount !== null) onCountConfirmed(result.estimated_count, finalCount); }}>
          Use this confirmed count for QR attendance
        </button>}
        <p><small>CSV is downloaded locally; save the approved attendance gate separately to persist the count. Named attendance remains a separate check-in feature.</small></p>
      </div>}
    </section>
  );
}