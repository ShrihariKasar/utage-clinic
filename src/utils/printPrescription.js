// Exact Utage Child Development Center A4 Prescription Print Helper
// Supports both:
//  1. Pre-Printed Letterhead mode (default): reserves exact top/bottom blank space so text never overlaps physical paper.
//  2. Full Letterhead mode: renders the matching Utage header, subtle centered watermark & branch footer for blank A4 / PDF.

const PREFS_KEY = 'uh_rx_print_prefs_v1';

function readPrintPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatAgeGender(patient, entry) {
  const ageVal = patient?.age ?? entry?.patient_age ?? '';
  const ageUnit = patient?.age_unit || (ageVal ? 'Years' : '');
  const ageStr = ageVal ? `${ageVal} ${ageUnit}`.trim() : '--';
  const genderStr = patient?.gender || entry?.patient_gender || '--';
  return `${ageStr} / ${genderStr}`;
}

export function openUtagePrescriptionPrint({ entry, patient = null, clinic = null, mode = null }) {
  const prefs = readPrintPrefs();
  const initialMode = mode || prefs.mode || 'preprinted'; // 'preprinted' | 'full'
  const initialTopMm = Number(prefs.topMm) > 0 ? Number(prefs.topMm) : 38;
  const initialBottomMm = Number(prefs.bottomMm) > 0 ? Number(prefs.bottomMm) : 48;

  const fullName = `${patient?.salutation ? `${patient.salutation} ` : ''}${
    patient?.full_name || entry?.patient_name || 'Patient'
  }`.trim();
  const ageGender = formatAgeGender(patient, entry);
  const phone = patient?.phone || entry?.patient_phone || '--';
  const uhid = patient?.patient_code || entry?.patient_uhid || '--';
  const dateStr =
    entry?.saved_at ||
    new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const doctorRaw = String(entry?.doctor_name || '').trim();
  const doctorDisplay = doctorRaw
    ? `Dr. ${doctorRaw.replace(/^Dr\.?\s*/i, '')}`
    : '';

  const complaints = Array.isArray(entry?.complaints) ? entry.complaints.filter(Boolean) : [];
  const diagnosis = Array.isArray(entry?.diagnosis) ? entry.diagnosis.filter(Boolean) : [];
  const tests = Array.isArray(entry?.tests) ? entry.tests.filter(Boolean) : [];
  const advice = String(entry?.advice || '').trim();

  const meds = (Array.isArray(entry?.prescriptions) ? entry.prescriptions : []).filter((m) =>
    String(m?.medicine || '').trim()
  );

  const medRowsHtml = meds.length
    ? meds
        .map(
          (m, idx) => `
          <tr>
            <td class="col-idx">${idx + 1}</td>
            <td class="col-type">${escapeHtml(m.type || 'TAB.')}</td>
            <td class="col-med">
              <span class="med-name">${escapeHtml(String(m.medicine || '').toUpperCase())}</span>
              ${m.generic_name || m.generic ? `<div class="med-gen">${escapeHtml(m.generic_name || m.generic)}</div>` : ''}
            </td>
            <td class="col-dos">${escapeHtml(m.dosage || '')}</td>
            <td class="col-unit">${escapeHtml(m.unit || '')}</td>
            <td class="col-when">${escapeHtml(m.when || m.timing || '')}</td>
            <td class="col-freq">${escapeHtml(m.frequency || '')}</td>
            <td class="col-dur">${escapeHtml(m.duration || '')}</td>
            <td class="col-notes">${escapeHtml(m.notes || '')}</td>
          </tr>`
        )
        .join('')
    : '<tr><td colspan="9" style="padding:12px 6px;color:#64748b;text-align:center;">No medicines prescribed</td></tr>';

  const centerSubLabel = escapeHtml(clinic?.city || '');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Prescription - ${escapeHtml(fullName)}</title>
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

    /* Screen-only control bar */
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
    .gap-pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: #1e293b;
      border: 1px solid #475569;
      border-radius: 7px;
      padding: 2px 6px;
      font-size: 11.5px;
    }
    .gap-pill button {
      border: none;
      background: #334155;
      color: #fff;
      width: 22px;
      height: 22px;
      border-radius: 5px;
      font-weight: 800;
      cursor: pointer;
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

    /* Full Letterhead Header (hidden in preprinted mode) */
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
    .lh-since {
      font-size: 6.5pt;
      color: #64748b;
      letter-spacing: 0.04em;
    }
    .lh-right {
      text-align: right;
      flex: 1;
    }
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

    /* Faint centered watermark (hidden in preprinted mode) */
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

    /* Preprinted mode hides letterhead graphics so physical paper shines through cleanly */
    .sheet.mode-preprinted .lh-header,
    .sheet.mode-preprinted .lh-watermark,
    .sheet.mode-preprinted .lh-footer {
      display: none !important;
    }
    .sheet.mode-preprinted .rx-body {
      padding-top: var(--top-mm, 38mm);
      padding-bottom: var(--bottom-mm, 48mm);
    }
    .sheet.mode-full .rx-body {
      padding-top: 5mm;
      padding-bottom: 4mm;
    }

    /* Content Area */
    .rx-body {
      position: relative;
      z-index: 2;
      padding-left: 14mm;
      padding-right: 14mm;
      flex: 1;
    }

    .patient-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      font-size: 9.8pt;
      line-height: 1.4;
      color: #111827;
      padding-bottom: 3px;
    }
    .patient-meta {
      flex: 1;
    }
    .patient-date {
      text-align: right;
      white-space: nowrap;
      font-size: 9.2pt;
      color: #1e293b;
    }
    .doc-line {
      font-size: 9pt;
      color: #334155;
      margin-top: 1px;
    }
    .clinical-line {
      font-size: 9.5pt;
      color: #111827;
      margin-top: 6px;
      line-height: 1.4;
    }
    .rx-heading {
      font-size: 11pt;
      font-weight: 700;
      color: #0f172a;
      margin: 10px 0 4px;
    }

    table.rx-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9pt;
    }
    table.rx-table thead th {
      text-align: left;
      font-weight: 700;
      color: #111827;
      padding: 5px 5px 6px;
      border-bottom: 1.2px solid #94a3b8;
      white-space: nowrap;
    }
    table.rx-table tbody td {
      padding: 6px 5px;
      vertical-align: top;
      border-bottom: 0.6px solid #e2e8f0;
      color: #1e293b;
    }
    table.rx-table tbody tr:last-child td {
      border-bottom: 1px solid #cbd5e1;
    }
    .col-idx { width: 22px; text-align: center; }
    .col-type { width: 42px; white-space: nowrap; }
    .col-med { width: auto; }
    .med-name { font-weight: 700; color: #0f172a; letter-spacing: 0.01em; }
    .med-gen { font-size: 7.5pt; color: #64748b; margin-top: 1px; }
    .col-dos { width: 52px; white-space: nowrap; }
    .col-unit { width: 38px; white-space: nowrap; }
    .col-when { width: 68px; white-space: nowrap; }
    .col-freq { width: 60px; white-space: nowrap; }
    .col-dur { width: 58px; white-space: nowrap; }
    .col-notes { width: 72px; }

    .extra-sec {
      font-size: 9.2pt;
      color: #1e293b;
      margin-top: 10px;
      line-height: 1.45;
    }

    /* Full Letterhead Footer */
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
    .br-item {
      border-left: 1px solid #94a3b8;
      padding-left: 5px;
      line-height: 1.3;
    }
    .br-item:first-child,
    .br-item:nth-child(5) {
      border-left: none;
      padding-left: 0;
    }
    .br-title {
      font-weight: 700;
      color: #1f4f82;
      font-size: 6.8pt;
      text-transform: uppercase;
    }
    .addr-strip {
      border-top: 1.6px solid #c2410c;
      padding-top: 4px;
      display: grid;
      grid-template-columns: 1.15fr 1fr;
      gap: 10px;
      font-size: 7pt;
      line-height: 1.32;
    }
    .addr-col + .addr-col {
      border-left: 1px solid #c2410c;
      padding-left: 8px;
    }
    .addr-city {
      font-weight: 800;
      color: #1f4f82;
    }

    @media print {
      html, body {
        background: #ffffff;
      }
      .no-print {
        display: none !important;
      }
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
      <strong style="margin-right:4px;">Print Format:</strong>
      <button id="btnPre" type="button" class="t-btn">Pre-Printed Letterhead (No Overlap)</button>
      <button id="btnFull" type="button" class="t-btn">Blank Paper (Full Letterhead)</button>
      <span id="gapControls" class="toolbar-group" style="margin-left:4px;">
        <span class="gap-pill">
          Top: <button type="button" id="topMinus">−</button>
          <span id="topVal">${initialTopMm}mm</span>
          <button type="button" id="topPlus">+</button>
        </span>
        <span class="gap-pill">
          Bottom: <button type="button" id="botMinus">−</button>
          <span id="botVal">${initialBottomMm}mm</span>
          <button type="button" id="botPlus">+</button>
        </span>
      </span>
    </div>
    <div class="toolbar-group">
      <button type="button" class="t-btn primary" onclick="window.print()">Print Now</button>
    </div>
  </div>

  <div id="sheet" class="sheet mode-${initialMode}" style="--top-mm:${initialTopMm}mm; --bottom-mm:${initialBottomMm}mm;">
    <!-- Full Letterhead Header -->
    <div class="lh-header">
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

    <!-- Centered faint watermark -->
    <svg class="lh-watermark" viewBox="0 0 220 260" aria-hidden="true">
      <g fill="#d97706" opacity="0.55">
        <circle cx="110" cy="42" r="22"/>
        <path d="M110 8 L114 20 L106 20 Z M110 76 L114 64 L106 64 Z M76 42 L88 46 L88 38 Z M144 42 L132 46 L132 38 Z M86 18 L96 26 L90 32 Z M134 18 L124 26 L130 32 Z M86 66 L96 58 L90 52 Z M134 66 L124 58 L130 52 Z"/>
      </g>
      <circle cx="110" cy="96" r="18" fill="#1f4f82"/>
      <path d="M35 80 Q110 155 185 80 Q145 148 136 245 L118 245 Q115 190 110 175 Q105 190 102 245 L84 245 Q75 148 35 80 Z" fill="#1f4f82"/>
      <path d="M62 110 Q110 148 158 110" fill="none" stroke="#c2410c" stroke-width="6" stroke-linecap="round"/>
    </svg>

    <!-- Main Prescription Content -->
    <div class="rx-body">
      <div class="patient-row">
        <div class="patient-meta">
          <strong>Patient:</strong> ${escapeHtml(fullName)}
          &nbsp;|&nbsp; <strong>Age/Sex:</strong> ${escapeHtml(ageGender)}
          &nbsp;|&nbsp; <strong>Phone:</strong> ${escapeHtml(phone)}
        </div>
        <div class="patient-date">
          <strong>Date:</strong> ${escapeHtml(dateStr)}${uhid && uhid !== '--' ? ` &nbsp;|&nbsp; <strong>UHID:</strong> ${escapeHtml(uhid)}` : ''}
        </div>
      </div>

      ${doctorDisplay ? `<div class="doc-line"><strong>Doctor:</strong> ${escapeHtml(doctorDisplay)}</div>` : ''}
      ${complaints.length ? `<div class="clinical-line"><strong>Complaints:</strong> ${escapeHtml(complaints.join(', '))}</div>` : ''}
      ${diagnosis.length ? `<div class="clinical-line"><strong>Diagnosis:</strong> ${escapeHtml(diagnosis.join(', '))}</div>` : ''}

      <div class="rx-heading">Rx (Medicines)</div>
      <table class="rx-table">
        <thead>
          <tr>
            <th class="col-idx">#</th>
            <th class="col-type">Type</th>
            <th class="col-med">Medicine</th>
            <th class="col-dos">Dosage</th>
            <th class="col-unit">Unit</th>
            <th class="col-when">When</th>
            <th class="col-freq">Frequency</th>
            <th class="col-dur">Duration</th>
            <th class="col-notes">Notes</th>
          </tr>
        </thead>
        <tbody>
          ${medRowsHtml}
        </tbody>
      </table>

      ${tests.length ? `<div class="extra-sec"><strong>Tests Requested:</strong> ${escapeHtml(tests.join(', '))}</div>` : ''}
      ${advice ? `<div class="extra-sec"><strong>Advice:</strong> ${escapeHtml(advice).replace(/\n/g, '<br/>')}</div>` : ''}
      ${entry?.next_visit_date ? `<div class="extra-sec"><strong>Next Visit:</strong> ${escapeHtml(entry.next_visit_date)}</div>` : ''}
    </div>

    <!-- Full Letterhead Footer -->
    <div class="lh-footer">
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
      var state = { mode: ${JSON.stringify(initialMode)}, topMm: ${initialTopMm}, bottomMm: ${initialBottomMm} };
      var sheet = document.getElementById('sheet');
      var btnPre = document.getElementById('btnPre');
      var btnFull = document.getElementById('btnFull');
      var gapControls = document.getElementById('gapControls');
      var topVal = document.getElementById('topVal');
      var botVal = document.getElementById('botVal');

      function apply() {
        sheet.className = 'sheet mode-' + state.mode;
        sheet.style.setProperty('--top-mm', state.topMm + 'mm');
        sheet.style.setProperty('--bottom-mm', state.bottomMm + 'mm');
        btnPre.className = 't-btn' + (state.mode === 'preprinted' ? ' active' : '');
        btnFull.className = 't-btn' + (state.mode === 'full' ? ' active' : '');
        gapControls.style.display = state.mode === 'preprinted' ? 'inline-flex' : 'none';
        topVal.textContent = state.topMm + 'mm';
        botVal.textContent = state.bottomMm + 'mm';
        try { localStorage.setItem(prefsKey, JSON.stringify(state)); } catch (e) {}
      }

      btnPre.onclick = function () { state.mode = 'preprinted'; apply(); };
      btnFull.onclick = function () { state.mode = 'full'; apply(); };
      document.getElementById('topMinus').onclick = function () { state.topMm = Math.max(10, state.topMm - 2); apply(); };
      document.getElementById('topPlus').onclick = function () { state.topMm = Math.min(80, state.topMm + 2); apply(); };
      document.getElementById('botMinus').onclick = function () { state.bottomMm = Math.max(10, state.bottomMm - 2); apply(); };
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
