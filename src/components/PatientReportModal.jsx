import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Download,
  FileText,
  Paperclip,
  Pill,
  Printer,
  Receipt,
  ScanLine,
  User,
  X,
} from 'lucide-react';
import { fetchPatientAccount } from '../api/client';
import { syncSavedPrescriptionsFromServer } from '../utils/savedPrescriptions';

const getTagVal = (tags, prefix) => {
  if (!Array.isArray(tags)) return '';
  const hit = tags.find((t) => String(t || '').startsWith(prefix));
  return hit ? String(hit).slice(prefix.length).trim() : '';
};

const parseVitals = (tags) => {
  const extraRaw = getTagVal(tags, 'vitals_extra:');
  const extra = {};
  if (extraRaw) {
    extraRaw.split('|').forEach((pair) => {
      const idx = pair.indexOf('=');
      if (idx > 0) extra[pair.slice(0, idx)] = pair.slice(idx + 1);
    });
  }
  const items = [
    ['Weight', getTagVal(tags, 'weight:'), 'kg'],
    ['Head Circumference', getTagVal(tags, 'head_circumference:'), 'cm'],
    ['Height', extra.height, 'cm'],
    ['Temperature', extra.temp, '°F'],
    ['Pulse', extra.pulse, 'bpm'],
    ['SpO2', extra.spo2, '%'],
    ['Blood Pressure', extra.bp, 'mmHg'],
  ]
    .filter(([, val]) => String(val || '').trim())
    .map(([label, val, unit]) => {
      const s = String(val).trim();
      const withUnit = new RegExp(`\\b${unit}\\b`, 'i').test(s) ? s : `${s} ${unit}`;
      return { label, value: withUnit };
    });
  return items;
};

const formatCurrency = (val) =>
  `₹${Number(val || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const formatTime24To12 = (timeStr) => {
  const raw = String(timeStr || '').trim();
  const m = raw.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return '';
  let h = Number(m[1]);
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${String(h).padStart(2, '0')}:${m[2]} ${suffix}`;
};

const escapeHtml = (val) =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export default function PatientReportModal({
  patient,
  clinic,
  permissions = {},
  onClose,
}) {
  const canShowBilling = Boolean(permissions?.report_show_billing);
  const canShowRx = Boolean(permissions?.report_show_prescriptions);
  const canShowTests = Boolean(permissions?.report_show_test_results);
  const canShowAttachments = Boolean(permissions?.report_show_attachments);

  const [account, setAccount] = useState(null);
  const [rxList, setRxList] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const load = async () => {
      try {
        const acc = await fetchPatientAccount(patient.id);
        if (active) setAccount(acc);
      } catch {
        // fallback to passed patient object
      }
      if (canShowRx) {
        try {
          const allRx = await syncSavedPrescriptionsFromServer(clinic?.id || null);
          if (active) {
            const pid = String(patient.id || '');
            const uhid = String(patient.patient_code || '').trim().toLowerCase();
            const matched = (Array.isArray(allRx) ? allRx : []).filter((r) => {
              if (pid && r?.patient_id && String(r.patient_id) === pid) return true;
              if (uhid && r?.patient_uhid && String(r.patient_uhid).trim().toLowerCase() === uhid) return true;
              return false;
            });
            setRxList(matched);
          }
        } catch {
          if (active) setRxList([]);
        }
      }
      if (active) setLoading(false);
    };
    load();
    return () => {
      active = false;
    };
  }, [patient.id, patient.patient_code, clinic?.id, canShowRx]);

  const pat = account?.patient || patient;
  const tags = pat?.tags || patient?.tags || [];
  const fullName = `${pat?.salutation ? `${pat.salutation} ` : ''}${pat?.full_name || ''}`.trim();
  const hpId = getTagVal(tags, 'healthplix_id:');
  const refDoc = getTagVal(tags, 'referred_doc:');
  const fromCenter = getTagVal(tags, 'from_center:');
  const visitNo = getTagVal(tags, 'visit_no:') || (pat?.total_visits ? String(pat.total_visits) : '');
  const vitals = useMemo(() => parseVitals(tags), [tags]);
  const bills = Array.isArray(account?.bills) ? account.bills : [];
  const summary = account?.summary || account?.billing_summary || {
    total_billed: patient?.total_billed || 0,
    total_paid: patient?.total_paid || 0,
    total_due: patient?.total_due || 0,
  };
  const docs = Array.isArray(pat?.documents) ? pat.documents : [];
  const testResults = docs.filter((d) => String(d?.category || '').toLowerCase() === 'test result');
  const attachments = docs.filter((d) =>
    ['attachment', 'smart scan report'].includes(String(d?.category || '').toLowerCase())
  );
  const latestAppt = patient?.latest_appointment || null;

  const buildReportHtml = (autoPrint = false) => {
    const todayStr = new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const vitalsHtml = vitals.length
      ? `
        <div class="section">
          <div class="sec-title">Vitals</div>
          <div class="vitals-grid">
            ${vitals.map((v) => `<div class="v-item"><span class="v-lbl">${escapeHtml(v.label)}</span><span class="v-val">${escapeHtml(v.value)}</span></div>`).join('')}
          </div>
        </div>`
      : '';

    const billingHtml = canShowBilling
      ? `
        <div class="section">
          <div class="sec-title">Billing Summary &amp; Invoices (${bills.length})</div>
          <div class="sum-row">
            <div>Billed: <strong>${escapeHtml(formatCurrency(summary.total_billed))}</strong></div>
            <div>Paid: <strong style="color:#047857;">${escapeHtml(formatCurrency(summary.total_paid))}</strong></div>
            <div>Due: <strong style="color:${Number(summary.total_due || 0) > 0 ? '#b45309' : '#047857'};">${escapeHtml(formatCurrency(summary.total_due))}</strong></div>
          </div>
          ${
            bills.length
              ? `<table><thead><tr><th>Bill No</th><th>Date</th><th>Service</th><th class="r">Net</th><th class="r">Paid</th><th class="r">Due</th></tr></thead><tbody>
                ${bills
                  .map((b) => {
                    const due = Math.max(0, Number(b.net_amount || 0) - Number(b.paid_amount || 0));
                    return `<tr><td>${escapeHtml(b.bill_number || '-')}</td><td>${escapeHtml(b.bill_date || '-')}</td><td>${escapeHtml(b.service_name || '-')}</td><td class="r">${escapeHtml(formatCurrency(b.net_amount))}</td><td class="r">${escapeHtml(formatCurrency(b.paid_amount))}</td><td class="r">${escapeHtml(formatCurrency(due))}</td></tr>`;
                  })
                  .join('')}
              </tbody></table>`
              : '<div class="muted">No invoices recorded.</div>'
          }
        </div>`
      : '';

    const rxHtml = canShowRx
      ? `
        <div class="section">
          <div class="sec-title">Prescriptions (${rxList.length})</div>
          ${
            rxList.length
              ? rxList
                  .map((r) => {
                    const meds = (r.prescriptions || [])
                      .filter((m) => String(m?.medicine || '').trim())
                      .map((m) => `${m.medicine} (${[m.dosage, m.frequency, m.duration].filter(Boolean).join(' ')})`)
                      .join(', ');
                    return `<div class="rx-card"><div><strong>${escapeHtml(r.saved_at || '-')}</strong>${r.doctor_name ? ` • ${escapeHtml(r.doctor_name)}` : ''}</div>${(r.diagnosis || []).length ? `<div><em>Diagnosis:</em> ${escapeHtml(r.diagnosis.join(', '))}</div>` : ''}${meds ? `<div><em>Medicines:</em> ${escapeHtml(meds)}</div>` : ''}${r.advice ? `<div><em>Advice:</em> ${escapeHtml(r.advice)}</div>` : ''}</div>`;
                  })
                  .join('')
              : '<div class="muted">No prescriptions recorded.</div>'
          }
        </div>`
      : '';

    const testsHtml = canShowTests
      ? `
        <div class="section">
          <div class="sec-title">Test Results (${testResults.length})</div>
          ${
            testResults.length
              ? `<table><thead><tr><th>Test</th><th>Date</th><th>Result &amp; Notes</th></tr></thead><tbody>
                ${testResults.map((t) => `<tr><td><strong>${escapeHtml(t.name || t.file_name)}</strong></td><td>${escapeHtml(t.uploaded_at || '-')}</td><td>${escapeHtml(t.notes || '-')}</td></tr>`).join('')}
              </tbody></table>`
              : '<div class="muted">No test results recorded.</div>'
          }
        </div>`
      : '';

    const attachHtml = canShowAttachments
      ? `
        <div class="section">
          <div class="sec-title">Attachments &amp; Scan Reports (${attachments.length})</div>
          ${
            attachments.length
              ? `<table><thead><tr><th>Title</th><th>Category</th><th>Date</th><th>Notes</th></tr></thead><tbody>
                ${attachments.map((d) => `<tr><td><strong>${escapeHtml(d.name || d.file_name)}</strong></td><td>${escapeHtml(d.category || '-')}</td><td>${escapeHtml(d.uploaded_at || '-')}</td><td>${escapeHtml(d.notes || '-')}</td></tr>`).join('')}
              </tbody></table>`
              : '<div class="muted">No attachments or scan reports uploaded.</div>'
          }
        </div>`
      : '';

    return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Patient Report - ${escapeHtml(fullName)} (${escapeHtml(pat?.patient_code || '')})</title>
    <style>
      body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; padding: 26px; background: #fff; }
      .banner { background: linear-gradient(90deg, #1f2d52, #0f4c5c); color: #fff; padding: 14px 18px; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
      .clinic { font-size: 17px; font-weight: 800; }
      .sub { font-size: 11px; opacity: 0.85; margin-top: 2px; }
      .meta-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px 14px; margin-top: 14px; padding: 12px 14px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 9px; font-size: 12px; }
      .m-lbl { font-size: 10.5px; color: #64748b; font-weight: 700; text-transform: uppercase; }
      .m-val { font-weight: 700; color: #0f172a; margin-top: 1px; }
      .section { margin-top: 16px; }
      .sec-title { font-size: 13px; font-weight: 800; color: #1f2d52; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 4px; margin-bottom: 8px; }
      .vitals-grid { display: flex; flex-wrap: wrap; gap: 8px; }
      .v-item { border: 1px solid #cbd5e1; background: #f8fafc; border-radius: 7px; padding: 5px 10px; font-size: 11.5px; }
      .v-lbl { color: #64748b; font-weight: 600; margin-right: 5px; }
      .v-val { color: #0f172a; font-weight: 800; }
      .sum-row { display: flex; gap: 18px; font-size: 12.5px; margin-bottom: 8px; }
      table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
      th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
      th { background: #f1f5f9; font-size: 10.5px; text-transform: uppercase; }
      .r { text-align: right; white-space: nowrap; }
      .rx-card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 10px; margin-bottom: 6px; font-size: 11.5px; line-height: 1.45; }
      .muted { font-size: 11.5px; color: #64748b; font-style: italic; }
      .foot { margin-top: 26px; padding-top: 10px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; font-size: 11px; color: #64748b; }
      @media print { body { padding: 14px; } }
    </style>
  </head>
  <body>
    <div class="banner">
      <div>
        <div class="clinic">${escapeHtml(clinic?.name || 'KindleCare Clinic')}</div>
        <div class="sub">${escapeHtml(clinic?.address || '')}</div>
      </div>
      <div style="text-align:right;font-size:11.5px;">
        <div style="font-size:13px;font-weight:800;color:#6ee7b7;">PATIENT REPORT</div>
        Date: ${escapeHtml(todayStr)}
      </div>
    </div>

    <div class="meta-grid">
      <div><div class="m-lbl">Patient Name</div><div class="m-val">${escapeHtml(fullName)}</div></div>
      <div><div class="m-lbl">UHID</div><div class="m-val">${escapeHtml(pat?.patient_code || '-')}</div></div>
      <div><div class="m-lbl">HealthPlix ID</div><div class="m-val">${escapeHtml(hpId || '--')}</div></div>
      <div><div class="m-lbl">Age / Gender</div><div class="m-val">${escapeHtml(`${pat?.age ?? ''} ${pat?.age_unit || 'Years'} • ${pat?.gender || '-'}`)}</div></div>
      <div><div class="m-lbl">Phone</div><div class="m-val">${escapeHtml(pat?.phone || '-')}</div></div>
      <div><div class="m-lbl">Visit No.</div><div class="m-val">${escapeHtml(visitNo || '-')}</div></div>
      ${refDoc ? `<div><div class="m-lbl">Referred Doctor</div><div class="m-val">${escapeHtml(refDoc)}</div></div>` : ''}
      ${fromCenter ? `<div><div class="m-lbl">Source Center</div><div class="m-val">${escapeHtml(fromCenter)}</div></div>` : ''}
      ${pat?.address || pat?.city ? `<div style="grid-column: span 2;"><div class="m-lbl">Address</div><div class="m-val">${escapeHtml([pat?.address, pat?.city, pat?.pin_code].filter(Boolean).join(', '))}</div></div>` : ''}
      ${latestAppt ? `<div style="grid-column: 1 / -1;"><div class="m-lbl">Latest Visit</div><div class="m-val">${escapeHtml([latestAppt.category_label, latestAppt.doctor_name, latestAppt.scheduled_date, formatTime24To12(latestAppt.scheduled_time)].filter(Boolean).join(' • '))}</div></div>` : ''}
    </div>

    ${vitalsHtml}
    ${billingHtml}
    ${rxHtml}
    ${testsHtml}
    ${attachHtml}

    <div class="foot">
      <div>Generated by KindleCare EMR</div>
      <div>Confidential Medical Summary</div>
    </div>
    ${autoPrint ? '<script>window.onload = function() { window.print(); };</script>' : ''}
  </body>
</html>`;
  };

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=880,height=840');
    if (!win) return;
    win.document.write(buildReportHtml(true));
    win.document.close();
  };

  const handleDownload = () => {
    const html = buildReportHtml(false);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${pat?.patient_code || 'Patient'}_Report.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  const infoField = (label, value, span = 1) => (
    <div style={{ gridColumn: span > 1 ? `span ${span}` : undefined }}>
      <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>{label}</div>
      <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', marginTop: '2px', wordBreak: 'break-word' }}>
        {value || '--'}
      </div>
    </div>
  );

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '12px',
        zIndex: 92,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '820px',
          maxHeight: '90vh',
          background: '#ffffff',
          borderRadius: '14px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.34)',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '13px 16px',
            background: 'linear-gradient(90deg, #1f2d52, #0f4c5c)',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexWrap: 'wrap',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
            <User size={18} color="#6ee7b7" />
            <div>
              <div style={{ fontSize: '15.5px', fontWeight: 800 }}>
                Patient Report — {fullName}
              </div>
              <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.8)' }}>
                {pat?.patient_code}{hpId ? ` • HP: ${hpId}` : ''}{clinic?.name ? ` • ${clinic.name}` : ''}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              onClick={handlePrint}
              style={{
                height: '32px',
                padding: '0 12px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.3)',
                background: 'rgba(255,255,255,0.14)',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                cursor: 'pointer',
              }}
            >
              <Printer size={14} />
              Print
            </button>
            <button
              type="button"
              onClick={handleDownload}
              style={{
                height: '32px',
                padding: '0 12px',
                borderRadius: '8px',
                border: 'none',
                background: '#10b981',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                cursor: 'pointer',
              }}
            >
              <Download size={14} />
              Download
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                border: 'none',
                background: 'rgba(255,255,255,0.16)',
                color: '#ffffff',
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div style={{ padding: '16px', overflowY: 'auto', display: 'grid', gap: '14px' }}>
          {/* Default Minimum Important Report Info */}
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #cbd5e1',
              borderRadius: '11px',
              padding: '13px 14px',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              gap: '10px 14px',
            }}
          >
            {infoField('Patient Name', fullName)}
            {infoField('UHID', pat?.patient_code)}
            {infoField('HealthPlix ID', hpId || '--')}
            {infoField('Age / Gender', `${pat?.age ?? ''} ${pat?.age_unit || 'Years'} • ${pat?.gender || '-'}`)}
            {infoField('Phone', pat?.phone)}
            {infoField('Visit No.', visitNo || '--')}
            {refDoc && infoField('Referred Doctor', refDoc)}
            {fromCenter && infoField('Source Center', fromCenter)}
            {(pat?.address || pat?.city || pat?.pin_code) &&
              infoField('Address', [pat?.address, pat?.city, pat?.pin_code].filter(Boolean).join(', '), 2)}
            {latestAppt &&
              infoField(
                'Latest Visit',
                [
                  latestAppt.category_label,
                  latestAppt.doctor_name,
                  latestAppt.scheduled_date,
                  formatTime24To12(latestAppt.scheduled_time),
                ]
                  .filter(Boolean)
                  .join(' • '),
                2
              )}
          </div>

          {/* Vitals */}
          {vitals.length > 0 && (
            <div style={{ display: 'grid', gap: '7px' }}>
              <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f4c5c', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Activity size={15} />
                Vitals
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
                {vitals.map((v) => (
                  <span
                    key={v.label}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      fontSize: '12px',
                      color: '#334155',
                    }}
                  >
                    <strong>{v.label}:</strong> {v.value}
                  </span>
                ))}
              </div>
            </div>
          )}

          {loading && (
            <div style={{ fontSize: '12.5px', color: '#64748b', textAlign: 'center', padding: '8px' }}>
              Loading latest report details...
            </div>
          )}

          {/* Optional Admin-Permission Sections */}
          {canShowBilling && (
            <div style={{ display: 'grid', gap: '7px' }}>
              <div style={{ fontSize: '13px', fontWeight: 800, color: '#1f2d52', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Receipt size={15} />
                Billing Summary &amp; Invoices ({bills.length})
              </div>
              <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '12.5px', background: '#f8fafc', padding: '8px 12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <span>Billed: <strong>{formatCurrency(summary.total_billed)}</strong></span>
                <span>Paid: <strong style={{ color: '#059669' }}>{formatCurrency(summary.total_paid)}</strong></span>
                <span>Due: <strong style={{ color: Number(summary.total_due || 0) > 0 ? '#b45309' : '#059669' }}>{formatCurrency(summary.total_due)}</strong></span>
              </div>
              {bills.length > 0 ? (
                <div style={{ border: '1px solid #e2e8f0', borderRadius: '9px', overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                    <thead>
                      <tr style={{ background: '#f1f5f9', textAlign: 'left' }}>
                        <th style={{ padding: '7px 10px' }}>Bill No</th>
                        <th style={{ padding: '7px 10px' }}>Date</th>
                        <th style={{ padding: '7px 10px' }}>Service</th>
                        <th style={{ padding: '7px 10px', textAlign: 'right' }}>Net</th>
                        <th style={{ padding: '7px 10px', textAlign: 'right' }}>Paid</th>
                        <th style={{ padding: '7px 10px', textAlign: 'right' }}>Due</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bills.map((b) => {
                        const due = Math.max(0, Number(b.net_amount || 0) - Number(b.paid_amount || 0));
                        return (
                          <tr key={b.id} style={{ borderTop: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '7px 10px', whiteSpace: 'nowrap' }}>{b.bill_number || '-'}</td>
                            <td style={{ padding: '7px 10px', whiteSpace: 'nowrap' }}>{b.bill_date || '-'}</td>
                            <td style={{ padding: '7px 10px', fontWeight: 600 }}>{b.service_name}</td>
                            <td style={{ padding: '7px 10px', textAlign: 'right' }}>{formatCurrency(b.net_amount)}</td>
                            <td style={{ padding: '7px 10px', textAlign: 'right', color: '#059669', fontWeight: 600 }}>{formatCurrency(b.paid_amount)}</td>
                            <td style={{ padding: '7px 10px', textAlign: 'right', color: due > 0 ? '#b45309' : '#059669', fontWeight: 600 }}>{formatCurrency(due)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div style={{ fontSize: '12px', color: '#64748b' }}>No invoices recorded.</div>
              )}
            </div>
          )}

          {canShowRx && (
            <div style={{ display: 'grid', gap: '7px' }}>
              <div style={{ fontSize: '13px', fontWeight: 800, color: '#6d28d9', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Pill size={15} />
                Prescriptions ({rxList.length})
              </div>
              {rxList.length === 0 ? (
                <div style={{ fontSize: '12px', color: '#64748b' }}>No prescriptions recorded.</div>
              ) : (
                rxList.map((r, i) => (
                  <div key={r.id || i} style={{ border: '1px solid #e2e8f0', borderRadius: '9px', padding: '9px 12px', fontSize: '12px', display: 'grid', gap: '3px' }}>
                    <div style={{ fontWeight: 700, color: '#0f172a' }}>
                      {r.saved_at || '--'}{r.doctor_name ? ` • ${r.doctor_name}` : ''}
                    </div>
                    {(r.diagnosis || []).length > 0 && <div><strong>Diagnosis:</strong> {r.diagnosis.join(', ')}</div>}
                    {(r.prescriptions || []).length > 0 && (
                      <div>
                        <strong>Medicines:</strong>{' '}
                        {r.prescriptions
                          .filter((m) => String(m?.medicine || '').trim())
                          .map((m) => `${m.medicine} (${[m.dosage, m.frequency, m.duration].filter(Boolean).join(' ')})`)
                          .join(', ')}
                      </div>
                    )}
                    {r.advice && <div><strong>Advice:</strong> {r.advice}</div>}
                  </div>
                ))
              )}
            </div>
          )}

          {canShowTests && (
            <div style={{ display: 'grid', gap: '7px' }}>
              <div style={{ fontSize: '13px', fontWeight: 800, color: '#0369a1', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <FileText size={15} />
                Test Results ({testResults.length})
              </div>
              {testResults.length === 0 ? (
                <div style={{ fontSize: '12px', color: '#64748b' }}>No test results recorded.</div>
              ) : (
                testResults.map((t) => (
                  <div key={t.id} style={{ border: '1px solid #e2e8f0', borderRadius: '9px', padding: '8px 12px', fontSize: '12px' }}>
                    <strong>{t.name || t.file_name}</strong>{' '}
                    <span style={{ color: '#64748b' }}>({t.uploaded_at || '-'})</span>
                    {t.notes && <div style={{ color: '#475569', marginTop: '2px' }}>{t.notes}</div>}
                  </div>
                ))
              )}
            </div>
          )}

          {canShowAttachments && (
            <div style={{ display: 'grid', gap: '7px' }}>
              <div style={{ fontSize: '13px', fontWeight: 800, color: '#047857', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                {attachments.some((a) => String(a.category || '').toLowerCase().includes('scan')) ? <ScanLine size={15} /> : <Paperclip size={15} />}
                Attachments &amp; Scan Reports ({attachments.length})
              </div>
              {attachments.length === 0 ? (
                <div style={{ fontSize: '12px', color: '#64748b' }}>No attachments or scan reports uploaded.</div>
              ) : (
                attachments.map((d) => (
                  <div key={d.id} style={{ border: '1px solid #e2e8f0', borderRadius: '9px', padding: '8px 12px', fontSize: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <div>
                      <strong>{d.name || d.file_name}</strong>{' '}
                      <span style={{ color: '#64748b' }}>• {d.category} • {d.uploaded_at || '-'}</span>
                      {d.notes && <div style={{ color: '#475569', marginTop: '2px' }}>{d.notes}</div>}
                    </div>
                    {d.data_url && (
                      <a href={d.data_url} target="_blank" rel="noreferrer" style={{ fontSize: '11.5px', fontWeight: 700, color: '#0369a1', textDecoration: 'none' }}>
                        Open File
                      </a>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {!canShowBilling && !canShowRx && !canShowTests && !canShowAttachments && (
            <div style={{ fontSize: '11.5px', color: '#64748b', textAlign: 'center', paddingTop: '2px' }}>
              Showing essential patient report summary. Additional sections (Billing, Prescriptions, Tests, Attachments) can be enabled by Admin permissions.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
