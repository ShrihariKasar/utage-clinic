import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Eraser,
  FolderOpen,
  Loader2,
  Mail,
  MessageCircle,
  Pencil,
  Pill,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { savePrescriptionEntry, upsertPrescriptionEntry } from '../utils/savedPrescriptions';
import {
  createVisitTemplateApi,
  fetchVisitTemplatesApi,
} from '../api/client';
import {
  getClinicalSuggestions,
  getMedicinePreset,
  recordClinicalSuggestions,
  recordMedicinePresets,
  removeClinicalSuggestion,
  seedClinicalSuggestionsFromVisits,
} from '../utils/clinicalSuggestions';

const EMPTY_ROW = {
  type: 'TAB.',
  medicine: '',
  generic_name: '',
  dosage: '1-0-0',
  unit: 'tab',
  when: 'After Food',
  frequency: 'daily',
  duration: '30 days',
  qty: '',
  notes: '',
};

const PEDIATRIC_TEMPLATE = {
  complaints: ['Speech delay follow-up', 'Hyperactivity'],
  diagnosis: ['MILD TO MODERATE ASD', 'ADHD'],
  prescriptions: [
    {
      type: 'SAC.',
      medicine: 'BRUG BIOME SACHET',
      generic_name: '',
      dosage: '1-0-0',
      unit: 'units',
      when: 'After Food',
      frequency: 'daily',
      duration: '30 days',
      qty: '',
      notes: '',
    },
    {
      type: 'SYP.',
      medicine: 'NEO BRAIN PLUS',
      generic_name: '',
      dosage: '5-0-5',
      unit: 'ml',
      when: 'After Food',
      frequency: 'daily',
      duration: '30 days',
      qty: '',
      notes: '',
    },
  ],
  advice: 'PLAN - CONTINUE REGULAR THERAPY & HOME SENSORY ROUTINE',
  tests: ['OCCUPATIONAL THERAPY', 'SPEECH THERAPY AND BEHAVIOR THERAPY'],
};

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

function addOffsetToToday(count, unit) {
  const num = Number(count);
  if (!num || num <= 0) return '';
  const d = new Date();
  if (unit === 'Days') d.setDate(d.getDate() + num);
  if (unit === 'Weeks') d.setDate(d.getDate() + num * 7);
  if (unit === 'Months') d.setMonth(d.getMonth() + num);
  const yy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export default function CreateVisitEditor({
  visitNumber,
  editingVisit = null,
  pastVisits = [],
  latestVisit,
  aiSummary = null,
  aiNotes = '',
  initialTemplate = null,
  patientContext = null,
  saving,
  onSaveForms = null,
  savingForms = false,
  onViewPast,
  onSaveVisit,
  onNotify,
}) {
  const [complaintChips, setComplaintChips] = useState([]);
  const [complaintInput, setComplaintInput] = useState('');

  const [diagnosisChips, setDiagnosisChips] = useState([]);
  const [diagnosisInput, setDiagnosisInput] = useState('');

  const [weightKg, setWeightKg] = useState('');
  const [headCircumferenceCm, setHeadCircumferenceCm] = useState('');

  const [rxRows, setRxRows] = useState([{ ...EMPTY_ROW }]);
  const [newMedicineText, setNewMedicineText] = useState('');

  const [advice, setAdvice] = useState('');

  const [testChips, setTestChips] = useState([]);
  const [testInput, setTestInput] = useState('');
  const [byWhenCount, setByWhenCount] = useState('');
  const [byWhenUnit, setByWhenUnit] = useState('');

  const [nextOffsetCount, setNextOffsetCount] = useState('');
  const [nextOffsetUnit, setNextOffsetUnit] = useState('Days');
  const [nextVisitDate, setNextVisitDate] = useState('');

  const [refDoctorName, setRefDoctorName] = useState('');
  const [refSpeciality, setRefSpeciality] = useState('');
  const [refPhone, setRefPhone] = useState('');
  const [extraReferrals, setExtraReferrals] = useState([]);

  const [language, setLanguage] = useState('English');
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);
  const [availableTemplates, setAvailableTemplates] = useState([]);
  const [suggestions, setSuggestions] = useState(() => getClinicalSuggestions());

  // Stable draft ID per patient/appointment/visit so auto-save updates the same Rx instead of duplicating
  const draftRxClientId = useMemo(
    () =>
      `rx-auto-${patientContext?.patient_id || 'p'}-${patientContext?.appointment_id || 'a'}-${
        editingVisit?.id || visitNumber || 'new'
      }`,
    [patientContext?.patient_id, patientContext?.appointment_id, editingVisit?.id, visitNumber]
  );
  const [autoSaveStatus, setAutoSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'local'
  const [lastAutoSavedTime, setLastAutoSavedTime] = useState('');
  const [autoSavedCount, setAutoSavedCount] = useState(0);
  const [draftNoticeVisible, setDraftNoticeVisible] = useState(false);
  const draftStorageKey = `uh_visit_draft_${draftRxClientId}`;
  const draftLoadedRef = useRef(false);
  const lastSavedSigRef = useRef('');
  const autoSaveTimerRef = useRef(null);
  const autoSaveReadyRef = useRef(false);

  // Restore full visit draft once per new visit (complaints, diagnosis, rx, advice, tests, next visit)
  useEffect(() => {
    if (editingVisit || draftLoadedRef.current) return;
    draftLoadedRef.current = true;
    try {
      const raw = localStorage.getItem(draftStorageKey);
      if (!raw) return;
      const d = JSON.parse(raw);
      const hasAny =
        (Array.isArray(d?.complaintChips) && d.complaintChips.length > 0) ||
        (Array.isArray(d?.diagnosisChips) && d.diagnosisChips.length > 0) ||
        (Array.isArray(d?.rxRows) && d.rxRows.some((r) => String(r?.medicine || '').trim())) ||
        String(d?.advice || '').trim() ||
        (Array.isArray(d?.testChips) && d.testChips.length > 0);
      if (!hasAny) return;
      if (Array.isArray(d.complaintChips)) setComplaintChips(d.complaintChips);
      if (Array.isArray(d.diagnosisChips)) setDiagnosisChips(d.diagnosisChips);
      if (Array.isArray(d.rxRows) && d.rxRows.length > 0) setRxRows(d.rxRows);
      if (typeof d.advice === 'string') setAdvice(d.advice);
      if (Array.isArray(d.testChips)) setTestChips(d.testChips);
      if (d.nextOffsetCount) setNextOffsetCount(String(d.nextOffsetCount));
      if (d.nextOffsetUnit) setNextOffsetUnit(d.nextOffsetUnit);
      if (d.nextVisitDate) setNextVisitDate(d.nextVisitDate);
      setDraftNoticeVisible(true);
    } catch {
      // ignore corrupted draft
    }
  }, [editingVisit, draftStorageKey]);

  // Persist full visit draft automatically whenever fields change
  useEffect(() => {
    if (editingVisit) return;
    const hasAny =
      complaintChips.length > 0 ||
      diagnosisChips.length > 0 ||
      rxRows.some((r) => String(r?.medicine || '').trim()) ||
      advice.trim() ||
      testChips.length > 0 ||
      nextVisitDate;
    try {
      if (!hasAny) {
        localStorage.removeItem(draftStorageKey);
        return;
      }
      localStorage.setItem(
        draftStorageKey,
        JSON.stringify({
          complaintChips,
          diagnosisChips,
          rxRows,
          advice,
          testChips,
          nextOffsetCount,
          nextOffsetUnit,
          nextVisitDate,
        })
      );
    } catch {
      // ignore quota
    }
  }, [
    editingVisit,
    draftStorageKey,
    complaintChips,
    diagnosisChips,
    rxRows,
    advice,
    testChips,
    nextOffsetCount,
    nextOffsetUnit,
    nextVisitDate,
  ]);

  const handleDiscardDraft = () => {
    try {
      localStorage.removeItem(draftStorageKey);
    } catch {
      // ignore
    }
    setComplaintChips([]);
    setComplaintInput('');
    setDiagnosisChips([]);
    setDiagnosisInput('');
    setRxRows([{ ...EMPTY_ROW }]);
    setAdvice('');
    setTestChips([]);
    setTestInput('');
    setNextOffsetCount('');
    setNextVisitDate('');
    setAutoSaveStatus('idle');
    setAutoSavedCount(0);
    setDraftNoticeVisible(false);
    onNotify?.('Auto-saved draft discarded.');
  };

  const handleMedicineNameChange = (idx, rawVal) => {
    const preset = getMedicinePreset(rawVal);
    setRxRows((prev) =>
      prev.map((r, i) => {
        if (i !== idx) return r;
        const nextRow = { ...r, medicine: rawVal };
        if (preset && String(rawVal || '').trim().toLowerCase() !== String(r.medicine || '').trim().toLowerCase()) {
          nextRow.type = preset.type || nextRow.type;
          nextRow.generic_name = nextRow.generic_name || preset.generic_name || '';
          nextRow.dosage = preset.dosage || nextRow.dosage;
          nextRow.unit = preset.unit || nextRow.unit;
          nextRow.when = preset.when || nextRow.when;
          nextRow.frequency = preset.frequency || nextRow.frequency;
          nextRow.duration = preset.duration || nextRow.duration;
        }
        return nextRow;
      })
    );
  };

  const handleChipInputChange = (val, setInput, list, chips, setChips) => {
    const trimmed = String(val || '').trim();
    const match = (list || []).find((item) => String(item).trim().toLowerCase() === trimmed.toLowerCase());
    if (match && !chips.some((c) => c.toLowerCase() === match.toLowerCase())) {
      setChips((prev) => [...prev, match]);
      setInput('');
      return;
    }
    setInput(val);
  };

  const handleRemoveSuggestion = (category, value) => {
    setSuggestions(removeClinicalSuggestion(category, value));
  };

  const validRxMeds = useMemo(
    () => rxRows.filter((r) => String(r.medicine || '').trim()),
    [rxRows]
  );

  // Automatically reveal the next blank medicine row as soon as the last row's medicine is filled
  useEffect(() => {
    const last = rxRows[rxRows.length - 1];
    if (!last || String(last.medicine || '').trim() !== '') {
      setRxRows((prev) => {
        const tail = prev[prev.length - 1];
        if (tail && String(tail.medicine || '').trim() === '') return prev;
        return [...prev, { ...EMPTY_ROW }];
      });
    }
  }, [rxRows]);

  // Live auto-save Prescription to local cache + Django server DB (debounced 750ms)
  useEffect(() => {
    const sig = JSON.stringify({
      meds: validRxMeds,
      complaints: complaintChips,
      diagnosis: diagnosisChips,
      advice: advice.trim(),
      tests: testChips,
    });

    if (!autoSaveReadyRef.current) {
      autoSaveReadyRef.current = true;
      lastSavedSigRef.current = sig;
      return;
    }

    if (validRxMeds.length === 0) {
      setAutoSaveStatus('idle');
      setAutoSavedCount(0);
      return;
    }

    if (sig === lastSavedSigRef.current) return;

    setAutoSaveStatus('saving');
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    autoSaveTimerRef.current = setTimeout(async () => {
      const payload = {
        client_id: draftRxClientId,
        patient_id: patientContext?.patient_id || '',
        patient_name: patientContext?.patient_name || 'Patient',
        patient_uhid: patientContext?.patient_uhid || '',
        patient_age: patientContext?.patient_age ?? '',
        patient_gender: patientContext?.patient_gender || '',
        patient_phone: patientContext?.patient_phone || '',
        clinic_id: patientContext?.clinic_id || '',
        doctor_name: patientContext?.doctor_name || '',
        appointment_id: patientContext?.appointment_id || null,
        complaints: complaintChips,
        diagnosis: diagnosisChips,
        prescriptions: validRxMeds,
        advice: advice.trim(),
        tests: testChips,
      };
      const result = await upsertPrescriptionEntry(payload);
      lastSavedSigRef.current = sig;
      const nowLabel = new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      });
      setLastAutoSavedTime(nowLabel);
      setAutoSavedCount(validRxMeds.length);
      setAutoSaveStatus(result?.synced ? 'saved' : 'local');
      recordClinicalSuggestions({
        medicines: validRxMeds.map((m) => m.medicine),
      });
      recordMedicinePresets(validRxMeds);
    }, 750);

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [
    validRxMeds,
    complaintChips,
    diagnosisChips,
    advice,
    testChips,
    draftRxClientId,
    patientContext,
  ]);

  useEffect(() => {
    if (Array.isArray(pastVisits) && pastVisits.length > 0) {
      setSuggestions(seedClinicalSuggestionsFromVisits(pastVisits));
    } else {
      setSuggestions(getClinicalSuggestions());
    }
  }, [pastVisits]);

  useEffect(() => {
    if (!editingVisit) return;
    setComplaintChips(
      (editingVisit.chief_complaints || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
    );
    setDiagnosisChips(
      (editingVisit.diagnosis || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
    );
    setRxRows(
      editingVisit.prescriptions?.length
        ? editingVisit.prescriptions.map((m) => ({
            type: m.type || 'TAB.',
            medicine: m.medicine || '',
            generic_name: m.generic_name || '',
            dosage: m.dosage || '1-0-0',
            unit: m.unit || 'tab',
            when: m.when || 'After Food',
            frequency: m.frequency || 'daily',
            duration: m.duration || '30 days',
            qty: m.qty || '',
            notes: m.notes || '',
          }))
        : [{ ...EMPTY_ROW }]
    );
    setAdvice(editingVisit.advice || '');
    setTestChips(
      (editingVisit.tests_requested || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    );
    setNextVisitDate(editingVisit.next_visit_date || '');
    const fr = editingVisit.form_responses && typeof editingVisit.form_responses === 'object' ? editingVisit.form_responses : {};
    setWeightKg(fr.weight || '');
    setHeadCircumferenceCm(fr.head_circumference || '');
    if (editingVisit.referred_to) {
      setRefDoctorName(String(editingVisit.referred_to).replace(/^Dr\.\s*/i, '').split(',')[0].trim());
    }
  }, [editingVisit]);

  const applyVisitData = (visit) => {
    if (!visit) return;
    setDiagnosisChips(
      (visit.diagnosis || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
    );
    setRxRows(
      visit.prescriptions?.length
        ? visit.prescriptions.map((m) => ({
            type: m.type || 'TAB.',
            medicine: m.medicine || '',
            generic_name: m.generic_name || '',
            dosage: m.dosage || '1-0-0',
            unit: m.unit || 'tab',
            when: m.when || 'After Food',
            frequency: m.frequency || 'daily',
            duration: m.duration || '30 days',
            qty: m.qty || '',
            notes: m.notes || '',
          }))
        : [{ ...EMPTY_ROW }]
    );
    setAdvice(visit.advice || '');
    setTestChips(
      (visit.tests_requested || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    );
  };

  useEffect(() => {
    if (!initialTemplate) return;
    setComplaintChips(initialTemplate.complaints || []);
    setDiagnosisChips(initialTemplate.diagnosis || []);
    setRxRows(initialTemplate.prescriptions?.length ? initialTemplate.prescriptions : [{ ...EMPTY_ROW }]);
    setAdvice(initialTemplate.advice || '');
    setTestChips(initialTemplate.tests || []);
  }, [initialTemplate]);

  useEffect(() => {
    const hasAi = aiSummary && typeof aiSummary === 'object' && Object.keys(aiSummary).length > 0;
    if (!hasAi && !aiNotes) return;
    if (hasAi) {
      setComplaintChips(
        Array.isArray(aiSummary.chief_complaints) && aiSummary.chief_complaints.length > 0
          ? aiSummary.chief_complaints
          : ['No']
      );
      const diagList =
        Array.isArray(aiSummary.diagnosis) && aiSummary.diagnosis.length > 0
          ? aiSummary.diagnosis
          : aiSummary.concise_summary
          ? [aiSummary.concise_summary]
          : ['No'];
      setDiagnosisChips(diagList);

      if (Array.isArray(aiSummary.prescriptions) && aiSummary.prescriptions.length > 0) {
        setRxRows(aiSummary.prescriptions);
      }

      const testsList =
        Array.isArray(aiSummary.tests_requested) && aiSummary.tests_requested.length > 0
          ? aiSummary.tests_requested
          : Array.isArray(aiSummary.medications_and_therapy) && aiSummary.medications_and_therapy.length > 0
          ? aiSummary.medications_and_therapy
          : ['No'];
      setTestChips(testsList);

      setAdvice(aiSummary.advice || aiSummary.follow_up_plan || 'No');

      if (aiSummary.next_visit?.count) {
        const unit = aiSummary.next_visit.unit || 'Days';
        setNextOffsetCount(String(aiSummary.next_visit.count));
        setNextOffsetUnit(unit);
        setNextVisitDate(addOffsetToToday(aiSummary.next_visit.count, unit));
      }

      if (aiSummary.referred_to?.doctor_name) {
        setRefDoctorName(aiSummary.referred_to.doctor_name);
        if (aiSummary.referred_to.speciality) {
          setRefSpeciality(aiSummary.referred_to.speciality);
        }
        if (aiSummary.referred_to.phone) {
          setRefPhone(aiSummary.referred_to.phone);
        }
      }
    } else if (aiNotes) {
      setAdvice(aiNotes);
    }
  }, [aiSummary, aiNotes]);

  const handleChipKeyDown = (e, value, setValue, list, setList) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const cleaned = value.trim().replace(/,$/, '');
      if (cleaned && !list.includes(cleaned)) {
        setList([...list, cleaned]);
      }
      setValue('');
    }
  };

  const applySelectedTemplate = (tpl) => {
    if (!tpl) return;
    setComplaintChips(tpl.complaints || []);
    setDiagnosisChips(tpl.diagnosis || []);
    setRxRows(tpl.prescriptions?.length ? tpl.prescriptions : [{ ...EMPTY_ROW }]);
    setAdvice(tpl.advice || '');
    setTestChips(tpl.tests || []);
    setTemplatePickerOpen(false);
    onNotify?.(`Loaded "${tpl.name || 'Visit Template'}".`);
  };

  const handleLoadTemplate = async () => {
    const buildList = (savedList) => {
      const list = [];
      (Array.isArray(savedList) ? savedList : []).forEach((item, idx) => {
        list.push({
          id: item.id || `saved-${idx}`,
          name: item.name || `Saved Template #${idx + 1}`,
          source: item.savedAt || item.saved_at ? `Saved ${item.savedAt || item.saved_at}` : 'Saved Template',
          ...item,
        });
      });
      list.push({
        id: 'default-pediatric',
        name: 'Pediatric Neuro-Developmental Template',
        source: 'Standard Clinical Template',
        ...PEDIATRIC_TEMPLATE,
      });
      return list;
    };

    try {
      const localList = JSON.parse(localStorage.getItem('uh_visit_templates') || '[]');
      setAvailableTemplates(buildList(localList));
    } catch {
      setAvailableTemplates(buildList([]));
    }
    setTemplatePickerOpen(true);

    try {
      const serverList = await fetchVisitTemplatesApi();
      if (Array.isArray(serverList)) {
        localStorage.setItem('uh_visit_templates', JSON.stringify(serverList));
        setAvailableTemplates(buildList(serverList));
      }
    } catch {
      // keep local cache if backend endpoint isn't deployed yet
    }
  };

  const handleSaveAsTemplate = () => {
    const tplObj = {
      name: diagnosisChips[0] || complaintChips[0] || 'Saved Visit Template',
      saved_at: new Date().toLocaleDateString('en-IN'),
      savedAt: new Date().toLocaleDateString('en-IN'),
      clinic_id: patientContext?.clinic_id || '',
      complaints: complaintChips,
      diagnosis: diagnosisChips,
      prescriptions: rxRows.filter((r) => r.medicine.trim()),
      advice,
      tests: testChips,
    };
    localStorage.setItem('uh_visit_template', JSON.stringify(tplObj));
    try {
      const prevList = JSON.parse(localStorage.getItem('uh_visit_templates') || '[]');
      const nextList = [tplObj, ...(Array.isArray(prevList) ? prevList : [])].slice(0, 50);
      localStorage.setItem('uh_visit_templates', JSON.stringify(nextList));
    } catch {
      localStorage.setItem('uh_visit_templates', JSON.stringify([tplObj]));
    }
    createVisitTemplateApi(tplObj)
      .then((saved) => {
        if (!saved?.db_id) return;
        const cur = JSON.parse(localStorage.getItem('uh_visit_templates') || '[]');
        if (Array.isArray(cur)) {
          cur[0] = saved;
          localStorage.setItem('uh_visit_templates', JSON.stringify(cur));
        }
      })
      .catch(() => {});
    onNotify?.('Saved current visit setup as template.');
  };

  const handleSavePrescription = async () => {
    const validMeds = rxRows.filter((r) => r.medicine.trim());
    if (validMeds.length === 0) {
      onNotify?.('Please enter at least one medicine before saving prescription.');
      return;
    }
    setAutoSaveStatus('saving');
    const result = await upsertPrescriptionEntry({
      client_id: draftRxClientId,
      patient_id: patientContext?.patient_id || '',
      patient_name: patientContext?.patient_name || 'Patient',
      patient_uhid: patientContext?.patient_uhid || '',
      patient_age: patientContext?.patient_age ?? '',
      patient_gender: patientContext?.patient_gender || '',
      patient_phone: patientContext?.patient_phone || '',
      clinic_id: patientContext?.clinic_id || '',
      doctor_name: patientContext?.doctor_name || '',
      appointment_id: patientContext?.appointment_id || null,
      complaints: complaintChips,
      diagnosis: diagnosisChips,
      prescriptions: validMeds,
      advice: advice.trim(),
      tests: testChips,
    });
    const nowLabel = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });
    setLastAutoSavedTime(nowLabel);
    setAutoSavedCount(validMeds.length);
    setAutoSaveStatus(result?.synced ? 'saved' : 'local');
    onNotify?.('Prescription saved under Saved Prescriptions.');
  };

  const handleClearAll = () => {
    try {
      localStorage.removeItem(draftStorageKey);
    } catch {
      // ignore
    }
    setDraftNoticeVisible(false);
    setComplaintChips([]);
    setComplaintInput('');
    setDiagnosisChips([]);
    setDiagnosisInput('');
    setRxRows([{ ...EMPTY_ROW }]);
    setAdvice('');
    setTestChips([]);
    setTestInput('');
    setNextOffsetCount('');
    setNextVisitDate('');
    setRefDoctorName('');
    setRefPhone('');
    setExtraReferrals([]);
    onNotify?.('Cleared visit editor fields.');
  };

  const handleAddMedicineInline = (nameValue) => {
    if (!nameValue.trim()) return;
    setRxRows((prev) => [
      ...prev,
      { ...EMPTY_ROW, medicine: nameValue.trim() },
    ]);
    setNewMedicineText('');
  };

  const handleSubmit = (endConsultation) => {
    const allComplaints = [
      ...complaintChips,
      ...(complaintInput.trim() ? [complaintInput.trim()] : []),
    ];
    const allDiagnosis = [
      ...diagnosisChips,
      ...(diagnosisInput.trim() ? [diagnosisInput.trim()] : []),
    ];
    const allTests = [
      ...testChips,
      ...(testInput.trim() ? [testInput.trim()] : []),
    ];

    const referredParts = [
      ...(refDoctorName.trim()
        ? [
            `Dr. ${refDoctorName.trim()}${refSpeciality ? ` (${refSpeciality})` : ''}${
              refPhone ? ` - +91 ${refPhone}` : ''
            }`,
          ]
        : []),
      ...extraReferrals,
    ];

    const validMeds = rxRows.filter((r) => r.medicine.trim());
    if (endConsultation && validMeds.length > 0) {
      savePrescriptionEntry({
        client_id: draftRxClientId,
        patient_id: patientContext?.patient_id || '',
        patient_name: patientContext?.patient_name || 'Patient',
        patient_uhid: patientContext?.patient_uhid || '',
        patient_age: patientContext?.patient_age ?? '',
        patient_gender: patientContext?.patient_gender || '',
        patient_phone: patientContext?.patient_phone || '',
        clinic_id: patientContext?.clinic_id || '',
        doctor_name: patientContext?.doctor_name || '',
        appointment_id: patientContext?.appointment_id || null,
        complaints: allComplaints,
        diagnosis: allDiagnosis,
        prescriptions: validMeds,
        advice: advice.trim(),
        tests: allTests,
      });
    }

    const updatedSug = recordClinicalSuggestions({
      complaints: allComplaints,
      diagnosis: allDiagnosis,
      medicines: validMeds.map((m) => m.medicine).filter(Boolean),
      advice: advice.trim(),
      tests: allTests,
      referrals: referredParts,
    });
    setSuggestions(updatedSug);

    try {
      localStorage.removeItem(draftStorageKey);
    } catch {
      // ignore
    }
    setDraftNoticeVisible(false);
    onSaveVisit(
      {
        chief_complaints: allComplaints.join('\n'),
        diagnosis: allDiagnosis.join('\n'),
        prescriptions: validMeds,
        advice: advice.trim(),
        referred_to: referredParts.join(', ') || 'PRASHANT UTAGE',
        tests_requested: allTests.join(', '),
        next_visit_date: nextVisitDate || null,
        form_responses: {
          weight: weightKg.trim(),
          head_circumference: headCircumferenceCm.trim(),
        },
        mark_reviewed: endConsultation,
      },
      endConsultation
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0,
        background: '#eef2f6',
      }}
    >
      {/* Top Sub-bar: 8th Visit | View Past   ----   Load template | Save as template | Clear All */}
      <div
        style={{
          background: '#ffffff',
          borderBottom: '1px solid #d5dde7',
          padding: '10px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '13px' }}>
          <span style={{ fontWeight: 700, color: editingVisit ? '#0f4c5c' : '#1e293b' }}>
            {editingVisit ? `Editing ${ordinal(visitNumber)} Visit` : `${ordinal(visitNumber)} Visit`}
          </span>
          <button
            type="button"
            onClick={onViewPast}
            style={{
              background: 'transparent',
              border: 'none',
              padding: 0,
              color: '#2563eb',
              fontWeight: 600,
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            View Past
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
          {!editingVisit && latestVisit && (
            <button
              type="button"
              onClick={() => {
                applyVisitData(latestVisit);
                onNotify?.('Repeated last visit into editor.');
              }}
              style={{
                ...topToolLinkStyle,
                color: '#059669',
                background: '#ecfdf5',
                border: '1px solid #a7f3d0',
                padding: '4px 10px',
                borderRadius: '6px',
              }}
            >
              <RotateCcw size={13} />
              Repeat Last Visit
            </button>
          )}
          <button type="button" onClick={handleLoadTemplate} style={topToolLinkStyle}>
            <FolderOpen size={14} />
            Load template
          </button>
          <button type="button" onClick={handleSaveAsTemplate} style={topToolLinkStyle}>
            <BookOpen size={14} />
            Save as template
          </button>
          <button type="button" onClick={handleClearAll} style={topToolLinkStyle}>
            <Eraser size={14} />
            Clear All
          </button>
        </div>
      </div>

      {/* Main Editor Form Canvas */}
      <div style={{ flex: 1, padding: '18px 20px 28px', display: 'grid', gap: '16px' }}>
        {draftNoticeVisible && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              padding: '8px 12px',
              borderRadius: '8px',
              background: '#eff6ff',
              border: '1px solid #bfdbfe',
              color: '#1e40af',
              fontSize: '12px',
              fontWeight: 600,
            }}
          >
            <span>Auto-saved visit draft restored — continue where you left off.</span>
            <button
              type="button"
              onClick={handleDiscardDraft}
              title="Discard auto-saved draft"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                border: '1px solid #93c5fd',
                background: '#ffffff',
                color: '#1d4ed8',
                borderRadius: '6px',
                padding: '3px 8px',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <X size={12} />
              Discard
            </button>
          </div>
        )}

        {/* Complaints */}
        <div style={fieldRowGrid}>
          <div style={fieldLabelCol}>
            <span>Complaints</span>
            <div style={miniToolRow}>
              <Pencil size={12} />
              <Trash2 size={12} onClick={() => { setComplaintChips([]); setComplaintInput(''); }} style={{ cursor: 'pointer' }} />
              <RotateCcw size={12} />
            </div>
          </div>

          <div style={{ display: 'grid', gap: '5px' }}>
            <div style={chipBoxStyle}>
              {complaintChips.map((chip) => (
                <span key={chip} style={yellowChipStyle}>
                  {chip}
                  <X
                    size={12}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setComplaintChips((prev) => prev.filter((c) => c !== chip))}
                  />
                </span>
              ))}
              <input
                value={complaintInput}
                onChange={(e) =>
                  handleChipInputChange(e.target.value, setComplaintInput, suggestions.complaints, complaintChips, setComplaintChips)
                }
                onKeyDown={(e) =>
                  handleChipKeyDown(e, complaintInput, setComplaintInput, complaintChips, setComplaintChips)
                }
                list="uh-sug-complaints"
                placeholder="Complaints..."
                style={chipInputStyle}
              />
            </div>
            {suggestions.complaints?.filter((s) => !complaintChips.some((c) => c.toLowerCase() === s.toLowerCase())).length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                {suggestions.complaints
                  .filter((s) => !complaintChips.some((c) => c.toLowerCase() === s.toLowerCase()))
                  .slice(0, 6)
                  .map((s) => (
                    <span
                      key={s}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '2px 7px',
                        borderRadius: '999px',
                        background: '#ffffff',
                        border: '1px solid #d5dde7',
                        fontSize: '11px',
                        color: '#475569',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setComplaintChips((prev) => [...prev, s])}
                        style={{ border: 'none', background: 'transparent', padding: 0, fontSize: '11px', color: '#334155', cursor: 'pointer' }}
                      >
                        + {s}
                      </button>
                      <X
                        size={11}
                        onClick={() => handleRemoveSuggestion('complaints', s)}
                        title="Remove suggestion"
                        style={{ cursor: 'pointer', color: '#94a3b8' }}
                      />
                    </span>
                  ))}
              </div>
            )}
          </div>
        </div>

        {/* Weight & Head Circumference (printed before Diagnosis) */}
        <div style={fieldRowGrid}>
          <div style={fieldLabelCol}>
            <span>Weight / HC</span>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              placeholder="Weight (kg)"
              style={{
                height: '36px',
                width: '150px',
                borderRadius: '6px',
                border: '1px solid #d5dde7',
                background: '#ffffff',
                padding: '0 10px',
                fontSize: '13px',
                color: '#0f172a',
              }}
            />
            <input
              value={headCircumferenceCm}
              onChange={(e) => setHeadCircumferenceCm(e.target.value)}
              placeholder="Head Circumference (cm)"
              style={{
                height: '36px',
                width: '210px',
                borderRadius: '6px',
                border: '1px solid #d5dde7',
                background: '#ffffff',
                padding: '0 10px',
                fontSize: '13px',
                color: '#0f172a',
              }}
            />
          </div>
        </div>

        {/* Diagnosis */}
        <div style={fieldRowGrid}>
          <div style={fieldLabelCol}>
            <span>Diagnosis</span>
            <div style={miniToolRow}>
              <Pencil size={12} />
              <Trash2 size={12} onClick={() => { setDiagnosisChips([]); setDiagnosisInput(''); }} style={{ cursor: 'pointer' }} />
              <RotateCcw size={12} onClick={() => latestVisit && applyVisitData(latestVisit)} style={{ cursor: 'pointer' }} />
            </div>
          </div>

          <div style={{ display: 'grid', gap: '5px' }}>
            <div style={chipBoxStyle}>
              {diagnosisChips.map((chip) => (
                <span key={chip} style={yellowChipStyle}>
                  {chip}
                  <X
                    size={12}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setDiagnosisChips((prev) => prev.filter((c) => c !== chip))}
                  />
                </span>
              ))}
              <input
                value={diagnosisInput}
                onChange={(e) =>
                  handleChipInputChange(e.target.value, setDiagnosisInput, suggestions.diagnosis, diagnosisChips, setDiagnosisChips)
                }
                onKeyDown={(e) =>
                  handleChipKeyDown(e, diagnosisInput, setDiagnosisInput, diagnosisChips, setDiagnosisChips)
                }
                list="uh-sug-diagnosis"
                placeholder="Diagnosis..."
                style={chipInputStyle}
              />
            </div>
            {suggestions.diagnosis?.filter((s) => !diagnosisChips.some((c) => c.toLowerCase() === s.toLowerCase())).length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                {suggestions.diagnosis
                  .filter((s) => !diagnosisChips.some((c) => c.toLowerCase() === s.toLowerCase()))
                  .slice(0, 6)
                  .map((s) => (
                    <span
                      key={s}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '2px 7px',
                        borderRadius: '999px',
                        background: '#ffffff',
                        border: '1px solid #d5dde7',
                        fontSize: '11px',
                        color: '#475569',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setDiagnosisChips((prev) => [...prev, s])}
                        style={{ border: 'none', background: 'transparent', padding: 0, fontSize: '11px', color: '#334155', cursor: 'pointer' }}
                      >
                        + {s}
                      </button>
                      <X
                        size={11}
                        onClick={() => handleRemoveSuggestion('diagnosis', s)}
                        title="Remove suggestion"
                        style={{ cursor: 'pointer', color: '#94a3b8' }}
                      />
                    </span>
                  ))}
              </div>
            )}
          </div>
        </div>

        {/* Rx Prescription Table */}
        <div>
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #d5dde7',
              borderRadius: '4px',
              overflowX: 'auto',
            }}
          >
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '940px', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: '#e8edf6', borderBottom: '1px solid #d5dde7' }}>
                  {['#', 'Type', 'Medicine *', 'Dosage', 'Unit', 'When', 'Frequency', 'Duration', 'Qty', 'Notes', ''].map(
                    (col) => (
                      <th
                        key={col}
                        style={{
                          padding: '10px 10px',
                          fontSize: '12px',
                          fontWeight: 600,
                          color: '#334155',
                          borderRight: '1px solid #dce3ec',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {col === 'Medicine *' ? (
                          <span>
                            Medicine <span style={{ color: '#dc2626' }}>*</span>
                          </span>
                        ) : (
                          col
                        )}
                      </th>
                    )
                  )}
                </tr>
              </thead>

              <tbody>
                {rxRows.map((row, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ ...rxTdStyle, width: '36px', textAlign: 'center', color: '#475569' }}>
                      {idx + 1}
                    </td>

                    <td style={{ ...rxTdStyle, width: '74px' }}>
                      <select
                        value={row.type}
                        onChange={(e) =>
                          setRxRows((prev) => prev.map((r, i) => (i === idx ? { ...r, type: e.target.value } : r)))
                        }
                        style={tableSelectStyle}
                      >
                        <option value="SAC.">SAC.</option>
                        <option value="TAB.">TAB.</option>
                        <option value="SYP.">SYP.</option>
                        <option value="CAP.">CAP.</option>
                        <option value="DROPS">DROPS</option>
                      </select>
                    </td>

                    <td style={{ ...rxTdStyle, minWidth: '210px' }}>
                      <input
                        value={row.medicine}
                        onChange={(e) => handleMedicineNameChange(idx, e.target.value)}
                        list="uh-sug-medicines"
                        placeholder="Medicine name"
                        style={{ ...tableInputStyle, fontWeight: 600, color: '#1e293b' }}
                      />
                      <input
                        value={row.generic_name}
                        onChange={(e) =>
                          setRxRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, generic_name: e.target.value } : r))
                          )
                        }
                        placeholder="Generic name"
                        style={{ ...tableInputStyle, fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}
                      />
                    </td>

                    <td style={{ ...rxTdStyle, width: '92px' }}>
                      <input
                        value={row.dosage}
                        onChange={(e) =>
                          setRxRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, dosage: e.target.value } : r))
                          )
                        }
                        style={tableInputStyle}
                      />
                    </td>

                    <td style={{ ...rxTdStyle, width: '74px' }}>
                      <select
                        value={row.unit}
                        onChange={(e) =>
                          setRxRows((prev) => prev.map((r, i) => (i === idx ? { ...r, unit: e.target.value } : r)))
                        }
                        style={tableSelectStyle}
                      >
                        <option value="units">units</option>
                        <option value="mg">mg</option>
                        <option value="tab">tab</option>
                        <option value="ml">ml</option>
                        <option value="drops">drops</option>
                      </select>
                    </td>

                    <td style={{ ...rxTdStyle, width: '104px' }}>
                      <select
                        value={row.when}
                        onChange={(e) =>
                          setRxRows((prev) => prev.map((r, i) => (i === idx ? { ...r, when: e.target.value } : r)))
                        }
                        style={tableSelectStyle}
                      >
                        <option value="After Food">After Food</option>
                        <option value="Before Food">Before Food</option>
                        <option value="Empty Stomach">Empty Stomach</option>
                        <option value="At Bedtime">At Bedtime</option>
                      </select>
                    </td>

                    <td style={{ ...rxTdStyle, width: '92px' }}>
                      <select
                        value={row.frequency}
                        onChange={(e) =>
                          setRxRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, frequency: e.target.value } : r))
                          )
                        }
                        style={tableSelectStyle}
                      >
                        <option value="daily">daily</option>
                        <option value="twice daily">twice daily</option>
                        <option value="SOS">SOS</option>
                        <option value="weekly">weekly</option>
                      </select>
                    </td>

                    <td style={{ ...rxTdStyle, width: '90px' }}>
                      <input
                        value={row.duration}
                        onChange={(e) =>
                          setRxRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, duration: e.target.value } : r))
                          )
                        }
                        style={tableInputStyle}
                      />
                    </td>

                    <td style={{ ...rxTdStyle, width: '66px' }}>
                      <input
                        value={row.qty}
                        onChange={(e) =>
                          setRxRows((prev) => prev.map((r, i) => (i === idx ? { ...r, qty: e.target.value } : r)))
                        }
                        style={tableInputStyle}
                      />
                    </td>

                    <td style={{ ...rxTdStyle, width: '110px' }}>
                      <input
                        value={row.notes}
                        onChange={(e) =>
                          setRxRows((prev) => prev.map((r, i) => (i === idx ? { ...r, notes: e.target.value } : r)))
                        }
                        placeholder="Notes"
                        style={tableInputStyle}
                      />
                    </td>

                    <td style={{ ...rxTdStyle, width: '40px', textAlign: 'center', borderRight: 'none' }}>
                      <button
                        type="button"
                        onClick={() =>
                          setRxRows((prev) =>
                            prev.length > 1 ? prev.filter((_, i) => i !== idx) : [{ ...EMPTY_ROW }]
                          )
                        }
                        style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                        title="Remove row"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}

                {/* Add Medicine Bottom Row */}
                <tr>
                  <td style={{ ...rxTdStyle, textAlign: 'center', color: '#94a3b8' }}>
                    {rxRows.length + 1}
                  </td>
                  <td style={rxTdStyle} />
                  <td colSpan={9} style={{ ...rxTdStyle, borderRight: 'none' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <input
                        value={newMedicineText}
                        onChange={(e) => setNewMedicineText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddMedicineInline(newMedicineText);
                          }
                        }}
                        list="uh-sug-medicines"
                        placeholder="Add Medicine"
                        style={{ ...tableInputStyle, maxWidth: '240px' }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (newMedicineText.trim()) {
                            handleAddMedicineInline(newMedicineText);
                          } else {
                            setRxRows((prev) => [...prev, { ...EMPTY_ROW }]);
                          }
                        }}
                        style={{
                          padding: '3px 9px',
                          borderRadius: '5px',
                          border: '1px solid #cbd5e1',
                          background: '#f8fafc',
                          color: '#2563eb',
                          fontSize: '11.5px',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        + Add Row
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Rx Table Action Strip: Auto-Save status (left) | Actions (right) */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px 16px',
              marginTop: '8px',
              flexWrap: 'wrap',
            }}
          >
            {/* Live Auto-Saved Prescriptions Status */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', minWidth: 0 }}>
              {autoSaveStatus === 'saving' ? (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '4px 10px',
                    borderRadius: '999px',
                    background: '#fef3c7',
                    border: '1px solid #fde68a',
                    color: '#b45309',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Loader2 size={12} style={{ animation: 'spin 1s linear infinite' }} />
                  Auto-saving prescription...
                </span>
              ) : autoSaveStatus === 'saved' || autoSaveStatus === 'local' ? (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '4px 10px',
                    borderRadius: '999px',
                    background: '#ecfdf5',
                    border: '1px solid #a7f3d0',
                    color: '#047857',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                  }}
                >
                  <CheckCircle2 size={12} />
                  Auto-saved ({autoSavedCount} Rx)
                  {lastAutoSavedTime ? ` • ${lastAutoSavedTime}` : ''}
                  {autoSaveStatus === 'local' ? ' (local)' : ''}
                </span>
              ) : (
                <span style={{ fontSize: '11.5px', color: '#94a3b8', fontWeight: 500 }}>
                  Auto-save active — type a medicine to save automatically
                </span>
              )}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                alignItems: 'center',
                gap: '16px',
                flexWrap: 'wrap',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  if (latestVisit) {
                    applyVisitData(latestVisit);
                    onNotify?.('Loaded previous visit medicines & diagnosis.');
                  } else {
                    onNotify?.('No previous visit found for this patient.');
                  }
                }}
                style={topToolLinkStyle}
              >
                <RotateCcw size={13} />
                Load Prev
              </button>
              <button type="button" onClick={handleLoadTemplate} style={topToolLinkStyle}>
                <FolderOpen size={13} />
                Load template
              </button>
              <button type="button" onClick={handleSaveAsTemplate} style={topToolLinkStyle}>
                <BookOpen size={13} />
                Save as template
              </button>
              <button type="button" onClick={handleSavePrescription} style={{ ...topToolLinkStyle, color: '#047857' }}>
                <Pill size={13} />
                Save Prescription
              </button>
              <button
                type="button"
                onClick={() => {
                  setRxRows([{ ...EMPTY_ROW }]);
                  setAutoSaveStatus('idle');
                  setAutoSavedCount(0);
                  lastSavedSigRef.current = '';
                }}
                style={topToolLinkStyle}
              >
                <Eraser size={13} />
                Clear All
              </button>
            </div>
          </div>

          {/* Compact preview chips showing the exact auto-saving medicines */}
          {validRxMeds.length > 0 && (autoSaveStatus === 'saving' || autoSaveStatus === 'saved' || autoSaveStatus === 'local') && (
            <div
              style={{
                marginTop: '8px',
                padding: '7px 10px',
                borderRadius: '8px',
                background: autoSaveStatus === 'saving' ? '#fffbeb' : '#f0fdf4',
                border: `1px solid ${autoSaveStatus === 'saving' ? '#fde68a' : '#bbf7d0'}`,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                flexWrap: 'wrap',
              }}
            >
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  color: autoSaveStatus === 'saving' ? '#b45309' : '#15803d',
                  marginRight: '2px',
                }}
              >
                {autoSaveStatus === 'saving' ? 'Saving Rx:' : 'Auto-saved Rx:'}
              </span>
              {validRxMeds.map((m, i) => (
                <span
                  key={`${m.medicine}-${i}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '11px',
                    fontWeight: 600,
                    color: '#0f172a',
                    background: '#ffffff',
                    border: '1px solid #d1fae5',
                    borderRadius: '999px',
                    padding: '2px 7px 2px 8px',
                    maxWidth: '100%',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {m.type ? `${m.type} ` : ''}
                    {m.medicine}
                    {m.dosage ? ` • ${m.dosage}` : ''}
                    {m.duration ? ` • ${m.duration}` : ''}
                  </span>
                  <X
                    size={11}
                    title={`Remove ${m.medicine}`}
                    style={{ cursor: 'pointer', color: '#dc2626', flexShrink: 0 }}
                    onClick={() =>
                      setRxRows((prev) => {
                        const targetIdx = prev.findIndex((r) => r === m);
                        if (targetIdx < 0) return prev;
                        const next = prev.filter((_, idx2) => idx2 !== targetIdx);
                        return next.length > 0 ? next : [{ ...EMPTY_ROW }];
                      })
                    }
                  />
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Advice */}
        <div style={fieldRowGrid}>
          <div style={fieldLabelCol}>
            <span>Advice</span>
            <div style={miniToolRow}>
              <Pencil size={12} />
              <Trash2 size={12} onClick={() => setAdvice('')} style={{ cursor: 'pointer' }} />
              <RotateCcw size={12} />
            </div>
          </div>

          <textarea
            rows={2}
            value={advice}
            onChange={(e) => setAdvice(e.target.value)}
            placeholder="Advice / Clinical plan..."
            style={{
              width: '100%',
              padding: '10px 14px',
              borderRadius: '6px',
              border: '1px solid #d5dde7',
              background: '#ffffff',
              fontSize: '13px',
              color: '#1e293b',
              outline: 'none',
              resize: 'vertical',
            }}
          />
          {suggestions.advice.length > 0 && (
            <div style={{ gridColumn: '2 / -1', display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '-4px' }}>
              {suggestions.advice.slice(0, 6).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setAdvice((prev) => (prev.trim() ? `${prev.trim()}\n${item}` : item))}
                  style={{
                    border: '1px solid #cbd5e1',
                    background: '#f8fafc',
                    color: '#475569',
                    fontSize: '11px',
                    padding: '2px 8px',
                    borderRadius: '999px',
                    cursor: 'pointer',
                  }}
                >
                  + {item.length > 42 ? `${item.slice(0, 42)}…` : item}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Tests Requested * + By When */}
        <div style={fieldRowGrid}>
          <div style={fieldLabelCol}>
            <span>
              Tests Requested <span style={{ color: '#dc2626' }}>*</span>
            </span>
            <div style={miniToolRow}>
              <Pencil size={12} />
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1fr) 230px',
              gap: '14px',
              alignItems: 'center',
            }}
          >
            <div style={{ display: 'grid', gap: '5px' }}>
              <div style={chipBoxStyle}>
                {testChips.map((chip) => (
                  <span key={chip} style={yellowChipStyle}>
                    {chip}
                    <X
                      size={12}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setTestChips((prev) => prev.filter((c) => c !== chip))}
                    />
                  </span>
                ))}
                <input
                  value={testInput}
                  onChange={(e) =>
                    handleChipInputChange(e.target.value, setTestInput, suggestions.tests, testChips, setTestChips)
                  }
                  onKeyDown={(e) =>
                    handleChipKeyDown(e, testInput, setTestInput, testChips, setTestChips)
                  }
                  list="uh-sug-tests"
                  placeholder="Tests Requested..."
                  style={chipInputStyle}
                />
              </div>
              {suggestions.tests?.filter((s) => !testChips.some((c) => c.toLowerCase() === s.toLowerCase())).length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                  {suggestions.tests
                    .filter((s) => !testChips.some((c) => c.toLowerCase() === s.toLowerCase()))
                    .slice(0, 6)
                    .map((s) => (
                      <span
                        key={s}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '2px 7px',
                          borderRadius: '999px',
                          background: '#ffffff',
                          border: '1px solid #d5dde7',
                          fontSize: '11px',
                          color: '#475569',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => setTestChips((prev) => [...prev, s])}
                          style={{ border: 'none', background: 'transparent', padding: 0, fontSize: '11px', color: '#334155', cursor: 'pointer' }}
                        >
                          + {s}
                        </button>
                        <X
                          size={11}
                          onClick={() => handleRemoveSuggestion('tests', s)}
                          title="Remove suggestion"
                          style={{ cursor: 'pointer', color: '#94a3b8' }}
                        />
                      </span>
                    ))}
                </div>
              )}
            </div>

            <div>
              <div style={{ fontSize: '11.5px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                By When
              </div>
              <div
                style={{
                  display: 'flex',
                  height: '38px',
                  borderRadius: '6px',
                  border: '1px solid #d5dde7',
                  background: '#ffffff',
                  overflow: 'hidden',
                }}
              >
                <input
                  type="number"
                  min="1"
                  value={byWhenCount}
                  onChange={(e) => setByWhenCount(e.target.value)}
                  style={{ width: '50%', border: 'none', padding: '0 10px', outline: 'none', fontSize: '13px' }}
                />
                <select
                  value={byWhenUnit}
                  onChange={(e) => setByWhenUnit(e.target.value)}
                  style={{
                    width: '50%',
                    border: 'none',
                    borderLeft: '1px solid #e2e8f0',
                    padding: '0 8px',
                    background: '#ffffff',
                    fontSize: '12.5px',
                    color: '#475569',
                    outline: 'none',
                  }}
                >
                  <option value="">Select</option>
                  <option value="Days">Days</option>
                  <option value="Weeks">Weeks</option>
                  <option value="Months">Months</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Next Visit * */}
        <div style={fieldRowGrid}>
          <div style={fieldLabelCol}>
            <span>
              Next Visit <span style={{ color: '#dc2626' }}>*</span>
            </span>
            <div style={miniToolRow}>
              <Pencil size={12} />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <input
              type="number"
              min="1"
              value={nextOffsetCount}
              onChange={(e) => {
                setNextOffsetCount(e.target.value);
                const computed = addOffsetToToday(e.target.value, nextOffsetUnit);
                if (computed) setNextVisitDate(computed);
              }}
              placeholder="No of"
              style={{
                width: '120px',
                height: '38px',
                padding: '0 12px',
                borderRadius: '6px',
                border: '1px solid #d5dde7',
                background: '#ffffff',
                fontSize: '13px',
                outline: 'none',
              }}
            />

            <div
              style={{
                display: 'inline-flex',
                height: '38px',
                borderRadius: '6px',
                border: '1px solid #d5dde7',
                overflow: 'hidden',
                background: '#ffffff',
              }}
            >
              {['Days', 'Weeks', 'Months'].map((unit, idx) => {
                const active = nextOffsetUnit === unit;
                return (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => {
                      setNextOffsetUnit(unit);
                      const computed = addOffsetToToday(nextOffsetCount, unit);
                      if (computed) setNextVisitDate(computed);
                    }}
                    style={{
                      padding: '0 12px',
                      border: 'none',
                      borderLeft: idx > 0 ? '1px solid #e2e8f0' : 'none',
                      background: active ? '#eff6ff' : '#ffffff',
                      color: active ? '#2563eb' : '#475569',
                      fontSize: '12.5px',
                      fontWeight: active ? 700 : 500,
                      cursor: 'pointer',
                    }}
                  >
                    {unit}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
              {[
                { label: '7d', count: '7', unit: 'Days' },
                { label: '15d', count: '15', unit: 'Days' },
                { label: '1m', count: '1', unit: 'Months' },
                { label: '2m', count: '2', unit: 'Months' },
                { label: '3m', count: '3', unit: 'Months' },
              ].map((preset) => {
                const isSelected = String(nextOffsetCount) === preset.count && nextOffsetUnit === preset.unit;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setNextOffsetCount(preset.count);
                      setNextOffsetUnit(preset.unit);
                      setNextVisitDate(addOffsetToToday(preset.count, preset.unit));
                    }}
                    style={{
                      height: '32px',
                      padding: '0 9px',
                      borderRadius: '6px',
                      border: `1px solid ${isSelected ? '#2563eb' : '#cbd5e1'}`,
                      background: isSelected ? '#eff6ff' : '#ffffff',
                      color: isSelected ? '#2563eb' : '#475569',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {preset.label}
                  </button>
                );
              })}
              {nextVisitDate && (
                <button
                  type="button"
                  title="Clear next visit date"
                  onClick={() => {
                    setNextOffsetCount('');
                    setNextVisitDate('');
                  }}
                  style={{
                    height: '30px',
                    width: '30px',
                    borderRadius: '6px',
                    border: '1px solid #fecaca',
                    background: '#fef2f2',
                    color: '#dc2626',
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <span style={{ fontSize: '12.5px', color: '#64748b' }}>Or</span>

            <div
              onClick={(e) => {
                const inp = e.currentTarget.querySelector('input[type="date"]');
                inp?.focus();
                inp?.showPicker?.();
              }}
              style={{
                position: 'relative',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                height: '38px',
                padding: '0 14px',
                borderRadius: '6px',
                border: '1px solid #d5dde7',
                background: '#ffffff',
                fontSize: '13px',
                color: nextVisitDate ? '#1e293b' : '#94a3b8',
                cursor: 'pointer',
              }}
            >
              <Calendar size={14} color="#94a3b8" />
              <span>{nextVisitDate || 'select date'}</span>
              <input
                type="date"
                value={nextVisitDate}
                onChange={(e) => setNextVisitDate(e.target.value)}
                style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
              />
            </div>
          </div>
        </div>

        {/* Referred to * */}
        <div style={fieldRowGrid}>
          <div style={fieldLabelCol}>
            <span>
              Referred to <span style={{ color: '#dc2626' }}>*</span>
            </span>
            <div style={miniToolRow}>
              <Pencil size={12} />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '14px', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: '11.5px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                Doctor Name
              </div>
              <div
                style={{
                  display: 'flex',
                  height: '38px',
                  borderRadius: '6px',
                  border: '1px solid #d5dde7',
                  background: '#ffffff',
                  overflow: 'hidden',
                }}
              >
                <span
                  style={{
                    padding: '0 10px',
                    display: 'grid',
                    placeItems: 'center',
                    background: '#f8fafc',
                    color: '#2563eb',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    borderRight: '1px solid #e2e8f0',
                  }}
                >
                  Dr.
                </span>
                <input
                  value={refDoctorName}
                  onChange={(e) => setRefDoctorName(e.target.value)}
                  list="uh-sug-referrals"
                  placeholder="Doctor Name"
                  style={{ border: 'none', padding: '0 10px', width: '135px', fontSize: '13px', outline: 'none' }}
                />
                <select
                  value={refSpeciality}
                  onChange={(e) => setRefSpeciality(e.target.value)}
                  style={{
                    border: 'none',
                    borderLeft: '1px solid #e2e8f0',
                    padding: '0 10px',
                    background: '#ffffff',
                    fontSize: '12.5px',
                    color: '#475569',
                    outline: 'none',
                  }}
                >
                  <option value="">Speciality</option>
                  <option value="Developmental Pediatrics">Developmental Pediatrics</option>
                  <option value="Speech Therapy">Speech Therapy</option>
                  <option value="Occupational Therapy">Occupational Therapy</option>
                  <option value="Child Psychology">Child Psychology</option>
                </select>
              </div>
            </div>

            <div>
              <div style={{ fontSize: '11.5px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                Phone No
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div
                  style={{
                    display: 'flex',
                    height: '38px',
                    borderRadius: '6px',
                    border: '1px solid #d5dde7',
                    background: '#ffffff',
                    overflow: 'hidden',
                  }}
                >
                  <span
                    style={{
                      padding: '0 10px',
                      display: 'grid',
                      placeItems: 'center',
                      background: '#f8fafc',
                      color: '#2563eb',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      borderRight: '1px solid #e2e8f0',
                    }}
                  >
                    +91
                  </span>
                  <input
                    value={refPhone}
                    onChange={(e) => setRefPhone(e.target.value)}
                    placeholder="Number"
                    style={{ border: 'none', padding: '0 10px', width: '110px', fontSize: '13px', outline: 'none' }}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!refDoctorName.trim()) return;
                    setExtraReferrals((prev) => [
                      ...prev,
                      `Dr. ${refDoctorName.trim()}${refSpeciality ? ` (${refSpeciality})` : ''}`,
                    ]);
                    setRefDoctorName('');
                    setRefPhone('');
                  }}
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#334155',
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer',
                  }}
                  title="Add referral"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            {extraReferrals.length > 0 && (
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {extraReferrals.map((r, i) => (
                  <span key={i} style={yellowChipStyle}>
                    {r}
                    <X
                      size={12}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setExtraReferrals((prev) => prev.filter((_, idx) => idx !== i))}
                    />
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* STICKY BOTTOM ACTION BAR (matching screenshot) */}
      <div
        style={{
          background: '#ffffff',
          borderTop: '1px solid #d5dde7',
          padding: '10px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: '12px',
          flexWrap: 'wrap',
          position: 'sticky',
          bottom: 0,
          zIndex: 25,
        }}
      >
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          aria-label="Prescription Language"
          style={{
            height: '34px',
            padding: '0 10px',
            borderRadius: '6px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            fontSize: '12.5px',
            color: '#334155',
            outline: 'none',
          }}
        >
          <option value="English">English</option>
          <option value="Marathi">Marathi</option>
          <option value="Hindi">Hindi</option>
          <option value="Kannada">Kannada</option>
          <option value="Telugu">Telugu</option>
        </select>

        <button
          type="button"
          onClick={() => onNotify?.('Prescription shared on WhatsApp.')}
          style={footerIconBtnStyle}
          title="Share on WhatsApp"
        >
          <MessageCircle size={17} color="#16a34a" />
        </button>

        <button
          type="button"
          onClick={() => onNotify?.('Prescription emailed to patient.')}
          style={footerIconBtnStyle}
          title="Email Prescription"
        >
          <Mail size={17} color="#2563eb" />
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          style={footerIconBtnStyle}
          title="Print Prescription"
        >
          <Printer size={17} color="#475569" />
        </button>

        {onSaveForms && (
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            disabled={savingForms}
            onClick={onSaveForms}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              height: '36px',
              padding: '0 16px',
              borderRadius: '6px',
              border: '1px solid #059669',
              background: '#ecfdf5',
              color: '#047857',
              fontSize: '13px',
              fontWeight: 600,
              cursor: savingForms ? 'wait' : 'pointer',
            }}
          >
            <Save size={14} />
            {savingForms ? 'Saving Form...' : 'Save Form for Patient'}
          </motion.button>
        )}

        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          disabled={saving}
          onClick={() => handleSubmit(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            height: '36px',
            padding: '0 18px',
            borderRadius: '6px',
            border: 'none',
            background: '#059669',
            color: '#ffffff',
            fontSize: '13px',
            fontWeight: 600,
            cursor: saving ? 'wait' : 'pointer',
          }}
        >
          <Save size={14} />
          {saving ? 'Saving...' : 'Save & End Consultation'}
        </motion.button>
      </div>

      {templatePickerOpen && (
        <div
          onClick={() => setTemplatePickerOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: 'max(8px, env(safe-area-inset-top)) 10px max(8px, env(safe-area-inset-bottom)) 10px',
            boxSizing: 'border-box',
            overflow: 'hidden',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              minWidth: 0,
              maxWidth: '680px',
              maxHeight: '100%',
              background: '#ffffff',
              borderRadius: '14px',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.3)',
              display: 'flex',
              flexDirection: 'column',
              boxSizing: 'border-box',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                background: 'linear-gradient(135deg, #0f2544, #1e3a5f)',
                color: '#ffffff',
                padding: '14px 18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexShrink: 0,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14.5px', fontWeight: 700 }}>
                <FolderOpen size={16} />
                Select &amp; View Visit Template ({availableTemplates.length})
              </div>
              <button
                type="button"
                onClick={() => setTemplatePickerOpen(false)}
                style={{
                  background: 'rgba(255,255,255,0.14)',
                  border: 'none',
                  color: '#ffffff',
                  borderRadius: '7px',
                  width: '28px',
                  height: '28px',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={15} />
              </button>
            </div>

            <div style={{ padding: '16px', overflowY: 'auto', display: 'grid', gap: '12px' }}>
              {availableTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  style={{
                    border: '1px solid #cbd5e1',
                    borderRadius: '10px',
                    padding: '12px 14px',
                    display: 'grid',
                    gap: '8px',
                    background: '#ffffff',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f2544' }}>{tpl.name}</div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>{tpl.source}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => applySelectedTemplate(tpl)}
                      style={{
                        padding: '6px 14px',
                        borderRadius: '7px',
                        border: 'none',
                        background: '#059669',
                        color: '#ffffff',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Select Template
                    </button>
                  </div>

                  <div style={{ fontSize: '12px', color: '#334155', background: '#f8fafc', padding: '10px 12px', borderRadius: '8px', border: '1px solid #e2e8f0', display: 'grid', gap: '4px' }}>
                    <div><strong>Complaints:</strong> {(tpl.complaints || []).join(', ') || '--'}</div>
                    <div><strong>Diagnosis:</strong> {(tpl.diagnosis || []).join(', ') || '--'}</div>
                    <div><strong>Medicines ({(tpl.prescriptions || []).length}):</strong> {(tpl.prescriptions || []).map((m) => `${m.medicine}${m.dosage ? ` (${m.dosage})` : ''}`).filter(Boolean).join(', ') || '--'}</div>
                    <div><strong>Advice:</strong> {tpl.advice || '--'}</div>
                    <div><strong>Tests:</strong> {(tpl.tests || []).join(', ') || '--'}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {/* Auto-suggestions from previously entered values across KindleCare */}
      <datalist id="uh-sug-complaints">
        {suggestions.complaints.map((v) => <option key={v} value={v} />)}
      </datalist>
      <datalist id="uh-sug-diagnosis">
        {suggestions.diagnosis.map((v) => <option key={v} value={v} />)}
      </datalist>
      <datalist id="uh-sug-medicines">
        {suggestions.medicines.map((v) => <option key={v} value={v} />)}
      </datalist>
      <datalist id="uh-sug-tests">
        {suggestions.tests.map((v) => <option key={v} value={v} />)}
      </datalist>
      <datalist id="uh-sug-referrals">
        {suggestions.referrals.map((v) => <option key={v} value={v} />)}
      </datalist>
    </motion.div>
  );
}

const topToolLinkStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  background: 'transparent',
  border: 'none',
  color: '#475569',
  fontSize: '12.5px',
  fontWeight: 500,
  cursor: 'pointer',
};

const fieldRowGrid = {
  display: 'grid',
  gridTemplateColumns: '140px minmax(0, 1fr)',
  gap: '14px',
  alignItems: 'center',
};

const fieldLabelCol = {
  textAlign: 'center',
  fontSize: '12.5px',
  fontWeight: 600,
  color: '#334155',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '4px',
};

const miniToolRow = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '8px',
  color: '#64748b',
};

const chipBoxStyle = {
  minHeight: '42px',
  padding: '6px 10px',
  borderRadius: '6px',
  border: '1px solid #d5dde7',
  background: '#ffffff',
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '6px',
};

const yellowChipStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '4px 9px',
  borderRadius: '4px',
  background: '#fef3c7',
  border: '1px solid #fde68a',
  color: '#334155',
  fontSize: '11.5px',
  fontWeight: 600,
};

const chipInputStyle = {
  flex: 1,
  minWidth: '140px',
  border: 'none',
  outline: 'none',
  fontSize: '13px',
  color: '#1e293b',
  background: 'transparent',
};

const rxTdStyle = {
  padding: '7px 8px',
  borderRight: '1px solid #e2e8f0',
  verticalAlign: 'middle',
};

const tableInputStyle = {
  width: '100%',
  border: 'none',
  outline: 'none',
  background: 'transparent',
  fontSize: '12.5px',
  color: '#334155',
};

const tableSelectStyle = {
  width: '100%',
  border: 'none',
  outline: 'none',
  background: 'transparent',
  fontSize: '12.5px',
  color: '#334155',
  cursor: 'pointer',
};

const footerIconBtnStyle = {
  width: '34px',
  height: '34px',
  borderRadius: '6px',
  border: '1px solid #e2e8f0',
  background: '#ffffff',
  display: 'grid',
  placeItems: 'center',
  cursor: 'pointer',
};
