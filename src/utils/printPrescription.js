// Official Utage Child Development Centre A4 Prescription Print Helper
// Default mode ('official') reproduces docs/prescription.pdf exactly:
//   - Official extracted Utage header banner (logo + center + Dr Prashant R Utage)
//   - Shaded patient meta box (UHID, Date, Ref. by, Address)
//   - Complaints, Diagnosis, classic Rx symbol
//   - 3-column Medicine / Dose / Freq.-Duration table with italic Timing sub-line
//   - Advice, Next Visit (with weekday), right-aligned doctor signature
// Secondary mode ('full') renders the full A4 multi-branch letterhead footer.

import rxHeaderImg from '../assets/utage_rx_header.png';
import rxSymbolImg from '../assets/utage_rx_symbol.png';
import rxSignatureImg from '../assets/utage_rx_signature.png';

const PREFS_KEY = 'uh_rx_print_prefs_v2';

function readPrintPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function toAbsoluteUrl(assetUrl) {
  if (!assetUrl) return '';
  if (/^(data:|https?:)/i.test(assetUrl)) return assetUrl;
  try {
    return new URL(assetUrl, window.location.href).href;
  } catch {
    return assetUrl;
  }
}

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatShortAgeGender(patient, entry) {
  const ageVal = patient?.age ?? entry?.patient_age ?? '';
  const unitRaw = String(patient?.age_unit || 'y').toLowerCase();
  const unitShort = unitRaw.startsWith('month') ? 'm' : unitRaw.startsWith('day') ? 'd' : 'y';
  const ageStr = ageVal ? `${ageVal}${unitShort}` : '';
  const genderStr = patient?.gender || entry?.patient_gender || '';
  const parts = [ageStr, genderStr].filter(Boolean);
  return parts.length ? `(${parts.join(', ')})` : '';
}

function formatDoseDisplay(dosage, unit) {
  const d = String(dosage || '').trim();
  const u = String(unit || '').trim();
  if (!d) return '';
  const pretty = d.replace(/\s*-\s*/g, ' — ');
  return `<strong>${escapeHtml(pretty)}</strong>${u ? ` ( ${escapeHtml(u)} )` : ''}`;
}

function buildTimingLine(m) {
  if (m.timing && String(m.timing).trim()) return String(m.timing).trim();
  const rawDose = String(m.dosage || '').trim();
  const unit = String(m.unit || '').trim();
  const parts = rawDose.split(/\s*-\s*/);
  if (parts.length === 3) {
    const labels = ['Morning', 'Afternoon', 'Dinner'];
    const entries = [];
    parts.forEach((p, idx) => {
      if (p && p !== '0' && p !== '0.0') {
        entries.push(`${p}${unit ? ` ${unit}` : ''} - ${labels[idx]}`);
      }
    });
    if (entries.length) {
      const whenExtra = m.when ? ` (${m.when})` : '';
      return `${entries.join(', ')}${whenExtra}`;
    }
  }
  return m.when ? String(m.when).trim() : '';
}

function formatDateWithWeekday(dateStr) {
  const raw = String(dateStr || '').trim();
  if (!raw) return '';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  const dayName = parsed.toLocaleDateString('en-IN', { weekday: 'long' });
  const formatted = parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).replace(/ /g, '-');
  return `${formatted} - ${dayName}`;
}

function formatDisplayDate(dateStr) {
  const raw = String(dateStr || '').trim();
  if (!raw) {
    return new Date()
      .toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
      .replace(/ /g, '-');
  }
  return raw.replace(/ /g, '-');
}

export function openUtagePrescriptionPrint({ entry, patient = null, clinic = null, mode = null }) {
  const prefs = readPrintPrefs();
  const initialMode = mode || prefs.mode || 'official'; // 'official' | 'full'

  const headerUrl = toAbsoluteUrl(rxHeaderImg);
  const symbolUrl = toAbsoluteUrl(rxSymbolImg);
  const signatureUrl = toAbsoluteUrl(rxSignatureImg);

  const salutation = patient?.salutation ? `${patient.salutation}.` : '';
  const rawName = String(patient?.full_name || entry?.patient_name || 'Patient').trim();
  const displayName = salutation && !rawName.toUpperCase().startsWith(patient.salutation.toUpperCase())
    ? `${salutation}${rawName}`.toUpperCase()
    : rawName.toUpperCase();

  const ageGender = formatShortAgeGender(patient, entry);
  const phone = String(patient?.phone || entry?.patient_phone || '').trim();
  const uhid = String(patient?.patient_code || entry?.patient_uhid || '--').trim();
  const dateStr = formatDisplayDate(entry?.saved_at);
  const refBy = String(entry?.referred_to || patient?.referred_by || '').trim();
  const address = String(patient?.address || patient?.city || '').trim();

  const doctorRaw = String(entry?.doctor_name || '').trim();
  const isPrashant = !doctorRaw || /prashant/i.test(doctorRaw);
  const doctorLabel = doctorRaw
    ? `Dr ${doctorRaw.replace(/^Dr\.?\s*/i, '')}`
    : 'Dr Prashant R.Utage';

  const complaints = Array.isArray(entry?.complaints) ? entry.complaints.filter(Boolean) : [];
  const diagnosis = Array.isArray(entry?.diagnosis) ? entry.diagnosis.filter(Boolean) : [];
  const tests = Array.isArray(entry?.tests) ? entry.tests.filter(Boolean) : [];
  const advice = String(entry?.advice || '').trim();
  const nextVisitRaw = entry?.next_visit_date || '';
  const nextVisitDisplay = nextVisitRaw ? formatDateWithWeekday(nextVisitRaw) : '';

  const meds = (Array.isArray(entry?.prescriptions) ? entry.prescriptions : []).filter((m) =>
    String(m?.medicine || '').trim()
  );

  const officialMedRows = meds.length
    ? meds
        .map((m, idx) => {
          const typePrefix = m.type ? `${String(m.type).trim()} ` : '';
          const medTitle = `${typePrefix}${String(m.medicine || '').trim()}`.toUpperCase();
          const timing = buildTimingLine(m);
          const freqDur = [m.frequency, m.duration].filter(Boolean).join(' - ');
          return `
            <tr class="${idx % 2 === 1 ? 'alt-row' : ''}">
              <td class="c-idx">${idx + 1}</td>
              <td class="c-med">
                <div class="med-title">${escapeHtml(medTitle)}</div>
                ${m.generic_name || m.generic ? `<div class="med-gen">${escapeHtml(m.generic_name || m.generic)}</div>` : ''}
                ${timing ? `<div class="med-timing">Timing : ${escapeHtml(timing)}</div>` : ''}
                ${m.notes ? `<div class="med-note">Note : ${escapeHtml(m.notes)}</div>` : ''}
              </td>
              <td class="c-dose">${formatDoseDisplay(m.dosage, m.unit)}</td>
              <td class="c-freq">${escapeHtml(freqDur || '--')}</td>
            </tr>`;
        })
        .join('')
    : '<tr><td colspan="4" style="padding:14px;color:#64748b;text-align:center;">No medicines prescribed</td></tr>';

  const centerSubLabel = escapeHtml(clinic?.city || '');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Prescription - ${escapeHtml(displayName)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 0;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      font-family: Arial, Helvetica, sans-serif;
      color: #111827;
      background: #e2e8f0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    /* Screen-only toolbar */
    .no-print {
      position: sticky;
      top: 0;
      z-index: 50;
      background: #0f172a;
      color: #f8fafc;
      padding: 10px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      font-size: 12.5px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
    }
    .toolbar-group {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .t-btn {
      border: 1px solid #475569;
      background: #1e293b;
      color: #e2e8f0;
      padding: 6px 12px;
      border-radius: 7px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
    .t-btn.active {
      background: #059669;
      border-color: #10b981;
      color: #ffffff;
    }
    .t-btn.primary {
      background: #2563eb;
      border-color: #3b82f6;
      color: #ffffff;
      padding: 6px 16px;
    }

    /* A4 Sheet */
    .sheet {
      position: relative;
      width: 210mm;
      min-height: 297mm;
      margin: 14px auto 28px;
      background: #ffffff;
      box-shadow: 0 12px 38px rgba(15, 23, 42, 0.2);
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    /* MODE TOGGLE VISIBILITY */
    .sheet.mode-official .full-only { display: none !important; }
    .sheet.mode-full .official-only { display: none !important; }

    /* ========== OFFICIAL prescription.pdf FORMAT ========== */
    .off-wrap {
      padding: 10mm 14mm 10mm;
      display: flex;
      flex-direction: column;
      flex: 1;
    }
    .off-header-img {
      width: 100%;
      height: auto;
      display: block;
      margin-bottom: 2mm;
    }

    .meta-box {
      background: #efefef;
      border-bottom: 1.4px solid #7f8c8d;
      padding: 8px 12px;
      margin-bottom: 12px;
      font-size: 10.5pt;
      line-height: 1.5;
    }
    .meta-box table {
      width: 100%;
      border-collapse: collapse;
    }
    .meta-box td.lbl {
      width: 98px;
      font-weight: 700;
      color: #000000;
      padding: 1px 0;
      vertical-align: top;
    }
    .meta-box td.sep {
      width: 14px;
      text-align: center;
      font-weight: 700;
      color: #000000;
    }
    .meta-box td.val {
      color: #000000;
      padding: 1px 0;
    }
    .meta-box .val-bold {
      font-weight: 700;
    }

    .off-clin {
      font-size: 9.8pt;
      color: #000000;
      margin: 3px 0;
      line-height: 1.4;
    }
    .off-clin strong {
      font-style: italic;
    }

    .rx-sym-wrap {
      margin: 6px 0 8px;
    }
    .rx-sym-img {
      height: 22px;
      width: auto;
      display: block;
    }

    table.off-rx-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9.6pt;
    }
    table.off-rx-table thead th {
      background: linear-gradient(180deg, #dcdcdc 0%, #c6c6c6 100%);
      color: #000000;
      font-weight: 700;
      font-size: 10pt;
      padding: 6px 8px;
      text-align: left;
      border-top: 1px solid #b5b5b5;
      border-bottom: 1px solid #9e9e9e;
    }
    table.off-rx-table tbody td {
      padding: 7px 8px;
      vertical-align: top;
      border-bottom: 0.9px solid #a8a8a8;
      color: #000000;
    }
    table.off-rx-table tbody tr.alt-row td {
      background: #f5f5f5;
    }
    .c-idx { width: 26px; text-align: center; font-size: 9.5pt; }
    .c-med { width: 52%; }
    .c-dose { width: 22%; white-space: nowrap; }
    .c-freq { width: 26%; white-space: nowrap; }
    .med-title { font-weight: 700; font-size: 9.5pt; letter-spacing: 0.01em; }
    .med-gen { font-size: 8pt; color: #475569; margin-top: 1px; }
    .med-timing { font-style: italic; font-size: 8.9pt; color: #111827; margin-top: 3px; }
    .med-note { font-size: 8.4pt; color: #334155; margin-top: 2px; }

    .off-advice {
      margin-top: 14px;
      font-size: 9.6pt;
      line-height: 1.5;
      color: #000000;
    }
    .off-advice strong {
      font-style: italic;
    }

    .sig-row {
      margin-top: 22px;
      display: flex;
      justify-content: flex-end;
    }
    .sig-box {
      text-align: center;
      min-width: 170px;
    }
    .sig-img {
      height: 52px;
      width: auto;
      display: block;
      margin: 0 auto 2px;
    }
    .sig-name {
      font-size: 10.5pt;
      font-weight: 700;
      color: #000000;
      margin-top: 2px;
    }

    .off-footer {
      margin-top: auto;
      padding-top: 10px;
      text-align: center;
      font-size: 8pt;
      color: #475569;
      border-top: 0.5px solid #e2e8f0;
    }

    /* ========== FULL A4 BRANCH LETTERHEAD MODE ========== */
    .lh-header {
      padding: 7mm 12mm 3mm;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      border-bottom: 1.5px solid #cbd5e1;
      position: relative;
      z-index: 2;
    }
    .lh-left {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      width: 44mm;
    }
    .lh-tagline {
      font-family: Georgia, 'Times New Roman', serif;
      font-style: italic;
      font-size: 8.5pt;
      color: #334155;
      line-height: 1.15;
      text-align: center;
    }
    .lh-since { font-size: 6.5pt; color: #64748b; }
    .lh-right { text-align: right; flex: 1; }
    .lh-brand {
      font-family: Georgia, 'Times New Roman', serif;
      font-size: 32pt;
      font-weight: 700;
      color: #8b2e26;
      letter-spacing: 0.06em;
      line-height: 0.92;
      margin: 0;
    }
    .lh-sub {
      font-family: Georgia, 'Times New Roman', serif;
      font-size: 11.5pt;
      font-weight: 700;
      color: #1f4f82;
      letter-spacing: 0.05em;
      margin-top: 2px;
    }
    .lh-watermark {
      position: absolute;
      left: 50%;
      top: 52%;
      transform: translate(-50%, -50%);
      width: 115mm;
      opacity: 0.14;
      pointer-events: none;
      z-index: 0;
    }
    .full-body {
      position: relative;
      z-index: 2;
      padding: 6mm 14mm 4mm;
      flex: 1;
    }
    .lh-footer {
      position: relative;
      z-index: 2;
      padding: 3mm 10mm 6mm;
      margin-top: auto;
      font-size: 6.7pt;
      color: #1f2937;
    }
    .branch-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 4px 10px;
      border-top: 0.8px solid #cbd5e1;
      padding-top: 4px;
      margin-bottom: 5px;
    }
    .br-item { border-left: 1px solid #94a3b8; padding-left: 5px; line-height: 1.3; }
    .br-item:first-child, .br-item:nth-child(5) { border-left: none; padding-left: 0; }
    .br-title { font-weight: 700; color: #1f4f82; font-size: 6.8pt; text-transform: uppercase; }
    .addr-strip {
      border-top: 1.6px solid #c2410c;
      padding-top: 4px;
      display: grid;
      grid-template-columns: 1.15fr 1fr;
      gap: 10px;
      font-size: 7pt;
      line-height: 1.32;
    }
    .addr-col + .addr-col { border-left: 1px solid #c2410c; padding-left: 8px; }
    .addr-city { font-weight: 800; color: #1f4f82; }

    @media print {
      html, body { background: #ffffff; }
      .no-print { display: none !important; }
      .sheet { margin: 0; box-shadow: none; width: 210mm; height: 297mm; }
    }
  </style>
</head>
<body>
  <div class="no-print">
    <div class="toolbar-group">
      <strong style="margin-right:4px;">Print Format:</strong>
      <button id="btnOff" type="button" class="t-btn">Official Prescription (PDF Format)</button>
      <button id="btnFull" type="button" class="t-btn">Full Letterhead (All Branches)</button>
    </div>
    <div class="toolbar-group">
      <button type="button" class="t-btn primary" onclick="window.print()">Print Now</button>
    </div>
  </div>

  <div id="sheet" class="sheet mode-${initialMode}">
    <!-- ===== OFFICIAL prescription.pdf FORMAT ===== -->
    <div class="off-wrap official-only">
      <img src="${headerUrl}" alt="Utage child Development Centre" class="off-header-img" />

      <div class="meta-box">
        <table>
          <tr>
            <td class="lbl">${escapeHtml(uhid)}</td>
            <td class="sep">:</td>
            <td class="val val-bold">${escapeHtml(displayName)}${ageGender ? ` ${escapeHtml(ageGender)}` : ''}${phone ? ` - ${escapeHtml(phone)}` : ''}</td>
          </tr>
          <tr>
            <td class="lbl">Date</td>
            <td class="sep">:</td>
            <td class="val val-bold">${escapeHtml(dateStr)}</td>
          </tr>
          ${refBy ? `<tr><td class="lbl">Ref. by</td><td class="sep">:</td><td class="val">${escapeHtml(refBy.toUpperCase())}</td></tr>` : ''}
          ${address ? `<tr><td class="lbl">Address</td><td class="sep">:</td><td class="val">${escapeHtml(address.toUpperCase())}</td></tr>` : ''}
        </table>
      </div>

      ${complaints.length ? `<div class="off-clin"><strong>Complaints:</strong> ${escapeHtml(complaints.join(', ').toUpperCase())}</div>` : ''}
      ${diagnosis.length ? `<div class="off-clin"><strong>Diagnosis:</strong> ${escapeHtml(diagnosis.join(', ').toUpperCase())}</div>` : ''}

      <div class="rx-sym-wrap">
        <img src="${symbolUrl}" alt="Rx" class="rx-sym-img" />
      </div>

      <table class="off-rx-table">
        <thead>
          <tr>
            <th class="c-idx"></th>
            <th class="c-med">Medicine</th>
            <th class="c-dose">Dose</th>
            <th class="c-freq">Freq. - Duration</th>
          </tr>
        </thead>
        <tbody>
          ${officialMedRows}
        </tbody>
      </table>

      ${tests.length ? `<div class="off-advice"><strong>Tests Requested:</strong> ${escapeHtml(tests.join(', '))}</div>` : ''}
      ${advice ? `<div class="off-advice"><strong>Advice:</strong> ${escapeHtml(advice).replace(/\n/g, '<br/>')}</div>` : ''}
      ${nextVisitDisplay ? `<div class="off-advice" style="margin-top:6px;"><strong>Next Visit :</strong> ${escapeHtml(nextVisitDisplay)}</div>` : ''}

      <div class="sig-row">
        <div class="sig-box">
          ${isPrashant ? `<img src="${signatureUrl}" alt="Signature" class="sig-img" />` : '<div style="height:40px;"></div>'}
          <div class="sig-name">${escapeHtml(doctorLabel)}</div>
        </div>
      </div>

      <div class="off-footer">
        Powered by KindleCare EMR • ${escapeHtml(clinic?.name || 'Utage child Development Centre')}
      </div>
    </div>

    <!-- ===== FULL BRANCH LETTERHEAD MODE ===== -->
    <div class="lh-header full-only">
      <div class="lh-left">
        <svg width="58" height="58" viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="54" fill="#ffffff" stroke="#1e293b" stroke-width="2.5"/>
          <circle cx="60" cy="60" r="39" fill="#fef3c7" stroke="#94a3b8" stroke-width="1"/>
          <circle cx="60" cy="44" r="9" fill="#d97706"/>
          <path d="M36 42 Q60 66 84 42 Q71 64 68 88 L52 88 Q49 64 36 42 Z" fill="#1f4f82"/>
          <path d="M40 46 Q60 62 80 46" fill="none" stroke="#c2410c" stroke-width="3" stroke-linecap="round"/>
          <text x="60" y="109" text-anchor="middle" font-size="8.2" font-weight="700" fill="#1f2937" letter-spacing="0.6">UTAGE</text>
        </svg>
        <div class="lh-tagline">Where Hope Turns Into Happiness</div>
        <div class="lh-since">Since 2010${centerSubLabel ? ` • ${centerSubLabel}` : ''}</div>
      </div>
      <div class="lh-right">
        <h1 class="lh-brand">UTAGE</h1>
        <div class="lh-sub">CHILD DEVELOPMENT CENTER</div>
      </div>
    </div>

    <svg class="lh-watermark full-only" viewBox="0 0 220 260" aria-hidden="true">
      <g fill="#d97706" opacity="0.55">
        <circle cx="110" cy="42" r="22"/>
        <path d="M110 8 L114 20 L106 20 Z M110 76 L114 64 L106 64 Z M76 42 L88 46 L88 38 Z M144 42 L132 46 L132 38 Z M86 18 L96 26 L90 32 Z M134 18 L124 26 L130 32 Z M86 66 L96 58 L90 52 Z M134 66 L124 58 L130 52 Z"/>
      </g>
      <circle cx="110" cy="96" r="18" fill="#1f4f82"/>
      <path d="M35 80 Q110 155 185 80 Q145 148 136 245 L118 245 Q115 190 110 175 Q105 190 102 245 L84 245 Q75 148 35 80 Z" fill="#1f4f82"/>
      <path d="M62 110 Q110 148 158 110" fill="none" stroke="#c2410c" stroke-width="6" stroke-linecap="round"/>
    </svg>

    <div class="full-body full-only">
      <div class="meta-box">
        <table>
          <tr>
            <td class="lbl">${escapeHtml(uhid)}</td>
            <td class="sep">:</td>
            <td class="val val-bold">${escapeHtml(displayName)}${ageGender ? ` ${escapeHtml(ageGender)}` : ''}${phone ? ` - ${escapeHtml(phone)}` : ''}</td>
          </tr>
          <tr>
            <td class="lbl">Date</td>
            <td class="sep">:</td>
            <td class="val val-bold">${escapeHtml(dateStr)}</td>
          </tr>
          ${refBy ? `<tr><td class="lbl">Ref. by</td><td class="sep">:</td><td class="val">${escapeHtml(refBy.toUpperCase())}</td></tr>` : ''}
          ${address ? `<tr><td class="lbl">Address</td><td class="sep">:</td><td class="val">${escapeHtml(address.toUpperCase())}</td></tr>` : ''}
        </table>
      </div>
      ${complaints.length ? `<div class="off-clin"><strong>Complaints:</strong> ${escapeHtml(complaints.join(', ').toUpperCase())}</div>` : ''}
      ${diagnosis.length ? `<div class="off-clin"><strong>Diagnosis:</strong> ${escapeHtml(diagnosis.join(', ').toUpperCase())}</div>` : ''}
      <div class="rx-sym-wrap"><img src="${symbolUrl}" alt="Rx" class="rx-sym-img" /></div>
      <table class="off-rx-table">
        <thead>
          <tr><th class="c-idx"></th><th class="c-med">Medicine</th><th class="c-dose">Dose</th><th class="c-freq">Freq. - Duration</th></tr>
        </thead>
        <tbody>${officialMedRows}</tbody>
      </table>
      ${tests.length ? `<div class="off-advice"><strong>Tests Requested:</strong> ${escapeHtml(tests.join(', '))}</div>` : ''}
      ${advice ? `<div class="off-advice"><strong>Advice:</strong> ${escapeHtml(advice).replace(/\n/g, '<br/>')}</div>` : ''}
      ${nextVisitDisplay ? `<div class="off-advice" style="margin-top:6px;"><strong>Next Visit :</strong> ${escapeHtml(nextVisitDisplay)}</div>` : ''}
      <div class="sig-row">
        <div class="sig-box">
          ${isPrashant ? `<img src="${signatureUrl}" alt="Signature" class="sig-img" />` : '<div style="height:40px;"></div>'}
          <div class="sig-name">${escapeHtml(doctorLabel)}</div>
        </div>
      </div>
    </div>

    <div class="lh-footer full-only">
      <div class="branch-grid">
        <div class="br-item"><div class="br-title">NANDED</div><div>02462-233666, +91 8888090333, +91 75882 10011</div></div>
        <div class="br-item"><div class="br-title">BIDAR</div><div>+91 84822-20039, +91 98807 23009</div></div>
        <div class="br-item"><div class="br-title">ZAHEERABAD</div><div>+91 84512 80009</div></div>
        <div class="br-item"><div class="br-title">LATUR</div><div>+91 75882 10011</div></div>
        <div class="br-item"><div class="br-title">VIDYA NAGAR</div><div>+91 89194 01583, +91 99850 75523</div></div>
        <div class="br-item"><div class="br-title">AMEERPET</div><div>040-48579220, +91 89194 01583</div></div>
        <div class="br-item"><div class="br-title">SUCHITRA 'X' ROAD</div><div>+91 89194 01583</div></div>
        <div class="br-item"><div class="br-title">SANTOSH NAGAR</div><div>+91 89194 01583, +91 91606 07685</div></div>
      </div>
      <div style="text-align:center;font-size:6.6pt;color:#1f2937;margin-bottom:4px;">
        <strong style="color:#1f4f82;">KUKATPALLY:</strong> 040-29394940, +91 8919401583, +91 9885141456, +91 7675014940
      </div>
      <div class="addr-strip">
        <div class="addr-col">
          <span class="addr-city">HYDERABAD :</span> # 102, 1st Floor, Gurupartha Estate, Near YMCA, Opp. Indian Oil Petrol Pump, Narayanaguda, Hyderabad, Telangana.<br/>
          <strong>For Appointment Call :</strong> 040-66884888, +91 90300 71038 / 39
        </div>
        <div class="addr-col">
          <span class="addr-city">MEHDIPATNAM :</span> # 12-2-784, Beside Lane Mughal Height, Mehdipatnam, Hyderabad.
        </div>
      </div>
    </div>
  </div>

  <script>
    (function () {
      var prefsKey = ${JSON.stringify(PREFS_KEY)};
      var state = { mode: ${JSON.stringify(initialMode)} };
      var sheet = document.getElementById('sheet');
      var btnOff = document.getElementById('btnOff');
      var btnFull = document.getElementById('btnFull');
      function apply() {
        sheet.className = 'sheet mode-' + state.mode;
        btnOff.className = 't-btn' + (state.mode === 'official' ? ' active' : '');
        btnFull.className = 't-btn' + (state.mode === 'full' ? ' active' : '');
        try { localStorage.setItem(prefsKey, JSON.stringify(state)); } catch (e) {}
      }
      btnOff.onclick = function () { state.mode = 'official'; apply(); };
      btnFull.onclick = function () { state.mode = 'full'; apply(); };
      apply();
    })();
  </script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=900,height=920');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
}
