import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  Mic,
  MicOff,
  Phone,
  Plus,
  Send,
  Sparkles,
  Upload,
  User,
  Users,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import {
  createAppointment,
  fetchReports,
  sendAppointmentSession,
  summarizeAppointmentConversation,
  updateAppointmentStatus,
  uploadPatientList,
} from '../api/client';

function ModalBackdrop({ onClose, children, maxWidth = '540px' }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.52)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'max(8px, env(safe-area-inset-top)) clamp(8px, 2.5vw, 18px) max(8px, env(safe-area-inset-bottom)) clamp(8px, 2.5vw, 18px)',
        boxSizing: 'border-box',
        overflow: 'hidden',
        zIndex: 60,
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.96 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth,
          maxHeight: '100%',
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
          boxSizing: 'border-box',
          background: '#ffffff',
          borderRadius: '16px',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.28)',
          border: '1px solid #e2e8f0',
          overflow: 'hidden',
        }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

export function NewPatientModal({ isOpen, onClose, clinic, defaultDate, defaultCategory, onCreated }) {
  const [salutation, setSalutation] = useState('Mr.');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState('Male');
  const [age, setAge] = useState('');
  const [ageUnit, setAgeUnit] = useState('Years');
  const [dob, setDob] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [showMore, setShowMore] = useState(false);

  // Additional details
  const [guardianName, setGuardianName] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [email, setEmail] = useState('');
  const VALID_CATEGORIES = ['appointment', 'consult', 'tele_consult'];
  const normalizeCategory = (val) => (VALID_CATEGORIES.includes(val) ? val : 'appointment');
  const [category, setCategory] = useState(normalizeCategory(defaultCategory));
  const [scheduledDate, setScheduledDate] = useState(defaultDate);
  const [scheduledTime, setScheduledTime] = useState('15:30');
  const [purpose, setPurpose] = useState('');

  const [submittingAction, setSubmittingAction] = useState(null);
  const [error, setError] = useState('');
  const [dpdpConsent, setDpdpConsent] = useState(true);
  const [guardianVerified, setGuardianVerified] = useState(false);
  const dobInputRef = useRef(null);

  const isMinor = ageUnit !== 'Years' || (age !== '' && Number(age) < 18);

  useEffect(() => {
    if (isOpen) {
      setCategory(normalizeCategory(defaultCategory));
      setScheduledDate(defaultDate);
      setError('');
      setSubmittingAction(null);
    }
  }, [isOpen, defaultCategory, defaultDate]);

  const handleDobChange = (nextDob) => {
    setDob(nextDob);
    if (!nextDob) return;
    const [y, m, d] = nextDob.split('-').map(Number);
    if (!y || !m || !d) return;
    const birth = new Date(y, m - 1, d);
    const today = new Date();
    if (birth > today) return;

    let years = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      years -= 1;
    }

    if (years >= 1) {
      setAge(String(years));
      setAgeUnit('Years');
      return;
    }

    let months = (today.getFullYear() - birth.getFullYear()) * 12 + (today.getMonth() - birth.getMonth());
    if (today.getDate() < birth.getDate()) {
      months -= 1;
    }
    if (months >= 1) {
      setAge(String(months));
      setAgeUnit('Months');
      return;
    }

    const days = Math.max(0, Math.floor((today - birth) / (1000 * 60 * 60 * 24)));
    setAge(String(days));
    setAgeUnit('Days');
  };

  const resetForm = () => {
    setSalutation('Mr.');
    setFullName('');
    setPhone('');
    setGender('Male');
    setAge('');
    setAgeUnit('Years');
    setDob('');
    setPreferredLanguage('English');
    setCity('');
    setAddress('');
    setPinCode('');
    setGuardianName('');
    setBloodGroup('');
    setEmail('');
    setPurpose('');
    setShowMore(false);
    setDpdpConsent(true);
    setGuardianVerified(false);
  };

  const handleActionSubmit = async (actionType) => {
    setError('');
    if (!fullName.trim()) {
      setError('Patient Name is required.');
      return;
    }
    if (!phone.trim()) {
      setError('Phone Number is required.');
      return;
    }
    if (!age && !dob) {
      setError('Please enter Age or select DOB.');
      return;
    }
    if (!dpdpConsent) {
      setError('DPDP Act 2023 consent is required before registering clinical data.');
      return;
    }
    if (isMinor && (!guardianName.trim() || !guardianVerified)) {
      setError('For patients under 18, DPDP Act Section 9 requires Parent/Guardian name and verifiable guardian consent.');
      return;
    }

    setSubmittingAction(actionType);
    try {
      const targetCategory =
        actionType === 'appointment' ? 'appointment' : normalizeCategory(category);
      const created = await createAppointment({
        clinic_id: clinic.id,
        salutation,
        full_name: fullName.trim(),
        age: age !== '' && !Number.isNaN(Number(age)) ? Number(age) : 5,
        age_unit: ageUnit,
        date_of_birth: dob || null,
        gender,
        phone: phone.trim(),
        preferred_language: preferredLanguage,
        city: city.trim(),
        address: address.trim(),
        pin_code: pinCode.trim(),
        guardian_name: guardianName.trim(),
        blood_group: bloodGroup.trim(),
        email: email.trim(),
        category: targetCategory,
        scheduled_date: scheduledDate,
        scheduled_time: `${scheduledTime}:00`,
        purpose: purpose.trim() || 'Speech Therapy',
        chief_complaint: purpose.trim() || 'Speech Therapy',
        action_type: actionType,
        dpdp_consent_given: dpdpConsent,
        age_verified: true,
        guardian_verified: isMinor ? guardianVerified : false,
      });
      resetForm();
      onCreated(created, actionType);
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to add new patient.');
    } finally {
      setSubmittingAction(null);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <ModalBackdrop onClose={onClose} maxWidth="980px">
          {/* Clean white modal header matching screenshot */}
          <div
            style={{
              padding: '12px clamp(14px, 3vw, 24px)',
              background: '#ffffff',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexShrink: 0,
            }}
          >
            <div style={{ fontSize: 'clamp(16px, 2.5vw, 18px)', fontWeight: 600, color: '#1e293b' }}>
              Add New Patient
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Add New Patient"
              style={{
                background: 'transparent',
                border: 'none',
                borderRadius: '8px',
                color: '#64748b',
                width: '30px',
                height: '30px',
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={18} />
            </button>
          </div>

          {/* Scrollable Form Body */}
          <div
            style={{
              padding: '14px clamp(14px, 3vw, 24px)',
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              overflowX: 'hidden',
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1fr)',
              alignContent: 'start',
              gap: '14px',
              boxSizing: 'border-box',
            }}
          >
            {/* Row 1: Patient Name* | Phone Number * */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))',
                gap: '14px',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <label style={modalFieldLabelStyle}>Patient Name*</label>
                <div style={compositeBoxStyle}>
                  <select
                    value={salutation}
                    onChange={(e) => setSalutation(e.target.value)}
                    aria-label="Salutation"
                    style={{
                      width: '72px',
                      flexShrink: 0,
                      border: 'none',
                      borderRight: '1px solid #e2e8f0',
                      padding: '0 6px',
                      background: '#ffffff',
                      fontSize: '13.5px',
                      color: '#334155',
                      outline: 'none',
                    }}
                  >
                    <option value=""> </option>
                    <option value="Mr.">Mr.</option>
                    <option value="Mrs.">Mrs.</option>
                    <option value="Ms.">Ms.</option>
                    <option value="Master">Master</option>
                    <option value="Baby">Baby</option>
                  </select>
                  <div
                    style={{
                      flex: 1,
                      minWidth: 0,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '0 10px',
                    }}
                  >
                    <User size={15} color="#94a3b8" style={{ flexShrink: 0 }} />
                    <input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter Name"
                      style={{ ...borderlessInputStyle, minWidth: 0 }}
                    />
                  </div>
                </div>
              </div>

              <div style={{ minWidth: 0 }}>
                <label style={modalFieldLabelStyle}>Phone Number *</label>
                <div style={{ ...compositeBoxStyle, padding: '0 10px', gap: '8px', alignItems: 'center' }}>
                  <Phone size={15} color="#94a3b8" style={{ flexShrink: 0 }} />
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Enter Number"
                    style={{ ...borderlessInputStyle, minWidth: 0 }}
                  />
                </div>
              </div>
            </div>

            {/* Row 2: Gender* | Age or DOB* | Preferred Language */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))',
                gap: '14px',
                alignItems: 'end',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <label style={modalFieldLabelStyle}>Gender*</label>
                <div
                  style={{
                    display: 'inline-flex',
                    maxWidth: '100%',
                    height: '40px',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    overflow: 'hidden',
                    background: '#ffffff',
                  }}
                >
                  {[
                    { label: 'M', value: 'Male' },
                    { label: 'F', value: 'Female' },
                    { label: 'Other', value: 'Other' },
                  ].map((item, idx) => {
                    const active = gender === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => setGender(item.value)}
                        style={{
                          padding: '0 14px',
                          border: 'none',
                          borderLeft: idx > 0 ? '1px solid #e2e8f0' : 'none',
                          background: active ? '#eff6ff' : '#ffffff',
                          color: active ? '#2563eb' : '#334155',
                          fontWeight: active ? 700 : 500,
                          fontSize: '13.5px',
                          cursor: 'pointer',
                        }}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ minWidth: 0 }}>
                <label style={modalFieldLabelStyle}>Age or DOB*</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                  <div
                    style={{
                      ...compositeBoxStyle,
                      flex: '1 1 135px',
                      minWidth: 0,
                      borderColor: '#93c5fd',
                      boxShadow: '0 0 0 2px rgba(147, 197, 253, 0.25)',
                    }}
                  >
                    <input
                      type="number"
                      min="0"
                      max="120"
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      placeholder="Age"
                      style={{
                        width: '56px',
                        minWidth: 0,
                        border: 'none',
                        padding: '0 8px',
                        fontSize: '13.5px',
                        background: '#eff6ff',
                        color: '#1e293b',
                        outline: 'none',
                      }}
                    />
                    <select
                      value={ageUnit}
                      onChange={(e) => setAgeUnit(e.target.value)}
                      aria-label="Age Unit"
                      style={{
                        flex: 1,
                        minWidth: 0,
                        border: 'none',
                        borderLeft: '1px solid #dbeafe',
                        padding: '0 6px',
                        background: '#ffffff',
                        fontSize: '13.5px',
                        color: '#334155',
                        outline: 'none',
                      }}
                    >
                      <option value="Years">Years</option>
                      <option value="Months">Months</option>
                      <option value="Days">Days</option>
                    </select>
                  </div>

                  <div
                    onClick={() => {
                      dobInputRef.current?.focus();
                      dobInputRef.current?.showPicker?.();
                    }}
                    style={{
                      ...compositeBoxStyle,
                      flex: '1 1 110px',
                      minWidth: 0,
                      padding: '0 10px',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '6px',
                      position: 'relative',
                      cursor: 'pointer',
                      borderColor: dob ? '#93c5fd' : '#cbd5e1',
                      background: dob ? '#eff6ff' : '#ffffff',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                      <Calendar size={14} color={dob ? '#2563eb' : '#94a3b8'} style={{ flexShrink: 0 }} />
                      <span style={{ fontSize: '13.5px', color: dob ? '#1e293b' : '#94a3b8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {dob || 'DOB'}
                      </span>
                    </div>
                    <input
                      ref={dobInputRef}
                      type="date"
                      max={new Date().toISOString().split('T')[0]}
                      value={dob}
                      onChange={(e) => handleDobChange(e.target.value)}
                      aria-label="Date of Birth"
                      style={{
                        position: 'absolute',
                        inset: 0,
                        opacity: 0,
                        cursor: 'pointer',
                        width: '100%',
                        height: '100%',
                      }}
                    />
                    {dob && (
                      <button
                        type="button"
                        aria-label="Clear DOB"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDob('');
                        }}
                        style={{
                          position: 'relative',
                          zIndex: 2,
                          border: 'none',
                          background: 'transparent',
                          color: '#64748b',
                          padding: '2px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          cursor: 'pointer',
                        }}
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div style={{ minWidth: 0 }}>
                <label style={modalFieldLabelStyle}>Preferred Language</label>
                <select
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value)}
                  style={{ ...inputStyle, height: '40px', borderColor: '#cbd5e1' }}
                >
                  <option value="English">English</option>
                  <option value="Hindi">Hindi</option>
                  <option value="Marathi">Marathi</option>
                  <option value="Telugu">Telugu</option>
                  <option value="Urdu">Urdu</option>
                  <option value="Kannada">Kannada</option>
                </select>
              </div>
            </div>

            {/* Row 3 (Landscape 3-column): City | Pin | Address */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))',
                gap: '14px',
                alignItems: 'end',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <label style={modalFieldLabelStyle}>City</label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Enter City"
                  style={{ ...inputStyle, height: '40px', borderColor: '#cbd5e1' }}
                />
              </div>

              <div style={{ minWidth: 0 }}>
                <label style={modalFieldLabelStyle}>Pin</label>
                <input
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value)}
                  placeholder="Enter Pin"
                  style={{ ...inputStyle, height: '40px', borderColor: '#cbd5e1' }}
                />
              </div>

              <div style={{ minWidth: 0 }}>
                <label style={modalFieldLabelStyle}>Address</label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Enter Address"
                  style={{ ...inputStyle, height: '40px', borderColor: '#cbd5e1' }}
                />
              </div>
            </div>

            {/* Click Here for More Details */}
            <div style={{ textAlign: 'center', fontSize: '13.5px', color: '#334155', paddingTop: '2px' }}>
              If you want to add more details,{' '}
              <button
                type="button"
                onClick={() => setShowMore((s) => !s)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  color: '#2563eb',
                  fontWeight: 600,
                  fontSize: '13.5px',
                  cursor: 'pointer',
                }}
              >
                {showMore ? 'Hide Details' : 'Click Here'}
              </button>
            </div>

            <AnimatePresence>
              {showMore && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  style={{
                    overflow: 'hidden',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    padding: '12px 14px',
                    display: 'grid',
                    gap: '12px',
                  }}
                >
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: '10px' }}>
                    <div style={{ minWidth: 0 }}>
                      <label style={labelStyle}>Guardian / Parent</label>
                      <input
                        value={guardianName}
                        onChange={(e) => setGuardianName(e.target.value)}
                        placeholder="Parent name"
                        style={inputStyle}
                      />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <label style={labelStyle}>Blood Group</label>
                      <input
                        value={bloodGroup}
                        onChange={(e) => setBloodGroup(e.target.value)}
                        placeholder="e.g. O+"
                        style={inputStyle}
                      />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <label style={labelStyle}>Email</label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="parent@example.com"
                        style={inputStyle}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: '10px' }}>
                    <div style={{ minWidth: 0 }}>
                      <label style={labelStyle}>Visit Type</label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        style={inputStyle}
                      >
                        <option value="appointment">Appointments</option>
                        <option value="consult">Consultation</option>
                        <option value="tele_consult">Tele Consults</option>
                      </select>
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <label style={labelStyle}>Date</label>
                      <input
                        type="date"
                        value={scheduledDate}
                        onChange={(e) => setScheduledDate(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <label style={labelStyle}>Time</label>
                      <input
                        type="time"
                        value={scheduledTime}
                        onChange={(e) => setScheduledTime(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <label style={labelStyle}>Purpose / Therapy</label>
                      <input
                        value={purpose}
                        onChange={(e) => setPurpose(e.target.value)}
                        placeholder="Speech Therapy"
                        style={inputStyle}
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* DPDP Act 2023 Consent & Age Verification */}
            <div
              style={{
                marginTop: '4px',
                padding: '10px 12px',
                borderRadius: '10px',
                background: '#f8fafc',
                border: '1px solid #cbd5e1',
                display: 'grid',
                gap: '8px',
                fontSize: '12.5px',
                color: '#334155',
              }}
            >
              <div style={{ fontWeight: 700, color: '#0f172a', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                <span>DPDP Act 2023 Consent &amp; Age Verification</span>
                <span
                  style={{
                    fontSize: '11px',
                    padding: '2px 8px',
                    borderRadius: '999px',
                    background: isMinor ? '#fef3c7' : '#dcfce7',
                    color: isMinor ? '#92400e' : '#166534',
                    fontWeight: 700,
                  }}
                >
                  {isMinor ? 'Minor (<18 yrs) — Guardian Required' : 'Adult (18+ yrs)'}
                </span>
              </div>

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={dpdpConsent}
                  onChange={(e) => setDpdpConsent(e.target.checked)}
                  style={{ marginTop: '2px', flexShrink: 0 }}
                />
                <span>
                  Patient/Representative consents to clinical data processing under the <strong>DPDP Act, 2023</strong> &amp; KindleCare Privacy Policy.
                </span>
              </label>

              {isMinor && (
                <div style={{ display: 'grid', gap: '8px', paddingTop: '4px', borderTop: '1px dashed #cbd5e1' }}>
                  <input
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                    placeholder="Parent / Legal Guardian Full Name *"
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      padding: '7px 10px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '12.5px',
                    }}
                  />
                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={guardianVerified}
                      onChange={(e) => setGuardianVerified(e.target.checked)}
                      style={{ marginTop: '2px', flexShrink: 0 }}
                    />
                    <span>
                      <strong>Section 9 Verifiable Parental Consent:</strong> I confirm I am the parent/legal guardian of this minor patient and authorize clinical care &amp; recordkeeping.
                    </span>
                  </label>
                </div>
              )}
            </div>

            {error && <div style={errorBoxStyle}>{error}</div>}
          </div>

          {/* Responsive Footer: Add & Create Rx | Add & Create Bill | Add & Create Appointment */}
          <div
            style={{
              padding: '10px clamp(12px, 3vw, 24px)',
              borderTop: '1px solid #e2e8f0',
              background: '#ffffff',
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: '8px',
              flexShrink: 0,
            }}
          >
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              disabled={Boolean(submittingAction)}
              onClick={() => handleActionSubmit('rx')}
              style={{
                padding: '8px 16px',
                borderRadius: '6px',
                border: 'none',
                background: '#0066ff',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: 600,
                cursor: submittingAction ? 'wait' : 'pointer',
                boxShadow: '0 4px 12px rgba(0, 102, 255, 0.28)',
                whiteSpace: 'nowrap',
              }}
            >
              {submittingAction === 'rx' ? 'Saving...' : 'Add & Create Rx'}
            </motion.button>

            <span style={{ fontSize: '12px', color: '#94a3b8' }}>or</span>

            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              disabled={Boolean(submittingAction)}
              onClick={() => handleActionSubmit('bill')}
              style={outlineActionBlueBtnStyle}
            >
              {submittingAction === 'bill' ? 'Saving...' : 'Add & Create Bill'}
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              disabled={Boolean(submittingAction)}
              onClick={() => handleActionSubmit('appointment')}
              style={outlineActionBlueBtnStyle}
            >
              {submittingAction === 'appointment' ? 'Saving...' : 'Add & Create Appointment'}
            </motion.button>
          </div>
        </ModalBackdrop>
      )}
    </AnimatePresence>
  );
}

const SAMPLE_CSV = `full_name,age,gender,phone,guardian_name,chief_complaint
Rohan Deshpande,6,Male,9823100112,Suresh Deshpande,Speech therapy follow-up
Tanvi Joshi,4,Female,9823100113,Meera Joshi,Developmental milestone review`;

export function UploadPatientsModal({ isOpen, onClose, clinic, targetDate, category, onUploaded }) {
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setCsvText(String(ev.target?.result || ''));
    };
    reader.readAsText(file);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await uploadPatientList({
        clinic_id: clinic.id,
        date: targetDate,
        category,
        csv_text: csvText,
      });
      onUploaded();
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to upload patient list.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <ModalBackdrop onClose={onClose} maxWidth="560px">
          <div
            style={{
              padding: '18px 22px',
              background: 'linear-gradient(90deg, #1f2d52, #293b6b)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <FileSpreadsheet size={20} color="#f6c945" />
              <div>
                <div style={{ fontSize: '16px', fontWeight: 700 }}>Upload Patient List</div>
                <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.72)' }}>
                  Import CSV rows directly into {targetDate} queue
                </div>
              </div>
            </div>
            <button type="button" onClick={onClose} style={closeIconBtnStyle}>
              <X size={17} />
            </button>
          </div>

          <form onSubmit={handleUpload} style={{ padding: '20px 22px', display: 'grid', gap: '14px' }}>
            <div>
              <label style={labelStyle}>Choose a .csv file (optional)</label>
              <input type="file" accept=".csv,text/csv" onChange={handleFile} style={{ fontSize: '13px' }} />
            </div>
            <div>
              <label style={labelStyle}>CSV Content</label>
              <textarea
                rows={6}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                style={{
                  ...inputStyle,
                  fontFamily: 'monospace',
                  fontSize: '12.5px',
                  resize: 'vertical',
                }}
              />
            </div>

            {error && <div style={errorBoxStyle}>{error}</div>}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button type="button" onClick={onClose} style={secondaryBtnStyle}>
                Cancel
              </button>
              <button type="submit" disabled={submitting} style={primaryBtnStyle}>
                <Upload size={15} />
                {submitting ? 'Importing...' : 'Upload & Schedule'}
              </button>
            </div>
          </form>
        </ModalBackdrop>
      )}
    </AnimatePresence>
  );
}

export function ReportsModal({ isOpen, onClose, clinic }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !clinic?.id) return;
    setLoading(true);
    fetchReports(clinic.id)
      .then((data) => setReport(data))
      .finally(() => setLoading(false));
  }, [isOpen, clinic?.id]);

  return (
    <AnimatePresence>
      {isOpen && (
        <ModalBackdrop onClose={onClose} maxWidth="580px">
          <div
            style={{
              padding: '18px 22px',
              background: 'linear-gradient(90deg, #1f2d52, #293b6b)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <BarChart3 size={20} color="#34d399" />
              <div>
                <div style={{ fontSize: '16px', fontWeight: 700 }}>Clinic Reports &amp; Summary</div>
                <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.72)' }}>
                  {clinic?.name}
                </div>
              </div>
            </div>
            <button type="button" onClick={onClose} style={closeIconBtnStyle}>
              <X size={17} />
            </button>
          </div>

          <div style={{ padding: '22px' }}>
            {loading || !report ? (
              <div style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>
                Loading analytics...
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '18px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px' }}>
                  {[
                    { label: 'Total Visits', value: report.totals.total_appointments, color: '#1f2d52' },
                    { label: 'Completed', value: report.totals.completed, color: '#059669' },
                    { label: 'Pending', value: report.totals.pending, color: '#d97706' },
                    { label: 'Patients', value: report.totals.registered_patients, color: '#0284c7' },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      style={{
                        padding: '12px',
                        borderRadius: '10px',
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        textAlign: 'center',
                      }}
                    >
                      <div style={{ fontSize: '22px', fontWeight: 800, color: stat.color }}>
                        {stat.value}
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                        {stat.label}
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'grid', gap: '12px' }}>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#1e293b' }}>
                    Breakdown by Consultation Mode
                  </div>
                  {report.by_category.map((row) => {
                    const max = Math.max(1, report.totals.total_appointments);
                    const pct = Math.round((row.count / max) * 100);
                    return (
                      <div key={row.key}>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: '13px',
                            marginBottom: '5px',
                          }}
                        >
                          <span style={{ fontWeight: 600, color: '#334155' }}>{row.category}</span>
                          <span style={{ color: '#64748b' }}>
                            {row.count} ({pct}%)
                          </span>
                        </div>
                        <div
                          style={{
                            height: '8px',
                            borderRadius: '999px',
                            background: '#e2e8f0',
                            overflow: 'hidden',
                          }}
                        >
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${pct}%` }}
                            transition={{ duration: 0.65, ease: 'easeOut' }}
                            style={{
                              height: '100%',
                              borderRadius: '999px',
                              background: 'linear-gradient(90deg, #00b894, #1f2d52)',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </ModalBackdrop>
      )}
    </AnimatePresence>
  );
}

export function ConsultSessionModal({ appointment, onClose, onUpdated }) {
  const readScribePrefs = () => {
    try {
      const raw = localStorage.getItem('uh_scribe_prefs_v1');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  };
  const saveScribePref = (patch) => {
    try {
      const next = { ...readScribePrefs(), ...patch };
      localStorage.setItem('uh_scribe_prefs_v1', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const [notes, setNotes] = useState(appointment?.notes || '');
  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [aiSummary, setAiSummary] = useState(null);
  const [speechLang, setSpeechLang] = useState(() => readScribePrefs().speechLang || 'en-IN');
  const [summaryLang, setSummaryLang] = useState(() => readScribePrefs().summaryLang || 'en');
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [audioLevels, setAudioLevels] = useState([0.18, 0.25, 0.35, 0.28, 0.2, 0.3, 0.22, 0.16]);
  const [micError, setMicError] = useState('');
  const [summarizing, setSummarizing] = useState(false);
  const [summaryError, setSummaryError] = useState('');
  const [saving, setSaving] = useState(false);

  // Send Session to Patient / Parents state
  const [recipientType, setRecipientType] = useState('parents');
  const [shareChannel, setShareChannel] = useState(() => readScribePrefs().shareChannel || 'WhatsApp');
  const [shareLang, setShareLang] = useState(() => readScribePrefs().shareLang || 'all');
  const [recipientPhone, setRecipientPhone] = useState(appointment?.patient_phone || '');
  const [recipientEmail, setRecipientEmail] = useState(appointment?.patient_email || '');
  const [shareMessage, setShareMessage] = useState('');
  const [sendingSession, setSendingSession] = useState(false);
  const [shareResult, setShareResult] = useState(null);
  const [shareHistory, setShareHistory] = useState(appointment?.share_history || []);

  const recognitionRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const rafRef = useRef(null);
  const isRecordingRef = useRef(false);
  const speechLangRef = useRef(speechLang);

  useEffect(() => {
    speechLangRef.current = speechLang;
    saveScribePref({ speechLang });
    if (isRecordingRef.current && recognitionRef.current) {
      try {
        recognitionRef.current.lang = speechLang;
        recognitionRef.current.stop();
      } catch {
        // onend will restart with new speechLangRef.current
      }
    }
  }, [speechLang]);

  const stopMicrophone = () => {
    isRecordingRef.current = false;
    setIsRecording(false);
    setInterimText('');
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already stopped
      }
      recognitionRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevels([0.18, 0.25, 0.35, 0.28, 0.2, 0.3, 0.22, 0.16]);
  };

  useEffect(() => {
    setNotes(appointment?.notes || '');
    setTranscript('');
    setInterimText('');
    setAiSummary(null);
    const prefs = readScribePrefs();
    setSpeechLang(prefs.speechLang || 'en-IN');
    setSummaryLang(prefs.summaryLang || 'en');
    setShareChannel(prefs.shareChannel || 'WhatsApp');
    setShareLang(prefs.shareLang || 'all');
    setMicError('');
    setSummaryError('');
    setSummarizing(false);
    setSaving(false);
    setElapsedSeconds(0);
    setRecipientType('parents');
    setShareChannel('WhatsApp');
    setShareLang('all');
    setRecipientPhone(appointment?.patient_phone || '');
    setRecipientEmail(appointment?.patient_email || '');
    setShareHistory(appointment?.share_history || []);
    setShareResult(null);
    setShareMessage('');
    setSendingSession(false);
    return () => {
      stopMicrophone();
    };
  }, [appointment]);

  useEffect(() => {
    if (!appointment) return;
    const multi = aiSummary?.multilingual_summaries || {};
    let bodyText = '';
    if (shareLang === 'all' && Object.keys(multi).length > 0) {
      bodyText = ['en', 'mr', 'hi', 'kn', 'te']
        .map((k) => multi[k]?.concise_summary)
        .filter(Boolean)
        .join('\n\n');
    } else if (multi[shareLang]?.concise_summary) {
      bodyText = multi[shareLang].concise_summary;
    } else {
      bodyText = aiSummary?.concise_summary || notes || `Consultation update for ${appointment.patient_name}.`;
    }
    const greeting =
      recipientType === 'patient'
        ? `Dear ${appointment.patient_name},`
        : recipientType === 'parents'
        ? `Dear ${appointment.guardian_name || `Parent/Guardian of ${appointment.patient_name}`},`
        : `Dear ${appointment.patient_name} & ${appointment.guardian_name || 'Parents'},`;
    setShareMessage(`${greeting}\n\n${bodyText}`);
  }, [appointment, aiSummary, notes, recipientType, shareLang]);

  useEffect(() => {
    if (!isRecording) return undefined;
    const timer = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isRecording]);

  if (!appointment) return null;

  const startMicrophone = async () => {
    setMicError('');
    setSummaryError('');

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('Microphone access is not available in this browser context.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      // Live audio waveform analyzer
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const audioCtx = new AudioCtx();
        audioCtxRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const updateBars = () => {
          if (!isRecordingRef.current) return;
          analyser.getByteFrequencyData(dataArray);
          const bars = [2, 5, 8, 11, 14, 17, 20, 23].map((idx) => {
            const val = (dataArray[idx] || 0) / 255;
            return Math.max(0.15, Math.min(1, val * 1.35));
          });
          setAudioLevels(bars);
          rafRef.current = requestAnimationFrame(updateBars);
        };
        isRecordingRef.current = true;
        setIsRecording(true);
        rafRef.current = requestAnimationFrame(updateBars);
      } else {
        isRecordingRef.current = true;
        setIsRecording(true);
      }

      // Live Web Speech API transcription
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRec) {
        const recognition = new SpeechRec();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = speechLangRef.current;

        recognition.onresult = (event) => {
          let finalChunk = '';
          let interimChunk = '';
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const res = event.results[i];
            if (res.isFinal) {
              finalChunk += res[0].transcript;
            } else {
              interimChunk += res[0].transcript;
            }
          }
          setInterimText(interimChunk.trim());
          if (finalChunk.trim()) {
            const cleaned = finalChunk.trim();
            setTranscript((prev) => (prev.trim() ? `${prev.trim()}\n${cleaned}` : cleaned));
          }
        };

        recognition.onerror = (ev) => {
          if (ev.error === 'not-allowed') {
            setMicError('Microphone permission denied. Please allow mic access in your browser.');
            stopMicrophone();
          } else if (ev.error !== 'no-speech') {
            setMicError(`Voice recognition note: ${ev.error}. You can still edit the transcript.`);
          }
        };

        recognition.onend = () => {
          if (isRecordingRef.current && recognitionRef.current) {
            try {
              recognitionRef.current.lang = speechLangRef.current;
              recognitionRef.current.start();
            } catch {
              // Ignore restart race
            }
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
      } else {
        setMicError(
          'Live mic audio is open, but Speech-to-Text requires Chrome/Edge. You can type or load sample dialogue.'
        );
      }
    } catch (err) {
      setMicError(err?.message || 'Unable to access microphone.');
      stopMicrophone();
    }
  };

  const handleLoadSample = (langCode = 'en') => {
    if (langCode === 'mr') {
      setTranscript(
        `गेल्या 2 महिन्यांपासून ${appointment.patient_name} ला बोलण्यात उशीर आहे आणि तो खूप अतिचंचल आहे.\n` +
        `झोप आणि भूक ठीक आहे का? डोळ्यांत बघतो का?\n` +
        `झोप ठीक आहे, पण मोठ्या आवाजाची भीती वाटते आणि लक्ष देत नाही.\n` +
        `आपण स्पीच थेरपी आणि ऑक्युपेशनल थेरपी सुरू ठेवूया. घरी सराव करा आणि 3 आठवड्यांनी पुढील तपासणीसाठी या.`
      );
    } else if (langCode === 'hi') {
      setTranscript(
        `पिछले 2 महीने से ${appointment.patient_name} को बोलने में देरी हो रही है और बहुत चंचल रहता है।\n` +
        `क्या नींद और भूख ठीक है? आँखें मिलाता है?\n` +
        `नींद ठीक है, लेकिन तेज आवाज से डर लगता है और ध्यान केंद्रित नहीं होता।\n` +
        `स्पीच थेरेपी और ऑक्युपेशनल थेरेपी जारी रखें, घर पर अभ्यास करें और 2 हफ्ते बाद दोबारा दिखाने आएं।`
      );
    } else if (langCode === 'kn') {
      setTranscript(
        `ಕಳೆದ 2 ತಿಂಗಳಿಂದ ${appointment.patient_name} ಅವರಿಗೆ ಮಾತು ಬರುವುದು ತಡವಾಗುತ್ತಿದೆ ಮತ್ತು ತುಂಬಾ ಚಂಚಲವಾಗಿದ್ದಾರೆ.\n` +
        `ನಿದ್ರೆ ಮತ್ತು ಹಸಿವು ಸರಿಯಾಗಿದೆಯೇ? ಕಣ್ಣಿನಲ್ಲಿ ಕಣ್ಣಿಟ್ಟು ನೋಡುತ್ತಾರೆಯೇ?\n` +
        `ನಿದ್ರೆ ಸರಿಯಾಗಿದೆ, ಆದರೆ ಜೋರಾದ ಶಬ್ದಕ್ಕೆ ಭಯವಾಗುತ್ತದೆ ಮತ್ತು ಗಮನ ಕೇಂದ್ರೀಕರಿಸಲು ಕಷ್ಟವಾಗುತ್ತಿದೆ.\n` +
        `ಸ್ಪೀಚ್ ಥೆರಪಿ ಮತ್ತು ಆಕ್ಯುಪೇಷನಲ್ ಥೆರಪಿ ಮುಂದುವರಿಸಿ, ಮನೆಯಲ್ಲಿ ಅಭ್ಯಾಸ ಮಾಡಿ ಮತ್ತು 2 ವಾರಗಳ ನಂತರ ಮತ್ತೆ ತೋರಿಸಲು ಬನ್ನಿ.`
      );
    } else if (langCode === 'te') {
      setTranscript(
        `గత 2 నెలలుగా ${appointment.patient_name} కు మాటలు రావడం ఆలస్యమవుతోంది మరియు చాలా చురుకుగా/అశాంతిగా ఉంటున్నారు.\n` +
        `నిద్ర మరియు ఆకలి సరిగ్గా ఉన్నాయా? కళ్ళలోకి చూసి మాట్లాడతారా?\n` +
        `నిద్ర బాగుంది, కానీ పెద్ద శబ్దాలకు భయపడతారు మరియు దృష్టి నిలపడం కష్టంగా ఉంది.\n` +
        `స్పీచ్ థెరపీ మరియు ఆక్యుపేషనల్ థెరపీ కొనసాగించండి, ఇంట్లో అభ్యాసం చేయండి మరియు 2 వారాల తర్వాత మళ్లీ చూపించడానికి రండి.`
      );
    } else {
      setTranscript(
        `Good afternoon! How has ${appointment.patient_name} been progressing since the last visit?\n` +
        `Over the past 2 months, speech clarity is improving, though there is still speech delay and mild sensory sensitivity with loud sounds.\n` +
        `Okay, sleep and appetite look stable. Let's continue Speech Therapy twice weekly and Occupational Therapy once a week.\n` +
        `Should we also continue home exercises?\n` +
        `Yes, continue daily home exercises and come back for follow-up after 3 weeks.`
      );
    }
    setSummaryError('');
  };

  const handleGenerateSummary = async () => {
    const combined = interimText
      ? `${transcript.trim()}\n${interimText}`.trim()
      : transcript.trim();
    if (!combined) {
      setSummaryError('Record with the microphone or enter conversation dialogue first.');
      return;
    }
    if (isRecording) {
      stopMicrophone();
    }
    setTranscript(combined);
    setSummarizing(true);
    setSummaryError('');
    try {
      const res = await summarizeAppointmentConversation(appointment.id, {
        transcript: combined,
      });
      setAiSummary(res.ai_summary);
      if (!notes.trim() && res.ai_summary?.suggested_clinical_note) {
        setNotes(res.ai_summary.suggested_clinical_note);
      }
      onUpdated();
    } catch (err) {
      setSummaryError(err.response?.data?.detail || 'Failed to generate AI conversation summary.');
    } finally {
      setSummarizing(false);
    }
  };

  const handleComplete = async (statusValue) => {
    if (isRecording) stopMicrophone();
    setSaving(true);
    try {
      const payload = { notes, transcript };
      if (statusValue) {
        payload.status = statusValue;
      }
      await updateAppointmentStatus(appointment.id, payload);
      onUpdated();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleSendSession = async () => {
    setSendingSession(true);
    try {
      const res = await sendAppointmentSession(appointment.id, {
        recipient_type: recipientType,
        channel: shareChannel,
        language: shareLang,
        recipient_phone: recipientPhone,
        recipient_email: recipientEmail,
        message_body: shareMessage,
      });
      setShareResult(res);
      setShareHistory(res.share_history || []);
      onUpdated();
    } finally {
      setSendingSession(false);
    }
  };

  const formatTimer = (secs) => {
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  return (
    <AnimatePresence>
      {appointment && (
        <ModalBackdrop
          onClose={() => {
            stopMicrophone();
            onClose();
          }}
          maxWidth="1440px"
        >
          {/* Header */}
          <div
            style={{
              padding: '16px 22px',
              background: 'linear-gradient(90deg, #1f2d52, #0f4c5c)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <Video size={20} color="#34d399" />
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '16.5px', fontWeight: 700 }}>{appointment.patient_name}</span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '2px 8px',
                      borderRadius: '999px',
                      background: 'rgba(52, 211, 153, 0.2)',
                      border: '1px solid rgba(52, 211, 153, 0.45)',
                      color: '#a7f3d0',
                      fontSize: '11px',
                      fontWeight: 600,
                    }}
                  >
                    <Sparkles size={11} />
                    AI Voice Scribe
                  </span>
                </div>
                <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.78)', marginTop: '2px' }}>
                  {appointment.patient_code} • {appointment.patient_age} yrs • {appointment.patient_gender} •{' '}
                  {appointment.purpose_display || appointment.chief_complaint || 'Follow-up'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                stopMicrophone();
                onClose();
              }}
              style={closeIconBtnStyle}
            >
              <X size={17} />
            </button>
          </div>

          {/* 3-Column Body: Mic Conversation | AI Summary | Send Session & Visit Pad */}
          <div
            style={{
              padding: '18px 22px',
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              WebkitOverflowScrolling: 'touch',
              overscrollBehavior: 'contain',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
              gap: '18px',
              alignItems: 'start',
            }}
          >
            {/* LEFT: Live Microphone & Conversation Transcript */}
            <div
              style={{
                background: '#f8fafc',
                border: '1px solid #dce3ec',
                borderRadius: '12px',
                padding: '14px',
                display: 'grid',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={isRecording ? stopMicrophone : startMicrophone}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                      padding: '8px 14px',
                      borderRadius: '8px',
                      border: 'none',
                      background: isRecording
                        ? 'linear-gradient(135deg, #dc2626, #ef4444)'
                        : 'linear-gradient(135deg, #1f2d52, #2563eb)',
                      color: '#ffffff',
                      fontSize: '13px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      boxShadow: isRecording
                        ? '0 4px 14px rgba(220, 38, 38, 0.35)'
                        : '0 4px 12px rgba(37, 99, 235, 0.25)',
                    }}
                  >
                    {isRecording ? <MicOff size={15} /> : <Mic size={15} />}
                    {isRecording ? `Stop Mic (${formatTimer(elapsedSeconds)})` : 'Open Microphone'}
                  </motion.button>
                  {isRecording && (
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      disabled={summarizing}
                      onClick={handleGenerateSummary}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        border: 'none',
                        background: 'linear-gradient(135deg, #059669, #00b894)',
                        color: '#ffffff',
                        fontSize: '12.5px',
                        fontWeight: 700,
                        cursor: summarizing ? 'wait' : 'pointer',
                      }}
                    >
                      <Sparkles size={13} />
                      Stop &amp; Summarize
                    </motion.button>
                  )}

                  {/* Live waveform visualizer */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '3px',
                      height: '28px',
                      padding: '0 6px',
                    }}
                  >
                    {audioLevels.map((lvl, idx) => (
                      <motion.span
                        key={idx}
                        animate={{ height: isRecording ? `${Math.round(lvl * 24)}px` : '6px' }}
                        transition={{ duration: 0.12 }}
                        style={{
                          width: '3px',
                          borderRadius: '999px',
                          background: isRecording ? '#ef4444' : '#cbd5e1',
                          display: 'inline-block',
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                  {[
                    { code: 'en', label: 'EN Sample' },
                    { code: 'mr', label: 'मराठी' },
                    { code: 'hi', label: 'हिंदी' },
                    { code: 'kn', label: 'ಕನ್ನಡ' },
                    { code: 'te', label: 'తెలుగు' },
                  ].map((s) => (
                    <button
                      key={s.code}
                      type="button"
                      onClick={() => handleLoadSample(s.code)}
                      style={{
                        padding: '5px 8px',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        background: '#ffffff',
                        color: '#475569',
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {s.label}
                    </button>
                  ))}
                  {(transcript || aiSummary) && (
                    <button
                      type="button"
                      onClick={() => {
                        stopMicrophone();
                        setTranscript('');
                        setInterimText('');
                        setAiSummary(null);
                        setSummaryError('');
                        setShareResult(null);
                      }}
                      style={{
                        padding: '5px 8px',
                        borderRadius: '6px',
                        border: '1px solid #fecaca',
                        background: '#fef2f2',
                        color: '#b91c1c',
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Spoken Mic Language Switcher (English / Marathi / Hindi / Kannada / Telugu) */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>
                  Mic Language:
                </span>
                <div
                  style={{
                    display: 'inline-flex',
                    flexWrap: 'wrap',
                    borderRadius: '7px',
                    border: '1px solid #cbd5e1',
                    overflow: 'hidden',
                    background: '#ffffff',
                  }}
                >
                  {[
                    { code: 'en-IN', label: 'English' },
                    { code: 'mr-IN', label: 'मराठी' },
                    { code: 'hi-IN', label: 'हिंदी' },
                    { code: 'kn-IN', label: 'ಕನ್ನಡ' },
                    { code: 'te-IN', label: 'తెలుగు' },
                  ].map((lang) => {
                    const active = speechLang === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => setSpeechLang(lang.code)}
                        style={{
                          padding: '5px 11px',
                          border: 'none',
                          background: active ? '#059669' : '#ffffff',
                          color: active ? '#ffffff' : '#475569',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {lang.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {micError && (
                <div
                  style={{
                    padding: '8px 10px',
                    borderRadius: '8px',
                    background: '#fffbeb',
                    border: '1px solid #fde68a',
                    color: '#92400e',
                    fontSize: '12px',
                  }}
                >
                  {micError}
                </div>
              )}

              {interimText && (
                <div
                  style={{
                    padding: '8px 10px',
                    borderRadius: '8px',
                    background: '#eff6ff',
                    border: '1px dashed #93c5fd',
                    color: '#1d4ed8',
                    fontSize: '12.5px',
                    fontStyle: 'italic',
                  }}
                >
                  Listening: {interimText}...
                </div>
              )}

              <div>
                <label style={labelStyle}>Conversation Transcript</label>
                <textarea
                  rows={8}
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  placeholder="Click 'Open Microphone' and speak, or paste/edit the conversation transcript here..."
                  style={{
                    ...inputStyle,
                    fontSize: '13px',
                    lineHeight: 1.5,
                    resize: 'vertical',
                  }}
                />
              </div>

              {summaryError && <div style={errorBoxStyle}>{summaryError}</div>}

              <motion.button
                type="button"
                whileHover={{ scale: 1.015 }}
                whileTap={{ scale: 0.985 }}
                disabled={summarizing}
                onClick={handleGenerateSummary}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #059669, #00b894)',
                  color: '#ffffff',
                  fontSize: '13.5px',
                  fontWeight: 600,
                  cursor: summarizing ? 'wait' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px',
                }}
              >
                <Sparkles size={15} />
                {summarizing ? 'Analyzing Conversation with AI...' : 'Generate AI Clinical Summary'}
              </motion.button>
            </div>

            {/* CENTER: AI Summary Output */}
            <div style={{ display: 'grid', gap: '12px' }}>
              <AnimatePresence mode="wait">
                {aiSummary ? (
                  <motion.div
                    key="summary-card"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    style={{
                      background: '#f0fdf4',
                      border: '1px solid #bbf7d0',
                      borderRadius: '12px',
                      padding: '14px',
                      display: 'grid',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '13.5px',
                          fontWeight: 700,
                          color: '#166534',
                        }}
                      >
                        <FileText size={15} />
                        AI Summary (EN / मराठी / हिंदी / ಕನ್ನಡ / తెలుగు)
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {aiSummary.detected_language && (
                          <span
                            style={{
                              fontSize: '10.5px',
                              fontWeight: 600,
                              padding: '2px 7px',
                              borderRadius: '999px',
                              background: '#ffffff',
                              border: '1px solid #bbf7d0',
                              color: '#166534',
                            }}
                          >
                            Heard: {aiSummary.detected_language}
                          </span>
                        )}
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: '999px',
                            background: '#dcfce7',
                            color: '#15803d',
                            textTransform: 'uppercase',
                          }}
                        >
                          {aiSummary.engine || 'ai-scribe'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setAiSummary(null)}
                          title="Dismiss auto-generated summary"
                          aria-label="Dismiss summary"
                          style={{
                            width: '22px',
                            height: '22px',
                            borderRadius: '6px',
                            border: '1px solid #bbf7d0',
                            background: '#ffffff',
                            color: '#15803d',
                            display: 'grid',
                            placeItems: 'center',
                            cursor: 'pointer',
                            padding: 0,
                          }}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    </div>

                    {/* Output Language Tabs */}
                    {aiSummary.multilingual_summaries && (
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {[
                          { key: 'en', label: 'English' },
                          { key: 'mr', label: 'मराठी' },
                          { key: 'hi', label: 'हिंदी' },
                          { key: 'kn', label: 'ಕನ್ನಡ' },
                          { key: 'te', label: 'తెలుగు' },
                        ].map((tab) => {
                          const active = summaryLang === tab.key;
                          return (
                            <button
                              key={tab.key}
                              type="button"
                              onClick={() => {
                                setSummaryLang(tab.key);
                                saveScribePref({ summaryLang: tab.key });
                              }}
                              style={{
                                padding: '4px 10px',
                                borderRadius: '6px',
                                border: `1px solid ${active ? '#059669' : '#bbf7d0'}`,
                                background: active ? '#059669' : '#ffffff',
                                color: active ? '#ffffff' : '#166534',
                                fontSize: '11.5px',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              {tab.label}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Multilingual Summaries Display */}
                    {aiSummary.multilingual_summaries ? (
                      <div style={{ display: 'grid', gap: '8px' }}>
                        {[summaryLang === 'all' ? 'en' : summaryLang].map((langKey) => {
                          const block = aiSummary.multilingual_summaries[langKey];
                          if (!block) return null;
                          return (
                            <div
                              key={langKey}
                              style={{
                                background: '#ffffff',
                                border: '1px solid #bbf7d0',
                                borderRadius: '8px',
                                padding: '10px 12px',
                                display: 'grid',
                                gap: '5px',
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                                <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#047857' }}>
                                  {block.language_label || langKey.toUpperCase()}
                                </span>
                                {block.soap_note && (
                                  <button
                                    type="button"
                                    onClick={() => setNotes(block.soap_note)}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      padding: '2px 8px',
                                      borderRadius: '5px',
                                      border: '1px solid #86efac',
                                      background: '#f0fdf4',
                                      color: '#15803d',
                                      fontSize: '11px',
                                      fontWeight: 600,
                                      cursor: 'pointer',
                                    }}
                                  >
                                    <Wand2 size={11} />
                                    Apply {langKey.toUpperCase()} Note
                                  </button>
                                )}
                              </div>
                              <p style={{ margin: 0, fontSize: '12.5px', lineHeight: 1.5, color: '#1e293b' }}>
                                {block.concise_summary}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.5, color: '#1e293b' }}>
                        {aiSummary.concise_summary}
                      </p>
                    )}

                    {aiSummary.chief_complaints?.length > 0 && (
                      <div>
                        <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                          Extracted Symptoms / Focus
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {aiSummary.chief_complaints.map((c) => (
                            <span
                              key={c}
                              style={{
                                fontSize: '11.5px',
                                fontWeight: 600,
                                padding: '2px 8px',
                                borderRadius: '6px',
                                background: '#ffffff',
                                border: '1px solid #bbf7d0',
                                color: '#166534',
                              }}
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {aiSummary.medications_and_therapy?.length > 0 && (
                      <div>
                        <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                          Therapies / Medications Discussed
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {aiSummary.medications_and_therapy.map((m) => (
                            <span
                              key={m}
                              style={{
                                fontSize: '11.5px',
                                fontWeight: 600,
                                padding: '2px 8px',
                                borderRadius: '6px',
                                background: '#eff6ff',
                                border: '1px solid #bfdbfe',
                                color: '#1d4ed8',
                              }}
                            >
                              {m}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {aiSummary.duration_and_history?.length > 0 && (
                      <div style={{ fontSize: '12px', color: '#334155' }}>
                        <strong>Duration / History:</strong> {aiSummary.duration_and_history.join(', ')}
                      </div>
                    )}

                    {aiSummary.vitals_and_observations?.length > 0 && (
                      <div style={{ fontSize: '12px', color: '#334155' }}>
                        <strong>Observations / Vitals:</strong> {aiSummary.vitals_and_observations.join(' • ')}
                      </div>
                    )}

                    {aiSummary.follow_up_plan && (
                      <div style={{ fontSize: '12px', color: '#334155' }}>
                        <strong>Follow-up Plan:</strong> {aiSummary.follow_up_plan}
                      </div>
                    )}

                    {aiSummary.referred_to?.doctor_name && (
                      <div style={{ fontSize: '12px', color: '#0f766e', background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: '6px', padding: '5px 8px' }}>
                        <strong>Referred to:</strong> Dr. {aiSummary.referred_to.doctor_name}
                        {aiSummary.referred_to.speciality ? ` (${aiSummary.referred_to.speciality})` : ''}
                        {aiSummary.referred_to.phone ? ` • ${aiSummary.referred_to.phone}` : ''}
                      </div>
                    )}

                    {aiSummary.next_visit?.count && (
                      <div style={{ fontSize: '12px', color: '#334155' }}>
                        <strong>Next Visit:</strong> {aiSummary.next_visit.count} {aiSummary.next_visit.unit || 'Days'}
                      </div>
                    )}

                    {aiSummary.suggested_clinical_note && (
                      <button
                        type="button"
                        onClick={() => setNotes(aiSummary.suggested_clinical_note)}
                        style={{
                          justifySelf: 'start',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '6px 11px',
                          borderRadius: '7px',
                          border: '1px solid #86efac',
                          background: '#ffffff',
                          color: '#15803d',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        <Wand2 size={13} />
                        Apply SOAP Note to Visit Pad
                      </button>
                    )}
                  </motion.div>
                ) : (
                  <motion.div
                    key="summary-placeholder"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    style={{
                      padding: '14px',
                      borderRadius: '12px',
                      border: '1px dashed #cbd5e1',
                      background: '#f8fafc',
                      fontSize: '12.5px',
                      color: '#64748b',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                    }}
                  >
                    <ClipboardCheck size={18} color="#059669" />
                    <span>
                      Record the patient-doctor conversation with the microphone and click{' '}
                      <strong>Generate AI Clinical Summary</strong> to extract symptoms, therapy plan,
                      and SOAP notes automatically.
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              {appointment.meeting_link && (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: '8px',
                    background: '#eef2ff',
                    border: '1px solid #c7d2fe',
                    fontSize: '12px',
                    color: '#3730a3',
                  }}
                >
                  <strong>Tele-Consult Room:</strong>{' '}
                  <span style={{ wordBreak: 'break-all' }}>{appointment.meeting_link}</span>
                </div>
              )}
            </div>

            {/* RIGHT: Send Session to Patient or Parents & Visit Pad Notes */}
            <div style={{ display: 'grid', gap: '12px' }}>
              {/* SEND SESSION TO PATIENT OR PARENTS PANEL */}
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #cbd5e1',
                  borderRadius: '12px',
                  padding: '13px',
                  display: 'grid',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>
                    <Users size={15} color="#2563eb" />
                    Send Session to Patient or Parents
                  </span>
                  <div style={{ display: 'inline-flex', borderRadius: '6px', border: '1px solid #cbd5e1', overflow: 'hidden', background: '#fff' }}>
                    {[
                      { key: 'patient', label: 'Patient' },
                      { key: 'parents', label: 'Parents' },
                      { key: 'both', label: 'Both' },
                    ].map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setRecipientType(opt.key)}
                        style={{
                          padding: '4px 10px',
                          border: 'none',
                          background: recipientType === opt.key ? '#2563eb' : '#ffffff',
                          color: recipientType === opt.key ? '#ffffff' : '#475569',
                          fontSize: '11.5px',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                  <div>
                    <label style={{ ...labelStyle, fontSize: '11px' }}>Channel</label>
                    <select
                      value={shareChannel}
                      onChange={(e) => {
                        setShareChannel(e.target.value);
                        saveScribePref({ shareChannel: e.target.value });
                      }}
                      style={{ ...inputStyle, padding: '6px 8px', fontSize: '12px' }}
                    >
                      <option value="WhatsApp">WhatsApp</option>
                      <option value="SMS">SMS</option>
                      <option value="Email">Email</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ ...labelStyle, fontSize: '11px' }}>Language</label>
                    <select
                      value={shareLang}
                      onChange={(e) => {
                        setShareLang(e.target.value);
                        saveScribePref({ shareLang: e.target.value });
                      }}
                      style={{ ...inputStyle, padding: '6px 8px', fontSize: '12px' }}
                    >
                      <option value="all">All 5 (EN/MR/HI/KN/TE)</option>
                      <option value="en">English</option>
                      <option value="mr">मराठी</option>
                      <option value="hi">हिंदी</option>
                      <option value="kn">ಕನ್ನಡ</option>
                      <option value="te">తెలుగు</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ ...labelStyle, fontSize: '11px' }}>
                      {shareChannel === 'Email' ? 'Email' : 'Phone'}
                    </label>
                    {shareChannel === 'Email' ? (
                      <input
                        value={recipientEmail}
                        onChange={(e) => setRecipientEmail(e.target.value)}
                        placeholder="parent@email.com"
                        style={{ ...inputStyle, padding: '6px 8px', fontSize: '12px' }}
                      />
                    ) : (
                      <input
                        value={recipientPhone}
                        onChange={(e) => setRecipientPhone(e.target.value)}
                        placeholder="9823011223"
                        style={{ ...inputStyle, padding: '6px 8px', fontSize: '12px' }}
                      />
                    )}
                  </div>
                </div>

                <textarea
                  rows={3}
                  value={shareMessage}
                  onChange={(e) => setShareMessage(e.target.value)}
                  style={{ ...inputStyle, fontSize: '12px', lineHeight: 1.45, resize: 'vertical' }}
                />

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    disabled={sendingSession}
                    onClick={handleSendSession}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '8px 14px',
                      borderRadius: '7px',
                      border: 'none',
                      background: '#2563eb',
                      color: '#ffffff',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: sendingSession ? 'wait' : 'pointer',
                    }}
                  >
                    <Send size={13} />
                    {sendingSession
                      ? 'Sending...'
                      : `Send to ${recipientType === 'patient' ? 'Patient' : recipientType === 'parents' ? 'Parents' : 'Patient & Parents'}`}
                  </motion.button>

                  {shareResult && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11.5px', color: '#059669', fontWeight: 600 }}>
                      <CheckCircle2 size={14} />
                      <span>Sent via {shareResult.share_log?.channel}!</span>
                      {shareResult.whatsapp_url && shareChannel === 'WhatsApp' && (
                        <a
                          href={shareResult.whatsapp_url}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: '#059669', textDecoration: 'underline' }}
                        >
                          Open WhatsApp
                        </a>
                      )}
                      {shareResult.mailto_url && shareChannel === 'Email' && (
                        <a
                          href={shareResult.mailto_url}
                          style={{ color: '#2563eb', textDecoration: 'underline' }}
                        >
                          Open Email
                        </a>
                      )}
                    </div>
                  )}
                </div>

                {shareHistory.length > 0 && (
                  <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '8px', display: 'grid', gap: '4px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>
                      Delivery Log ({shareHistory.length})
                    </div>
                    {shareHistory.slice(0, 3).map((item) => (
                      <div key={item.id} style={{ fontSize: '11.5px', color: '#334155', display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                        <span>
                          Sent to <strong>{item.recipient_label}</strong> ({item.recipient_name})
                        </span>
                        <span style={{ color: '#64748b' }}>
                          {item.channel} • {item.language.toUpperCase()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label style={labelStyle}>Visit Pad Clinical Notes &amp; Rx Advice</label>
                <textarea
                  rows={4}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Enter developmental observations, therapy plan, or apply AI SOAP notes..."
                  style={{ ...inputStyle, resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleComplete(null)}
                  style={{
                    ...primaryBtnStyle,
                    background: 'linear-gradient(135deg, #059669, #00b894)',
                  }}
                >
                  <CheckCircle2 size={16} />
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        </ModalBackdrop>
      )}
    </AnimatePresence>
  );
}

const labelStyle = {
  display: 'block',
  fontSize: '12px',
  fontWeight: 600,
  color: '#475569',
  marginBottom: '5px',
};

const inputStyle = {
  width: '100%',
  padding: '9px 11px',
  borderRadius: '8px',
  border: '1.5px solid #dbe2ec',
  fontSize: '13.5px',
  outline: 'none',
  background: '#ffffff',
};

const primaryBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '9px 16px',
  borderRadius: '8px',
  border: 'none',
  background: 'linear-gradient(135deg, #1f2d52, #2b3f74)',
  color: '#ffffff',
  fontSize: '13.5px',
  fontWeight: 600,
  cursor: 'pointer',
};

const secondaryBtnStyle = {
  padding: '9px 15px',
  borderRadius: '8px',
  border: '1px solid #cbd5e1',
  background: '#ffffff',
  color: '#334155',
  fontSize: '13.5px',
  fontWeight: 600,
  cursor: 'pointer',
};

const closeIconBtnStyle = {
  background: 'rgba(255,255,255,0.14)',
  border: 'none',
  borderRadius: '8px',
  color: '#fff',
  width: '32px',
  height: '32px',
  display: 'grid',
  placeItems: 'center',
  cursor: 'pointer',
};

const errorBoxStyle = {
  padding: '9px 12px',
  borderRadius: '8px',
  background: '#fef2f2',
  border: '1px solid #fecaca',
  color: '#b91c1c',
  fontSize: '12.5px',
};

const modalFieldLabelStyle = {
  display: 'block',
  fontSize: '13px',
  fontWeight: 600,
  color: '#1e293b',
  marginBottom: '6px',
};

const compositeBoxStyle = {
  display: 'flex',
  height: '40px',
  borderRadius: '6px',
  border: '1px solid #cbd5e1',
  background: '#ffffff',
  overflow: 'hidden',
};

const borderlessInputStyle = {
  width: '100%',
  border: 'none',
  outline: 'none',
  fontSize: '13.5px',
  color: '#1e293b',
  background: 'transparent',
};

const outlineActionBlueBtnStyle = {
  padding: '8px 14px',
  borderRadius: '6px',
  border: '1px solid #93c5fd',
  background: '#eff6ff',
  color: '#2563eb',
  fontSize: '13px',
  fontWeight: 500,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
};
