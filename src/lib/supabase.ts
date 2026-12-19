import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://wkpasyychfdfrvrpejvo.supabase.co';
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_9ax9fTjAiJLM588KfEQBvw_InEaoYJS';

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

export async function signInWithEmail(email: string) {
  const normalized = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error('يرجى إدخال بريد إلكتروني صحيح.');
  }
  const { error } = await supabase.auth.signInWithOtp({
    email: normalized,
    options: { emailRedirectTo: window.location.origin },
  });
  if (error) throw error;
}

export async function signOutAccount() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function testConnection(): Promise<boolean> {
  const { error } = await supabase.from('books').select('id').limit(1);
  if (error) {
    console.error('Supabase connection check failed:', error.message);
    return false;
  }
  return true;
}
