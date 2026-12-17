import { createClient } from '@supabase/supabase-js';
import {
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  APP_URL,
  GAS_EMAIL_WEBHOOK_URL,
  RESEND_API_KEY,
  RESEND_FROM_EMAIL
} from './config.js';

const EMAIL_SETTINGS_SESSION = '__SYSTEM_CONFIG_EMAIL_SETTINGS__';
const EMAIL_LOG_SESSION = '__SYSTEM_EMAIL_LOG__';

const DEFAULT_TEMPLATES = {
  quarterly: {
    subject: '[SELF AUDIT HUB] Pelaksanaan Audit {{HUB_NAME}} - {{KUARTAL}} {{TAHUN}}',
    headerTitle: 'Notifikasi Pelaksanaan Self Audit HUB ({{KUARTAL}} {{TAHUN}})',
    greeting: 'Yth. Tim PIC {{HUB_NAME}},',
    body:
      'Dengan hormat,\n\n' +
      'Memasuki periode {{KUARTAL}} Tahun {{TAHUN}}, kami menginformasikan agar tim operasional {{HUB_NAME}} segera melaksanakan pengisian Digital Self Audit HUB yang mencakup 93 Checkpoint pada 5 Dimensi penilaian (Tools, Infrastructure, Operation, People, dan Continuous Improvement).\n\n' +
      'Mohon memastikan setiap temuan (No) dilengkapi catatan rencana perbaikan serta foto bukti lapangan yang jelas sebelum melakukan Submit Final.',
    buttonText: 'Buka Aplikasi Self Audit HUB',
    footer: 'Hormat kami, Tim Head Office — Logistic & Transportation Distribution PT United Tractors Tbk.'
  },
  pica_reminder: {
    subject: '[PENGINGAT PICA] {{JUMLAH_PICA}} Temuan Open {{HUB_NAME}} ({{KUARTAL}} {{TAHUN}})',
    headerTitle: 'Pengingat Tindak Lanjut Temuan PICA ({{KUARTAL}} {{TAHUN}})',
    greeting: 'Yth. Tim PIC {{HUB_NAME}},',
    body:
      'Dengan hormat,\n\n' +
      'Berdasarkan pemantauan Control Tower Head Office untuk periode {{KUARTAL}} {{TAHUN}}, saat ini masih terdapat {{JUMLAH_PICA}} temuan Self Audit (PICA) di {{HUB_NAME}} yang berstatus belum terpenuhi (Open / On Progress).\n\n' +
      'Mohon segera menindaklanjuti perbaikan sesuai daftar temuan di bawah ini dan memperbarui progres pemenuhannya.',
    buttonText: 'Lihat & Tindak Lanjuti PICA',
    footer: 'Hormat kami, Tim Head Office — Logistic & Transportation Distribution PT United Tractors Tbk.'
  },
  broadcast: {
    subject: '[INFORMASI HO] Update Operasional Self Audit HUB ({{KUARTAL}} {{TAHUN}})',
    headerTitle: 'Informasi Operasional Self Audit HUB',
    greeting: 'Yth. Tim PIC {{HUB_NAME}},',
    body:
      'Dengan hormat,\n\n' +
      'Melalui pesan ini kami menyampaikan pembaruan informasi terkait pelaksanaan operasional dan standar Digital Self Audit HUB periode {{KUARTAL}} {{TAHUN}}.\n\n' +
      'Mohon seluruh PIC HUB memastikan kelengkapan dokumentasi dan koordinasi secara berkala melalui portal aplikasi. Terima kasih atas kerja sama dan komitmennya.',
    buttonText: 'Akses Portal Self Audit HUB',
    footer: 'Hormat kami, Tim Head Office — Logistic & Transportation Distribution PT United Tractors Tbk.'
  }
};

function getCurrentWibPeriod() {
  const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const tahun = nowWib.getUTCFullYear();
  const month = nowWib.getUTCMonth() + 1;
  const kuartal = month <= 3 ? 'Q1' : month <= 6 ? 'Q2' : month <= 9 ? 'Q3' : 'Q4';
  return { tahun, kuartal };
}

function parseEmails(raw) {
  const seen = new Set();
  return String(raw || '')
    .split(/[,;\n]+/)
    .map(e => e.trim())
    .filter(e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
    .filter(e => {
      const k = e.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function applyVars(text, vars) {
  return String(text || '')
    .replace(/\{\{\s*HUB_NAME\s*\}\}/gi, vars.hubName)
    .replace(/\{\{\s*HUB_CODE\s*\}\}/gi, vars.hubCode)
    .replace(/\{\{\s*TAHUN\s*\}\}/gi, String(vars.tahun))
    .replace(/\{\{\s*KUARTAL\s*\}\}/gi, String(vars.kuartal))
    .replace(/\{\{\s*JUMLAH_PICA\s*\}\}/gi, String(vars.jumlahPica ?? 0))
    .replace(/\{\{\s*APP_URL\s*\}\}/gi, vars.appUrl);
}

function formatParagraphsHtml(text) {
  return escapeHtml(text)
    .split(/\n{2,}/)
    .map(p => `<p style="margin:0 0 12px 0;">${p.replace(/\n/g, '<br/>')}</p>`)
    .join('');
}

function buildCorporateEmailHtml({ mode, tpl, vars, findings = [] }) {
  const isPica = mode === 'pica_reminder';
  const headerBg = isPica ? '#7f1d1d' : '#111827';
  const headerTag = isPica
    ? 'PENGINGAT TINDAK LANJUT TEMUAN (PICA)'
    : mode === 'broadcast'
    ? 'INFORMASI HEAD OFFICE • PT UNITED TRACTORS Tbk'
    : 'PT UNITED TRACTORS Tbk • LOGISTIC & TRANSPORTATION DISTRIBUTION';

  const headerTitle = escapeHtml(applyVars(tpl.headerTitle, vars));
  const greeting = escapeHtml(applyVars(tpl.greeting, vars));
  const bodyHtml = formatParagraphsHtml(applyVars(tpl.body, vars));
  const buttonText = escapeHtml(applyVars(tpl.buttonText || 'Buka Aplikasi Self Audit HUB', vars));
  const footer = escapeHtml(applyVars(tpl.footer, vars));

  let extraSection = '';
  if (isPica && findings.length > 0) {
    const rows = findings.slice(0, 15).map((f, idx) => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-size:12px;">${idx + 1}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-size:12px;"><b>${escapeHtml(f.dimension)}</b><br/><span style="color:#64748b;">${escapeHtml(f.sub_element)}</span></td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-size:12px;">${escapeHtml(f.remarks || f.description || '-')}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#b42318;font-weight:bold;">${escapeHtml(f.pica_status || 'Open')}${f.target_date ? '<br/><span style="color:#64748b;font-weight:normal;">Target: ' + escapeHtml(f.target_date) + '</span>' : ''}</td>
      </tr>`).join('');
    extraSection = `
      <table style="width:100%;border-collapse:collapse;margin:16px 0;border:1px solid #e2e8f0;">
        <thead>
          <tr style="background:#f8fafc;">
            <th style="padding:8px;text-align:left;font-size:11px;color:#475569;">#</th>
            <th style="padding:8px;text-align:left;font-size:11px;color:#475569;">Dimensi</th>
            <th style="padding:8px;text-align:left;font-size:11px;color:#475569;">Temuan</th>
            <th style="padding:8px;text-align:left;font-size:11px;color:#475569;">Status</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      ${findings.length > 15 ? `<p style="font-size:12px;color:#64748b;margin:0 0 12px 0;">...dan ${findings.length - 15} temuan lainnya di dalam portal aplikasi.</p>` : ''}`;
  } else if (mode === 'quarterly') {
    extraSection = `
      <div style="background:#f8fafc;border-left:4px solid #004b93;padding:12px 16px;margin:14px 0;border-radius:6px;font-size:13px;">
        <b>Ringkasan Periode Audit:</b><br/>
        &bull; Lokasi: ${escapeHtml(vars.hubName)}<br/>
        &bull; Periode: ${escapeHtml(vars.kuartal)} Tahun ${escapeHtml(vars.tahun)}<br/>
        &bull; Standar: 93 Checkpoint (5 Dimensi Berbobot)
      </div>`;
  }

  return `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:620px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;background:#ffffff;">
    <div style="background:${headerBg};padding:20px 24px;border-bottom:4px solid #ffd200;">
      <div style="color:#ffd200;font-size:11px;font-weight:bold;letter-spacing:0.8px;text-transform:uppercase;">${headerTag}</div>
      <div style="color:#ffffff;font-size:18px;font-weight:bold;margin-top:5px;">${headerTitle}</div>
    </div>
    <div style="padding:24px;color:#0f172a;font-size:14px;line-height:1.65;">
      <p style="margin:0 0 12px 0;font-weight:bold;">${greeting}</p>
      ${bodyHtml}
      ${extraSection}
      <div style="text-align:center;margin:24px 0;">
        <a href="${escapeHtml(vars.appUrl)}" style="display:inline-block;background:#ffd200;color:#111827;font-weight:bold;text-decoration:none;padding:12px 26px;border-radius:8px;font-size:14px;">
          ${buttonText}
        </a>
      </div>
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:18px 0 12px;" />
      <p style="font-size:12px;color:#64748b;margin:0;">${footer}</p>
    </div>
  </div>`;
}

async function sendSingleEmail({ to, subject, html, gasUrl, resendKey, resendFrom }) {
  const effectiveGas = String(gasUrl || '').trim();
  const effectiveResend = String(resendKey || '').trim();

  if (effectiveGas) {
    if (!effectiveGas.startsWith('https://script.google.com/')) {
      throw new Error('URL Webhook Google Apps Script harus diawali https://script.google.com/macros/s/...');
    }
    const resp = await fetch(effectiveGas, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify({ to, subject, html })
    });
    const text = await resp.text();
    if (!resp.ok) {
      throw new Error(`Google Apps Script HTTP ${resp.status}`);
    }
    // Check if Google returned an HTML login/error page instead of JSON
    if (text.trim().startsWith('<')) {
      throw new Error('Google Apps Script mengembalikan halaman HTML (pastikan Deploy Web App diatur "Yang memiliki akses: Siapa saja / Anyone").');
    }
    try {
      const parsed = JSON.parse(text);
      if (parsed && parsed.ok === false) {
        throw new Error(parsed.error || 'Google Apps Script gagal mengirim email.');
      }
    } catch (e) {
      if (e.message && e.message.includes('Google Apps Script')) throw e;
    }
    return { provider: 'Google Apps Script (Gmail)' };
  }

  if (effectiveResend) {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${effectiveResend}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: resendFrom || 'Self Audit HUB UT <onboarding@resend.dev>',
        to: [to],
        subject,
        html
      })
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.message || `Resend HTTP ${resp.status}`);
    return { provider: 'Resend', id: data.id };
  }

  throw new Error('Gateway Email belum dikonfigurasi. Tempel URL Web App Google Apps Script di menu Notifikasi Kuartalan → Pengaturan Gateway Email.');
}

async function writeEmailLog(sb, { tahun, kuartal, hubCode, hubName, recipientEmail, status, errorMessage, mode }) {
  const { error } = await sb.from('email_logs').insert({
    tahun,
    kuartal,
    hub_code: hubCode,
    hub_name: hubName,
    recipient_email: recipientEmail,
    status,
    error_message: errorMessage
  });
  if (!error) return;

  // Fallback simpan log ke audit_data (tahun=0, kuartal='LOG') agar riwayat tetap muncul meski tabel email_logs belum dibuat
  try {
    const uniqueKey = `__LOG_EMAIL__${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await sb.from('audit_data').insert({
      row_key: uniqueKey,
      session_id: EMAIL_LOG_SESSION,
      hub_name: hubName,
      tahun: 0,
      kuartal: 'LOG',
      no: 0,
      dimension: `${tahun} ${kuartal}`,
      element: hubCode,
      sub_element: recipientEmail,
      yes_no: status,
      kondisi: mode,
      remarks: errorMessage || 'Terkirim',
      evidence_url: '',
      pica_status: '',
      target_date: '',
      follow_up_note: '',
      updated_at: new Date().toISOString()
    });
  } catch {}
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const url = String(SUPABASE_URL).trim().replace(/\/+$/, '');
  const anonKey = String(SUPABASE_ANON_KEY).trim();
  if (!url.startsWith('https://') || anonKey.length <= 20 || anonKey.includes('TEMPEL_ANON_KEY')) {
    return res.status(500).json({ error: 'Konfigurasi Supabase di api/config.js belum lengkap.' });
  }

  const body = req.method === 'POST' ? (req.body || {}) : {};
  const def = getCurrentWibPeriod();
  const tahun = Number(body.tahun || req.query?.tahun || def.tahun);
  const kuartal = String(body.kuartal || req.query?.kuartal || def.kuartal);
  const mode = String(body.mode || req.query?.mode || 'quarterly');
  const targetHubCode = body.hub_code || req.query?.hub_code || '';
  const includeSubmitted = Boolean(body.includeSubmitted);
  const resolvedAppUrl = body.appUrl || APP_URL;

  try {
    const sb = createClient(url, anonKey);
    const [hubRes, sumRes, audRes, emailCfgRes, settingsRes] = await Promise.all([
      sb.from('master_hub').select('*').order('hub_code', { ascending: true }),
      sb.from('summary_submit').select('hub_name, status_audit').eq('tahun', tahun).eq('kuartal', kuartal),
      mode === 'pica_reminder'
        ? sb.from('audit_data').select('*').eq('tahun', tahun).eq('kuartal', kuartal).eq('yes_no', 'No')
        : Promise.resolve({ data: [], error: null }),
      sb.from('audit_data').select('sub_element, remarks').eq('session_id', '__SYSTEM_CONFIG_EMAIL__'),
      sb.from('audit_data').select('sub_element, remarks').eq('session_id', EMAIL_SETTINGS_SESSION)
    ]);

    if (hubRes.error) throw hubRes.error;
    if (sumRes.error) throw sumRes.error;
    if (audRes.error) throw audRes.error;

    // 1. Merge email settings & templates saved from Web UI
    const settingsMap = {};
    if (!settingsRes.error && Array.isArray(settingsRes.data)) {
      settingsRes.data.forEach(r => {
        if (r.sub_element) settingsMap[r.sub_element] = r.remarks || '';
      });
    }

    const activeGasUrl = String(body.gasWebhookUrl || settingsMap.gas_webhook_url || GAS_EMAIL_WEBHOOK_URL || '').trim();
    const activeResendKey = String(settingsMap.resend_api_key || RESEND_API_KEY || '').trim();
    const activeResendFrom = String(settingsMap.resend_from_email || RESEND_FROM_EMAIL || '').trim();

    let savedTpl = {};
    const tplKey = `tpl_${mode}`;
    if (settingsMap[tplKey]) {
      try { savedTpl = JSON.parse(settingsMap[tplKey]); } catch {}
    }
    const baseTpl = DEFAULT_TEMPLATES[mode] || DEFAULT_TEMPLATES.quarterly;
    const activeTpl = {
      ...baseTpl,
      ...savedTpl,
      ...(body.customTemplate || {})
    };

    // 2. Merge HUB email addresses
    const emailCfgMap = {};
    if (!emailCfgRes.error && Array.isArray(emailCfgRes.data)) {
      emailCfgRes.data.forEach(row => {
        if (row.sub_element) emailCfgMap[row.sub_element] = row.remarks || '';
      });
    }
    const mergedHubs = (hubRes.data || []).map(h => {
      const colEmail = String(h.pic_email || '').trim();
      return { ...h, pic_email: colEmail || emailCfgMap[h.hub_code] || '' };
    });

    const submittedSet = new Set(
      (sumRes.data || []).filter(s => s.status_audit === 'Submitted').map(s => s.hub_name)
    );

    const openPicaByHub = {};
    (audRes.data || []).forEach(a => {
      if (a.pica_status !== 'Fulfilled') {
        if (!openPicaByHub[a.hub_name]) openPicaByHub[a.hub_name] = [];
        openPicaByHub[a.hub_name].push(a);
      }
    });

    const targets = mergedHubs.filter(h => {
      if (targetHubCode && h.hub_code !== targetHubCode) return false;
      const emails = parseEmails(h.pic_email);
      if (emails.length === 0) return false;
      if (mode === 'pica_reminder') {
        return (openPicaByHub[h.hub_name] || []).length > 0;
      }
      if (mode === 'broadcast') {
        return true;
      }
      if (!includeSubmitted && !targetHubCode && submittedSet.has(h.hub_name)) return false;
      return true;
    });

    if (targets.length === 0) {
      return res.status(200).json({
        ok: true,
        tahun,
        kuartal,
        mode,
        sent: 0,
        failed: 0,
        message: mode === 'pica_reminder'
          ? 'Tidak ada HUB dengan temuan Open dan email PIC valid.'
          : 'Tidak ada HUB tujuan dengan email PIC valid (atau seluruh HUB sudah Submit Final).'
      });
    }

    const results = [];
    let sent = 0;
    let failed = 0;

    for (const h of targets) {
      const emails = parseEmails(h.pic_email);
      const findings = openPicaByHub[h.hub_name] || [];
      const vars = {
        hubName: h.hub_name,
        hubCode: h.hub_code,
        tahun,
        kuartal,
        jumlahPica: findings.length,
        appUrl: resolvedAppUrl
      };
      const subject = applyVars(activeTpl.subject, vars);
      const html = buildCorporateEmailHtml({ mode, tpl: activeTpl, vars, findings });

      for (const emailAddr of emails) {
        let status = 'Sent';
        let errMsg = '';
        try {
          await sendSingleEmail({
            to: emailAddr,
            subject,
            html,
            gasUrl: activeGasUrl,
            resendKey: activeResendKey,
            resendFrom: activeResendFrom
          });
          sent++;
        } catch (err) {
          status = 'Failed';
          errMsg = err.message || 'Gagal mengirim email.';
          failed++;
        }

        results.push({ hub_code: h.hub_code, hub_name: h.hub_name, email: emailAddr, status, error: errMsg });
        await writeEmailLog(sb, {
          tahun,
          kuartal,
          hubCode: h.hub_code,
          hubName: h.hub_name,
          recipientEmail: emailAddr,
          status,
          errorMessage: errMsg,
          mode
        });
      }
    }

    return res.status(200).json({
      ok: true,
      tahun,
      kuartal,
      mode,
      sent,
      failed,
      providerConfigured: Boolean(activeGasUrl || activeResendKey),
      results
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Gagal menjalankan notifikasi email.' });
  }
}
