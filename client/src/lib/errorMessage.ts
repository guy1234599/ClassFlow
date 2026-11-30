// Supabase/PostgREST errors can be plain objects rather than Error instances.
export function errorMessage(error: unknown): string {
  if (typeof error === 'string' && error.trim()) return error;
  if (error && typeof error === 'object' && 'message' in error &&
      typeof error.message === 'string' && error.message.trim()) return error.message;
  return 'The operation failed. Please try again.';
}
