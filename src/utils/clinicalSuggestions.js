// Stores & merges previously entered clinical values so doctors/staff get instant
// suggestions across complaints, diagnosis, medicines, tests, advice, and referrals.

import { getSavedPrescriptions } from './savedPrescriptions';

const STORAGE_KEY = 'uh_clinical_suggestions_v1';
const MED_PRESETS_KEY = 'uh_medicine_presets_v1';
const MAX_PER_CATEGORY = 120;

export function getMedicinePresets() {
  try {
    const raw = localStorage.getItem(MED_PRESETS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function getMedicinePreset(name) {
  const key = String(name || '').trim().toLowerCase();
  if (!key) return null;
  const all = getMedicinePresets();
  return all[key] || null;
}

export function recordMedicinePresets(prescriptions = []) {
  const prev = getMedicinePresets();
  let changed = false;
  for (const m of prescriptions || []) {
    const name = String(m?.medicine || '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    prev[key] = {
      type: m.type || prev[key]?.type || 'TAB.',
      generic_name: m.generic_name || prev[key]?.generic_name || '',
      dosage: m.dosage || prev[key]?.dosage || '1-0-0',
      unit: m.unit || prev[key]?.unit || 'tab',
      when: m.when || prev[key]?.when || 'After Food',
      frequency: m.frequency || prev[key]?.frequency || 'daily',
      duration: m.duration || prev[key]?.duration || '30 days',
    };
    changed = true;
  }
  if (changed) {
    try {
      localStorage.setItem(MED_PRESETS_KEY, JSON.stringify(prev));
    } catch {
      // ignore quota errors
    }
  }
  return prev;
}

export function removeClinicalSuggestion(category, value) {
  const target = String(value || '').trim().toLowerCase();
  if (!target) return getClinicalSuggestions();
  const prev = getClinicalSuggestions();
  if (!Array.isArray(prev[category])) return prev;
  const next = {
    ...prev,
    [category]: prev[category].filter((item) => String(item).trim().toLowerCase() !== target),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

const EMPTY = {
  complaints: [],
  diagnosis: [],
  medicines: [],
  advice: [],
  tests: [],
  referrals: [],
};

function normalizeItems(items) {
  const seen = new Set();
  const out = [];
  for (const raw of items || []) {
    const val = String(raw || '').trim();
    if (!val || val.toLowerCase() === 'no' || val === '--') continue;
    const key = val.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(val);
    if (out.length >= MAX_PER_CATEGORY) break;
  }
  return out;
}

function splitLines(text) {
  return String(text || '')
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function getClinicalSuggestions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      complaints: normalizeItems(parsed.complaints),
      diagnosis: normalizeItems(parsed.diagnosis),
      medicines: normalizeItems(parsed.medicines),
      advice: normalizeItems(parsed.advice),
      tests: normalizeItems(parsed.tests),
      referrals: normalizeItems(parsed.referrals),
    };
  } catch {
    return { ...EMPTY };
  }
}

export function recordClinicalSuggestions({
  complaints = [],
  diagnosis = [],
  medicines = [],
  advice = [],
  tests = [],
  referrals = [],
} = {}) {
  const prev = getClinicalSuggestions();
  const next = {
    complaints: normalizeItems([...(Array.isArray(complaints) ? complaints : splitLines(complaints)), ...prev.complaints]),
    diagnosis: normalizeItems([...(Array.isArray(diagnosis) ? diagnosis : splitLines(diagnosis)), ...prev.diagnosis]),
    medicines: normalizeItems([...(Array.isArray(medicines) ? medicines : splitLines(medicines)), ...prev.medicines]),
    advice: normalizeItems([...(Array.isArray(advice) ? advice : [advice]), ...prev.advice]),
    tests: normalizeItems([...(Array.isArray(tests) ? tests : splitLines(tests)), ...prev.tests]),
    referrals: normalizeItems([...(Array.isArray(referrals) ? referrals : splitLines(referrals)), ...prev.referrals]),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function seedClinicalSuggestionsFromVisits(visits = []) {
  const complaints = [];
  const diagnosis = [];
  const medicines = [];
  const advice = [];
  const tests = [];
  const referrals = [];

  const medsForPresets = [];
  for (const v of visits || []) {
    if (!v) continue;
    complaints.push(...splitLines(v.chief_complaints));
    diagnosis.push(...splitLines(v.diagnosis));
    if (Array.isArray(v.prescriptions)) {
      v.prescriptions.forEach((m) => {
        if (m?.medicine) {
          medicines.push(m.medicine);
          medsForPresets.push(m);
        }
      });
    }
    if (v.advice) advice.push(String(v.advice).trim());
    tests.push(...splitLines(v.tests_requested));
    if (v.referred_to) referrals.push(...String(v.referred_to).split('\n').map((s) => s.trim()).filter(Boolean));
  }

  for (const rx of getSavedPrescriptions() || []) {
    if (Array.isArray(rx.complaints)) complaints.push(...rx.complaints);
    if (Array.isArray(rx.diagnosis)) diagnosis.push(...rx.diagnosis);
    if (Array.isArray(rx.prescriptions)) {
      rx.prescriptions.forEach((m) => {
        if (m?.medicine) {
          medicines.push(m.medicine);
          medsForPresets.push(m);
        }
      });
    }
    if (rx.advice) advice.push(String(rx.advice).trim());
    if (Array.isArray(rx.tests)) tests.push(...rx.tests);
  }

  if (medsForPresets.length > 0) {
    recordMedicinePresets(medsForPresets);
  }

  return recordClinicalSuggestions({
    complaints,
    diagnosis,
    medicines,
    advice,
    tests,
    referrals,
  });
}
