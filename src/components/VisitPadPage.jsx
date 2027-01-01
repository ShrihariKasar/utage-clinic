import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  ClipboardList,
  Eye,
  FileCheck,
  FileText,
  FlaskConical,
  History,
  Mail,
  Mic,
  Pencil,
  Phone,
  Pill,
  Printer,
  User,
  X,
} from 'lucide-react';
import {
  createEegOrder,
  createVisitRecord,
  deletePatientDocument,
  deleteVisitTemplateApi,
  fetchEegOrders,
  fetchVisitPad,
  fetchVisitTemplatesApi,
  sendAppointmentSession,
  updatePatientTags,
  uploadPatientDocument,
} from '../api/client';
import CreateVisitEditor from './CreateVisitEditor';
import { CenterNotificationModal, DeleteConfirmModal } from './CenterActionModal';
import { deleteSavedPrescription, getSavedPrescriptions } from '../utils/savedPrescriptions';
import { seedClinicalSuggestionsFromVisits } from '../utils/clinicalSuggestions';

function formatVisitDate(isoDate) {
  if (!isoDate) return '--';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const day = String(d.getDate()).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${day}-${months[d.getMonth()]}-${d.getFullYear()}`;
}

function getDateParts(isoDate) {
  if (!isoDate) return { day: '--', month: '' };
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return { day: isoDate, month: '' };
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return {
    day: String(d.getDate()).padStart(2, '0'),
    month: months[d.getMonth()],
  };
}

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

export default function VisitPadPage({
  appointment,
  refreshKey = 0,
  openCreateVisitKey = 0,
  onBack,
  onOpenAIScribe,
  onVisitSaved,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedVisitId, setSelectedVisitId] = useState(null);
  const [showAllDates, setShowAllDates] = useState(false);
  const [activeRail, setActiveRail] = useState('Case History');
  const [creatingVisit, setCreatingVisit] = useState(false);
  const [editingVisit, setEditingVisit] = useState(null);
  const [templateToApply, setTemplateToApply] = useState(null);
  const [pendingDeleteTplIdx, setPendingDeleteTplIdx] = useState(null);
  const [tagInputOpen, setTagInputOpen] = useState(false);
  const [newTagText, setNewTagText] = useState('');
  const [actionToast, setActionToast] = useState('');
  const [savingVisit, setSavingVisit] = useState(false);
  const [formResponses, setFormResponses] = useState({});
  const [savingForms, setSavingForms] = useState(false);
  const [newTestText, setNewTestText] = useState('');
  const [savingTest, setSavingTest] = useState(false);
  const [patientDocs, setPatientDocs] = useState([]);
  const [pendingDeleteDocId, setPendingDeleteDocId] = useState(null);
  const [pendingDeleteRxId, setPendingDeleteRxId] = useState(null);
  const [loadError, setLoadError] = useState('');

  const loadVisitPad = useCallback(async () => {
    if (!appointment?.id) return;
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetchVisitPad(appointment.id);
      setData(res);
      setFormResponses(res.latest_form_responses || {});
      setPatientDocs(Array.isArray(res.patient?.documents) ? res.patient.documents : []);
      if (Array.isArray(res.past_visits)) {
        seedClinicalSuggestionsFromVisits(res.past_visits);
      }
      if (res.past_visits?.length > 0) {
        setSelectedVisitId((prev) =>
          res.past_visits.some((v) => v.id === prev) ? prev : res.past_visits[0].id
        );
      }
    } catch (err) {
      setLoadError(err?.response?.data?.detail || 'Unable to load Visit Pad for this appointment.');
    } finally {
      setLoading(false);
    }
  }, [appointment?.id]);

  useEffect(() => {
    loadVisitPad();
  }, [loadVisitPad, refreshKey]);

  useEffect(() => {
    if (openCreateVisitKey > 0) {
      setActiveRail('Case History');
      setCreatingVisit(true);
    }
  }, [openCreateVisitKey]);

  const showToast = (msg) => {
    setActionToast(msg);
    setTimeout(() => setActionToast(''), 3200);
  };

  const handleAddTag = async (e) => {
    e.preventDefault();
    if (!newTagText.trim() || !data?.patient) return;
    try {
      const nextTags = Array.from(new Set([...(data.patient.tags || []), newTagText.trim()]));
      const res = await updatePatientTags(data.patient.id, nextTags);
      setData((prev) => ({
        ...prev,
        patient: { ...prev.patient, tags: res.tags },
      }));
      setNewTagText('');
      setTagInputOpen(false);
    } catch (err) {
      showToast(err?.response?.data?.detail || 'Failed to update patient tag.');
    }
  };

  const handleRemoveTag = async (tagToRemove) => {
    if (!data?.patient) return;
    try {
      const nextTags = (data.patient.tags || []).filter((t) => t !== tagToRemove);
      const res = await updatePatientTags(data.patient.id, nextTags);
      setData((prev) => ({
        ...prev,
        patient: { ...prev.patient, tags: res.tags },
      }));
    } catch (err) {
      showToast(err?.response?.data?.detail || 'Failed to remove patient tag.');
    }
  };

  const handleSaveNewVisit = async (payload, endConsultation) => {
    setSavingVisit(true);
    try {
      const isEditing = Boolean(editingVisit?.id);
      const res = await createVisitRecord(appointment.id, {
        ...payload,
        ...(isEditing ? { visit_id: editingVisit.id } : {}),
        form_responses: formResponses,
      });
      setData(res);
      setFormResponses(res.latest_form_responses || formResponses);
      if (Array.isArray(res.past_visits)) {
        seedClinicalSuggestionsFromVisits(res.past_visits);
      }
      if (isEditing) {
        setSelectedVisitId(editingVisit.id);
      } else if (res.past_visits?.length > 0) {
        setSelectedVisitId(res.past_visits[0].id);
      }
      setEditingVisit(null);
      onVisitSaved?.();
      if (endConsultation) {
        setCreatingVisit(false);
        showToast(isEditing ? 'Saved visit updated successfully.' : 'Consultation ended & visit saved.');
      } else {
        setCreatingVisit(false);
        showToast(isEditing ? 'Saved visit updated successfully.' : 'Visit & Rx saved successfully.');
      }
    } catch (err) {
      showToast(err?.response?.data?.detail || 'Failed to save visit record.');
    } finally {
      setSavingVisit(false);
    }
  };

  if (loading && !data) {
    return (
      <div style={{ padding: '48px 24px', textAlign: 'center', color: '#64748b' }}>
        Loading patient Visit Pad...
      </div>
    );
  }

  if (loadError && !data) {
    return (
      <div style={{ padding: '48px 24px', display: 'grid', justifyItems: 'center', gap: '12px' }}>
        <div style={{ fontSize: '14px', fontWeight: 600, color: '#dc2626' }}>{loadError}</div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            type="button"
            onClick={loadVisitPad}
            style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', cursor: 'pointer', fontWeight: 600 }}
          >
            Retry
          </button>
          <button
            type="button"
            onClick={onBack}
            style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: '#1f2d52', color: '#ffffff', cursor: 'pointer', fontWeight: 600 }}
          >
            Back to Appointments
          </button>
        </div>
      </div>
    );
  }

  const patient = data?.patient || {};
  const assignedForms = data?.assigned_forms || [];
  const visitSummary = data?.visit_summary || { visit_number: 1, past_visits_count: 0, late_days: 0 };
  const pastVisits = data?.past_visits || [];
  const activeVisit = pastVisits.find((v) => v.id === selectedVisitId) || pastVisits[0] || null;

  const handleSaveAssignedForms = async () => {
    setSavingForms(true);
    try {
      const res = await createVisitRecord(appointment.id, {
        chief_complaints: activeVisit?.chief_complaints || 'Clinical Form Assessment',
        diagnosis: activeVisit?.diagnosis || '',
        prescriptions: activeVisit?.prescriptions || [],
        advice: activeVisit?.advice || '',
        tests_requested: activeVisit?.tests_requested || '',
        form_responses: formResponses,
        mark_reviewed: false,
      });
      setData(res);
      setFormResponses(res.latest_form_responses || formResponses);
      onVisitSaved?.();
      showToast('Form data saved for patient - it will carry forward on future visits.');
    } catch (err) {
      showToast(err?.response?.data?.detail || 'Failed to save form responses.');
    } finally {
      setSavingForms(false);
    }
  };

  const visibleVisits = showAllDates ? pastVisits : pastVisits.slice(0, 3);
  const remainingCount = Math.max(0, pastVisits.length - 3);

  const railItems = [
    { label: 'Documents', icon: FileText },
    { label: 'Case History', icon: ClipboardList },
    { label: 'Tests', icon: FlaskConical },
    { label: 'Forms', icon: FileCheck },
    { label: 'Patient Logs', icon: History },
    { label: 'Saved Template', icon: BookOpen },
    ...( (() => {
      try {
        return JSON.parse(localStorage.getItem('uh_user') || '{}')?.role === 'therapist' ? [] : [{ label: 'Saved Prescriptions', icon: Pill }];
      } catch {
        return [{ label: 'Saved Prescriptions', icon: Pill }];
      }
    })() ),
  ];

  return (
    <div style={{ width: '100%', minHeight: 'calc(100vh - 62px)', display: 'flex', flexDirection: 'column', background: '#e5e9f0' }}>
      {/* TOP PATIENT HEADER BAR (matching uploaded screenshot) */}
      <div
        style={{
          background: '#ffffff',
          borderBottom: '1px solid #d5dde7',
          padding: '10px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '14px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <User size={18} color="#475569" />
            <div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>
                {patient.full_name} ({patient.age} Y, {patient.gender})
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                {patient.patient_code} | {patient.phone}
              </div>
            </div>
          </div>

          {/* Patient Tags + "+ tag" button */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', position: 'relative' }}>
            {(patient.tags || []).map((tag) => (
              <span
                key={tag}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '3px 9px',
                  borderRadius: '999px',
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  color: '#1d4ed8',
                  fontSize: '11.5px',
                  fontWeight: 600,
                }}
              >
                {tag}
                <button
                  type="button"
                  onClick={() => handleRemoveTag(tag)}
                  style={{ background: 'transparent', border: 'none', padding: 0, cursor: 'pointer', color: '#1d4ed8', display: 'grid' }}
                >
                  <X size={11} />
                </button>
              </span>
            ))}

            <button
              type="button"
              onClick={() => setTagInputOpen((v) => !v)}
              style={{
                padding: '3px 10px',
                borderRadius: '999px',
                border: '1px solid #cbd5e1',
                background: '#f8fafc',
                color: '#475569',
                fontSize: '11.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              + tag
            </button>

            {tagInputOpen && (
              <form
                onSubmit={handleAddTag}
                style={{
                  position: 'absolute',
                  top: '110%',
                  left: 0,
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  padding: '6px',
                  display: 'flex',
                  gap: '6px',
                  boxShadow: '0 10px 24px rgba(15, 23, 42, 0.14)',
                  zIndex: 30,
                }}
              >
                <input
                  value={newTagText}
                  onChange={(e) => setNewTagText(e.target.value)}
                  placeholder="Add tag..."
                  autoFocus
                  style={{
                    width: '120px',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    fontSize: '12px',
                    outline: 'none',
                  }}
                />
                <button
                  type="submit"
                  style={{
                    padding: '4px 10px',
                    borderRadius: '6px',
                    border: 'none',
                    background: '#2563eb',
                    color: '#fff',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Add
                </button>
              </form>
            )}
          </div>

          {/* Call Pill Button */}
          <a
            href={`tel:${patient.phone}`}
            onClick={(e) => {
              e.preventDefault();
              showToast(`Calling ${patient.full_name} at ${patient.phone}`);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '5px 14px',
              borderRadius: '6px',
              border: '1px solid #93c5fd',
              background: '#eff6ff',
              color: '#2563eb',
              fontSize: '12px',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            <Phone size={12} />
            Call
          </a>
        </div>

        {/* Right Controls: AI Voice Scribe + Back */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => onOpenAIScribe(data?.appointment || appointment)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 14px',
              borderRadius: '7px',
              border: 'none',
              background: 'linear-gradient(135deg, #1f2d52, #059669)',
              color: '#ffffff',
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <Mic size={14} />
            AI Voice Scribe
          </motion.button>

          <button
            type="button"
            onClick={onBack}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 13px',
              borderRadius: '7px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#334155',
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <ArrowLeft size={14} />
            Back
          </button>
        </div>
      </div>

      {/* BODY: Left Slim Rail + Right Visit Pad Canvas */}
      <div className="visitpad-body" style={{ flex: 1, display: 'flex', alignItems: 'stretch', minWidth: 0 }}>
        {/* Left Slim Icon Sidebar */}
        <aside
          className="visitpad-rail"
          style={{
            width: '70px',
            background: '#ffffff',
            borderRight: '1px solid #d5dde7',
            padding: '10px 4px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            flexShrink: 0,
          }}
        >
          {railItems.map((item) => {
            const Icon = item.icon;
            const active = activeRail === item.label;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  setActiveRail(item.label);
                  setCreatingVisit(false);
                }}
                style={{
                  padding: '8px 4px',
                  borderRadius: '8px',
                  border: 'none',
                  background: active ? '#eff6ff' : 'transparent',
                  color: active ? '#2563eb' : '#475569',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '4px',
                  cursor: 'pointer',
                  fontSize: '10.5px',
                  fontWeight: active ? 700 : 500,
                  textAlign: 'center',
                  lineHeight: 1.2,
                }}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Right Main Visit Pad Area */}
        {creatingVisit ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0 }}>
            <CreateVisitEditor
              visitNumber={editingVisit ? editingVisit.visit_number : visitSummary.visit_number}
              editingVisit={editingVisit}
              pastVisits={pastVisits}
              latestVisit={pastVisits[0] || null}
              aiSummary={editingVisit ? null : (data?.appointment?.ai_summary || null)}
              aiNotes={editingVisit ? '' : (data?.appointment?.notes || '')}
              initialTemplate={templateToApply}
              patientContext={{
                patient_id: patient?.id || '',
                patient_name: patient?.full_name || patient?.name || 'Patient',
                patient_uhid: patient?.patient_code || patient?.uhid || '',
                patient_age: patient?.age ?? '',
                patient_gender: patient?.gender || '',
                patient_phone: patient?.phone || '',
                clinic_id: data?.appointment?.clinic_id || '',
                doctor_name: data?.appointment?.doctor_name || '',
                appointment_id: data?.appointment?.id || null,
              }}
              saving={savingVisit}
              onSaveForms={assignedForms.length > 0 ? handleSaveAssignedForms : null}
              savingForms={savingForms}
              onViewPast={() => {
                setTemplateToApply(null);
                setEditingVisit(null);
                setCreatingVisit(false);
              }}
              onSaveVisit={handleSaveNewVisit}
              onNotify={showToast}
            />
            {assignedForms.length > 0 && (
              <div style={{ padding: '0 18px 24px' }}>
                <AssignedDoctorFormsPanel
                  assignedForms={assignedForms}
                  formResponses={formResponses}
                  onChangeField={(tplFilename, fieldKey, value) =>
                    setFormResponses((prev) => ({
                      ...prev,
                      [tplFilename]: {
                        ...(prev[tplFilename] || {}),
                        [fieldKey]: value,
                      },
                    }))
                  }
                  onSaveForms={handleSaveAssignedForms}
                  saving={savingForms}
                  patient={patient}
                  appointment={data?.appointment}
                  onBack={() => setActiveRail('Case History')}
                  inlineMode={true}
                />
              </div>
            )}
          </div>
        ) : (
        <div className="visitpad-main" style={{ flex: 1, padding: '14px 18px 28px', display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0 }}>
          {/* Top Centered Create New Visit Card (Case History only) */}
          {activeRail === 'Case History' && (
            <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              background: '#ffffff',
              borderRadius: '8px',
              border: '1px solid #d5dde7',
              padding: '20px 18px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '12px',
              boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)',
            }}
          >
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => setCreatingVisit(true)}
              style={{
                padding: '9px 22px',
                borderRadius: '6px',
                border: 'none',
                background: '#059669',
                color: '#ffffff',
                fontSize: '13.5px',
                fontWeight: 600,
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(5, 150, 105, 0.28)',
              }}
            >
              Create New Visit
            </motion.button>

            <div style={{ fontSize: '13px', color: '#475569', textAlign: 'center' }}>
              <span>{ordinal(visitSummary.visit_number)} Visit</span>
              <span style={{ margin: '0 8px', color: '#cbd5e1' }}>|</span>
              <span>
                Since : <strong style={{ color: '#1e293b' }}>{formatVisitDate(visitSummary.since_date)}</strong>
              </span>
              {visitSummary.next_visit_date && (
                <>
                  <span style={{ margin: '0 8px', color: '#cbd5e1' }}>|</span>
                  <span>
                    Next Visit :{' '}
                    <strong style={{ color: '#1e293b' }}>
                      {formatVisitDate(visitSummary.next_visit_date)}
                    </strong>{' '}
                    {visitSummary.late_days > 0 && (
                      <span style={{ color: '#dc2626', fontWeight: 600 }}>
                        (Patient is late by {visitSummary.late_days} Days)
                      </span>
                    )}
                  </span>
                </>
              )}
            </div>
            </motion.div>
          )}

          {/* Contextual Left Rail Panels (each tab shown separately) */}
          {activeRail === 'Forms' ? (
            <AssignedDoctorFormsPanel
              assignedForms={assignedForms}
              formResponses={formResponses}
              onChangeField={(tplFilename, fieldKey, value) =>
                setFormResponses((prev) => ({
                  ...prev,
                  [tplFilename]: {
                    ...(prev[tplFilename] || {}),
                    [fieldKey]: value,
                  },
                }))
              }
              onSaveForms={handleSaveAssignedForms}
              saving={savingForms}
              patient={patient}
              onBack={() => setActiveRail('Case History')}
            />
          ) : activeRail === 'Documents' ? (
            <VisitDocumentsPanel
              patient={patient}
              docs={patientDocs}
              pastVisits={pastVisits}
              onUploadDoc={async (docItem) => {
                if (!patient.id) return;
                try {
                  const res = await uploadPatientDocument(patient.id, docItem);
                  setPatientDocs(res.documents || []);
                  showToast(`Uploaded "${docItem.name}"`);
                } catch (err) {
                  showToast(err?.response?.data?.detail || 'Failed to upload document.');
                }
              }}
              onDeleteDoc={(docId) => {
                setPendingDeleteDocId(docId);
              }}
              onBack={() => setActiveRail('Case History')}
            />
          ) : activeRail === 'Tests' ? (
            <VisitTestsPanel
              patient={patient}
              pastVisits={pastVisits}
              newTestText={newTestText}
              setNewTestText={setNewTestText}
              saving={savingTest}
              onAddTest={async (e) => {
                e.preventDefault();
                if (!newTestText.trim()) return;
                setSavingTest(true);
                try {
                  const res = await createVisitRecord(appointment.id, {
                    chief_complaints: activeVisit?.chief_complaints || 'Lab / Therapy Test Request',
                    diagnosis: activeVisit?.diagnosis || '',
                    prescriptions: activeVisit?.prescriptions || [],
                    advice: activeVisit?.advice || '',
                    tests_requested: newTestText.trim(),
                    form_responses: formResponses,
                    mark_reviewed: false,
                  });
                  setData(res);
                  setNewTestText('');
                  onVisitSaved?.();
                  showToast('Test request saved to patient record.');
                } catch (err) {
                  showToast(err?.response?.data?.detail || 'Failed to save test request.');
                } finally {
                  setSavingTest(false);
                }
              }}
              onBack={() => setActiveRail('Case History')}
            />
          ) : activeRail === 'Patient Logs' ? (
            <VisitLogsPanel
              patient={patient}
              appointment={data?.appointment}
              pastVisits={pastVisits}
              visitSummary={visitSummary}
              onSelectVisit={(visitId) => {
                setSelectedVisitId(visitId);
                setActiveRail('Case History');
              }}
              onBack={() => setActiveRail('Case History')}
            />
          ) : activeRail === 'Saved Template' ? (
            <SavedTemplatesPanel
              onApplyTemplate={(tpl) => {
                setTemplateToApply(tpl);
                setActiveRail('Case History');
                setCreatingVisit(true);
                showToast('Template loaded into Create New Visit.');
              }}
              onRequestDelete={(idx) => setPendingDeleteTplIdx(idx)}
              deleteTrigger={pendingDeleteTplIdx}
              onBack={() => setActiveRail('Case History')}
            />
          ) : activeRail === 'Saved Prescriptions' ? (
            <SavedPrescriptionsPanel
              patient={patient}
              pastVisits={pastVisits}
              deleteTrigger={pendingDeleteRxId}
              onApplyPrescription={(rxItem) => {
                setTemplateToApply({
                  complaints: rxItem.complaints || [],
                  diagnosis: rxItem.diagnosis || [],
                  prescriptions: rxItem.prescriptions || [],
                  advice: rxItem.advice || '',
                  tests: rxItem.tests || [],
                });
                setActiveRail('Case History');
                setCreatingVisit(true);
                showToast('Prescription loaded into Create New Visit.');
              }}
              onRequestDelete={(rxId) => setPendingDeleteRxId(rxId)}
              onBack={() => setActiveRail('Case History')}
            />
          ) : (
            /* PAST VISITS TIMELINE + DETAIL SHEET (Case History only) */
            <div>
            <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#334155', marginBottom: '10px' }}>
              Past Visits
            </div>

            {pastVisits.length === 0 ? (
              <div
                style={{
                  background: '#ffffff',
                  border: '1px solid #d5dde7',
                  borderRadius: '8px',
                  padding: '32px',
                  textAlign: 'center',
                  color: '#64748b',
                  fontSize: '13.5px',
                }}
              >
                No past visits recorded yet. Click <strong>Create New Visit</strong> above to record the first clinical visit.
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px' }}>
                {/* Left Vertical Date Pills */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', flexShrink: 0 }}>
                  {visibleVisits.map((visit) => {
                    const { day, month } = getDateParts(visit.visit_date);
                    const isSelected = activeVisit?.id === visit.id;
                    return (
                      <motion.button
                        key={visit.id}
                        type="button"
                        whileHover={{ scale: 1.04 }}
                        whileTap={{ scale: 0.96 }}
                        onClick={() => setSelectedVisitId(visit.id)}
                        style={{
                          width: '54px',
                          height: '56px',
                          borderRadius: '8px',
                          border: isSelected ? '1.5px solid #2563eb' : '1px solid #d5dde7',
                          background: '#ffffff',
                          color: isSelected ? '#2563eb' : '#334155',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          boxShadow: isSelected ? '0 4px 12px rgba(37, 99, 235, 0.14)' : 'none',
                        }}
                      >
                        <span style={{ fontSize: '14px', fontWeight: 700, lineHeight: 1.15 }}>{day}</span>
                        <span style={{ fontSize: '11.5px', fontWeight: 500 }}>{month}</span>
                      </motion.button>
                    );
                  })}

                  {remainingCount > 0 && !showAllDates && (
                    <button
                      type="button"
                      onClick={() => setShowAllDates(true)}
                      style={{
                        width: '54px',
                        height: '46px',
                        borderRadius: '8px',
                        border: '1px solid #d5dde7',
                        background: '#ffffff',
                        color: '#2563eb',
                        fontSize: '12.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      + {remainingCount}
                    </button>
                  )}
                </div>

                {/* Main Past Visit Card */}
                {activeVisit && (
                  <motion.div
                    key={activeVisit.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22 }}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      background: '#ffffff',
                      border: '1px solid #d5dde7',
                      borderRadius: '8px',
                      boxShadow: '0 2px 10px rgba(15, 23, 42, 0.05)',
                      overflow: 'hidden',
                    }}
                  >
                    {/* Visit Header: Date By Doctor + Print / Email */}
                    <div
                      style={{
                        padding: '13px 18px',
                        borderBottom: '1px solid #e2e8f0',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#334155' }}>
                        {formatVisitDate(activeVisit.visit_date)} By : {activeVisit.doctor_name}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                        <button
                          type="button"
                          onClick={() => {
                            setTemplateToApply(null);
                            setEditingVisit(activeVisit);
                            setCreatingVisit(true);
                          }}
                          style={{ ...sheetActionBtnStyle, color: '#0f4c5c', fontWeight: 700 }}
                        >
                          <Pencil size={14} />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          style={sheetActionBtnStyle}
                        >
                          <Printer size={14} />
                          Print
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await sendAppointmentSession(appointment.id, {
                                channel: 'Email',
                                recipient_type: 'Patient',
                                recipient_email: patient.email || '',
                                recipient_phone: patient.phone || '',
                                note: `Prescription (${formatVisitDate(activeVisit.visit_date)})`,
                              });
                              await loadVisitPad();
                              showToast(`Prescription emailed & logged for ${patient.full_name}.`);
                            } catch (err) {
                              showToast(err?.response?.data?.detail || 'Failed to send prescription email.');
                            }
                          }}
                          style={sheetActionBtnStyle}
                        >
                          <Mail size={14} />
                          Email
                        </button>
                      </div>
                    </div>

                    {/* Visit Body */}
                    <div style={{ padding: '16px 18px', display: 'grid', gap: '14px', fontSize: '12.5px', color: '#334155' }}>
                      {/* Chief Complaints */}
                      <div>
                        <div style={sectionTitleStyle}>Chief Complaints:</div>
                        <div style={{ whiteSpace: 'pre-line', lineHeight: 1.55, color: '#475569' }}>
                          {activeVisit.chief_complaints || '--'}
                        </div>
                      </div>

                      {/* Diagnosis */}
                      <div>
                        <div style={sectionTitleStyle}>Diagnosis:</div>
                        <div style={{ whiteSpace: 'pre-line', lineHeight: 1.55, color: '#475569' }}>
                          {activeVisit.diagnosis || '--'}
                        </div>
                      </div>

                      {/* Rx Table */}
                      <div>
                        <div style={sectionTitleStyle}>Rx:</div>
                        <div style={{ width: '100%', overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '4px' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '780px', textAlign: 'left' }}>
                            <thead>
                              <tr style={{ background: '#edf2fb', borderBottom: '1px solid #dce3ec' }}>
                                {['#', 'Type', 'Medicine', 'Dosage', 'Unit', 'When', 'Frequency', 'Duration', 'Qty', 'Notes'].map((col) => (
                                  <th
                                    key={col}
                                    style={{
                                      padding: '8px 10px',
                                      fontSize: '12px',
                                      fontWeight: 600,
                                      color: '#334155',
                                    }}
                                  >
                                    {col}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {(activeVisit.prescriptions || []).length === 0 ? (
                                <tr>
                                  <td colSpan={10} style={{ padding: '12px', textAlign: 'center', color: '#94a3b8' }}>
                                    No medicines prescribed in this visit.
                                  </td>
                                </tr>
                              ) : (
                                activeVisit.prescriptions.map((med, idx) => (
                                  <tr key={idx} style={{ borderBottom: '1px solid #eef2f7' }}>
                                    <td style={rxCellStyle}>{idx + 1}</td>
                                    <td style={rxCellStyle}>{med.type}</td>
                                    <td style={{ ...rxCellStyle, fontWeight: 700, color: '#1e293b' }}>{med.medicine}</td>
                                    <td style={rxCellStyle}>{med.dosage}</td>
                                    <td style={rxCellStyle}>{med.unit}</td>
                                    <td style={rxCellStyle}>{med.when}</td>
                                    <td style={rxCellStyle}>{med.frequency}</td>
                                    <td style={rxCellStyle}>{med.duration}</td>
                                    <td style={rxCellStyle}>{med.qty || ''}</td>
                                    <td style={rxCellStyle}>{med.notes || ''}</td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Advice */}
                      <div>
                        <span style={{ ...sectionTitleStyle, display: 'inline', marginRight: '6px' }}>Advice:</span>
                        <span style={{ color: '#334155' }}>{activeVisit.advice || '--'}</span>
                      </div>

                      {/* Referred to */}
                      <div>
                        <div style={sectionTitleStyle}>Referred to:</div>
                        <div style={{ color: '#475569' }}>{activeVisit.referred_to || '--'}</div>
                      </div>

                      {/* Tests Requested */}
                      <div>
                        <div style={sectionTitleStyle}>Tests Requested:</div>
                        <div style={{ color: '#475569' }}>{activeVisit.tests_requested || '--'}</div>
                      </div>

                      {/* Next Visit */}
                      <div>
                        <div style={sectionTitleStyle}>Next Visit:</div>
                        <div style={{ color: '#334155' }}>{formatVisitDate(activeVisit.next_visit_date)}</div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>
            )}
          </div>
          )}
        </div>
        )}
      </div>

      <CenterNotificationModal
        message={actionToast}
        onClose={() => setActionToast('')}
      />
      <DeleteConfirmModal
        isOpen={Boolean(pendingDeleteDocId)}
        title="Delete Document"
        message="Do you really want to delete this patient document? This action cannot be undone."
        onCancel={() => setPendingDeleteDocId(null)}
        onConfirm={async () => {
          const docId = pendingDeleteDocId;
          setPendingDeleteDocId(null);
          if (!patient.id || !docId) return;
          try {
            const res = await deletePatientDocument(patient.id, docId);
            setPatientDocs(res.documents || []);
            showToast('Document removed.');
          } catch (err) {
            showToast(err?.response?.data?.detail || 'Failed to delete document.');
          }
        }}
      />
      <DeleteConfirmModal
        isOpen={pendingDeleteTplIdx !== null}
        title="Delete Saved Template"
        message="Do you really want to delete this saved visit template?"
        onCancel={() => setPendingDeleteTplIdx(null)}
        onConfirm={() => {
          const idx = pendingDeleteTplIdx;
          setPendingDeleteTplIdx(null);
          try {
            const list = JSON.parse(localStorage.getItem('uh_visit_templates') || '[]');
            const target = Array.isArray(list) ? list[idx] : null;
            if (target?.db_id) {
              deleteVisitTemplateApi(target.db_id).catch(() => {});
            }
            const next = Array.isArray(list) ? list.filter((_, i) => i !== idx) : [];
            localStorage.setItem('uh_visit_templates', JSON.stringify(next));
            if (next.length === 0) {
              localStorage.removeItem('uh_visit_template');
            } else {
              localStorage.setItem('uh_visit_template', JSON.stringify(next[0]));
            }
            showToast('Saved template deleted.');
          } catch {
            localStorage.removeItem('uh_visit_template');
            localStorage.removeItem('uh_visit_templates');
            showToast('Saved template deleted.');
          }
        }}
      />
      <DeleteConfirmModal
        isOpen={pendingDeleteRxId !== null}
        title="Delete Saved Prescription"
        message="Do you really want to delete this saved prescription?"
        onCancel={() => setPendingDeleteRxId(null)}
        onConfirm={() => {
          const rxId = pendingDeleteRxId;
          setPendingDeleteRxId(null);
          deleteSavedPrescription(rxId);
          showToast('Saved prescription deleted.');
        }}
      />
    </div>
  );
}

const sectionTitleStyle = {
  fontWeight: 700,
  color: '#1e293b',
  marginBottom: '4px',
  fontSize: '12.5px',
};

const rxCellStyle = {
  padding: '9px 10px',
  fontSize: '12px',
  color: '#334155',
};

function AssignedDoctorFormsPanel({
  assignedForms,
  formResponses,
  onChangeField,
  onSaveForms,
  saving,
  patient,
  appointment,
  onBack,
  inlineMode = false,
}) {
  const [selectedFormKey, setSelectedFormKey] = useState(
    () => assignedForms[0]?.template_filename || ''
  );

  useEffect(() => {
    if (assignedForms.length === 0) return;
    if (!assignedForms.some((f) => f.template_filename === selectedFormKey)) {
      setSelectedFormKey(assignedForms[0].template_filename);
    }
  }, [assignedForms, selectedFormKey]);

  const visibleForms = assignedForms.filter(
    (f) => f.template_filename === (selectedFormKey || assignedForms[0]?.template_filename)
  );

  const splitMultiParts = (text) => {
    const colonMatches = [...text.matchAll(/([A-Za-z0-9\s/().-]+?:)/g)];
    if (colonMatches.length >= 2) {
      return colonMatches.map((m) => m[1].replace(/:$/, '').trim()).filter(Boolean);
    }
    const trimmed = text.trim();
    if (/[-–—]\s*$/.test(trimmed)) {
      const dashParts = trimmed
        .split(/\s+[-–—]+(?:\s+|$)|[-–—]+$/)
        .map((p) => p.replace(/[:;]+$/, '').trim())
        .filter(Boolean);
      if (dashParts.length >= 2) return dashParts;
    }
    return null;
  };

  const isSectionHeading = (text) => {
    const trimmed = text.trim();
    if (/[:\-–—;]$/.test(trimmed)) return false;
    if (/^(\d+\.|[A-Z]\.|[IVX]+\.)\s+/.test(trimmed)) return true;
    const letters = trimmed.replace(/[^A-Za-z]/g, '');
    return letters.length >= 4 && letters === letters.toUpperCase() && !trimmed.includes(':');
  };

  const getAutoFillValue = (rawLabel) => {
    const key = String(rawLabel || '')
      .toLowerCase()
      .replace(/[:\-–—;.*]+$/g, '')
      .trim();
    if (!key) return '';
    const ai = appointment?.ai_summary || {};
    if (key === 'name' || key === 'patient name' || key === 'child name' || key === 'full name') {
      return patient?.full_name || '';
    }
    if (key === 'age') {
      return patient?.age !== undefined && patient?.age !== null && patient?.age !== ''
        ? `${patient.age} ${patient.age_unit || 'Years'}`
        : '';
    }
    if (key === 'sex' || key === 'gender') {
      return patient?.gender || '';
    }
    if (key.includes('reg no') || key.includes('reg. no') || key.includes('registration') || key === 'patient id' || key === 'uhid') {
      return patient?.patient_code || '';
    }
    if (
      key === 'language' ||
      key === 'language spoken' ||
      key === 'languages spoken' ||
      key === 'preferred language' ||
      key === 'mother tongue' ||
      key === 'home language'
    ) {
      return patient?.preferred_language || '';
    }
    if (key === 'address' || key === 'residence' || key === 'city') {
      return patient?.address || patient?.city || '';
    }
    if (
      key.includes('phone') ||
      key.includes('mobile') ||
      key === 'contact' ||
      key === 'contact no' ||
      key === 'contact no.' ||
      key === 'contact number' ||
      key === 'contact details' ||
      key === 'contact info' ||
      key === 'telephone' ||
      key === 'tel'
    ) {
      return patient?.phone || '';
    }
    if (key === 'email' || key === 'e-mail') {
      return patient?.email || '';
    }
    if (key === 'dob' || key.includes('date of birth')) {
      return patient?.date_of_birth || '';
    }
    if (
      key === 'parent' ||
      key === 'parent name' ||
      key === 'parents name' ||
      key === 'guardian' ||
      key === 'guardian name' ||
      key === 'parent / guardian' ||
      key === 'parent/guardian' ||
      key === 'parent / guardian name'
    ) {
      return patient?.guardian_name || '';
    }
    if (key.includes('chief complaint')) {
      if (Array.isArray(ai.chief_complaints) && ai.chief_complaints.length > 0) {
        return ai.chief_complaints.join(', ');
      }
      return appointment?.chief_complaint || appointment?.purpose || '';
    }
    if (key.includes('on examination') && Array.isArray(ai.vitals_and_observations) && ai.vitals_and_observations.length > 0) {
      return ai.vitals_and_observations.join('; ');
    }
    if ((key.includes('provisional diagnosis') || key === 'diagnosis') && ai.concise_summary) {
      return ai.concise_summary;
    }
    if ((key.includes('recommendation') || key === 'advice') && ai.follow_up_plan) {
      return ai.follow_up_plan;
    }
    return '';
  };

  return (
    <div style={{ display: 'grid', gap: '14px' }}>
      {!inlineMode && (
        <div
          style={{
            background: '#ffffff',
            border: '1px solid #d5dde7',
            borderRadius: '10px',
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a' }}>
              Assigned Clinical Forms ({assignedForms.length})
            </div>
            <div style={{ fontSize: '12px', color: '#64748b' }}>
              Saved responses for {patient.full_name} ({patient.patient_code}) automatically carry forward to future visits.
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={onBack}
              style={{
                height: '34px',
                padding: '0 12px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#334155',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Back to Case History
            </button>
            {assignedForms.length > 0 && (
              <button
                type="button"
                disabled={saving}
                onClick={onSaveForms}
                style={{
                  height: '34px',
                  padding: '0 14px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#059669',
                  color: '#ffffff',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: saving ? 'wait' : 'pointer',
                }}
              >
                {saving ? 'Saving...' : 'Save Form for Patient'}
              </button>
            )}
          </div>
        </div>
      )}

      {assignedForms.length === 0 ? (
        <div
          style={{
            background: '#ffffff',
            border: '1px solid #d5dde7',
            borderRadius: '10px',
            padding: '28px',
            textAlign: 'center',
            color: '#64748b',
            fontSize: '13px',
          }}
        >
          No custom clinical forms are assigned to this doctor yet. Super Admin can assign forms in Settings -&gt; Clinical Format Templates.
        </div>
      ) : (
        visibleForms.map((form) => {
          const enabledFields = (form.field_config || []).filter((f) => f.enabled !== false);
          const tplKey = form.template_filename;
          const savedVals = formResponses[tplKey] || {};

          return (
            <div
              key={form.id || tplKey}
              style={{
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '10px',
                padding: '18px 20px',
                display: 'grid',
                gap: '12px',
              }}
            >
              <div
                style={{
                  background: 'linear-gradient(135deg, #0f2544 0%, #164e63 100%)',
                  borderRadius: '10px',
                  padding: '14px 18px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '14px',
                  flexWrap: 'wrap',
                  color: '#ffffff',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        width: '24px',
                        height: '24px',
                        borderRadius: '7px',
                        background: 'linear-gradient(135deg, #10b981, #06b6d4)',
                        display: 'grid',
                        placeItems: 'center',
                        fontWeight: 900,
                        fontSize: '14px',
                        color: '#ffffff',
                      }}
                    >
                      +
                    </span>
                    <span style={{ fontSize: '15px', fontWeight: 800 }}>
                      KindleCare Clinical Assessment Form
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '6px', paddingLeft: '32px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 700, color: '#6ee7b7' }}>{form.template_title}</span>
                    <span style={{ padding: '2px 8px', borderRadius: '999px', background: 'rgba(255,255,255,0.14)', fontSize: '11px', fontWeight: 600, color: '#e2e8f0' }}>
                      {form.category}
                    </span>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  {assignedForms.length > 1 && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(255,255,255,0.12)', padding: '6px 10px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.22)' }}>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: '#cbd5e1' }}>Form:</span>
                      <select
                        value={selectedFormKey}
                        onChange={(e) => setSelectedFormKey(e.target.value)}
                        aria-label="Select Assigned Clinical Form"
                        style={{
                          background: '#0f2544',
                          color: '#ffffff',
                          border: '1px solid rgba(255,255,255,0.28)',
                          borderRadius: '6px',
                          padding: '4px 8px',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          outline: 'none',
                        }}
                      >
                        {assignedForms.map((f) => (
                          <option key={f.id || f.template_filename} value={f.template_filename}>
                            {f.template_title || f.template_filename}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  {appointment && (
                    <div style={{ fontSize: '11px', color: '#e2e8f0', background: 'rgba(255,255,255,0.1)', padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.2)' }}>
                      <div style={{ fontWeight: 700, fontSize: '12px', color: '#ffffff' }}>{appointment.doctor_name}</div>
                      <div style={{ marginTop: '2px', color: '#cbd5e1' }}>
                        Code: <strong style={{ color: '#6ee7b7' }}>{appointment.doctor_code}</strong> • {appointment.clinic_name}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="visitpad-form-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: '10px' }}>
                {enabledFields.map((field) => {
                  const label = (field.label || '').trim();
                  if (!/[A-Za-z0-9]/.test(label)) return null;
                  const fType = field.fieldType || 'auto';
                  const spanCols = field.width === 'third' ? 2 : field.width === 'half' ? 3 : 6;
                  const boxHeight = field.customHeightPx
                    ? `${field.customHeightPx}px`
                    : field.size === 'sm'
                    ? '28px'
                    : field.size === 'lg'
                    ? '68px'
                    : '34px';
                  const boxWidth = field.customWidthPct ? `${field.customWidthPct}%` : '100%';
                  const multiParts = fType === 'auto' ? splitMultiParts(label) : null;

                  if (multiParts) {
                    return (
                      <div
                        key={field.id}
                        style={{
                          gridColumn: `span ${spanCols}`,
                          display: 'grid',
                          gridTemplateColumns: `repeat(${Math.min(multiParts.length, 3)}, minmax(0, 1fr))`,
                          gap: '10px',
                        }}
                      >
                        {multiParts.map((part, idx) => {
                          const pKey = `${field.id}__${idx}`;
                          const savedPart = field.partSizes?.[idx] || {};
                          const pW = savedPart.widthPct ? `${savedPart.widthPct}%` : '100%';
                          const pH = savedPart.heightPx ? `${savedPart.heightPx}px` : boxHeight;
                          const resolvedPartVal =
                            savedVals[pKey] !== undefined && savedVals[pKey] !== ''
                              ? savedVals[pKey]
                              : getAutoFillValue(part);
                          return (
                            <div key={pKey} style={{ display: 'grid', gap: '4px' }}>
                              <label style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>{part}</label>
                              <input
                                type="text"
                                value={resolvedPartVal}
                                onChange={(e) => onChangeField(tplKey, pKey, e.target.value)}
                                placeholder={`Enter ${part.toLowerCase()}...`}
                                style={{
                                  width: pW,
                                  maxWidth: '100%',
                                  height: pH,
                                  borderRadius: '6px',
                                  border: '1px solid #cbd5e1',
                                  padding: '4px 8px',
                                  fontSize: '12.5px',
                                  boxSizing: 'border-box',
                                }}
                              />
                            </div>
                          );
                        })}
                      </div>
                    );
                  }

                  if (fType === 'heading' || (fType === 'auto' && isSectionHeading(label))) {
                    return (
                      <div
                        key={field.id}
                        style={{
                          gridColumn: `span ${spanCols}`,
                          padding: '7px 12px',
                          borderRadius: '6px',
                          background: 'linear-gradient(90deg, #eff6ff 0%, #f0fdfa 100%)',
                          borderLeft: '4px solid #0d9488',
                          fontSize: '12.5px',
                          fontWeight: 800,
                          color: '#0f2544',
                        }}
                      >
                        {label}
                      </div>
                    );
                  }

                  const hasTrailingDelim = /[:\-–—;]+$/.test(label);
                  const inlineDashMatch = label.match(/^([A-Za-z0-9\s/().]+?)\s*[-–—]\s+([A-Za-z0-9\s/().,]+)$/);
                  const isInputLike =
                    fType === 'textarea' ||
                    fType === 'input' ||
                    (fType === 'auto' && (hasTrailingDelim || inlineDashMatch || label.includes('=') || label.includes('__')));

                  if (isInputLike) {
                    const cleanLabel = inlineDashMatch
                      ? inlineDashMatch[1].trim()
                      : label.replace(/[:\-–—;]+$/, '').trim();
                    const ph = inlineDashMatch ? inlineDashMatch[2].trim() : 'Enter clinical notes...';
                    const isMultiline = fType === 'textarea' || (field.customHeightPx && field.customHeightPx >= 46);
                    const resolvedVal =
                      savedVals[field.id] !== undefined && savedVals[field.id] !== ''
                        ? savedVals[field.id]
                        : getAutoFillValue(cleanLabel);
                    return (
                      <div
                        key={field.id}
                        style={{
                          gridColumn: `span ${spanCols}`,
                          display: 'grid',
                          gridTemplateColumns: isMultiline || spanCols < 6 ? '1fr' : 'minmax(160px, 240px) 1fr',
                          alignItems: isMultiline ? 'start' : 'center',
                          gap: isMultiline || spanCols < 6 ? '4px' : '10px',
                        }}
                      >
                        <label style={{ fontSize: '12px', fontWeight: 600, color: '#1e293b' }}>{cleanLabel}</label>
                        {isMultiline ? (
                          <textarea
                            value={resolvedVal}
                            onChange={(e) => onChangeField(tplKey, field.id, e.target.value)}
                            placeholder={ph}
                            style={{
                              width: boxWidth,
                              maxWidth: '100%',
                              height: boxHeight,
                              borderRadius: '6px',
                              border: '1px solid #cbd5e1',
                              padding: '6px 10px',
                              fontSize: '12.5px',
                              boxSizing: 'border-box',
                              resize: 'vertical',
                            }}
                          />
                        ) : (
                          <input
                            type="text"
                            value={resolvedVal}
                            onChange={(e) => onChangeField(tplKey, field.id, e.target.value)}
                            placeholder={ph}
                            style={{
                              width: boxWidth,
                              maxWidth: '100%',
                              height: boxHeight,
                              borderRadius: '6px',
                              border: '1px solid #cbd5e1',
                              padding: '4px 10px',
                              fontSize: '12.5px',
                              boxSizing: 'border-box',
                            }}
                          />
                        )}
                      </div>
                    );
                  }

                  const cbVal = savedVals[field.id] || { checked: false, notes: '' };
                  return (
                    <div
                      key={field.id}
                      style={{
                        gridColumn: `span ${spanCols}`,
                        width: boxWidth,
                        maxWidth: '100%',
                        minWidth: 0,
                        boxSizing: 'border-box',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '8px 12px',
                        padding: '6px 10px',
                        borderRadius: '6px',
                        border: '1px solid #e2e8f0',
                        background: '#f8fafc',
                      }}
                    >
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12.5px', color: '#1e293b', fontWeight: 500, flex: '1 1 140px', minWidth: 0 }}>
                        <input
                          type="checkbox"
                          checked={Boolean(cbVal.checked)}
                          onChange={(e) => onChangeField(tplKey, field.id, { ...cbVal, checked: e.target.checked })}
                          style={{ flexShrink: 0 }}
                        />
                        <span style={{ wordBreak: 'break-word' }}>{label}</span>
                      </label>
                      <input
                        type="text"
                        value={cbVal.notes || ''}
                        onChange={(e) => onChangeField(tplKey, field.id, { ...cbVal, notes: e.target.value })}
                        placeholder="Notes / Score"
                        style={{
                          flex: '1 1 120px',
                          width: '100%',
                          maxWidth: '100%',
                          minWidth: 0,
                          boxSizing: 'border-box',
                          height: '28px',
                          borderRadius: '5px',
                          border: '1px solid #cbd5e1',
                          padding: '2px 8px',
                          fontSize: '12px',
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}

const sheetActionBtnStyle = {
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

function VisitDocumentsPanel({ patient, docs, pastVisits, onUploadDoc, onDeleteDoc, onBack }) {
  const [previewDoc, setPreviewDoc] = useState(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const sizeKb = Math.max(1, Math.round(file.size / 1024));
      onUploadDoc({
        id: `doc-${Date.now()}`,
        name: file.name,
        file_name: file.name,
        sizeKb,
        size_label: `${sizeKb} KB`,
        type: file.type || 'Document',
        uploadedAt: new Date().toLocaleDateString('en-IN'),
        uploaded_at: new Date().toISOString().slice(0, 10),
        dataUrl: typeof reader.result === 'string' ? reader.result : '',
        data_url: typeof reader.result === 'string' ? reader.result : '',
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const getDocUrl = (doc) => doc?.data_url || doc?.dataUrl || '';
  const getDocSize = (doc) => doc?.size_label || (doc?.sizeKb ? `${doc.sizeKb} KB` : '');
  const getDocDate = (doc) => doc?.uploaded_at || doc?.uploadedAt || '';
  const getDocFileName = (doc) => doc?.file_name || doc?.name || 'document';

  const renderPreviewBody = (doc) => {
    const url = getDocUrl(doc);
    if (!url) {
      return (
        <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
          No previewable file data attached to this record.
        </div>
      );
    }
    const lowerUrl = url.toLowerCase();
    const lowerName = getDocFileName(doc).toLowerCase();
    if (lowerUrl.startsWith('data:image/') || /\.(png|jpe?g|webp|gif)$/.test(lowerName)) {
      return (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '12px', background: '#f1f5f9' }}>
          <img
            src={url}
            alt={doc.name}
            style={{ maxWidth: '100%', maxHeight: '70vh', borderRadius: '8px', objectFit: 'contain' }}
          />
        </div>
      );
    }
    if (lowerUrl.startsWith('data:text/plain')) {
      let decoded = '';
      try {
        const idx = url.indexOf(',');
        decoded = idx >= 0 ? decodeURIComponent(url.slice(idx + 1)) : url;
      } catch {
        decoded = url;
      }
      return (
        <pre
          style={{
            margin: 0,
            padding: '16px',
            background: '#f8fafc',
            color: '#0f172a',
            fontSize: '12.5px',
            lineHeight: 1.55,
            whiteSpace: 'pre-wrap',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            maxHeight: '70vh',
            overflowY: 'auto',
          }}
        >
          {decoded}
        </pre>
      );
    }
    return (
      <iframe
        title={doc.name || 'Document Preview'}
        src={url}
        style={{ width: '100%', height: '72vh', border: 'none', background: '#ffffff', display: 'block' }}
      />
    );
  };

  return (
    <div style={{ display: 'grid', gap: '14px' }}>
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #d5dde7',
          borderRadius: '10px',
          padding: '14px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a' }}>
            Patient Documents ({docs.length})
          </div>
          <div style={{ fontSize: '12px', color: '#64748b' }}>
            Upload &amp; manage lab reports, EEG reports, therapy assessments, and referral documents for {patient.full_name}.
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={onBack}
            style={{ minHeight: '34px', padding: '6px 12px', whiteSpace: 'nowrap', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
          >
            Back to Case History
          </button>
          <label
            style={{
              height: '34px',
              padding: '0 14px',
              borderRadius: '8px',
              background: '#2563eb',
              color: '#ffffff',
              fontSize: '12.5px',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              cursor: 'pointer',
            }}
          >
            + Upload Document
            <input type="file" onChange={handleFileChange} style={{ display: 'none' }} />
          </label>
        </div>
      </div>

      <div style={{ background: '#ffffff', border: '1px solid #d5dde7', borderRadius: '10px', padding: '14px 16px', display: 'grid', gap: '10px' }}>
        {docs.length === 0 ? (
          <div style={{ padding: '20px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
            No uploaded documents yet. Click <strong>+ Upload Document</strong> to attach a report or scan.
          </div>
        ) : (
          docs.map((doc) => {
            const url = getDocUrl(doc);
            const sizeStr = getDocSize(doc);
            const dateStr = getDocDate(doc);
            return (
              <div
                key={doc.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                  background: '#f8fafc',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ minWidth: 0, flex: '1 1 220px' }}>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span>{doc.name || doc.title || doc.file_name}</span>
                    {doc.category && (
                      <span style={{ padding: '1px 7px', borderRadius: '999px', background: '#ecfeff', border: '1px solid #a5f3fc', color: '#0f4c5c', fontSize: '10.5px', fontWeight: 700 }}>
                        {doc.category}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                    {[sizeStr, dateStr ? `Uploaded ${dateStr}` : '', doc.uploaded_by ? `by ${doc.uploaded_by}` : '']
                      .filter(Boolean)
                      .join(' • ')}
                  </div>
                  {doc.notes && (
                    <div style={{ fontSize: '11.5px', color: '#334155', marginTop: '3px' }}>
                      {doc.notes}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  {url && (
                    <>
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        style={{
                          padding: '5px 11px',
                          borderRadius: '6px',
                          background: '#1f2d52',
                          border: 'none',
                          color: '#ffffff',
                          fontSize: '11.5px',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          cursor: 'pointer',
                        }}
                      >
                        <Eye size={13} />
                        View Report
                      </button>
                      <a
                        href={url}
                        download={getDocFileName(doc)}
                        style={{ padding: '5px 10px', borderRadius: '6px', background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: '11.5px', fontWeight: 700, textDecoration: 'none' }}
                      >
                        Download
                      </a>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteDoc(doc.id)}
                    style={{ padding: '5px 10px', borderRadius: '6px', background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })
        )}

        {pastVisits.length > 0 && (
          <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '10px', fontSize: '12px', color: '#475569' }}>
            <strong>Visit Summary Sheets Available:</strong> {pastVisits.length} visit records ready to print from Case History.
          </div>
        )}
      </div>

      {/* Inline Document / EEG Report Preview Modal */}
      {previewDoc && (
        <div
          onClick={() => setPreviewDoc(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 'max(8px, env(safe-area-inset-top)) 10px max(8px, env(safe-area-inset-bottom)) 10px',
            boxSizing: 'border-box',
            overflow: 'hidden',
            zIndex: 95,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              minWidth: 0,
              maxWidth: '900px',
              maxHeight: '100%',
              background: '#ffffff',
              borderRadius: '14px',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              boxSizing: 'border-box',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.35)',
            }}
          >
            <div
              style={{
                padding: '12px 16px',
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
              <div>
                <div style={{ fontSize: '15px', fontWeight: 800 }}>
                  {previewDoc.name || previewDoc.title || 'Report Preview'}
                </div>
                <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.8)' }}>
                  {[previewDoc.category, getDocDate(previewDoc), previewDoc.uploaded_by ? `Uploaded by ${previewDoc.uploaded_by}` : '']
                    .filter(Boolean)
                    .join(' • ')}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {getDocUrl(previewDoc) && (
                  <a
                    href={getDocUrl(previewDoc)}
                    download={getDocFileName(previewDoc)}
                    style={{
                      height: '32px',
                      padding: '0 12px',
                      borderRadius: '8px',
                      background: '#10b981',
                      color: '#ffffff',
                      fontSize: '12px',
                      fontWeight: 700,
                      textDecoration: 'none',
                      display: 'inline-flex',
                      alignItems: 'center',
                    }}
                  >
                    Download
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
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
            {previewDoc.notes && (
              <div style={{ padding: '9px 16px', background: '#f0fdfa', borderBottom: '1px solid #99f6e4', fontSize: '12px', color: '#0f4c5c', fontWeight: 600 }}>
                {previewDoc.notes}
              </div>
            )}
            <div style={{ flex: 1, overflow: 'auto' }}>{renderPreviewBody(previewDoc)}</div>
          </div>
        </div>
      )}
    </div>
  );
}

function VisitTestsPanel({ patient, pastVisits, newTestText, setNewTestText, saving, onAddTest, onBack }) {
  const testEntries = pastVisits.filter((v) => v.tests_requested || v.referred_to);
  const [eegTechs, setEegTechs] = useState([]);
  const [patientEegOrders, setPatientEegOrders] = useState([]);
  const [selectedTechId, setSelectedTechId] = useState('');
  const [sendingEeg, setSendingEeg] = useState(false);
  const [eegMsg, setEegMsg] = useState('');

  useEffect(() => {
    let active = true;
    let fallbackClinicId = null;
    try {
      fallbackClinicId = JSON.parse(localStorage.getItem('uh_clinic') || '{}')?.id || null;
    } catch {
      fallbackClinicId = null;
    }
    const clinicId = patient?.clinic || patient?.clinic_id || fallbackClinicId;
    fetchEegOrders(clinicId)
      .then((res) => {
        if (!active) return;
        const list = res.technicians || [];
        setEegTechs(list);
        setPatientEegOrders((res.orders || []).filter((o) => o.patient_id === patient?.id));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [patient?.id, patient?.clinic, patient?.clinic_id]);

  const handleUnifiedSubmit = async (e) => {
    e.preventDefault();
    const text = newTestText.trim();
    if (!text && !selectedTechId) return;

    const testLabel = text || 'EEG';
    const shouldCreateEegOrder = Boolean(selectedTechId) || testLabel.toLowerCase().includes('eeg');

    if (shouldCreateEegOrder && patient?.id) {
      setSendingEeg(true);
      setEegMsg('');
      try {
        const res = await createEegOrder({
          patient_id: patient.id,
          test_type: testLabel,
          assigned_to_id: selectedTechId ? Number(selectedTechId) : null,
          notes: '',
        });
        setEegTechs(res.technicians || eegTechs);
        if (res.order) {
          setPatientEegOrders((prev) => [res.order, ...prev]);
        }
        const assignedName = res.order?.assigned_to_name || 'EEG Lab';
        setEegMsg(`EEG request (${testLabel}) assigned to ${assignedName}.`);
      } catch (err) {
        setEegMsg(err?.response?.data?.detail || 'Failed to assign EEG technician.');
      } finally {
        setSendingEeg(false);
      }
    }

    if (text) {
      await onAddTest(e);
    } else {
      setNewTestText('');
    }
  };

  return (
    <div style={{ display: 'grid', gap: '14px' }}>
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #d5dde7',
          borderRadius: '10px',
          padding: '14px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a' }}>
            Tests &amp; Therapy Recommendations ({testEntries.length})
          </div>
          <div style={{ fontSize: '12px', color: '#64748b' }}>
            All lab tests, auditory screenings, EEG orders, and therapy referrals for {patient.full_name}.
          </div>
        </div>
        <button
          type="button"
          onClick={onBack}
          style={{ minHeight: '34px', padding: '6px 12px', whiteSpace: 'nowrap', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
        >
          Back to Case History
        </button>
      </div>

      <form
        onSubmit={handleUnifiedSubmit}
        style={{
          background: '#ffffff',
          border: '1px solid #d5dde7',
          borderRadius: '10px',
          padding: '12px 16px',
          display: 'grid',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#475569' }}>Quick Order:</span>
            {['EEG', 'Sleep EEG', 'Video EEG', 'BERA', 'OAE', 'Speech Evaluation'].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() =>
                  setNewTestText((prev) =>
                    prev.trim()
                      ? prev.toLowerCase().includes(chip.toLowerCase())
                        ? prev
                        : `${prev.trim()}, ${chip}`
                      : chip
                  )
                }
                style={{
                  height: '26px',
                  padding: '0 9px',
                  borderRadius: '999px',
                  border: chip.includes('EEG') ? '1px solid #0f4c5c' : '1px solid #cbd5e1',
                  background: chip.includes('EEG') ? '#ecfeff' : '#f8fafc',
                  color: chip.includes('EEG') ? '#0f4c5c' : '#334155',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                + {chip}
              </button>
            ))}
          </div>
          {eegTechs.length > 0 && (
            <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#047857' }}>
              {eegTechs.filter((t) => t.is_idle).length}/{eegTechs.length} EEG Techs Idle
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <input
            value={newTestText}
            onChange={(e) => setNewTestText(e.target.value)}
            placeholder="Add test or referral (e.g. EEG, Sleep EEG, BERA, OAE)..."
            style={{ flex: '1 1 240px', minWidth: '180px', height: '36px', padding: '0 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
          />
          <select
            value={selectedTechId}
            onChange={(e) => setSelectedTechId(e.target.value)}
            style={{ flex: '0 1 250px', minWidth: '180px', height: '36px', padding: '0 10px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: '12.5px', fontWeight: 600, color: '#0f172a' }}
          >
            <option value="">
              {eegTechs.length === 0
                ? '-- No EEG Techs in Center --'
                : '-- Assign EEG Technician (Optional) --'}
            </option>
            {eegTechs.map((t) => (
              <option key={t.id} value={t.id}>
                {t.full_name} — {t.availability}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={saving || sendingEeg}
            style={{ height: '36px', padding: '0 16px', borderRadius: '8px', border: 'none', background: '#059669', color: '#ffffff', fontSize: '12.5px', fontWeight: 700, whiteSpace: 'nowrap', cursor: saving || sendingEeg ? 'wait' : 'pointer' }}
          >
            {saving || sendingEeg ? 'Saving...' : '+ Request Test'}
          </button>
        </div>

        {eegMsg && (
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#047857' }}>
            {eegMsg}
          </div>
        )}

        {patientEegOrders.length > 0 && (
          <div style={{ display: 'grid', gap: '6px', paddingTop: '6px', borderTop: '1px dashed #cbd5e1' }}>
            {patientEegOrders.map((o) => (
              <div
                key={o.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  fontSize: '12px',
                  background: '#f0fdfa',
                  padding: '7px 10px',
                  borderRadius: '8px',
                  border: '1px solid #99f6e4',
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <strong style={{ color: '#0f4c5c' }}>{o.test_type}</strong> →{' '}
                  <strong>{o.assigned_to_name}</strong>
                  {o.transferred_from_name ? ` (Transferred from ${o.transferred_from_name})` : ''}
                </div>
                <span
                  style={{
                    padding: '2px 8px',
                    borderRadius: '999px',
                    fontSize: '11px',
                    fontWeight: 700,
                    background: o.status === 'completed' ? '#dcfce7' : '#fef3c7',
                    color: o.status === 'completed' ? '#15803d' : '#b45309',
                  }}
                >
                  {o.status_label}
                </span>
              </div>
            ))}
          </div>
        )}
      </form>

      <div style={{ background: '#ffffff', border: '1px solid #d5dde7', borderRadius: '10px', padding: '14px 16px', display: 'grid', gap: '10px' }}>
        {testEntries.length === 0 ? (
          <div style={{ padding: '20px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
            No tests requested for this patient yet.
          </div>
        ) : (
          testEntries.map((v) => (
            <div key={v.id} style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid #e2e8f0', borderLeft: '4px solid #7c3aed', background: '#faf5ff', display: 'grid', gap: '4px', fontSize: '12.5px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <strong style={{ color: '#5b21b6' }}>Visit #{v.visit_number} • {formatVisitDate(v.visit_date)}</strong>
                <span style={{ color: '#64748b', fontSize: '11.5px' }}>Doctor: {v.doctor_name}</span>
              </div>
              {v.tests_requested && <div><strong>Tests Requested:</strong> {v.tests_requested}</div>}
              {v.referred_to && <div><strong>Referred To:</strong> {v.referred_to}</div>}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function VisitLogsPanel({ patient, appointment, pastVisits, visitSummary, onSelectVisit, onBack }) {
  const shares = appointment?.share_history || [];
  const ai = appointment?.ai_summary || {};
  const hasAi = Boolean(ai && Object.keys(ai).length > 0) || Boolean(appointment?.transcript);

  return (
    <div style={{ display: 'grid', gap: '14px' }}>
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #d5dde7',
          borderRadius: '10px',
          padding: '14px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a' }}>
            Patient Activity &amp; Clinical Logs
          </div>
          <div style={{ fontSize: '12px', color: '#64748b' }}>
            {pastVisits.length} clinical visits since {formatVisitDate(visitSummary.since_date)} for {patient.full_name} ({patient.patient_code}).
          </div>
        </div>
        <button
          type="button"
          onClick={onBack}
          style={{ minHeight: '34px', padding: '6px 12px', whiteSpace: 'nowrap', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
        >
          Back to Case History
        </button>
      </div>

      {hasAi && (
        <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '10px', padding: '14px 16px', display: 'grid', gap: '6px', fontSize: '12.5px' }}>
          <div style={{ fontWeight: 800, color: '#0369a1' }}>AI Voice Scribe &amp; Session Summary</div>
          {ai.suggested_clinical_note && <div><strong>Note:</strong> {ai.suggested_clinical_note}</div>}
          {appointment?.transcript && <div style={{ color: '#475569' }}><strong>Transcript:</strong> {appointment.transcript}</div>}
        </div>
      )}

      <div style={{ background: '#ffffff', border: '1px solid #d5dde7', borderRadius: '10px', padding: '14px 16px', display: 'grid', gap: '10px' }}>
        <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f2544' }}>
          Visit Timeline ({pastVisits.length})
        </div>
        {pastVisits.length === 0 ? (
          <div style={{ fontSize: '12.5px', color: '#64748b' }}>No clinical visit logs recorded yet.</div>
        ) : (
          pastVisits.map((v) => (
            <div
              key={v.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                padding: '10px 12px',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                background: '#f8fafc',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ fontSize: '12.5px' }}>
                <div style={{ fontWeight: 700, color: '#0f4c5c' }}>
                  Visit #{v.visit_number} • {formatVisitDate(v.visit_date)} • {v.doctor_name}
                </div>
                <div style={{ color: '#475569', marginTop: '2px' }}>
                  {v.diagnosis || v.chief_complaints || 'Clinical consultation recorded'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectVisit(v.id)}
                style={{ padding: '5px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#1f2d52', fontSize: '11.5px', fontWeight: 600, cursor: 'pointer' }}
              >
                Open Visit
              </button>
            </div>
          ))
        )}
      </div>

      <div style={{ background: '#ffffff', border: '1px solid #d5dde7', borderRadius: '10px', padding: '14px 16px', display: 'grid', gap: '8px' }}>
        <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f2544' }}>
          Parent / Patient Share History ({shares.length})
        </div>
        {shares.length === 0 ? (
          <div style={{ fontSize: '12.5px', color: '#64748b' }}>No session summaries shared yet.</div>
        ) : (
          shares.map((s) => (
            <div key={s.id} style={{ padding: '8px 10px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '12px' }}>
              <strong>{s.channel}</strong> to {s.recipient_type} ({s.recipient_phone || s.recipient_email}) • {s.sent_at?.slice(0, 10)}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function SavedTemplatesPanel({ onApplyTemplate, onRequestDelete, deleteTrigger, onBack }) {
  const [templates, setTemplates] = useState([]);

  useEffect(() => {
    try {
      const list = JSON.parse(localStorage.getItem('uh_visit_templates') || '[]');
      if (Array.isArray(list) && list.length > 0) {
        setTemplates(list);
      } else {
        const single = localStorage.getItem('uh_visit_template');
        if (single) {
          const parsed = JSON.parse(single);
          setTemplates([{ name: 'Saved Visit Template', ...parsed }]);
        } else {
          setTemplates([]);
        }
      }
    } catch {
      setTemplates([]);
    }
    let active = true;
    fetchVisitTemplatesApi()
      .then((serverList) => {
        if (active && Array.isArray(serverList)) {
          localStorage.setItem('uh_visit_templates', JSON.stringify(serverList));
          setTemplates(serverList);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [deleteTrigger]);

  return (
    <div style={{ display: 'grid', gap: '14px' }}>
      <div style={{ background: '#ffffff', border: '1px solid #d5dde7', borderRadius: '10px', padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a' }}>
            Saved Templates ({templates.length})
          </div>
          <div style={{ fontSize: '12px', color: '#64748b' }}>
            Templates saved from Create New Visit. Click Apply to load directly into a new consultation.
          </div>
        </div>
        <button
          type="button"
          onClick={onBack}
          style={{ minHeight: '34px', padding: '6px 12px', whiteSpace: 'nowrap', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
        >
          Back to Case History
        </button>
      </div>

      {templates.length === 0 ? (
        <div style={{ background: '#ffffff', border: '1px solid #d5dde7', borderRadius: '10px', padding: '28px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
          No saved templates yet. Open <strong>Case History -&gt; Create New Visit</strong> and click <strong>Save as template</strong> to save one here.
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '12px' }}>
          {templates.map((tpl, idx) => (
            <div
              key={`${tpl.name || 'tpl'}-${idx}`}
              style={{
                background: '#ffffff',
                border: '1px solid #d5dde7',
                borderRadius: '10px',
                padding: '14px 16px',
                display: 'grid',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f2544' }}>
                    {tpl.name || `Saved Template #${idx + 1}`}
                  </div>
                  {tpl.saved_at && (
                    <div style={{ fontSize: '11px', color: '#64748b' }}>Saved: {tpl.saved_at}</div>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => onApplyTemplate(tpl)}
                    style={{ padding: '6px 12px', borderRadius: '7px', border: 'none', background: '#059669', color: '#ffffff', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                  >
                    Apply to New Visit
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestDelete(idx)}
                    style={{ padding: '6px 10px', borderRadius: '7px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                  >
                    Delete
                  </button>
                </div>
              </div>
              <div style={{ fontSize: '12.5px', color: '#334155', display: 'grid', gap: '4px', background: '#f8fafc', padding: '10px 12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div><strong>Complaints:</strong> {(tpl.complaints || []).join(', ') || '--'}</div>
                <div><strong>Diagnosis:</strong> {(tpl.diagnosis || []).join(', ') || '--'}</div>
                <div><strong>Medicines ({(tpl.prescriptions || []).length}):</strong> {(tpl.prescriptions || []).map((m) => m.medicine).filter(Boolean).join(', ') || '--'}</div>
                <div><strong>Advice:</strong> {tpl.advice || '--'}</div>
                <div><strong>Tests:</strong> {(tpl.tests || []).join(', ') || '--'}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SavedPrescriptionsPanel({
  patient,
  pastVisits = [],
  deleteTrigger,
  onApplyPrescription,
  onRequestDelete,
  onBack,
}) {
  const [savedList, setSavedList] = useState([]);
  const [viewingRx, setViewingRx] = useState(null);

  useEffect(() => {
    const all = getSavedPrescriptions();
    const pid = patient?.id ? String(patient.id) : '';
    const uhid = (patient?.patient_code || patient?.uhid || '').toLowerCase();
    const filtered = all.filter((item) => {
      const matchId = pid && String(item.patient_id) === pid;
      const matchUhid = uhid && String(item.patient_uhid || '').toLowerCase() === uhid;
      return matchId || matchUhid;
    });
    setSavedList(filtered);
  }, [patient?.id, patient?.patient_code, patient?.uhid, deleteTrigger]);

  const visitRxList = pastVisits
    .filter((v) => Array.isArray(v.prescriptions) && v.prescriptions.length > 0)
    .map((v) => ({
      id: `visit-${v.id}`,
      isVisitRecord: true,
      saved_at: v.visit_date || '--',
      doctor_name: v.doctor_name || '',
      diagnosis: (v.diagnosis || '').split('\n').map((s) => s.trim()).filter(Boolean),
      complaints: (v.chief_complaints || '').split('\n').map((s) => s.trim()).filter(Boolean),
      prescriptions: v.prescriptions,
      advice: v.advice || '',
      tests: (v.tests_requested || '').split(',').map((s) => s.trim()).filter(Boolean),
    }));

  const combined = [
    ...savedList.map((s) => ({ ...s, isVisitRecord: false })),
    ...visitRxList,
  ];

  return (
    <div style={{ display: 'grid', gap: '14px' }}>
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #d5dde7',
          borderRadius: '10px',
          padding: '14px 18px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a' }}>
            Saved Prescriptions — {patient?.full_name || patient?.name || 'Patient'} ({combined.length})
          </div>
          <div style={{ fontSize: '12px', color: '#64748b' }}>
            Prescriptions saved for this patient. Apply directly to a new visit or print.
          </div>
        </div>
        <button
          type="button"
          onClick={onBack}
          style={{
            height: '34px',
            padding: '0 12px',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            color: '#334155',
            fontSize: '12px',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Back to Case History
        </button>
      </div>

      {combined.length === 0 ? (
        <div
          style={{
            background: '#ffffff',
            border: '1px solid #d5dde7',
            borderRadius: '10px',
            padding: '28px',
            textAlign: 'center',
            color: '#64748b',
            fontSize: '13px',
          }}
        >
          No saved prescriptions for this patient yet. Open <strong>Create New Visit</strong> and click <strong>Save Prescription</strong> or <strong>Save &amp; End Consultation</strong>.
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '12px' }}>
          {combined.map((item) => (
            <div
              key={item.id}
              style={{
                background: '#ffffff',
                border: '1px solid #d5dde7',
                borderRadius: '10px',
                padding: '14px 16px',
                display: 'grid',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f2544' }}>
                    {item.diagnosis?.length ? item.diagnosis.join(', ') : 'Prescription'}
                  </span>
                  <span
                    style={{
                      fontSize: '10.5px',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: '999px',
                      background: item.isVisitRecord ? '#eff6ff' : '#ecfdf5',
                      color: item.isVisitRecord ? '#1d4ed8' : '#047857',
                      border: `1px solid ${item.isVisitRecord ? '#bfdbfe' : '#a7f3d0'}`,
                    }}
                  >
                    {item.isVisitRecord ? 'Visit Rx' : 'Saved Rx'}
                  </span>
                  <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                    {item.saved_at}{item.doctor_name ? ` • By ${item.doctor_name}` : ''}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => setViewingRx(item)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '6px 11px',
                      borderRadius: '7px',
                      border: '1px solid #bfdbfe',
                      background: '#eff6ff',
                      color: '#1d4ed8',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <Eye size={13} />
                    View Prescription
                  </button>
                  <button
                    type="button"
                    onClick={() => onApplyPrescription(item)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '7px',
                      border: 'none',
                      background: '#059669',
                      color: '#ffffff',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Apply to New Visit
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    style={{
                      padding: '6px 10px',
                      borderRadius: '7px',
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      color: '#334155',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Print
                  </button>
                  {!item.isVisitRecord && (
                    <button
                      type="button"
                      onClick={() => onRequestDelete(item.id)}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '7px',
                        border: '1px solid #fecaca',
                        background: '#fef2f2',
                        color: '#dc2626',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>

              <div className="rx-table-desktop" style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', color: '#475569', textAlign: 'left', borderBottom: '1px solid #e2e8f0' }}>
                      <th style={{ padding: '7px 10px' }}>#</th>
                      <th style={{ padding: '7px 10px' }}>Type</th>
                      <th style={{ padding: '7px 10px' }}>Medicine</th>
                      <th style={{ padding: '7px 10px' }}>Dosage</th>
                      <th style={{ padding: '7px 10px' }}>When</th>
                      <th style={{ padding: '7px 10px' }}>Frequency</th>
                      <th style={{ padding: '7px 10px' }}>Duration</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(item.prescriptions || []).map((med, mIdx) => (
                      <tr key={mIdx} style={{ borderBottom: '1px solid #f1f5f9', color: '#1e293b' }}>
                        <td style={{ padding: '7px 10px' }}>{mIdx + 1}</td>
                        <td style={{ padding: '7px 10px' }}>{med.type || 'TAB.'}</td>
                        <td style={{ padding: '7px 10px', fontWeight: 600 }}>{med.medicine}</td>
                        <td style={{ padding: '7px 10px' }}>{med.dosage || '--'} {med.unit || ''}</td>
                        <td style={{ padding: '7px 10px' }}>{med.when || '--'}</td>
                        <td style={{ padding: '7px 10px' }}>{med.frequency || '--'}</td>
                        <td style={{ padding: '7px 10px' }}>{med.duration || '--'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rx-cards-mobile" style={{ display: 'none' }}>
                {(item.prescriptions || []).map((med, mIdx) => (
                  <div
                    key={mIdx}
                    style={{
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      display: 'grid',
                      gap: '6px',
                      fontSize: '12px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 700, color: '#64748b' }}>#{mIdx + 1}</span>
                      <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '1px 6px', borderRadius: '4px', background: '#e2e8f0', color: '#334155' }}>
                        {med.type || 'TAB.'}
                      </span>
                      <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '13px' }}>{med.medicine}</span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '4px 10px', color: '#334155' }}>
                      <div><span style={{ color: '#64748b' }}>Dosage:</span> {med.dosage || '--'} {med.unit || ''}</div>
                      <div><span style={{ color: '#64748b' }}>When:</span> {med.when || '--'}</div>
                      <div><span style={{ color: '#64748b' }}>Frequency:</span> {med.frequency || '--'}</div>
                      <div><span style={{ color: '#64748b' }}>Duration:</span> {med.duration || '--'}</div>
                    </div>
                  </div>
                ))}
              </div>

              {item.advice && (
                <div style={{ fontSize: '12px', color: '#334155', background: '#f8fafc', padding: '8px 10px', borderRadius: '6px' }}>
                  <strong>Advice:</strong> {item.advice}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {viewingRx && (
        <div
          onClick={() => setViewingRx(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.58)',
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
              maxWidth: '720px',
              maxHeight: '100%',
              overflowY: 'auto',
              WebkitOverflowScrolling: 'touch',
              overscrollBehavior: 'contain',
              boxSizing: 'border-box',
              background: '#ffffff',
              borderRadius: '14px',
              boxShadow: '0 24px 64px rgba(15, 23, 42, 0.35)',
              padding: '18px 20px',
              display: 'grid',
              gap: '14px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
              <div>
                <div style={{ fontSize: '16px', fontWeight: 800, color: '#0f2544' }}>
                  Clinical Prescription
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                  {patient?.full_name || patient?.name || 'Patient'}
                  {patient?.patient_code ? ` • ${patient.patient_code}` : ''}
                  {patient?.age ? ` • ${patient.age} Y` : ''}
                  {patient?.gender ? `, ${patient.gender}` : ''}
                  {patient?.phone ? ` • ${patient.phone}` : ''}
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                  Date: {viewingRx.saved_at}{viewingRx.doctor_name ? ` • Doctor: ${viewingRx.doctor_name}` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingRx(null)}
                style={{ background: '#f1f5f9', border: 'none', borderRadius: '8px', width: '30px', height: '30px', display: 'grid', placeItems: 'center', cursor: 'pointer', color: '#334155' }}
              >
                <X size={16} />
              </button>
            </div>

            {viewingRx.complaints?.length > 0 && (
              <div style={{ fontSize: '12.5px', color: '#334155' }}>
                <strong>Complaints:</strong> {viewingRx.complaints.join(', ')}
              </div>
            )}
            {viewingRx.diagnosis?.length > 0 && (
              <div style={{ fontSize: '12.5px', color: '#334155' }}>
                <strong>Diagnosis:</strong> {viewingRx.diagnosis.join(', ')}
              </div>
            )}

            <div className="rx-table-desktop" style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', color: '#475569', textAlign: 'left', borderBottom: '1px solid #e2e8f0' }}>
                    <th style={{ padding: '8px 10px' }}>#</th>
                    <th style={{ padding: '8px 10px' }}>Type</th>
                    <th style={{ padding: '8px 10px' }}>Medicine</th>
                    <th style={{ padding: '8px 10px' }}>Dosage</th>
                    <th style={{ padding: '8px 10px' }}>When</th>
                    <th style={{ padding: '8px 10px' }}>Frequency</th>
                    <th style={{ padding: '8px 10px' }}>Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {(viewingRx.prescriptions || []).map((med, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9', color: '#1e293b' }}>
                      <td style={{ padding: '8px 10px' }}>{idx + 1}</td>
                      <td style={{ padding: '8px 10px' }}>{med.type || 'TAB.'}</td>
                      <td style={{ padding: '8px 10px', fontWeight: 600 }}>{med.medicine}</td>
                      <td style={{ padding: '8px 10px' }}>{med.dosage || '--'} {med.unit || ''}</td>
                      <td style={{ padding: '8px 10px' }}>{med.when || '--'}</td>
                      <td style={{ padding: '8px 10px' }}>{med.frequency || '--'}</td>
                      <td style={{ padding: '8px 10px' }}>{med.duration || '--'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rx-cards-mobile" style={{ display: 'none' }}>
              {(viewingRx.prescriptions || []).map((med, idx) => (
                <div
                  key={idx}
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    display: 'grid',
                    gap: '6px',
                    fontSize: '12px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, color: '#64748b' }}>#{idx + 1}</span>
                    <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '1px 6px', borderRadius: '4px', background: '#e2e8f0', color: '#334155' }}>
                      {med.type || 'TAB.'}
                    </span>
                    <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '13px' }}>{med.medicine}</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '4px 10px', color: '#334155' }}>
                    <div><span style={{ color: '#64748b' }}>Dosage:</span> {med.dosage || '--'} {med.unit || ''}</div>
                    <div><span style={{ color: '#64748b' }}>When:</span> {med.when || '--'}</div>
                    <div><span style={{ color: '#64748b' }}>Frequency:</span> {med.frequency || '--'}</div>
                    <div><span style={{ color: '#64748b' }}>Duration:</span> {med.duration || '--'}</div>
                  </div>
                </div>
              ))}
            </div>

            {viewingRx.advice && (
              <div style={{ fontSize: '12.5px', color: '#334155', background: '#f8fafc', padding: '10px 12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <strong>Advice:</strong> {viewingRx.advice}
              </div>
            )}

            {viewingRx.tests?.length > 0 && (
              <div style={{ fontSize: '12.5px', color: '#334155' }}>
                <strong>Tests Requested:</strong> {viewingRx.tests.join(', ')}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '6px' }}>
              <button
                type="button"
                onClick={() => window.print()}
                style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#1e293b', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer' }}
              >
                Print
              </button>
              <button
                type="button"
                onClick={() => setViewingRx(null)}
                style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: '#1e3a8a', color: '#ffffff', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
