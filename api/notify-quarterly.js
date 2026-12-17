import { createClient } from '@supabase/supabase-js';
import {
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  APP_URL,
  GAS_EMAIL_WEBHOOK_URL,
  RESEND_API_KEY,
  RESEND_FROM_EMAIL
} from './config.js';

function getCurrentWibPeriod() {
  const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const tahun = nowWib.getUTCFullYear();
  const month = nowWib.getUTCMonth() + 1;
  const kuartal = month <= 3 ? 'Q1' : month <= 6 ? 'Q2' : month <= 9 ? 'Q3' : 'Q4';
  return { tahun, kuartal };
}

function parseEmails(raw) {
  return String(raw || '')
    .split(/[,;\n]+/)
    .map(e => e.trim())
    .filter(e => e.includes('@') && e.includes('.'));
}

function buildQuarterlyHtml({ hubName, tahun, kuartal, appUrl }) {
  return `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;background:#ffffff;">
    <div style="background:#111827;padding:18px 24px;border-bottom:4px solid #ffd200;">
      <div style="color:#ffd200;font-size:11px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;">PT UNITED TRACTORS Tbk</div>
      <div style="color:#ffffff;font-size:18px;font-weight:bold;margin-top:4px;">Notifikasi Pelaksanaan Self Audit HUB (${tahun} ${kuartal})</div>
    </div>
    <div style="padding:24px;color:#0f172a;font-size:14px;line-height:1.6;">
      <p style="margin-top:0;">Halo Tim PIC <b>${hubName}</b>,</p>
      <p>Memasuki periode <b>${kuartal} Tahun ${tahun}</b>, dimohon segera melaksanakan pengisian <b>Digital Self Audit HUB</b> (93 Checkpoint pada 5 Dimensi) lengkap dengan foto bukti lapangan.</p>
      <div style="background:#f8fafc;border-left:4px solid #004b93;padding:12px 16px;margin:16px 0;border-radius:6px;font-size:13px;">
        <b>Ringkasan Pelaksanaan:</b><br/>
        &bull; Lokasi: ${hubName}<br/>
        &bull; Periode: ${tahun} ${kuartal}<br/>
        &bull; Wajib melampirkan catatan perbaikan &amp; foto bukti untuk setiap temuan (No).
      </div>
      <div style="text-align:center;margin:24px 0;">
        <a href="${appUrl}" style="display:inline-block;background:#ffd200;color:#111827;font-weight:bold;text-decoration:none;padding:12px 24px;border-radius:8px;font-size:14px;">
          Buka Aplikasi Self Audit HUB
        </a>
      </div>
      <p style="font-size:12px;color:#64748b;margin-bottom:0;">Email otomatis dari Control Tower Logistic &amp; Transportation Distribution PT UNITED TRACTORS Tbk.</p>
    </div>
  </div>`;
}

function buildPicaReminderHtml({ hubName, tahun, kuartal, appUrl, findings }) {
  const rows = findings.slice(0, 15).map((f, idx) => `
    <tr>
      <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-size:12px;">${idx + 1}</td>
      <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-size:12px;"><b>${f.dimension}</b><br/><span style="color:#64748b;">${f.sub_element}</span></td>
      <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-size:12px;">${f.remarks || f.description || '-'}</td>
      <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#b42318;font-weight:bold;">${f.pica_status || 'Open'}${f.target_date ? '<br/><span style="color:#64748b;font-weight:normal;">Target: ' + f.target_date + '</span>' : ''}</td>
    </tr>`).join('');

  return `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;background:#ffffff;">
    <div style="background:#7f1d1d;padding:18px 24px;border-bottom:4px solid #ffd200;">
      <div style="color:#ffd200;font-size:11px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;">PENGINGAT TINDAK LANJUT TEMUAN (PICA)</div>
      <div style="color:#ffffff;font-size:18px;font-weight:bold;margin-top:4px;">${hubName} &mdash; Periode ${tahun} ${kuartal}</div>
    </div>
    <div style="padding:24px;color:#0f172a;font-size:14px;line-height:1.6;">
      <p style="margin-top:0;">Halo Tim PIC <b>${hubName}</b>,</p>
      <p>Saat ini masih terdapat <b>${findings.length} temuan Self Audit (PICA)</b> yang belum berstatus <b>Fulfilled</b>. Mohon segera menindaklanjuti perbaikan berikut:</p>
      <table style="width:100%;border-collapse:collapse;margin:14px 0;border:1px solid #e2e8f0;">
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
      ${findings.length > 15 ? `<p style="font-size:12px;color:#64748b;">...dan ${findings.length - 15} temuan lainnya di dalam sistem.</p>` : ''}
      <div style="text-align:center;margin:22px 0;">
        <a href="${appUrl}" style="display:inline-block;background:#ffd200;color:#111827;font-weight:bold;text-decoration:none;padding:12px 24px;border-radius:8px;font-size:14px;">
          Buka Aplikasi Self Audit HUB
        </a>
      </div>
      <p style="font-size:12px;color:#64748b;margin-bottom:0;">Dikirim melalui Control Tower Logistic &amp; Transportation Distribution PT UNITED TRACTORS Tbk.</p>
    </div>
  </div>`;
}

async function sendSingleEmail({ to, subject, html }) {
  if (GAS_EMAIL_WEBHOOK_URL) {
    const resp = await fetch(GAS_EMAIL_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, subject, html })
    });
    if (!resp.ok) throw new Error(`GAS Webhook HTTP ${resp.status}`);
    return { provider: 'GAS' };
  }
  if (RESEND_API_KEY) {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ from: RESEND_FROM_EMAIL, to: [to], subject, html })
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.message || `Resend HTTP ${resp.status}`);
    return { provider: 'Resend', id: data.id };
  }
  throw new Error('Belum ada provider email (isi GAS_EMAIL_WEBHOOK_URL atau RESEND_API_KEY di api/config.js).');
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
    const [hubRes, sumRes, audRes, emailCfgRes] = await Promise.all([
      sb.from('master_hub').select('*').order('hub_code', { ascending: true }),
      sb.from('summary_submit').select('hub_name, status_audit').eq('tahun', tahun).eq('kuartal', kuartal),
      mode === 'pica_reminder'
        ? sb.from('audit_data').select('*').eq('tahun', tahun).eq('kuartal', kuartal).eq('yes_no', 'No')
        : Promise.resolve({ data: [], error: null }),
      sb.from('audit_data').select('sub_element, remarks').eq('session_id', '__SYSTEM_CONFIG_EMAIL__')
    ]);

    if (hubRes.error) throw hubRes.error;
    if (sumRes.error) throw sumRes.error;
    if (audRes.error) throw audRes.error;

    const emailCfgMap = {};
    if (!emailCfgRes.error && Array.isArray(emailCfgRes.data)) {
      emailCfgRes.data.forEach(row => {
        if (row.sub_element) emailCfgMap[row.sub_element] = row.remarks || '';
      });
    }
    const mergedHubs = (hubRes.data || []).map(h => {
      const colEmail = String(h.pic_email || '').trim();
      return {
        ...h,
        pic_email: colEmail || emailCfgMap[h.hub_code] || ''
      };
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
      const subject = mode === 'pica_reminder'
        ? `[PENGINGAT PICA] ${findings.length} Temuan Open ${h.hub_name} (${tahun} ${kuartal})`
        : `[PENGINGAT AUDIT] Self Audit ${h.hub_name} - Periode ${tahun} ${kuartal}`;
      const html = mode === 'pica_reminder'
        ? buildPicaReminderHtml({ hubName: h.hub_name, tahun, kuartal, appUrl: resolvedAppUrl, findings })
        : buildQuarterlyHtml({ hubName: h.hub_name, tahun, kuartal, appUrl: resolvedAppUrl });

      for (const emailAddr of emails) {
        let status = 'Sent';
        let errMsg = '';
        try {
          await sendSingleEmail({ to: emailAddr, subject, html });
          sent++;
        } catch (err) {
          status = 'Failed';
          errMsg = err.message || 'Unknown error';
          failed++;
        }
        results.push({ hub_code: h.hub_code, hub_name: h.hub_name, email: emailAddr, status, error: errMsg });
        try {
          await sb.from('email_logs').insert({
            tahun,
            kuartal,
            hub_code: h.hub_code,
            hub_name: h.hub_name,
            recipient_email: emailAddr,
            status,
            error_message: errMsg
          });
        } catch {}
      }
    }

    return res.status(200).json({ ok: true, tahun, kuartal, mode, sent, failed, results });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Gagal menjalankan notifikasi email.' });
  }
}
