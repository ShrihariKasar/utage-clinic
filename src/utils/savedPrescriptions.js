import {
  createSavedPrescriptionApi,
  deleteSavedPrescriptionApi,
  fetchSavedPrescriptionsApi,
} from '../api/client';

const STORAGE_KEY = 'uh_saved_prescriptions';

export function getSavedPrescriptions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocal(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify((list || []).slice(0, 300)));
  } catch {
    // ignore storage quota errors
  }
}

export async function syncSavedPrescriptionsFromServer(clinicId = null) {
  try {
    const serverList = await fetchSavedPrescriptionsApi(clinicId);
    const localList = getSavedPrescriptions();

    // Push any local-only prescriptions (created before server sync) up to Django DB once
    const serverClientIds = new Set(serverList.map((r) => r.client_id).filter(Boolean));
    const unsyncedLocal = localList.filter(
      (item) => !item.db_id && item.id && !String(item.id).startsWith('db-') && !serverClientIds.has(item.id)
    );
    const pushed = [];
    for (const item of unsyncedLocal.slice(0, 20)) {
      try {
        const saved = await createSavedPrescriptionApi({ ...item, client_id: item.id });
        pushed.push(saved);
      } catch {
        // leave local item if server isn't updated yet
      }
    }

    const merged = [...pushed, ...serverList];
    if (!clinicId) {
      writeLocal(merged);
    }
    return merged;
  } catch {
    // Fallback cleanly to local cache if backend endpoint isn't deployed yet
    return getSavedPrescriptions();
  }
}

export function savePrescriptionEntry(entry) {
  const stableClientId =
    String(entry.client_id || '').trim() ||
    `rx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const prev = getSavedPrescriptions();
  const existingIdx = prev.findIndex(
    (item) => item.client_id === stableClientId || item.id === stableClientId
  );
  const existingItem = existingIdx >= 0 ? prev[existingIdx] : null;

  const newItem = {
    ...(existingItem || {}),
    id: existingItem?.id || stableClientId,
    client_id: stableClientId,
    patient_id: entry.patient_id || existingItem?.patient_id || '',
    patient_name: entry.patient_name || existingItem?.patient_name || 'Patient',
    patient_uhid: entry.patient_uhid || existingItem?.patient_uhid || '',
    patient_age: entry.patient_age ?? existingItem?.patient_age ?? '',
    patient_gender: entry.patient_gender || existingItem?.patient_gender || '',
    patient_phone: entry.patient_phone || existingItem?.patient_phone || '',
    clinic_id: entry.clinic_id || existingItem?.clinic_id || '',
    doctor_name: entry.doctor_name || existingItem?.doctor_name || '',
    appointment_id: entry.appointment_id ?? existingItem?.appointment_id ?? null,
    saved_at: new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    saved_iso: new Date().toISOString(),
    complaints: Array.isArray(entry.complaints) ? entry.complaints : [],
    diagnosis: Array.isArray(entry.diagnosis) ? entry.diagnosis : [],
    prescriptions: Array.isArray(entry.prescriptions) ? entry.prescriptions : [],
    advice: entry.advice || '',
    tests: Array.isArray(entry.tests) ? entry.tests : [],
  };

  const withoutOld = prev.filter(
    (item) => item.client_id !== stableClientId && item.id !== stableClientId
  );
  const next = [newItem, ...withoutOld].slice(0, 300);
  writeLocal(next);

  // Persist to Django DB immediately so backups & other devices have it automatically
  createSavedPrescriptionApi(newItem)
    .then((saved) => {
      if (!saved?.db_id) return;
      const cur = getSavedPrescriptions();
      writeLocal(
        cur.map((r) =>
          r.client_id === stableClientId || r.id === stableClientId ? { ...r, ...saved } : r
        )
      );
    })
    .catch(() => {
      // will auto-sync on next server refresh
    });

  return next;
}

export async function upsertPrescriptionEntry(entry) {
  const stableClientId =
    String(entry.client_id || '').trim() ||
    `rx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const prev = getSavedPrescriptions();
  const existingItem = prev.find(
    (item) => item.client_id === stableClientId || item.id === stableClientId
  );

  const newItem = {
    ...(existingItem || {}),
    id: existingItem?.id || stableClientId,
    client_id: stableClientId,
    patient_id: entry.patient_id || existingItem?.patient_id || '',
    patient_name: entry.patient_name || existingItem?.patient_name || 'Patient',
    patient_uhid: entry.patient_uhid || existingItem?.patient_uhid || '',
    patient_age: entry.patient_age ?? existingItem?.patient_age ?? '',
    patient_gender: entry.patient_gender || existingItem?.patient_gender || '',
    patient_phone: entry.patient_phone || existingItem?.patient_phone || '',
    clinic_id: entry.clinic_id || existingItem?.clinic_id || '',
    doctor_name: entry.doctor_name || existingItem?.doctor_name || '',
    appointment_id: entry.appointment_id ?? existingItem?.appointment_id ?? null,
    saved_at: new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    saved_iso: new Date().toISOString(),
    complaints: Array.isArray(entry.complaints) ? entry.complaints : [],
    diagnosis: Array.isArray(entry.diagnosis) ? entry.diagnosis : [],
    prescriptions: Array.isArray(entry.prescriptions) ? entry.prescriptions : [],
    advice: entry.advice || '',
    tests: Array.isArray(entry.tests) ? entry.tests : [],
  };

  const withoutOld = prev.filter(
    (item) => item.client_id !== stableClientId && item.id !== stableClientId
  );
  writeLocal([newItem, ...withoutOld].slice(0, 300));

  try {
    const saved = await createSavedPrescriptionApi(newItem);
    if (saved?.db_id) {
      const cur = getSavedPrescriptions();
      writeLocal(
        cur.map((r) =>
          r.client_id === stableClientId || r.id === stableClientId ? { ...r, ...saved } : r
        )
      );
    }
    return { ok: true, synced: true, item: saved || newItem };
  } catch {
    return { ok: true, synced: false, item: newItem };
  }
}

export function deleteSavedPrescription(id) {
  const prev = getSavedPrescriptions();
  const target = prev.find((item) => item.id === id);
  const next = prev.filter((item) => item.id !== id);
  writeLocal(next);

  const dbId = target?.db_id || (String(id).startsWith('db-') ? Number(String(id).slice(3)) : null);
  if (dbId) {
    deleteSavedPrescriptionApi(dbId).catch(() => {});
  }
  return next;
}
