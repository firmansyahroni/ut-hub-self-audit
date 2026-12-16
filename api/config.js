// =========================================================================
// KONFIGURASI SUPABASE (Ganti nilai SUPABASE_ANON_KEY dengan kunci Anda)
// =========================================================================
export const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  'https://keicitiwinuvxjfjkqxr.supabase.co';

export const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_uimlvi1hkd0y7K7G4AjTcw_usb9Iv-x';

export default function handler(req, res) {
  const url = String(SUPABASE_URL).trim().replace(/\/+$/, '');
  const anonKey = String(SUPABASE_ANON_KEY).trim();

  const validUrl =
    url.startsWith('https://') &&
    url.endsWith('.supabase.co') &&
    !url.includes('supabase.com/dashboard');

  const validKey =
    anonKey.length > 20 &&
    !anonKey.includes('TEMPEL_ANON_KEY');

  res.status(200).json({
    configured: validUrl && validKey,
    supabaseUrl: validUrl ? url : '',
    supabaseAnonKey: validUrl && validKey ? anonKey : '',
    issue: !validUrl
      ? 'Format SUPABASE_URL harus https://<project-id>.supabase.co.'
      : !validKey
      ? 'SUPABASE_ANON_KEY belum diganti di api/config.js dan index.html.'
      : ''
  });
}
