import { supabase } from './supabase';

function getRemoteOrigin(): string {
  const raw = String(import.meta.env.VITE_CLASSFLOW_AI_ORIGIN ?? '').trim();
  if (!raw) return '';
  const url = new URL(raw);
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' ||
      url.search || url.hash) throw new Error('AI origin must be an HTTPS origin without credentials or paths.');
  return url.origin;
}

const remoteOrigin = getRemoteOrigin();
export const aiAvailable = Boolean(remoteOrigin) || import.meta.env.DEV;

export async function aiFetch(path: string, init: RequestInit): Promise<Response> {
  if (!['/api/headcount', '/api/gemini/lecture-summary', '/api/gemini/homework-review'].includes(path))
    throw new Error('Unknown AI operation.');
  if (!remoteOrigin) {
    if (!import.meta.env.DEV) throw new Error('AI service not configured.');
    return fetch(path, { ...init, redirect: 'error' });
  }
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.access_token) throw new Error('Sign in again before using AI.');
  const headers = new Headers(init.headers);
  headers.set('Authorization', 'Bearer ' + data.session.access_token);
  try {
    const response = await fetch(remoteOrigin + path, { ...init, headers, redirect: 'error', credentials: 'omit' });
    if (!response.headers.get('content-type')?.includes('application/json'))
      throw new Error('AI service returned an invalid response.');
    return response;
  } catch (error) {
    if (error instanceof TypeError) throw new Error('AI service unavailable. Retry when the service is ready.');
    throw error;
  }
}
