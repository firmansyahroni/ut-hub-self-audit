import React, { useState } from 'react';
import { supabase, isSupabaseConfigured, configErrorDetail } from './lib/supabaseClient';
import HubMobileView from './components/HubMobileView';
import HoDashboardView from './components/HoDashboardView';
import { LogOut, AlertTriangle } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    if (!isSupabaseConfigured || !supabase) {
      setError('Koneksi database Supabase belum terkonfigurasi di Vercel.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const uIn = username.trim().toLowerCase();
      const pIn = password.trim();
      const { data, error: dbErr } = await supabase
        .from('app_users')
        .select('*')
        .ilike('username', uIn)
        .eq('password', pIn)
        .maybeSingle();

      if (dbErr) throw dbErr;
      if (!data) {
        setError('Username atau Password salah.');
      } else if (String(data.status).toLowerCase() !== 'active') {
        setError('Akun Anda berstatus non-aktif. Hubungi Head Office.');
      } else {
        setUser(data);
      }
    } catch (err) {
      setError('Gagal terhubung ke database: ' + (err.message || 'Periksa konfigurasi Supabase'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-ut-dark text-white px-4 py-3 border-b-4 border-ut-yellow sticky top-0 z-40">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-ut-yellow text-ut-dark font-black px-2.5 py-1 rounded-lg text-sm tracking-wide">UT</div>
            <div>
              <h1 className="text-sm font-extrabold tracking-wide leading-tight">PT UNITED TRACTORS Tbk</h1>
              <p className="text-[11px] text-gray-400">Logistic &amp; Transportation Distribution &bull; HUB Self Audit</p>
            </div>
          </div>
          {user && (
            <button
              onClick={() => { setUser(null); setPassword(''); }}
              className="inline-flex items-center gap-1.5 bg-gray-800 hover:bg-gray-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg"
            >
              <LogOut className="w-3.5 h-3.5" /> Keluar
            </button>
          )}
        </div>
      </header>

      <main className="flex-1">
        {!isSupabaseConfigured ? (
          <div className="px-4 py-12">
            <div className="max-w-lg mx-auto bg-white rounded-2xl p-6 shadow-lg border-t-4 border-red-600">
              <div className="flex items-center gap-3 text-red-700 mb-3">
                <AlertTriangle className="w-6 h-6 shrink-0" />
                <h2 className="text-base font-extrabold">Konfigurasi Supabase di Vercel Belum Lengkap</h2>
              </div>
              <p className="text-xs text-gray-700 leading-relaxed mb-3">
                Aplikasi berhasil dimuat, namun kunci koneksi database belum terbaca: <b>{configErrorDetail}</b>
              </p>
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs text-gray-800 space-y-1.5">
                <div>1. Buka proyek Anda di <b>Vercel &rarr; Settings &rarr; Environment Variables</b>.</div>
                <div>2. Pastikan variabel <b>VITE_SUPABASE_URL</b> dan <b>VITE_SUPABASE_ANON_KEY</b> sudah terisi.</div>
                <div>3. Buka tab <b>Deployments &rarr; titik tiga (...) &rarr; Redeploy</b> (hilangkan centang Build Cache).</div>
              </div>
            </div>
          </div>
        ) : !user ? (
          <div className="px-4 py-12">
            <form onSubmit={handleLogin} className="max-w-sm mx-auto bg-white rounded-2xl p-6 shadow-lg border-t-4 border-ut-yellow">
              <div className="text-center mb-5">
                <div className="text-[11px] font-extrabold text-gray-400 tracking-widest uppercase">Digital Self Audit System</div>
                <h2 className="text-xl font-black text-gray-900 mt-1">PT UNITED TRACTORS Tbk</h2>
              </div>

              {error && (
                <div className="bg-red-100 text-red-800 text-xs font-bold px-3 py-2.5 rounded-xl mb-3 text-center">
                  {error}
                </div>
              )}

              <label className="block text-xs font-bold text-gray-700 mb-1">Username</label>
              <input
                type="text"
                placeholder="Contoh: hub_hbpn atau admin_ho"
                value={username}
                onChange={e => setUsername(e.target.value)}
                className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm mb-3 focus:outline-none focus:border-ut-dark"
                required
              />

              <label className="block text-xs font-bold text-gray-700 mb-1">Password</label>
              <input
                type="password"
                placeholder="Masukkan password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm mb-4 focus:outline-none focus:border-ut-dark"
                required
              />

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-ut-yellow hover:brightness-95 text-ut-dark font-extrabold py-3 rounded-xl text-sm shadow transition"
              >
                {loading ? 'Memeriksa Akun...' : 'Masuk Aplikasi'}
              </button>
            </form>
          </div>
        ) : user.role === 'HO' ? (
          <HoDashboardView currentUser={user} />
        ) : (
          <HubMobileView user={user} />
        )}
      </main>
    </div>
  );
}
