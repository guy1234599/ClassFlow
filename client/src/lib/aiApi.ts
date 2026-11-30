import { supabase } from './supabase';

export async function aiFetch(path: string, init: RequestInit): Promise<Response> {
  const op = path === '/api/gemini/lecture-summary' ? 'lecture-summary' :
    path === '/api/gemini/homework-review' ? 'homework-review' : '';
  if (!op) throw new Error('Unknown Gemini operation.');
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.access_token) throw new Error('Sign in again before using AI.');
  const base = String(import.meta.env.VITE_SUPABASE_URL).replace(/\/$/, '');
  const response = await fetch(base + '/functions/v1/classflow-ai?operation=' + op, {
    ...init, headers: { Authorization: 'Bearer ' + data.session.access_token,
      apikey: String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) },
    credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(145000),
  });
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw new Error('Gemini service unavailable. Try a short clip or retry later.');
  return response;
}
