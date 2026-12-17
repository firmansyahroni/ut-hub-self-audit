// =========================================================================
// KONFIGURASI SUPABASE & SMTP EMAIL LANGSUNG DI VERCEL (TANPA APPS SCRIPT)
// =========================================================================
export const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  'https://keicitiwinuvxjfjkqxr.supabase.co';

export const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  'https://keicitiwinuvxjfjkqxr.supabase.co';

// URL Aplikasi Vercel Anda (dicantumkan di tombol buka aplikasi pada email)
export const APP_URL =
  process.env.APP_URL ||
  'https://ut-hub-self-audit-jty1.vercel.app';

// PENGATURAN SMTP LANGSUNG (Opsional di sini — bisa juga diatur langsung lewat Web HO!)
// Contoh Gmail: host = 'smtp.gmail.com', port = 465, secure = true, pass = 16-digit App Password Gmail
// Contoh Outlook/Office365: host = 'smtp.office365.com', port = 587, secure = false
export const SMTP_HOST = process.env.SMTP_HOST || '';
export const SMTP_PORT = Number(process.env.SMTP_PORT || 465);
export const SMTP_USER = process.env.SMTP_USER || '';
export const SMTP_PASS = process.env.SMTP_PASS || '';
export const SMTP_FROM_NAME =
  process.env.SMTP_FROM_NAME ||
  'Self Audit HUB - PT United Tractors Tbk';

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

  const hasServerSmtp = Boolean(SMTP_HOST && SMTP_USER && SMTP_PASS);

  res.status(200).json({
    configured: validUrl && validKey,
    supabaseUrl: validUrl ? url : '',
    supabaseAnonKey: validUrl && validKey ? anonKey : '',
    emailProvider: hasServerSmtp ? `SMTP (${SMTP_HOST})` : 'Belum dikonfigurasi di server',
    issue: !validUrl
      ? 'Format SUPABASE_URL harus https://<project-id>.supabase.co.'
      : !validKey
      ? 'SUPABASE_ANON_KEY belum diganti di api/config.js dan index.html.'
      : ''
  });
}
