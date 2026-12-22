/**
 * QeoIndex runs its Next.js frontend on Netlify with a 100% Supabase backend
 * and a hybrid Go realtime relay on VPS qeo-onidel.
 */
export function isNetlifyHosting(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.NETLIFY || env.NETLIFY_LOCAL || env.QEO_HOSTING_PROVIDER === "netlify")
}
