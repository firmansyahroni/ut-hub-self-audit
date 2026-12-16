import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import * as XLSX from 'xlsx';
import {
  BarChart3, BellRing, Trophy, Layers, Users, RefreshCw,
  Download, Copy, Unlock, ExternalLink, Edit3, Trash2
} from 'lucide-react';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend
} from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export default function HoDashboardView({ currentUser }) {
  const [tab, setTab] = useState('overview');
  const [tahun, setTahun] = useState(2026);
  const [kuartal, setKuartal] = useState('Q4');
  const [loading, setLoading] = useState(true);

  const [hubSummary, setHubSummary] = useState([]);
  const [picaList, setPicaList] = useState([]);
  const [topIssues, setTopIssues] = useState([]);

  const [fHub, setFHub] = useState('ALL');
  const [fDim, setFDim] = useState('ALL');
  const [fStatus, setFStatus] = useState('UNRESOLVED');

  const [editPica, setEditPica] = useState(null);
  const [savingPica, setSavingPica] = useState(false);

  const [users, setUsers] = useState([]);
  const [hubs, setHubs] = useState([]);
  const [userForm, setUserForm] = useState({ username: '', password: '', role: 'HUB', hub_code: 'HCK1', status: 'Active' });

  useEffect(() => {
    loadDashboard();
  }, [tahun, kuartal]);

  useEffect(() => {
    if (tab === 'users') loadUsers();
  }, [tab]);

  async function loadDashboard() {
    setLoading(true);
    try {
      const [hubRes, chkRes, sumRes, audRes] = await Promise.all([
        supabase.from('master_hub').select('*').order('hub_code', { ascending: true }),
        supabase.from('master_checklist').select('*'),
        supabase.from('summary_submit').select('*').eq('tahun', tahun).eq('kuartal', kuartal),
        supabase.from('audit_data').select('*').eq('tahun', tahun).eq('kuartal', kuartal)
      ]);

      if (hubRes.error) throw hubRes.error;
      if (chkRes.error) throw chkRes.error;
      if (sumRes.error) throw sumRes.error;
      if (audRes.error) throw audRes.error;

      const masterHubs = hubRes.data || [];
      setHubs(masterHubs);

      const descMap = {};
      (chkRes.data || []).forEach(c => { descMap[Number(c.no)] = c.description; });

      const sumMap = {};
      (sumRes.data || []).forEach(s => {
        if (s.status_audit === 'Submitted') sumMap[s.hub_name] = s;
      });

      const todayStr = new Date().toISOString().slice(0, 10);
      const draftCount = {};
      const picas = [];
      const issueMap = {};

      (audRes.data || []).forEach(a => {
        draftCount[a.hub_name] = (draftCount[a.hub_name] || 0) + 1;
        if (a.yes_no === 'No') {
          const pStatus = a.pica_status || 'Open';
          let urgency = 'URGENT';
          if (pStatus === 'Fulfilled') urgency = 'FULFILLED';
          else if (a.target_date && String(a.target_date) < todayStr) urgency = 'OVERDUE';
          else if (a.kondisi === 'Poor') urgency = 'CRITICAL';
          else if (pStatus === 'On Progress') urgency = 'PROGRESS';

          picas.push({
            ...a,
            description: descMap[Number(a.no)] || '',
            pica_status: pStatus,
            urgency
          });

          const key = `${a.dimension}|${a.sub_element}`;
          if (!issueMap[key]) {
            issueMap[key] = { dimension: a.dimension, sub_element: a.sub_element, description: descMap[Number(a.no)] || '', count: 0, hubs: [] };
          }
          issueMap[key].count++;
          if (!issueMap[key].hubs.includes(a.hub_name)) issueMap[key].hubs.push(a.hub_name);
        }
      });

      const merged = masterHubs.map(h => {
        const s = sumMap[h.hub_name];
        if (s) {
          return {
            hub_name: h.hub_name,
            status: 'Submitted',
            tools: Number(s.tools_score),
            infra: Number(s.infrastructur_score),
            ops: Number(s.operation_score),
            people: Number(s.people_score),
            ci: Number(s.ci_score),
            total: Number(s.total_score),
            pica: Number(s.jumlah_pica)
          };
        }
        const cnt = draftCount[h.hub_name] || 0;
        return {
          hub_name: h.hub_name,
          status: cnt > 0 ? `Draft (${cnt}/93)` : 'Belum Mulai',
          tools: null, infra: null, ops: null, people: null, ci: null, total: null, pica: null
        };
      });

      setHubSummary(merged);
      setPicaList(picas);
      setTopIssues(Object.values(issueMap).sort((a, b) => b.count - a.count).slice(0, 10));
    } catch (err) {
      alert('Gagal memuat Dashboard HO: ' + err.message);
    } finally {
      setLoading(false);
    }
  }

  async function savePicaUpdate() {
    if (!editPica) return;
    setSavingPica(true);
    try {
      const { error } = await supabase
        .from('audit_data')
        .update({
          pica_status: editPica.pica_status,
          target_date: editPica.target_date || '',
          follow_up_note: editPica.follow_up_note || '',
          updated_at: new Date().toISOString()
        })
        .eq('row_key', editPica.row_key);

      if (error) throw error;
      setEditPica(null);
      loadDashboard();
    } catch (err) {
      alert('Gagal update PICA: ' + err.message);
    } finally {
      setSavingPica(false);
    }
  }

  async function reopenAudit(hubName) {
    if (!confirm(`Buka kunci audit untuk ${hubName} (${tahun} ${kuartal})?`)) return;
    const { error } = await supabase
      .from('summary_submit')
      .update({ status_audit: 'Reopened' })
      .eq('session_id', `${hubName}_${tahun}_${kuartal}`);
    if (error) return alert('Gagal buka kunci: ' + error.message);
    loadDashboard();
  }

  function exportToExcel() {
    const wb = XLSX.utils.book_new();
    const ws1 = XLSX.utils.json_to_sheet(hubSummary.map(h => ({
      HUB: h.hub_name,
      Status: h.status,
      'Total Skor (%)': h.total ?? '-',
      'Jumlah PICA': h.pica ?? '-',
      'Tools (%)': h.tools ?? '-',
      'Infrastructur (%)': h.infra ?? '-',
      'Operation (%)': h.ops ?? '-',
      'People (%)': h.people ?? '-',
      'Continuous Imp (%)': h.ci ?? '-'
    })));
    XLSX.utils.book_append_sheet(wb, ws1, 'Summary_HUB');

    const ws2 = XLSX.utils.json_to_sheet(picaList.map(p => ({
      Prioritas: p.urgency,
      HUB: p.hub_name,
      Dimensi: p.dimension,
      Sub_Element: p.sub_element,
      Deskripsi: p.description,
      Kondisi: p.kondisi,
      Remarks: p.remarks,
      Status_Fulfillment: p.pica_status,
      Target_Date: p.target_date || '-',
      Tindak_Lanjut: p.follow_up_note || '-',
      Foto_Bukti: p.evidence_url || '-'
    })));
    XLSX.utils.book_append_sheet(wb, ws2, 'Temuan_PICA');

    XLSX.writeFile(wb, `Self_Audit_HUB_UT_${tahun}_${kuartal}.xlsx`);
  }

  function copyWaAlert() {
    const open = picaList.filter(p => p.pica_status !== 'Fulfilled');
    if (!open.length) return alert('Seluruh temuan sudah Fulfilled!');
    let msg = `*PERINGATAN PEMENUHAN SELF AUDIT HUB - PT UNITED TRACTORS Tbk (${tahun} ${kuartal})*
Total temuan belum terpenuhi: ${open.length} item

`;
    open.slice(0, 25).forEach((p, idx) => {
      msg += `${idx + 1}. [${p.urgency}] *${p.hub_name}* (${p.dimension} ${p.sub_element}): ${p.remarks || p.description}${p.target_date ? ' | Target: ' + p.target_date : ''}
`;
    });
    navigator.clipboard.writeText(msg);
    alert('Pesan peringatan berhasil disalin! Siap di-paste ke grup WA HUB.');
  }

  async function loadUsers() {
    const [uRes, hRes] = await Promise.all([
      supabase.from('app_users').select('*').order('role', { ascending: true }),
      supabase.from('master_hub').select('*').order('hub_code', { ascending: true })
    ]);
    setUsers(uRes.data || []);
    setHubs(hRes.data || []);
  }

  async function saveUser(e) {
    e.preventDefault();
    const u = userForm.username.trim();
    const p = userForm.password.trim();
    if (!u || !p) return alert('Username dan Password wajib diisi.');
    const hubObj = hubs.find(h => h.hub_code === userForm.hub_code) || { hub_code: 'HCK1', hub_name: 'HUB Jakarta (HCK1)' };
    const { error } = await supabase
      .from('app_users')
      .upsert({
        username: u,
        password: p,
        role: userForm.role,
        hub_code: userForm.role === 'HO' ? 'ALL' : hubObj.hub_code,
        hub_name: userForm.role === 'HO' ? 'Head Office (All HUB)' : hubObj.hub_name,
        status: userForm.status
      }, { onConflict: 'username' });

    if (error) return alert('Gagal menyimpan akun: ' + error.message);
    setUserForm({ username: '', password: '', role: 'HUB', hub_code: 'HCK1', status: 'Active' });
    loadUsers();
  }

  async function deleteUser(username) {
    if (!confirm(`Hapus akun "${username}"?`)) return;
    await supabase.from('app_users').delete().eq('username', username);
    loadUsers();
  }

  const submitted = hubSummary.filter(h => h.status === 'Submitted');
  const avgScore = submitted.length ? (submitted.reduce((a, b) => a + b.total, 0) / submitted.length).toFixed(1) : '0.0';
  const openCount = picaList.filter(p => p.pica_status !== 'Fulfilled').length;
  const critCount = picaList.filter(p => p.urgency === 'OVERDUE' || p.urgency === 'CRITICAL').length;
  const fulfillRate = picaList.length ? Math.round(((picaList.length - openCount) / picaList.length) * 100) : 100;

  const filteredPicas = picaList
    .filter(p => fHub === 'ALL' || p.hub_name === fHub)
    .filter(p => fDim === 'ALL' || p.dimension === fDim)
    .filter(p => fStatus === 'ALL' ? true : (fStatus === 'UNRESOLVED' ? p.pica_status !== 'Fulfilled' : p.pica_status === fStatus))
    .sort((a, b) => ({ OVERDUE: 1, CRITICAL: 2, URGENT: 3, PROGRESS: 4, FULFILLED: 5 }[a.urgency] - { OVERDUE: 1, CRITICAL: 2, URGENT: 3, PROGRESS: 4, FULFILLED: 5 }[b.urgency]));

  const menus = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'alerts', label: 'Peringatan & PICA', icon: BellRing, badge: openCount },
    { id: 'ranking', label: 'Ranking HUB', icon: Trophy },
    { id: 'analytics', label: 'Analitik Dimensi', icon: Layers },
    { id: 'users', label: 'Kelola Akun', icon: Users }
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 py-4">
      <div className="flex overflow-x-auto bg-white rounded-2xl shadow-sm border border-gray-200 p-1.5 gap-1 mb-4">
        {menus.map(m => {
          const Icon = m.icon;
          const active = tab === m.id;
          return (
            <button
              key={m.id}
              onClick={() => setTab(m.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition ${
                active ? 'bg-ut-dark text-ut-yellow' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              {m.label}
              {m.badge > 0 && <span className="bg-red-600 text-white text-[10px] px-2 py-0.5 rounded-full">{m.badge}</span>}
            </button>
          );
        })}
      </div>

      {tab !== 'users' && (
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200 mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Head Office Control Tower</div>
            <div className="text-base font-extrabold text-gray-900">Monitoring Self Audit 9 HUB Nasional</div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select value={tahun} onChange={e => setTahun(Number(e.target.value))} className="border border-gray-300 rounded-xl px-3 py-2 text-xs font-bold">
              <option value={2026}>2026</option><option value={2027}>2027</option>
            </select>
            <select value={kuartal} onChange={e => setKuartal(e.target.value)} className="border border-gray-300 rounded-xl px-3 py-2 text-xs font-bold">
              <option value="Q1">Q1</option><option value="Q2">Q2</option><option value="Q3">Q3</option><option value="Q4">Q4</option>
            </select>
            <button onClick={loadDashboard} className="inline-flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 px-3 py-2 rounded-xl text-xs font-bold">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button onClick={exportToExcel} className="inline-flex items-center gap-1.5 bg-ut-yellow text-ut-dark px-3.5 py-2 rounded-xl text-xs font-extrabold shadow-sm">
              <Download className="w-3.5 h-3.5" /> Export Excel
            </button>
          </div>
        </div>
      )}

      {tab === 'overview' && (
        <>
          {openCount > 0 && (
            <div className="bg-red-50 border border-red-200 border-l-4 border-l-red-600 rounded-2xl p-4 mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-extrabold text-red-900">
                  PERINGATAN: {openCount} Temuan Belum Terpenuhi ({critCount} Kritis / Overdue)
                </div>
                <div className="text-xs text-red-700 mt-0.5">
                  Segera pantau progres perbaikan pada menu Peringatan &amp; PICA agar standar operasional seluruh HUB terpenuhi.
                </div>
              </div>
              <button onClick={() => setTab('alerts')} className="bg-red-600 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl">
                Tindak Lanjuti Sekarang &rarr;
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            <div className="bg-white rounded-2xl p-4 border-l-4 border-ut-yellow shadow-sm">
              <div className="text-xs font-bold text-gray-500 uppercase">HUB Submitted</div>
              <div className="text-2xl font-black mt-1">{submitted.length} / {hubSummary.length}</div>
            </div>
            <div className="bg-white rounded-2xl p-4 border-l-4 border-ut-dark shadow-sm">
              <div className="text-xs font-bold text-gray-500 uppercase">Rata-Rata Skor</div>
              <div className="text-2xl font-black mt-1">{avgScore}%</div>
            </div>
            <div className="bg-white rounded-2xl p-4 border-l-4 border-red-600 shadow-sm">
              <div className="text-xs font-bold text-gray-500 uppercase">Temuan Open / Urgent</div>
              <div className="text-2xl font-black text-red-600 mt-1">{openCount}</div>
            </div>
            <div className="bg-white rounded-2xl p-4 border-l-4 border-green-600 shadow-sm">
              <div className="text-xs font-bold text-gray-500 uppercase">Fulfillment Rate</div>
              <div className="text-2xl font-black text-green-700 mt-1">{fulfillRate}%</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200">
              <h3 className="text-sm font-extrabold mb-3">Perbandingan Skor Total Antar HUB (%)</h3>
              <Bar
                data={{
                  labels: hubSummary.map(h => h.hub_name.replace('HUB ', '')),
                  datasets: [{
                    label: 'Skor (%)',
                    data: hubSummary.map(h => h.total ?? 0),
                    backgroundColor: hubSummary.map(h => (h.total ?? 0) >= 80 ? '#16A34A' : (h.total > 0 ? '#FFD200' : '#E5E7EB')),
                    borderRadius: 6
                  }]
                }}
                options={{ scales: { y: { beginAtZero: true, max: 100 } }, plugins: { legend: { display: false } } }}
              />
            </div>

            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200">
              <h3 className="text-sm font-extrabold mb-3">Rata-Rata Skor 5 Dimensi Nasional (%)</h3>
              <Bar
                data={{
                  labels: ['Tools', 'Infrastructur', 'Operation', 'People', 'Cont. Imp'],
                  datasets: [{
                    label: 'Rata-rata (%)',
                    data: ['tools', 'infra', 'ops', 'people', 'ci'].map(k =>
                      submitted.length ? Number((submitted.reduce((a, b) => a + b[k], 0) / submitted.length).toFixed(1)) : 0
                    ),
                    backgroundColor: '#111827',
                    borderRadius: 6
                  }]
                }}
                options={{ indexAxis: 'y', scales: { x: { beginAtZero: true, max: 100 } }, plugins: { legend: { display: false } } }}
              />
            </div>
          </div>
        </>
      )}

      {tab === 'alerts' && (
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-base font-extrabold">Pusat Peringatan Temuan &amp; Fulfillment</h3>
            <button onClick={copyWaAlert} className="inline-flex items-center gap-1.5 bg-ut-yellow text-ut-dark px-3.5 py-2 rounded-xl text-xs font-extrabold">
              <Copy className="w-3.5 h-3.5" /> Salin Pesan Peringatan WA
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-3">
            <select value={fHub} onChange={e => setFHub(e.target.value)} className="border border-gray-300 rounded-xl px-3 py-2 text-xs font-semibold">
              <option value="ALL">Semua HUB</option>
              {hubSummary.map(h => <option key={h.hub_name} value={h.hub_name}>{h.hub_name}</option>)}
            </select>
            <select value={fDim} onChange={e => setFDim(e.target.value)} className="border border-gray-300 rounded-xl px-3 py-2 text-xs font-semibold">
              <option value="ALL">Semua Dimensi</option>
              <option value="Tools">Tools</option><option value="Infrastructur">Infrastructur</option>
              <option value="Operation">Operation</option><option value="People">People</option>
              <option value="Continuous Improvements">Continuous Improvements</option>
            </select>
            <select value={fStatus} onChange={e => setFStatus(e.target.value)} className="border border-gray-300 rounded-xl px-3 py-2 text-xs font-semibold">
              <option value="UNRESOLVED">Belum Fulfilled (Open &amp; Progress)</option>
              <option value="ALL">Semua Status</option>
              <option value="Open">Open</option>
              <option value="On Progress">On Progress</option>
              <option value="Fulfilled">Fulfilled</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50 border-b text-gray-600">
                  <th className="p-2.5">Prioritas</th><th className="p-2.5">HUB</th><th className="p-2.5">Dimensi / Item</th>
                  <th className="p-2.5">Temuan &amp; Tindak Lanjut</th><th className="p-2.5">Target</th><th className="p-2.5">Status</th><th className="p-2.5">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredPicas.length === 0 ? (
                  <tr><td colSpan={7} className="p-6 text-center text-gray-500">Tidak ada temuan pada filter ini.</td></tr>
                ) : filteredPicas.map(p => {
                  const badgeCls = (p.urgency === 'OVERDUE' || p.urgency === 'CRITICAL')
                    ? 'bg-red-100 text-red-800'
                    : p.urgency === 'URGENT' ? 'bg-amber-100 text-amber-800'
                    : p.urgency === 'PROGRESS' ? 'bg-blue-100 text-blue-800'
                    : 'bg-green-100 text-green-800';
                  return (
                    <tr key={p.row_key} className="border-b hover:bg-gray-50">
                      <td className="p-2.5"><span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${badgeCls}`}>{p.urgency}</span></td>
                      <td className="p-2.5 font-bold whitespace-nowrap">{p.hub_name}</td>
                      <td className="p-2.5"><div className="font-bold">{p.dimension}</div><div className="text-gray-500">{p.sub_element}</div></td>
                      <td className="p-2.5 max-w-xs">
                        <div className="font-medium text-gray-900">{p.remarks || p.description}</div>
                        {p.follow_up_note && <div className="text-blue-700 mt-0.5"><b>Follow-up:</b> {p.follow_up_note}</div>}
                      </td>
                      <td className="p-2.5 whitespace-nowrap">{p.target_date || '-'}</td>
                      <td className="p-2.5 font-bold whitespace-nowrap">{p.pica_status}</td>
                      <td className="p-2.5 whitespace-nowrap space-x-1">
                        <button onClick={() => setEditPica({ ...p })} className="inline-flex items-center gap-1 bg-ut-yellow text-ut-dark px-2.5 py-1 rounded-lg font-bold">
                          <Edit3 className="w-3 h-3" /> Update
                        </button>
                        {p.evidence_url && (
                          <a href={p.evidence_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 bg-blue-100 text-blue-800 px-2.5 py-1 rounded-lg font-bold">
                            Foto <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'ranking' && (
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200 overflow-x-auto">
          <h3 className="text-base font-extrabold mb-3">Peringkat &amp; Matriks Skor Seluruh HUB</h3>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-gray-50 border-b text-gray-600">
                <th className="p-2.5">#</th><th className="p-2.5">HUB</th><th className="p-2.5">Status</th>
                <th className="p-2.5">Total</th><th className="p-2.5">PICA</th>
                <th className="p-2.5">Tools</th><th className="p-2.5">Infra</th><th className="p-2.5">Ops</th>
                <th className="p-2.5">People</th><th className="p-2.5">CI</th><th className="p-2.5">Kontrol</th>
              </tr>
            </thead>
            <tbody>
              {[...hubSummary]
                .sort((a, b) => (b.total ?? -1) - (a.total ?? -1))
                .map((h, i) => (
                  <tr key={h.hub_name} className="border-b">
                    <td className="p-2.5 font-extrabold">{i + 1}</td>
                    <td className="p-2.5 font-bold whitespace-nowrap">{h.hub_name}</td>
                    <td className="p-2.5 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        h.status === 'Submitted' ? 'bg-green-100 text-green-800' : h.status.startsWith('Draft') ? 'bg-amber-100 text-amber-800' : 'bg-gray-100 text-gray-600'
                      }`}>{h.status}</span>
                    </td>
                    <td className="p-2.5 font-black">{h.total !== null ? `${h.total}%` : '-'}</td>
                    <td className="p-2.5">{h.pica ?? '-'}</td>
                    <td className="p-2.5">{h.tools !== null ? `${h.tools}%` : '-'}</td>
                    <td className="p-2.5">{h.infra !== null ? `${h.infra}%` : '-'}</td>
                    <td className="p-2.5">{h.ops !== null ? `${h.ops}%` : '-'}</td>
                    <td className="p-2.5">{h.people !== null ? `${h.people}%` : '-'}</td>
                    <td className="p-2.5">{h.ci !== null ? `${h.ci}%` : '-'}</td>
                    <td className="p-2.5">
                      {h.status === 'Submitted' ? (
                        <button onClick={() => reopenAudit(h.hub_name)} className="inline-flex items-center gap-1 bg-amber-100 text-amber-900 px-2.5 py-1 rounded-lg font-bold">
                          <Unlock className="w-3 h-3" /> Buka Kunci
                        </button>
                      ) : '-'}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'analytics' && (
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200 overflow-x-auto">
          <h3 className="text-base font-extrabold mb-3">Top 10 Temuan Berulang Lintas HUB</h3>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-gray-50 border-b text-gray-600">
                <th className="p-2.5">Dimensi</th><th className="p-2.5">Sub-Element</th>
                <th className="p-2.5">Deskripsi Checkpoint</th><th className="p-2.5">Jumlah</th><th className="p-2.5">HUB Terdampak</th>
              </tr>
            </thead>
            <tbody>
              {topIssues.length === 0 ? (
                <tr><td colSpan={5} className="p-6 text-center text-gray-500">Belum ada temuan tercatat pada periode ini.</td></tr>
              ) : topIssues.map((t, idx) => (
                <tr key={idx} className="border-b">
                  <td className="p-2.5 font-bold">{t.dimension}</td>
                  <td className="p-2.5">{t.sub_element}</td>
                  <td className="p-2.5">{t.description}</td>
                  <td className="p-2.5"><span className="bg-red-100 text-red-800 px-2 py-0.5 rounded-full font-extrabold">{t.count} HUB</span></td>
                  <td className="p-2.5">{t.hubs.join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-4">
          <form onSubmit={saveUser} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200">
            <h3 className="text-base font-extrabold mb-3">Tambah / Edit Akun Pengguna</h3>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
              <input type="text" placeholder="Username (mis: hub_hbpn)" value={userForm.username} onChange={e => setUserForm({ ...userForm, username: e.target.value })} className="border rounded-xl px-3 py-2 text-xs" />
              <input type="text" placeholder="Password" value={userForm.password} onChange={e => setUserForm({ ...userForm, password: e.target.value })} className="border rounded-xl px-3 py-2 text-xs" />
              <select value={userForm.role} onChange={e => setUserForm({ ...userForm, role: e.target.value })} className="border rounded-xl px-3 py-2 text-xs font-semibold">
                <option value="HUB">Role: HUB</option><option value="HO">Role: HO (Admin)</option>
              </select>
              {userForm.role === 'HUB' && (
                <select value={userForm.hub_code} onChange={e => setUserForm({ ...userForm, hub_code: e.target.value })} className="border rounded-xl px-3 py-2 text-xs font-semibold">
                  {hubs.map(h => <option key={h.hub_code} value={h.hub_code}>{h.hub_name}</option>)}
                </select>
              )}
              <select value={userForm.status} onChange={e => setUserForm({ ...userForm, status: e.target.value })} className="border rounded-xl px-3 py-2 text-xs font-semibold">
                <option value="Active">Active</option><option value="Inactive">Inactive</option>
              </select>
            </div>
            <div className="flex gap-2 mt-3">
              <button type="submit" className="bg-ut-yellow text-ut-dark font-extrabold text-xs px-5 py-2.5 rounded-xl">Simpan Akun</button>
              <button type="button" onClick={() => setUserForm({ username: '', password: '', role: 'HUB', hub_code: 'HCK1', status: 'Active' })} className="bg-gray-200 text-gray-800 font-bold text-xs px-4 py-2.5 rounded-xl">Reset</button>
            </div>
          </form>

          <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200 overflow-x-auto">
            <h3 className="text-base font-extrabold mb-3">Daftar Akun Terdaftar</h3>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50 border-b text-gray-600">
                  <th className="p-2.5">Username</th><th className="p-2.5">Password</th><th className="p-2.5">Role</th>
                  <th className="p-2.5">HUB</th><th className="p-2.5">Status</th><th className="p-2.5">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.username} className="border-b">
                    <td className="p-2.5 font-bold">{u.username}</td>
                    <td className="p-2.5 font-mono">{u.password}</td>
                    <td className="p-2.5">{u.role}</td>
                    <td className="p-2.5">{u.hub_name}</td>
                    <td className="p-2.5">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${u.status === 'Active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                        {u.status}
                      </span>
                    </td>
                    <td className="p-2.5 space-x-1">
                      <button onClick={() => setUserForm({ ...u })} className="bg-blue-100 text-blue-800 px-2.5 py-1 rounded-lg font-bold">Edit</button>
                      {u.username !== currentUser.username && (
                        <button onClick={() => deleteUser(u.username)} className="inline-flex items-center gap-1 bg-red-100 text-red-800 px-2.5 py-1 rounded-lg font-bold">
                          <Trash2 className="w-3 h-3" /> Hapus
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editPica && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-xl">
            <h3 className="text-base font-extrabold mb-1">Update Pemenuhan Temuan (PICA)</h3>
            <p className="text-xs text-gray-600 mb-3"><b>{editPica.hub_name}</b> &bull; {editPica.dimension} ({editPica.sub_element})</p>

            <label className="block text-xs font-bold mb-1">Status Pemenuhan</label>
            <select value={editPica.pica_status} onChange={e => setEditPica({ ...editPica, pica_status: e.target.value })} className="w-full border rounded-xl px-3 py-2 text-xs mb-3">
              <option value="Open">Open (Belum Diproses)</option>
              <option value="On Progress">On Progress (Sedang Dipenuhi)</option>
              <option value="Fulfilled">Fulfilled (Selesai / Terpenuhi)</option>
            </select>

            <label className="block text-xs font-bold mb-1">Target Tanggal Penyelesaian</label>
            <input type="date" value={editPica.target_date || ''} onChange={e => setEditPica({ ...editPica, target_date: e.target.value })} className="w-full border rounded-xl px-3 py-2 text-xs mb-3" />

            <label className="block text-xs font-bold mb-1">Catatan Tindak Lanjut / Pemenuhan Kebutuhan</label>
            <textarea rows={3} value={editPica.follow_up_note || ''} onChange={e => setEditPica({ ...editPica, follow_up_note: e.target.value })} placeholder="Contoh: Pengadaan APAR & marka jalur pedestrian..." className="w-full border rounded-xl px-3 py-2 text-xs mb-4" />

            <div className="flex gap-2">
              <button onClick={() => setEditPica(null)} className="w-1/2 py-2.5 rounded-xl bg-gray-200 text-xs font-bold">Batal</button>
              <button onClick={savePicaUpdate} disabled={savingPica} className="w-1/2 py-2.5 rounded-xl bg-ut-yellow text-ut-dark text-xs font-extrabold">
                {savingPica ? 'Menyimpan...' : 'Simpan Update'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
