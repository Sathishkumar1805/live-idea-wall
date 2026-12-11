import { supabase } from './supabase'

/** Returns the current user id, signing in anonymously if there is no session. */
export async function ensureSession(): Promise<string> {
  const { data } = await supabase.auth.getSession()
  if (data.session) return data.session.user.id
  const res = await supabase.auth.signInAnonymously()
  if (res.error || !res.data.user) throw res.error ?? new Error('Anonymous sign-in failed')
  return res.data.user.id
}
