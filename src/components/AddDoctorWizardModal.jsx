import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  ShieldCheck,
  Stethoscope,
  UserPlus,
  X,
} from 'lucide-react';
import { createCenterAdmin } from '../api/client';

const DEPARTMENTS = [
  'Child Development',
  'Speech Therapy',
  'Occupational Therapy',
  'Behavioural Therapy',
  'Physiotherapy',
  'Psychology',
  'Audiology (OAE)',
  'Genetics',
  'Early Intervention',
  'Neuro-Developmental',
];

const SPECIALITIES = [
  'Pediatric & Child Development Specialist',
  'Speech-Language Pathologist',
  'Occupational Therapist',
  'Clinical Psychologist',
  'Pediatric Physiotherapist',
  'Behavioural Analyst',
  'Early Intervention Specialist',
  'Audiologist',
  'Developmental Pediatrician',
];

const PERMISSION_ITEMS = [
  { key: 'appointments', label: 'Appointments Queue', desc: 'View, book, and update appointment statuses' },
  { key: 'consultations', label: 'Consultations & Visit Pad', desc: 'Record clinical notes, Rx advice, and follow-ups' },
  { key: 'tele_consult', label: 'Tele-Consult & AI Voice Scribe', desc: 'Use live mic transcription and multilingual AI summary' },
  { key: 'billing', label: 'Billing & Payments', desc: 'Create bills, collect payments, and send reminders' },
  { key: 'reports', label: 'Reports & Analytics', desc: 'View revenue, service charts, and patient reports' },
  { key: 'patients_export', label: 'Patient Records & Upload', desc: 'Register new patients and upload CSV patient lists' },
  { key: 'hide_data', label: 'Hide Center Data', desc: 'Manage date-range visibility rules for the center' },
];

const DEFAULT_PERMISSIONS = {
  appointments: true,
  consultations: true,
  tele_consult: true,
  billing: true,
  reports: true,
  patients_export: true,
  hide_data: false,
};

const STEPS = [
  { id: 1, title: 'Department & Info', icon: Stethoscope },
  { id: 2, title: 'Permissions', icon: ShieldCheck },
  { id: 3, title: 'Additional Notes', icon: FileText },
  { id: 4, title: 'Preview & Add', icon: ClipboardCheck },
];

export default function AddDoctorWizardModal({
  isOpen,
  onClose,
  clinics = [],
  defaultClinic = null,
  onCreated,
}) {
  const [step, setStep] = useState(1);

  // Step 1: Doctor & Department / Speciality
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [clinicId, setClinicId] = useState('');
  const [department, setDepartment] = useState('Child Development');
  const [specialization, setSpecialization] = useState('Pediatric & Child Development Specialist');

  // Step 2: Permissions
  const [permissions, setPermissions] = useState({ ...DEFAULT_PERMISSIONS });

  // Step 3: Additional Details ("Add something")
  const [qualification, setQualification] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [consultFee, setConsultFee] = useState('800');
  const [workingHours, setWorkingHours] = useState('10:00 AM - 6:00 PM');
  const [extraNotes, setExtraNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setFullName('');
    setUsername('');
    setPassword('');
    setEmail('');
    setPhone('');
    setClinicId(String(defaultClinic?.id || clinics[0]?.id || ''));
    setDepartment('Child Development');
    setSpecialization('Pediatric & Child Development Specialist');
    setPermissions({ ...DEFAULT_PERMISSIONS });
    setQualification('');
    setRegNumber('');
    setConsultFee('800');
    setWorkingHours('10:00 AM - 6:00 PM');
    setExtraNotes('');
    setError('');
    setSaving(false);
  }, [isOpen, defaultClinic, clinics]);

  if (!isOpen) return null;

  const selectedClinicObj =
    clinics.find((c) => String(c.id) === String(clinicId)) || defaultClinic;

  const enabledPermissions = PERMISSION_ITEMS.filter((p) => permissions[p.key]);

  const handleNext = () => {
    setError('');
    if (step === 1) {
      if (!fullName.trim()) {
        setError('Doctor Full Name is required.');
        return;
      }
      if (!username.trim() || !password.trim()) {
        setError('Username and Password are required.');
        return;
      }
      if (!clinicId) {
        setError('Please select a center.');
        return;
      }
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const handleBack = () => {
    setError('');
    setStep((s) => Math.max(1, s - 1));
  };

  const handleSubmit = async () => {
    setError('');
    setSaving(true);
    const composedNotes = [
      qualification.trim() ? `Qualification: ${qualification.trim()}` : '',
      regNumber.trim() ? `Reg No: ${regNumber.trim()}` : '',
      consultFee.trim() ? `Consult Fee: ₹${consultFee.trim()}` : '',
      workingHours.trim() ? `Hours: ${workingHours.trim()}` : '',
      extraNotes.trim() ? `Notes: ${extraNotes.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    try {
      const created = await createCenterAdmin({
        full_name: fullName.trim(),
        username: username.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password: password.trim(),
        clinic_id: Number(clinicId),
        role: 'doctor',
        department,
        specialization,
        permissions,
        notes: composedNotes,
      });
      onCreated?.(created);
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to add doctor.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.58)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'max(8px, env(safe-area-inset-top)) 10px max(8px, env(safe-area-inset-bottom)) 10px',
        boxSizing: 'border-box',
        overflow: 'hidden',
        zIndex: 90,
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          minWidth: 0,
          maxWidth: '680px',
          maxHeight: '100%',
          background: '#ffffff',
          borderRadius: '16px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxSizing: 'border-box',
          boxShadow: '0 24px 64px rgba(15, 23, 42, 0.34)',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '14px 20px',
            background: 'linear-gradient(90deg, #1f2d52, #0f4c5c)',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <UserPlus size={19} color="#34d399" />
            <div>
              <div style={{ fontSize: '15.5px', fontWeight: 700 }}>
                Add New Doctor {selectedClinicObj ? `(${selectedClinicObj.clinic_code})` : ''}
              </div>
              <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.78)' }}>
                Step {step} of 4 • {STEPS[step - 1].title}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              width: '30px',
              height: '30px',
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

        {/* Stepper Bar */}
        <div
          style={{
            padding: '10px 18px',
            background: '#f8fafc',
            borderBottom: '1px solid #e2e8f0',
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '8px',
          }}
        >
          {STEPS.map((st) => {
            const Icon = st.icon;
            const active = step === st.id;
            const done = step > st.id;
            return (
              <div
                key={st.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '6px 9px',
                  borderRadius: '9px',
                  background: active ? '#eff6ff' : done ? '#f0fdf4' : '#ffffff',
                  border: active
                    ? '1.5px solid #2563eb'
                    : done
                    ? '1px solid #86efac'
                    : '1px solid #e2e8f0',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  color: active ? '#1d4ed8' : done ? '#166534' : '#64748b',
                }}
              >
                <Icon size={14} />
                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {st.id}. {st.title}
                </span>
              </div>
            );
          })}
        </div>

        {/* Body */}
        <div style={{ padding: '18px 20px', overflowY: 'auto', flex: 1 }}>
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.16 }}
                style={{ display: 'grid', gap: '12px' }}
              >
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={labelStyle}>Doctor Full Name*</label>
                    <input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Dr. Sneha Kulkarni"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Assigned Center*</label>
                    {clinics.length > 0 ? (
                      <select
                        value={clinicId}
                        onChange={(e) => setClinicId(e.target.value)}
                        style={inputStyle}
                      >
                        {clinics.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.clinic_code} - {c.city || c.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        value={selectedClinicObj?.name || 'Current Center'}
                        disabled
                        style={{ ...inputStyle, background: '#f1f5f9', color: '#475569' }}
                      />
                    )}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={labelStyle}>Department*</label>
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      style={inputStyle}
                    >
                      {DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Speciality*</label>
                    <select
                      value={specialization}
                      onChange={(e) => setSpecialization(e.target.value)}
                      style={inputStyle}
                    >
                      {SPECIALITIES.map((sp) => (
                        <option key={sp} value={sp}>
                          {sp}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={labelStyle}>Login Username*</label>
                    <input
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. dr.sneha"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Login Password*</label>
                    <input
                      type="text"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={labelStyle}>Email</label>
                    <input
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="doctor@utagehealthcare.in"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Phone</label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="9823011223"
                      style={inputStyle}
                    />
                  </div>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.16 }}
                style={{ display: 'grid', gap: '8px' }}
              >
                <div style={{ fontSize: '12.5px', color: '#475569', marginBottom: '2px' }}>
                  Choose what modules and actions <strong>{fullName || 'this doctor'}</strong> can access:
                </div>
                {PERMISSION_ITEMS.map((perm) => {
                  const enabled = Boolean(permissions[perm.key]);
                  return (
                    <div
                      key={perm.key}
                      onClick={() =>
                        setPermissions((prev) => ({ ...prev, [perm.key]: !prev[perm.key] }))
                      }
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        border: `1px solid ${enabled ? '#86efac' : '#e2e8f0'}`,
                        background: enabled ? '#f0fdf4' : '#f8fafc',
                        cursor: 'pointer',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                          {perm.label}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#64748b' }}>{perm.desc}</div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPermissions((prev) => ({ ...prev, [perm.key]: !prev[perm.key] }));
                        }}
                        style={{
                          width: '46px',
                          height: '25px',
                          borderRadius: '999px',
                          border: 'none',
                          background: enabled ? '#059669' : '#cbd5e1',
                          position: 'relative',
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      >
                        <span
                          style={{
                            position: 'absolute',
                            top: '3px',
                            left: enabled ? '24px' : '3px',
                            width: '19px',
                            height: '19px',
                            borderRadius: '50%',
                            background: '#ffffff',
                            transition: 'left 0.15s ease',
                          }}
                        />
                      </button>
                    </div>
                  );
                })}
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.16 }}
                style={{ display: 'grid', gap: '12px' }}
              >
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={labelStyle}>Qualification / Degree</label>
                    <input
                      value={qualification}
                      onChange={(e) => setQualification(e.target.value)}
                      placeholder="e.g. MD Pediatrics / BOT / MASLP"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Medical / RCI Reg. Number</label>
                    <input
                      value={regNumber}
                      onChange={(e) => setRegNumber(e.target.value)}
                      placeholder="e.g. MMC-2026-4412"
                      style={inputStyle}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={labelStyle}>Default Consultation Fee (₹)</label>
                    <input
                      type="number"
                      value={consultFee}
                      onChange={(e) => setConsultFee(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>OPD / Working Hours</label>
                    <input
                      value={workingHours}
                      onChange={(e) => setWorkingHours(e.target.value)}
                      placeholder="10:00 AM - 6:00 PM"
                      style={inputStyle}
                    />
                  </div>
                </div>

                <div>
                  <label style={labelStyle}>Additional Notes / Bio / Therapy Focus</label>
                  <textarea
                    rows={4}
                    value={extraNotes}
                    onChange={(e) => setExtraNotes(e.target.value)}
                    placeholder="Add anything specific for this doctor (therapy focus, languages spoken, cabin number, etc.)..."
                    style={{ ...inputStyle, height: 'auto', padding: '10px', resize: 'vertical' }}
                  />
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div
                key="step4"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.16 }}
                style={{ display: 'grid', gap: '12px' }}
              >
                <div
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    background: 'linear-gradient(135deg, #f0fdf4 0%, #eff6ff 100%)',
                    border: '1px solid #bfdbfe',
                    display: 'grid',
                    gap: '8px',
                  }}
                >
                  <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                    {fullName}
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#334155', display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                    <span><strong>Department:</strong> {department}</span>
                    <span>•</span>
                    <span><strong>Speciality:</strong> {specialization}</span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#475569' }}>
                    <strong>Center:</strong> {selectedClinicObj?.clinic_code} - {selectedClinicObj?.name}
                  </div>
                  <div style={{ fontSize: '12px', color: '#475569' }}>
                    <strong>Login:</strong> <code>{username}</code> • <strong>Password:</strong> <code>{password}</code>
                    {email ? ` • ${email}` : ''} {phone ? ` • ${phone}` : ''}
                  </div>
                </div>

                <div style={{ padding: '12px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#ffffff' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#1e293b', marginBottom: '8px' }}>
                    Granted Permissions ({enabledPermissions.length} of {PERMISSION_ITEMS.length})
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {enabledPermissions.length === 0 ? (
                      <span style={{ fontSize: '12px', color: '#64748b' }}>No permissions selected</span>
                    ) : (
                      enabledPermissions.map((p) => (
                        <span
                          key={p.key}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '4px 9px',
                            borderRadius: '999px',
                            background: '#dcfce7',
                            color: '#166534',
                            fontSize: '11.5px',
                            fontWeight: 700,
                          }}
                        >
                          <CheckCircle2 size={12} />
                          {p.label}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div style={{ padding: '12px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#f8fafc', fontSize: '12.5px', color: '#334155', display: 'grid', gap: '4px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#1e293b' }}>Additional Details</div>
                  <div><strong>Qualification:</strong> {qualification || '-'} • <strong>Reg No:</strong> {regNumber || '-'}</div>
                  <div><strong>Consult Fee:</strong> ₹{consultFee || '0'} • <strong>Hours:</strong> {workingHours || '-'}</div>
                  {extraNotes.trim() && <div><strong>Notes:</strong> {extraNotes}</div>}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {error && (
            <div style={{ marginTop: '10px', fontSize: '12.5px', color: '#dc2626', fontWeight: 600 }}>
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '12px 20px',
            borderTop: '1px solid #e2e8f0',
            background: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <button
            type="button"
            onClick={step === 1 ? onClose : handleBack}
            style={{
              height: '34px',
              padding: '0 14px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#334155',
              fontSize: '12.5px',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
            }}
          >
            {step > 1 && <ArrowLeft size={14} />}
            {step === 1 ? 'Cancel' : 'Back'}
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={handleNext}
              style={{
                height: '34px',
                padding: '0 16px',
                borderRadius: '8px',
                border: 'none',
                background: '#2563eb',
                color: '#ffffff',
                fontSize: '12.5px',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
            >
              Next
              <ArrowRight size={14} />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handleSubmit}
              style={{
                height: '34px',
                padding: '0 18px',
                borderRadius: '8px',
                border: 'none',
                background: 'linear-gradient(135deg, #059669, #00b894)',
                color: '#ffffff',
                fontSize: '12.5px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                cursor: saving ? 'wait' : 'pointer',
              }}
            >
              <CheckCircle2 size={15} />
              {saving ? 'Adding Doctor...' : 'Add Doctor'}
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}

const labelStyle = {
  display: 'block',
  fontSize: '11.5px',
  fontWeight: 600,
  color: '#475569',
  marginBottom: '4px',
};

const inputStyle = {
  width: '100%',
  boxSizing: 'border-box',
  height: '36px',
  padding: '0 10px',
  borderRadius: '8px',
  border: '1px solid #cbd5e1',
  background: '#ffffff',
  color: '#0f172a',
  fontSize: '13px',
};
