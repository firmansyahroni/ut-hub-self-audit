// =========================================================================
// KONFIGURASI SUPABASE & NOTIFIKASI EMAIL KUARTALAN
// =========================================================================
export const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  'https://keicitiwinuvxjfjkqxr.supabase.co';

export const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  'TEMPEL_ANON_KEY_SUPABASE_ANDA_DI_SINI';

// URL Aplikasi Vercel Anda (akan dicantumkan di tombol buka aplikasi dalam email)
export const APP_URL =
  process.env.APP_URL ||
  'https://ut-hub-self-audit-jty1.vercel.app';

// PILIH SALAH SATU METODE PENGIRIMAN EMAIL DI BAWAH INI:
// Opsi A (Paling Praktis & Gratis via Gmail): URL Web App Google Apps Script
export const GAS_EMAIL_WEBHOOK_URL =
  process.env.GAS_EMAIL_WEBHOOK_URL ||
  '';

// Opsi B (Alternatif via Resend API - resend.com):
export const RESEND_API_KEY =
  process.env.RESEND_API_KEY ||
  '';

export const RESEND_FROM_EMAIL =
  process.env.RESEND_FROM_EMAIL ||
  'Self Audit HUB UT <onboarding@resend.dev>';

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
    emailProvider: GAS_EMAIL_WEBHOOK_URL
      ? 'Google Apps Script (Gmail)'
      : RESEND_API_KEY
      ? 'Resend API'
      : 'Belum dikonfigurasi',
    issue: !validUrl
      ? 'Format SUPABASE_URL harus https://<project-id>.supabase.co.'
      : !validKey
      ? 'SUPABASE_ANON_KEY belum diganti di api/config.js dan index.html.'
      : ''
  });
}
