import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const url = String(SUPABASE_URL).trim().replace(/\/+$/, '');
  const anonKey = String(SUPABASE_ANON_KEY).trim();

  if (!url.startsWith('https://') || !url.endsWith('.supabase.co') || anonKey.length <= 20 || anonKey.includes('TEMPEL_ANON_KEY')) {
    return res.status(500).json({ error: 'SUPABASE_ANON_KEY belum diisi di api/config.js.' });
  }

  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username dan password wajib diisi.' });
  }

  try {
    const supabase = createClient(url, anonKey);
    const { data, error } = await supabase
      .from('app_users')
      .select('username, role, hub_code, hub_name, status')
      .ilike('username', String(username).trim())
      .eq('password', String(password).trim())
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return res.status(401).json({ error: 'Username atau Password salah.' });
    }
    if (String(data.status).toLowerCase() !== 'active') {
      return res.status(403).json({ error: 'Akun berstatus non-aktif. Hubungi Head Office.' });
    }

    return res.status(200).json({ user: data });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Gagal terhubung ke Supabase.' });
  }
}
