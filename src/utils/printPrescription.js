// Official Utage Pre-Printed Letterhead Prescription Print Helper
// Keeps ONLY the clean prescription.pdf body layout (patient meta box, Complaints,
// Diagnosis, Rx symbol, 3-column Medicine/Dose/Freq.-Duration table with Timing line,
// Advice, Next Visit, and Doctor signature) with adjustable blank Top/Bottom space
// so nothing ever overlaps physical pre-printed letterhead paper.

import rxSymbolImg from '../assets/utage_rx_symbol.png';
import rxSignatureImg from '../assets/utage_rx_signature.png';

const PREFS_KEY = 'uh_rx_print_gaps_v1';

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
  const formatted = parsed
    .toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    .replace(/ /g, '-');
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

export function openUtagePrescriptionPrint({ entry, patient = null }) {
  const prefs = readPrintPrefs();
  const initialTopMm = Number(prefs.topMm) > 0 ? Number(prefs.topMm) : 38;
  const initialBottomMm = Number(prefs.bottomMm) > 0 ? Number(prefs.bottomMm) : 48;

  const symbolUrl = toAbsoluteUrl(rxSymbolImg);
  const signatureUrl = toAbsoluteUrl(rxSignatureImg);

  const salutation = patient?.salutation ? `${patient.salutation}.` : '';
  const rawName = String(patient?.full_name || entry?.patient_name || 'Patient').trim();
  const displayName =
    salutation && !rawName.toUpperCase().startsWith(patient.salutation.toUpperCase())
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

  const medRows = meds.length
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
      color: #000000;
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
      gap: 8px;
      flex-wrap: wrap;
    }
    .gap-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: #1e293b;
      border: 1px solid #475569;
      border-radius: 7px;
      padding: 3px 8px;
      font-size: 12px;
      font-weight: 600;
    }
    .gap-pill button {
      border: none;
      background: #334155;
      color: #fff;
      width: 24px;
      height: 24px;
      border-radius: 5px;
      font-weight: 800;
      cursor: pointer;
    }
    .t-btn-print {
      border: none;
      background: #2563eb;
      color: #ffffff;
      padding: 7px 18px;
      border-radius: 7px;
      font-size: 12.5px;
      font-weight: 700;
      cursor: pointer;
    }

    /* A4 Sheet with blank space reserved for pre-printed letterhead paper */
    .sheet {
      position: relative;
      width: 210mm;
      min-height: 297mm;
      margin: 14px auto 28px;
      background: #ffffff;
      box-shadow: 0 12px 38px rgba(15, 23, 42, 0.2);
      padding-top: var(--top-mm, 38mm);
      padding-bottom: var(--bottom-mm, 48mm);
      padding-left: 14mm;
      padding-right: 14mm;
      display: flex;
      flex-direction: column;
    }

    /* Faint screen-only guide lines showing reserved letterhead space */
    .header-guide,
    .footer-guide {
      position: absolute;
      left: 0;
      right: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 10px;
      color: #94a3b8;
      letter-spacing: 0.04em;
      pointer-events: none;
      text-transform: uppercase;
    }
    .header-guide {
      top: 0;
      height: var(--top-mm, 38mm);
      border-bottom: 1px dashed #cbd5e1;
      background: rgba(248, 250, 252, 0.7);
    }
    .footer-guide {
      bottom: 0;
      height: var(--bottom-mm, 48mm);
      border-top: 1px dashed #cbd5e1;
      background: rgba(248, 250, 252, 0.7);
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
      text-align: left;
      min-width: 240px;
      line-height: 1.32;
    }
    .sig-img {
      height: 52px;
      width: auto;
      display: block;
      margin: 0 0 2px;
    }
    .sig-name {
      font-size: 11pt;
      font-weight: 700;
      color: #2563a8;
      margin-top: 2px;
    }
    .sig-creds {
      font-size: 8.2pt;
      color: #374151;
      margin-top: 2px;
      line-height: 1.32;
    }

    @media print {
      html, body { background: #ffffff; }
      .no-print,
      .header-guide,
      .footer-guide { display: none !important; }
      .sheet {
        margin: 0;
        box-shadow: none;
        width: 210mm;
        height: 297mm;
      }
    }
  </style>
</head>
<body>
  <div class="no-print">
    <div class="toolbar-group">
      <strong>Letterhead Margins (screen guide only, never printed):</strong>
      <span class="gap-pill">
        Header Space: <button type="button" id="topMinus">−</button>
        <span id="topVal">${initialTopMm}mm</span>
        <button type="button" id="topPlus">+</button>
      </span>
      <span class="gap-pill">
        Footer Space: <button type="button" id="botMinus">−</button>
        <span id="botVal">${initialBottomMm}mm</span>
        <button type="button" id="botPlus">+</button>
      </span>
    </div>
    <div class="toolbar-group">
      <button type="button" class="t-btn-print" onclick="window.print()">Print Now</button>
    </div>
  </div>

  <div id="sheet" class="sheet" style="--top-mm:${initialTopMm}mm; --bottom-mm:${initialBottomMm}mm;">
    <div class="header-guide">Reserved Blank Space for Pre-Printed Header (${initialTopMm}mm)</div>
    <div class="footer-guide">Reserved Blank Space for Pre-Printed Footer (${initialBottomMm}mm)</div>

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
        ${medRows}
      </tbody>
    </table>

    ${tests.length ? `<div class="off-advice"><strong>Tests Requested:</strong> ${escapeHtml(tests.join(', '))}</div>` : ''}
    ${advice ? `<div class="off-advice"><strong>Advice:</strong> ${escapeHtml(advice).replace(/\n/g, '<br/>')}</div>` : ''}
    ${nextVisitDisplay ? `<div class="off-advice" style="margin-top:6px;"><strong>Next Visit :</strong> ${escapeHtml(nextVisitDisplay)}</div>` : ''}

    <div class="sig-row">
      <div class="sig-box">
        ${isPrashant ? `<img src="${signatureUrl}" alt="Signature" class="sig-img" />` : '<div style="height:40px;"></div>'}
        <div class="sig-name">${escapeHtml(doctorLabel)}</div>
        ${isPrashant ? `<div class="sig-creds">MBBS, DNB (Pediatric), PGDMCH,<br/>Fellowship in Pediatric &amp; Adolescent Neurology &amp; Epilepsy<br/>( Wadia Hospital, Mumbai)<br/>Email: prashant.utage1@gmail.com<br/>Reg No.APMC 77825</div>` : ''}
      </div>
    </div>
  </div>

  <script>
    (function () {
      var prefsKey = ${JSON.stringify(PREFS_KEY)};
      var state = { topMm: ${initialTopMm}, bottomMm: ${initialBottomMm} };
      var sheet = document.getElementById('sheet');
      var topVal = document.getElementById('topVal');
      var botVal = document.getElementById('botVal');
      var hGuide = document.querySelector('.header-guide');
      var fGuide = document.querySelector('.footer-guide');

      function apply() {
        sheet.style.setProperty('--top-mm', state.topMm + 'mm');
        sheet.style.setProperty('--bottom-mm', state.bottomMm + 'mm');
        topVal.textContent = state.topMm + 'mm';
        botVal.textContent = state.bottomMm + 'mm';
        hGuide.textContent = 'Reserved Blank Space for Pre-Printed Header (' + state.topMm + 'mm)';
        fGuide.textContent = 'Reserved Blank Space for Pre-Printed Footer (' + state.bottomMm + 'mm)';
        try { localStorage.setItem(prefsKey, JSON.stringify(state)); } catch (e) {}
      }

      document.getElementById('topMinus').onclick = function () { state.topMm = Math.max(5, state.topMm - 2); apply(); };
      document.getElementById('topPlus').onclick = function () { state.topMm = Math.min(80, state.topMm + 2); apply(); };
      document.getElementById('botMinus').onclick = function () { state.bottomMm = Math.max(5, state.bottomMm - 2); apply(); };
      document.getElementById('botPlus').onclick = function () { state.bottomMm = Math.min(80, state.bottomMm + 2); apply(); };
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
