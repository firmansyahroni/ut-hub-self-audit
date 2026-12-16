import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { Camera, CheckCircle2, AlertTriangle, ChevronLeft, Save, Send, ExternalLink } from 'lucide-react';

export default function HubMobileView({ user }) {
  const [tahun, setTahun] = useState(2026);
  const [kuartal, setKuartal] = useState('Q4');
  const [checklist, setChecklist] = useState([]);
  const [answers, setAnswers] = useState({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingNo, setUploadingNo] = useState(null);
  const [activeDim, setActiveDim] = useState(null);
  const [filterMode, setFilterMode] = useState('all');

  const sessionId = `${user.hub_name}_${tahun}_${kuartal}`;

  useEffect(() => {
    loadSession();
  }, [tahun, kuartal]);

  async function loadSession() {
    setLoading(true);
    setActiveDim(null);
    try {
      const [chkRes, audRes, sumRes] = await Promise.all([
        supabase.from('master_checklist').select('*').order('no', { ascending: true }),
        supabase.from('audit_data').select('*').eq('session_id', sessionId),
        supabase.from('summary_submit').select('*').eq('session_id', sessionId).maybeSingle()
      ]);

      if (chkRes.error) throw chkRes.error;
      if (audRes.error) throw audRes.error;
      if (sumRes.error) throw sumRes.error;

      setChecklist(chkRes.data || []);
      const savedMap = {};
      (audRes.data || []).forEach(r => {
        savedMap[Number(r.no)] = r;
      });
      setAnswers(savedMap);
      setIsSubmitted(sumRes.data?.status_audit === 'Submitted');
    } catch (err) {
      alert('Gagal memuat data checklist: ' + err.message);
    } finally {
      setLoading(false);
    }
  }

  function updateField(no, field, val) {
    setAnswers(prev => {
      const cur = prev[no] || { yes_no: '', kondisi: '', remarks: '', evidence_url: '', pica_status: '', target_date: '', follow_up_note: '' };
      const next = { ...cur, [field]: val };
      if (field === 'yes_no' && val === 'Yes' && !next.kondisi) next.kondisi = 'Good';
      return { ...prev, [no]: next };
    });
  }

  async function handlePhotoUpload(e, item) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingNo(item.no);
    try {
      const blob = await compressImageToBlob(file, 900, 0.72);
      const cleanSub = String(item.sub_element).replace(/[^a-zA-Z0-9._-]/g, '');
      const storagePath = `${tahun}/${kuartal}/${user.hub_code}/No${item.no}_${cleanSub}_${Date.now()}.jpg`;

      const { error: upErr } = await supabase.storage
        .from('evidence-photos')
        .upload(storagePath, blob, { contentType: 'image/jpeg', upsert: true });

      if (upErr) throw upErr;

      const { data: pubData } = supabase.storage
        .from('evidence-photos')
        .getPublicUrl(storagePath);

      updateField(item.no, 'evidence_url', pubData.publicUrl);
    } catch (err) {
      alert('Gagal unggah foto bukti: ' + err.message);
    } finally {
      setUploadingNo(null);
    }
  }

  function compressImageToBlob(file, maxW, quality) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = ev => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let w = img.width, h = img.height;
          if (w > maxW) { h = Math.round(h * (maxW / w)); w = maxW; }
          canvas.width = w; canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          canvas.toBlob(b => resolve(b), 'image/jpeg', quality);
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function saveDimensionDraft() {
    setSaving(true);
    try {
      const dimItems = checklist.filter(c => c.dimension === activeDim);
      const rowsToUpsert = dimItems
        .filter(item => answers[item.no]?.yes_no || answers[item.no]?.evidence_url)
        .map(item => {
          const a = answers[item.no];
          return {
            row_key: `${sessionId}_${item.no}`,
            session_id: sessionId,
            hub_name: user.hub_name,
            tahun,
            kuartal,
            no: item.no,
            dimension: item.dimension,
            element: item.element,
            sub_element: item.sub_element,
            yes_no: a.yes_no || '',
            kondisi: a.kondisi || '',
            remarks: a.remarks || '',
            evidence_url: a.evidence_url || '',
            pica_status: a.yes_no === 'No' ? (a.pica_status || 'Open') : '',
            target_date: a.yes_no === 'No' ? (a.target_date || '') : '',
            follow_up_note: a.yes_no === 'No' ? (a.follow_up_note || '') : '',
            updated_at: new Date().toISOString()
          };
        });

      if (rowsToUpsert.length > 0) {
        const { error: upErr } = await supabase
          .from('audit_data')
          .upsert(rowsToUpsert, { onConflict: 'row_key' });
        if (upErr) throw upErr;
      }

      alert(`Draft ${activeDim} berhasil disimpan!`);
      setActiveDim(null);
      window.scrollTo(0, 0);
    } catch (err) {
      alert('Gagal menyimpan draft: ' + err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleFinalSubmit() {
    if (!confirm('Submit Final audit ini? Jawaban akan dikunci dan langsung tampil di Dashboard HO.')) return;
    setSaving(true);
    try {
      const dims = ['Tools', 'Infrastructur', 'Operation', 'People', 'Continuous Improvements'];
      const weights = { Tools: 0.2, Infrastructur: 0.2, Operation: 0.25, People: 0.2, 'Continuous Improvements': 0.15 };
      const dimScores = {};
      let totalScore = 0;
      let totalPica = 0;

      dims.forEach(d => {
        const items = checklist.filter(c => c.dimension === d);
        let yesCount = 0, validCount = 0;
        items.forEach(it => {
          const yn = answers[it.no]?.yes_no;
          if (yn === 'Yes') { yesCount++; validCount++; }
          else if (yn === 'No') { totalPica++; validCount++; }
        });
        const pct = validCount > 0 ? (yesCount / validCount) * 100 : 0;
        dimScores[d] = Number(pct.toFixed(2));
        totalScore += pct * weights[d];
      });

      const finalScore = Number(totalScore.toFixed(2));
      const { error: sumErr } = await supabase
        .from('summary_submit')
        .upsert({
          session_id: sessionId,
          hub_name: user.hub_name,
          tahun,
          kuartal,
          status_audit: 'Submitted',
          tools_score: dimScores['Tools'],
          infrastructur_score: dimScores['Infrastructur'],
          operation_score: dimScores['Operation'],
          people_score: dimScores['People'],
          ci_score: dimScores['Continuous Improvements'],
          total_score: finalScore,
          jumlah_pica: totalPica,
          submitted_at: new Date().toISOString()
        }, { onConflict: 'session_id' });

      if (sumErr) throw sumErr;

      alert(`Submit Final Berhasil! Total Skor: ${finalScore}% | Temuan PICA: ${totalPica}`);
      loadSession();
    } catch (err) {
      alert('Gagal submit final: ' + err.message);
    } finally {
      setSaving(false);
    }
  }

  const openAlerts = Object.values(answers).filter(a => a.yes_no === 'No' && a.pica_status !== 'Fulfilled').length;
  const dims = ['Tools', 'Infrastructur', 'Operation', 'People', 'Continuous Improvements'];
  const allComplete = checklist.length > 0 && checklist.every(c => Boolean(answers[c.no]?.yes_no));

  return (
    <div className="max-w-md mx-auto px-3 pt-3 pb-24">
      <div className="bg-ut-dark text-white rounded-2xl p-4 shadow mb-3">
        <div className="text-[11px] font-bold text-ut-yellow tracking-wider uppercase">Self Audit Lapangan</div>
        <div className="text-lg font-extrabold mt-0.5 mb-3">{user.hub_name}</div>
        <div className="grid grid-cols-2 gap-2">
          <select value={tahun} onChange={e => setTahun(Number(e.target.value))} className="bg-gray-800 text-white text-sm font-semibold rounded-xl px-3 py-2 border border-gray-700">
            <option value={2026}>Tahun 2026</option>
            <option value={2027}>Tahun 2027</option>
          </select>
          <select value={kuartal} onChange={e => setKuartal(e.target.value)} className="bg-gray-800 text-white text-sm font-semibold rounded-xl px-3 py-2 border border-gray-700">
            <option value="Q1">Kuartal Q1</option>
            <option value="Q2">Kuartal Q2</option>
            <option value="Q3">Kuartal Q3</option>
            <option value="Q4">Kuartal Q4</option>
          </select>
        </div>
      </div>

      {openAlerts > 0 && (
        <div className="bg-red-50 border-l-4 border-red-600 rounded-xl p-3 mb-3 flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div className="text-xs text-red-900">
            <span className="font-bold block">Peringatan Pemenuhan Temuan</span>
            Terdapat <b>{openAlerts} temuan (No)</b> yang belum berstatus Fulfilled pada periode ini.
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-sm text-gray-500">Memuat 93 checkpoint audit...</div>
      ) : !activeDim ? (
        <>
          {isSubmitted && (
            <div className="bg-green-50 border border-green-200 text-green-800 rounded-xl p-3 mb-3 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
              Audit periode ini sudah di-Submit Final ke Head Office.
            </div>
          )}

          <div className="space-y-2.5">
            {dims.map(d => {
              const items = checklist.filter(c => c.dimension === d);
              const filled = items.filter(i => answers[i.no]?.yes_no).length;
              const pct = items.length ? Math.round((filled / items.length) * 100) : 0;
              const done = filled === items.length && items.length > 0;
              return (
                <button
                  key={d}
                  onClick={() => {
                    if (isSubmitted) return alert('Audit sudah di-submit. Hubungi HO jika butuh revisi.');
                    setActiveDim(d);
                    setFilterMode('all');
                    window.scrollTo(0, 0);
                  }}
                  className="w-full text-left bg-white rounded-2xl p-4 shadow-sm border border-gray-200 active:scale-[0.99] transition"
                >
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="font-bold text-gray-900 text-base">{d}</div>
                      <div className="text-xs text-gray-500 mt-0.5">{filled} dari {items.length} item terisi</div>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${done ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
                      {pct}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden mt-3">
                    <div className={`h-full transition-all ${done ? 'bg-green-600' : 'bg-ut-yellow'}`} style={{ width: `${pct}%` }} />
                  </div>
                </button>
              );
            })}
          </div>

          {!isSubmitted && (
            <button
              disabled={!allComplete || saving}
              onClick={handleFinalSubmit}
              className={`w-full mt-4 py-3.5 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 shadow ${
                allComplete ? 'bg-green-600 text-white active:bg-green-700' : 'bg-gray-300 text-gray-500 cursor-not-allowed'
              }`}
            >
              <Send className="w-4 h-4" />
              {allComplete ? 'SUBMIT FINAL AUDIT (93/93)' : 'Lengkapi 5 Dimensi untuk Submit'}
            </button>
          )}
        </>
      ) : (
        <div>
          <div className="flex items-center justify-between mb-2">
            <button onClick={() => setActiveDim(null)} className="flex items-center gap-1 text-xs font-bold text-gray-700 bg-white px-3 py-2 rounded-xl border">
              <ChevronLeft className="w-4 h-4" /> Menu Dimensi
            </button>
            <span className="font-extrabold text-sm text-gray-900">{activeDim}</span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 mb-3">
            {[['all', 'Semua'], ['empty', 'Belum Diisi'], ['no', 'Temuan (No)']].map(([key, label]) => (
              <button
                key={key}
                onClick={() => setFilterMode(key)}
                className={`py-2 rounded-xl text-xs font-bold border ${
                  filterMode === key ? 'bg-ut-dark text-ut-yellow border-ut-dark' : 'bg-white text-gray-700 border-gray-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {checklist
              .filter(c => c.dimension === activeDim)
              .filter(c => {
                if (filterMode === 'empty') return !answers[c.no]?.yes_no;
                if (filterMode === 'no') return answers[c.no]?.yes_no === 'No';
                return true;
              })
              .map(item => {
                const a = answers[item.no] || {};
                const isNo = a.yes_no === 'No';
                return (
                  <div key={item.no} className={`bg-white rounded-2xl p-4 shadow-sm border ${isNo ? 'border-l-4 border-l-red-600 border-gray-200' : 'border-gray-200'}`}>
                    <div className="text-[11px] font-bold text-gray-500">{item.element} &bull; {item.sub_element}</div>
                    <p className="text-sm text-gray-900 font-medium mt-1 leading-snug">{item.description}</p>

                    <div className="grid grid-cols-3 gap-2 my-3">
                      {[
                        ['Yes', 'YES', 'bg-green-100 border-green-600 text-green-800'],
                        ['No', 'NO (Temuan)', 'bg-red-100 border-red-600 text-red-800'],
                        ['N/A', 'N/A', 'bg-gray-200 border-gray-600 text-gray-800']
                      ].map(([val, lbl, activeCls]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => updateField(item.no, 'yes_no', val)}
                          className={`py-2.5 px-1 rounded-xl text-xs font-extrabold border transition ${
                            a.yes_no === val ? activeCls : 'bg-white border-gray-300 text-gray-700'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>

                    <select
                      value={a.kondisi || ''}
                      onChange={e => updateField(item.no, 'kondisi', e.target.value)}
                      className="w-full text-xs border border-gray-300 rounded-xl px-3 py-2 mb-2 bg-white"
                    >
                      <option value="">-- Pilih Kondisi --</option>
                      <option value="Good">Good</option>
                      <option value="Need Repair">Need Repair</option>
                      <option value="Poor">Poor</option>
                    </select>

                    <input
                      type="text"
                      placeholder="Catatan / Kebutuhan perbaikan..."
                      value={a.remarks || ''}
                      onChange={e => updateField(item.no, 'remarks', e.target.value)}
                      className="w-full text-xs border border-gray-300 rounded-xl px-3 py-2 mb-2.5"
                    />

                    <div className="flex items-center justify-between">
                      <label className="inline-flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 border border-dashed border-gray-400 px-3 py-2 rounded-xl text-xs font-bold text-gray-800 cursor-pointer">
                        <Camera className="w-4 h-4" />
                        {uploadingNo === item.no ? 'Mengunggah...' : 'Foto Bukti'}
                        <input type="file" accept="image/*" capture="environment" className="hidden" onChange={e => handlePhotoUpload(e, item)} />
                      </label>

                      {a.evidence_url ? (
                        <a href={a.evidence_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 bg-blue-50 px-3 py-1.5 rounded-xl">
                          Lihat Foto <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <span className="text-[11px] text-gray-400">Belum ada foto</span>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>

          <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-3 z-30">
            <div className="max-w-md mx-auto flex gap-2">
              <button onClick={() => setActiveDim(null)} className="w-1/3 py-3 rounded-xl bg-gray-200 text-gray-800 font-bold text-sm">
                Kembali
              </button>
              <button onClick={saveDimensionDraft} disabled={saving} className="w-2/3 py-3 rounded-xl bg-ut-yellow text-ut-dark font-extrabold text-sm flex items-center justify-center gap-2 shadow">
                <Save className="w-4 h-4" /> {saving ? 'Menyimpan...' : 'Simpan Draft'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
