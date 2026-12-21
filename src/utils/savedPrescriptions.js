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

export function savePrescriptionEntry(entry) {
  const newItem = {
    id: `rx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    patient_id: entry.patient_id || '',
    patient_name: entry.patient_name || 'Patient',
    patient_uhid: entry.patient_uhid || '',
    patient_age: entry.patient_age ?? '',
    patient_gender: entry.patient_gender || '',
    patient_phone: entry.patient_phone || '',
    clinic_id: entry.clinic_id || '',
    doctor_name: entry.doctor_name || '',
    appointment_id: entry.appointment_id || null,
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

  try {
    const prev = getSavedPrescriptions();
    const next = [newItem, ...prev].slice(0, 200);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([newItem]));
    return [newItem];
  }
}

export function deleteSavedPrescription(id) {
  try {
    const prev = getSavedPrescriptions();
    const next = prev.filter((item) => item.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}
