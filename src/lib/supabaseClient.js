import { createClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const rawKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured =
  rawUrl.startsWith('https://') && rawUrl.includes('.supabase.co') && rawKey.length > 15;

export const configErrorDetail = !rawUrl
  ? 'VITE_SUPABASE_URL belum diisi di Environment Variables Vercel.'
  : !rawUrl.startsWith('https://')
  ? 'VITE_SUPABASE_URL harus diawali dengan https:// (contoh: https://xxxx.supabase.co).'
  : !rawKey
  ? 'VITE_SUPABASE_ANON_KEY belum diisi di Environment Variables Vercel.'
  : '';

export const supabase = isSupabaseConfigured ? createClient(rawUrl, rawKey) : null;
