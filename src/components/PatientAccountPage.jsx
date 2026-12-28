import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Banknote,
  BarChart3,
  BellRing,
  Calendar,
  CheckCircle2,
  Edit3,
  FilePlus2,
  FlaskConical,
  History,
  ListOrdered,
  Mail,
  Phone,
  Printer,
  Send,
  Sparkles,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import {
  addPatientBill,
  fetchPatientAccount,
  payPatientBill,
  sendPatientReminder,
  updatePatientDetails,
} from '../api/client';
import { CenterNotificationModal } from './CenterActionModal';

const SERVICE_CATALOG = [
  { name: 'Neuro Consultation', price: 900 },
  { name: 'Speech Therapy', price: 650 },
  { name: 'Occupational Therapy', price: 700 },
  { name: 'Behaviour Modification Therapy', price: 850 },
  { name: 'ASD Developmental Assessment', price: 1500 },
  { name: 'Speech Therapy Package', price: 1800 },
  { name: 'EEG / FRAT Lab Review', price: 1200 },
];

function formatInr(amount) {
  const num = Number(amount || 0);
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

function formatShortDate(isoDate) {
  if (!isoDate) return '--';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const day = String(d.getDate()).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${day}-${months[d.getMonth()]}-${d.getFullYear()}`;
}

function AnimatedLineChart({ series }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  if (!series || series.length === 0) {
    return (
      <div style={{ padding: '40px 16px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
        No billing trend data available yet.
      </div>
    );
  }

  const width = 520;
  const height = 220;
  const padL = 48;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxVal = Math.max(
    500,
    ...series.map((d) => Math.max(d.billed || 0, d.paid || 0))
  );
  const stepX = series.length > 1 ? plotW / (series.length - 1) : plotW / 2;

  const getX = (i) => (series.length === 1 ? padL + plotW / 2 : padL + i * stepX);
  const getY = (val) => padT + plotH - (val / maxVal) * plotH;

  const billedPoints = series.map((d, i) => `${getX(i)},${getY(d.billed)}`).join(' ');
  const paidPoints = series.map((d, i) => `${getX(i)},${getY(d.paid)}`).join(' ');

  const billedPath = series
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(d.billed)}`)
    .join(' ');
  const paidPath = series
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(d.paid)}`)
    .join(' ');

  const areaPaidPath = `${paidPath} L ${getX(series.length - 1)} ${padT + plotH} L ${getX(0)} ${
    padT + plotH
  } Z`;

  return (
    <div style={{ position: 'relative' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '13.5px', fontWeight: 700, color: '#1e293b' }}>
          <TrendingUp size={16} color="#2563eb" />
          Payment &amp; Billing Trend (Line Chart)
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '11.5px', color: '#475569' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '10px', height: '3px', background: '#2563eb', borderRadius: '2px' }} />
            Billed
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '10px', height: '3px', background: '#059669', borderRadius: '2px' }} />
            Paid
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', overflow: 'visible' }}>
        <defs>
          <linearGradient id="paidAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#059669" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#059669" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = padT + plotH - ratio * plotH;
          const labelVal = Math.round(maxVal * ratio);
          return (
            <g key={ratio}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill="#64748b"
              >
                ₹{labelVal}
              </text>
            </g>
          );
        })}

        {/* Paid area */}
        <path d={areaPaidPath} fill="url(#paidAreaGrad)" />

        {/* Billed line */}
        <motion.path
          d={billedPath}
          fill="none"
          stroke="#2563eb"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
        />

        {/* Paid line */}
        <motion.path
          d={paidPath}
          fill="none"
          stroke="#059669"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.9, delay: 0.15, ease: 'easeOut' }}
        />

        {/* Points & X Labels */}
        {series.map((d, i) => {
          const cx = getX(i);
          const cyBilled = getY(d.billed);
          const cyPaid = getY(d.paid);
          const isHovered = hoverIdx === i;
          return (
            <g
              key={d.label}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              style={{ cursor: 'pointer' }}
            >
              <line
                x1={cx}
                y1={padT}
                x2={cx}
                y2={padT + plotH}
                stroke={isHovered ? '#cbd5e1' : 'transparent'}
                strokeDasharray="2 2"
              />
              <circle cx={cx} cy={cyBilled} r={isHovered ? 5 : 3.5} fill="#2563eb" stroke="#fff" strokeWidth="1.5" />
              <circle cx={cx} cy={cyPaid} r={isHovered ? 5 : 3.5} fill="#059669" stroke="#fff" strokeWidth="1.5" />
              <text
                x={cx}
                y={height - 10}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight={isHovered ? 700 : 500}
                fill={isHovered ? '#1e293b' : '#64748b'}
              >
                {d.label}
              </text>
            </g>
          );
        })}

        {/* Keep polyline fallback attributes cleanly unused */}
        <title>{`${billedPoints} ${paidPoints}`}</title>
      </svg>

      {hoverIdx !== null && series[hoverIdx] && (
        <div
          style={{
            marginTop: '6px',
            padding: '6px 10px',
            borderRadius: '6px',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            fontSize: '12px',
            color: '#334155',
            display: 'flex',
            justifyContent: 'space-between',
            gap: '10px',
          }}
        >
          <strong>{series[hoverIdx].label}</strong>
          <span>Billed: {formatInr(series[hoverIdx].billed)}</span>
          <span style={{ color: '#059669', fontWeight: 600 }}>
            Paid: {formatInr(series[hoverIdx].paid)}
          </span>
          <span style={{ color: '#d97706', fontWeight: 600 }}>
            Due: {formatInr(series[hoverIdx].due)}
          </span>
        </div>
      )}
    </div>
  );
}

function AnimatedBarChart({ series }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  if (!series || series.length === 0) {
    return (
      <div style={{ padding: '40px 16px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
        No service billing data available yet.
      </div>
    );
  }

  const maxVal = Math.max(500, ...series.map((s) => Math.max(s.billed || 0, s.paid || 0)));

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '13.5px', fontWeight: 700, color: '#1e293b' }}>
          <BarChart3 size={16} color="#059669" />
          Service-Wise Paid vs Due (Bar Chart)
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '11.5px', color: '#475569' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '9px', height: '9px', background: '#059669', borderRadius: '2px' }} />
            Paid
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '9px', height: '9px', background: '#f59e0b', borderRadius: '2px' }} />
            Due
          </span>
        </div>
      </div>

      <div
        style={{
          height: '215px',
          display: 'grid',
          gridTemplateColumns: `repeat(${series.length}, minmax(0, 1fr))`,
          gap: '10px',
          alignItems: 'end',
          padding: '16px 8px 6px',
          borderBottom: '1px solid #e2e8f0',
        }}
      >
        {series.map((item, idx) => {
          const paidPct = Math.max(4, Math.round((item.paid / maxVal) * 145));
          const duePct = Math.max(item.due > 0 ? 6 : 0, Math.round((item.due / maxVal) * 145));
          const isHover = hoverIdx === idx;
          return (
            <div
              key={item.service}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
            >
              <div style={{ fontSize: '10.5px', fontWeight: 600, color: '#475569' }}>
                {formatInr(item.billed)}
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: '4px', height: '150px' }}>
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${paidPct}px` }}
                  transition={{ duration: 0.6, delay: idx * 0.06 }}
                  style={{
                    width: '16px',
                    borderRadius: '4px 4px 0 0',
                    background: isHover ? '#047857' : '#059669',
                  }}
                  title={`Paid: ${formatInr(item.paid)}`}
                />
                {item.due > 0 && (
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${duePct}px` }}
                    transition={{ duration: 0.6, delay: idx * 0.06 + 0.1 }}
                    style={{
                      width: '16px',
                      borderRadius: '4px 4px 0 0',
                      background: isHover ? '#d97706' : '#f59e0b',
                    }}
                    title={`Due: ${formatInr(item.due)}`}
                  />
                )}
              </div>
              <div
                style={{
                  fontSize: '10.5px',
                  color: '#475569',
                  textAlign: 'center',
                  lineHeight: 1.2,
                  maxWidth: '90px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
                title={item.service}
              >
                {item.service}
              </div>
            </div>
          );
        })}
      </div>

      {hoverIdx !== null && series[hoverIdx] && (
        <div
          style={{
            marginTop: '8px',
            padding: '6px 10px',
            borderRadius: '6px',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            fontSize: '12px',
            color: '#334155',
            display: 'flex',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          <strong>{series[hoverIdx].service}</strong>
          <span style={{ color: '#059669', fontWeight: 600 }}>
            Paid: {formatInr(series[hoverIdx].paid)}
          </span>
          <span style={{ color: '#d97706', fontWeight: 600 }}>
            Due: {formatInr(series[hoverIdx].due)}
          </span>
        </div>
      )}
    </div>
  );
}

export default function PatientAccountPage({
  patientId,
  user,
  onClose,
  onOpenClinicalVisitPad,
}) {
  const effectiveUser = (() => {
    if (user) return user;
    try {
      const raw = localStorage.getItem('uh_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })();
  const isDoctor = effectiveUser?.role === 'doctor';
  const perms = effectiveUser?.permissions || {};
  const canBilling = !isDoctor || perms.billing === true;
  const canAppointments = !isDoctor || perms.appointments !== false;
  const canConsultations = !isDoctor || perms.consultations !== false;
  const canEdit = !isDoctor || perms.patients_export !== false;
  const [account, setAccount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('history');

  // Add Bill form state
  const [serviceName, setServiceName] = useState('');
  const [unitPrice, setUnitPrice] = useState('0');
  const [discount, setDiscount] = useState('0');
  const [paidNow, setPaidNow] = useState('');
  const [addingBill, setAddingBill] = useState(false);

  // Email & Reminder state
  const [emailInput, setEmailInput] = useState('');
  const [remTitle, setRemTitle] = useState('Pending Fee & Follow-up Reminder');
  const [remChannel, setRemChannel] = useState('WhatsApp / SMS');
  const [sendingRem, setSendingRem] = useState(false);

  // Edit profile state
  const [editForm, setEditForm] = useState({});
  const [savingEdit, setSavingEdit] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const loadAccount = useCallback(async () => {
    if (!patientId) return;
    setLoading(true);
    try {
      const data = await fetchPatientAccount(patientId);
      setAccount(data);
      setEmailInput(data.patient?.email || '');
      setEditForm({
        full_name: data.patient?.full_name || '',
        phone: data.patient?.phone || '',
        age: data.patient?.age || '',
        gender: data.patient?.gender || 'Male',
        city: data.patient?.city || '',
        address: data.patient?.address || '',
        email: data.patient?.email || '',
      });
    } catch (err) {
      showToast(err?.response?.data?.detail || 'Failed to load patient account.');
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    loadAccount();
  }, [loadAccount]);

  useEffect(() => {
    const allowedKeys = [
      ...(canConsultations ? ['history', 'visits', 'lab'] : []),
      ...(canBilling ? ['add_bills', 'bills', 'paid'] : []),
      ...(canAppointments ? ['appt'] : []),
      ...(canEdit ? ['edit'] : []),
    ];
    if (allowedKeys.length > 0 && !allowedKeys.includes(activeTab)) {
      setActiveTab(allowedKeys[0]);
    }
  }, [activeTab, canConsultations, canBilling, canAppointments, canEdit]);

  const handleSelectService = (val) => {
    setServiceName(val);
    const matched = SERVICE_CATALOG.find((s) => s.name === val);
    if (matched) {
      setUnitPrice(String(matched.price));
      setPaidNow(String(matched.price));
    }
  };

  const handleAddBill = async (e) => {
    e.preventDefault();
    if (!serviceName) {
      showToast('Please select a Service Name.');
      return;
    }
    setAddingBill(true);
    try {
      const updated = await addPatientBill(patientId, {
        service_name: serviceName,
        unit_price: Number(unitPrice) || 0,
        discount: Number(discount) || 0,
        paid_amount: paidNow === '' ? 0 : Number(paidNow) || 0,
      });
      setAccount(updated);
      setServiceName('');
      setUnitPrice('0');
      setDiscount('0');
      setPaidNow('');
      showToast('Bill added to patient account.');
    } catch (err) {
      showToast(err?.response?.data?.detail || 'Failed to add bill.');
    } finally {
      setAddingBill(false);
    }
  };

  const handlePayBill = async (bill) => {
    try {
      const updated = await payPatientBill(patientId, bill.id, bill.balance_due);
      setAccount(updated);
      showToast(`Payment of ${formatInr(bill.balance_due)} recorded for ${bill.bill_number}.`);
    } catch (err) {
      showToast(err?.response?.data?.detail || 'Failed to record payment.');
    }
  };

  const handleSendReminder = async (e) => {
    e.preventDefault();
    setSendingRem(true);
    try {
      const updated = await sendPatientReminder(patientId, {
        title: remTitle,
        amount: account?.summary?.total_due || 0,
        channel: remChannel,
        status: 'sent',
      });
      setAccount(updated);
      showToast(`Reminder sent via ${remChannel}.`);
    } catch (err) {
      showToast(err?.response?.data?.detail || 'Failed to send reminder.');
    } finally {
      setSendingRem(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSavingEdit(true);
    try {
      const updated = await updatePatientDetails(patientId, editForm);
      setAccount(updated);
      showToast('Patient details updated.');
    } catch (err) {
      showToast(err?.response?.data?.detail || 'Failed to update patient details.');
    } finally {
      setSavingEdit(false);
    }
  };

  if (loading && !account) {
    return (
      <div style={{ padding: '50px 24px', textAlign: 'center', color: '#64748b' }}>
        Loading Patient Account &amp; Charts...
      </div>
    );
  }

  const patient = account?.patient || {};
  const summary = account?.summary || {
    total_billed: 0,
    total_paid: 0,
    total_due: 0,
    today_paid: 0,
    due_count: 0,
  };
  const bills = account?.bills || [];
  const paidBills = bills.filter((b) => Number(b.paid_amount) > 0);
  const reminders = account?.reminders || [];
  const appointments = account?.appointments || [];
  const visits = account?.visits || [];
  const charts = account?.charts || { line_series: [], bar_series: [] };

  const initials = (patient.full_name || 'PT').slice(0, 2);
  const genderShort = (patient.gender || 'M')[0].toUpperCase();

  const allNavTabs = [
    { key: 'history', label: 'History', icon: History, allowed: canConsultations },
    { key: 'add_bills', label: 'Add Bills', icon: FilePlus2, allowed: canBilling },
    { key: 'appt', label: 'Appt', icon: Calendar, allowed: canAppointments },
    { key: 'bills', label: 'Bills', icon: ListOrdered, hasDue: summary.due_count > 0, allowed: canBilling },
    { key: 'paid', label: 'Paid', icon: Banknote, allowed: canBilling },
    { key: 'visits', label: 'Visits', icon: User, allowed: canConsultations },
    { key: 'lab', label: 'Lab', icon: FlaskConical, allowed: canConsultations },
    { key: 'edit', label: 'Edit', icon: Edit3, allowed: canEdit },
  ];
  const navTabs = allNavTabs.filter((t) => t.allowed);

  return (
    <div style={{ width: '100%', padding: '14px 18px 30px', background: '#f1f5f9', minHeight: 'calc(100vh - 64px)' }}>
      {/* Outer Elevated Account Card matching uploaded screenshot */}
      <div
        style={{
          width: '100%',
          background: '#ffffff',
          border: '1px solid #cbd5e1',
          borderRadius: '6px',
          overflow: 'hidden',
          boxShadow: '0 8px 28px rgba(15, 23, 42, 0.08)',
        }}
      >
        {/* TOP NAVY PATIENT ACCOUNT HEADER */}
        <div
          style={{
            background: '#243462',
            color: '#ffffff',
            padding: '0 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            flexWrap: 'wrap',
            minHeight: '58px',
          }}
        >
          {/* Left: Initials + Name + Dashboard badge + Phone */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '8px 0' }}>
            <div style={{ fontSize: '17px', fontWeight: 500, color: 'rgba(255,255,255,0.9)' }}>
              {initials}
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '14px', fontWeight: 600 }}>
                  {patient.patient_code} - {patient.full_name} ({patient.age} yrs, {genderShort})
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('add_bills')}
                  style={{
                    padding: '2px 9px',
                    borderRadius: '4px',
                    border: 'none',
                    background: '#f59e0b',
                    color: '#ffffff',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Dashboard
                </button>
                {onOpenClinicalVisitPad && appointments.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onOpenClinicalVisitPad(appointments[0])}
                    style={{
                      padding: '3px 11px',
                      borderRadius: '5px',
                      border: '1px solid rgba(52, 211, 153, 0.7)',
                      background: '#059669',
                      color: '#ffffff',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Open Visit Pad
                  </button>
                )}
              </div>
              <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.8)', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                <Phone size={11} />
                {patient.phone}
              </div>
            </div>
          </div>

          {/* Right: 7 Tabs matching screenshot */}
          <nav style={{ display: 'flex', alignItems: 'stretch', gap: '4px', flexWrap: 'wrap' }}>
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    if (tab.key === 'visits' && account?.latest_appointment_id) {
                      setActiveTab('visits');
                    } else {
                      setActiveTab(tab.key);
                    }
                  }}
                  style={{
                    position: 'relative',
                    minWidth: '72px',
                    padding: '9px 12px',
                    border: 'none',
                    background: isActive ? '#ffffff' : 'transparent',
                    color: isActive ? '#243462' : 'rgba(255,255,255,0.9)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '3px',
                    cursor: 'pointer',
                    fontSize: '11.5px',
                    fontWeight: isActive ? 700 : 500,
                  }}
                >
                  {tab.hasDue && (
                    <span
                      style={{
                        position: 'absolute',
                        top: '4px',
                        right: '6px',
                        background: '#ef4444',
                        color: '#ffffff',
                        fontSize: '9px',
                        fontWeight: 700,
                        padding: '1px 5px',
                        borderRadius: '999px',
                      }}
                    >
                      Due
                    </span>
                  )}
                  <Icon size={16} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={onClose}
              title="Close Patient Account"
              style={{
                marginLeft: '8px',
                padding: '8px 13px',
                borderRadius: '6px',
                border: '1px solid rgba(252, 165, 165, 0.55)',
                background: 'rgba(239, 68, 68, 0.18)',
                color: '#fecaca',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Close <X size={14} />
            </button>
          </nav>
        </div>

        {/* KPI ACCOUNT SUMMARY STRIP (Total Paid, Pending Due, Total Billed, Reminders) */}
        <div
          style={{
            padding: '16px 18px',
            background: '#f8fafc',
            borderBottom: '1px solid #e2e8f0',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))',
            gap: '12px',
          }}
        >
          {canBilling && (
            <>
              <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            style={kpiCardStyle('#ecfdf5', '#a7f3d0')}
          >
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#047857' }}>
              Total Pay (Collected)
            </div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#065f46', marginTop: '4px' }}>
              {formatInr(summary.total_paid)}
            </div>
            <div style={{ fontSize: '11.5px', color: '#059669', marginTop: '3px' }}>
              Today Paid: <strong>{formatInr(summary.today_paid)}</strong>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            style={kpiCardStyle('#fffbeb', '#fde68a')}
          >
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#b45309' }}>
              Pending Balance / Due
            </div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#92400e', marginTop: '4px' }}>
              {formatInr(summary.total_due)}
            </div>
            <div style={{ fontSize: '11.5px', color: '#b45309', marginTop: '3px' }}>
              {summary.due_count} unpaid / partial bills
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            style={kpiCardStyle('#eff6ff', '#bfdbfe')}
          >
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#1d4ed8' }}>
              Total Billed
            </div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#1e3a8a', marginTop: '4px' }}>
              {formatInr(summary.total_billed)}
            </div>
            <div style={{ fontSize: '11.5px', color: '#2563eb', marginTop: '3px' }}>
              Across {bills.length} clinical invoices
            </div>
          </motion.div>
            </>
          )}

          {!canBilling && (
            <>
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                style={kpiCardStyle('#ecfdf5', '#a7f3d0')}
              >
                <div style={{ fontSize: '12px', fontWeight: 600, color: '#047857' }}>
                  Total Clinical Visits
                </div>
                <div style={{ fontSize: '22px', fontWeight: 800, color: '#065f46', marginTop: '4px' }}>
                  {visits.length}
                </div>
                <div style={{ fontSize: '11.5px', color: '#059669', marginTop: '3px' }}>
                  {appointments.length} total appointments
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 }}
                style={kpiCardStyle('#eff6ff', '#bfdbfe')}
              >
                <div style={{ fontSize: '12px', fontWeight: 600, color: '#1d4ed8' }}>
                  Latest Visit &amp; AI Notes
                </div>
                <div style={{ fontSize: '20px', fontWeight: 800, color: '#1e3a8a', marginTop: '4px' }}>
                  {visits[0]?.visit_date || patient.last_visit_date || '--'}
                </div>
                <div style={{ fontSize: '11.5px', color: '#2563eb', marginTop: '3px' }}>
                  {appointments.filter((a) => a.ai_summary && Object.keys(a.ai_summary).length > 0).length} AI clinical summaries
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                style={kpiCardStyle('#fffbeb', '#fde68a')}
              >
                <div style={{ fontSize: '12px', fontWeight: 600, color: '#b45309' }}>
                  DPDP &amp; Age Status
                </div>
                <div style={{ fontSize: '18px', fontWeight: 800, color: '#92400e', marginTop: '6px' }}>
                  {patient.dpdp_consent_given ? 'Consent Verified' : 'Consent Recorded'}
                </div>
                <div style={{ fontSize: '11.5px', color: '#b45309', marginTop: '3px' }}>
                  {patient.guardian_verified
                    ? `Guardian: ${patient.guardian_name || 'Verified'}`
                    : `${patient.age || '--'} ${patient.age_unit || 'Yrs'} • ${patient.consent_version || 'DPDP-2023'}`}
                </div>
              </motion.div>
            </>
          )}

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            style={kpiCardStyle('#f5f3ff', '#ddd6fe')}
          >
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#6d28d9' }}>
              Reminders &amp; Next Visit
            </div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#4c1d95', marginTop: '4px' }}>
              {reminders.length} Active
            </div>
            <div style={{ fontSize: '11.5px', color: '#6d28d9', marginTop: '3px' }}>
              {summary.next_appt_text}
            </div>
          </motion.div>
        </div>

        {/* TAB BODY */}
        <div style={{ padding: '18px' }}>
          {activeTab === 'history' && (() => {
            const chronologicalVisits = [...visits].sort(
              (a, b) => (a.visit_number || 0) - (b.visit_number || 0) || String(a.visit_date || '').localeCompare(String(b.visit_date || ''))
            );
            const chronologicalAppts = [...appointments].sort(
              (a, b) => String(a.scheduled_date || '').localeCompare(String(b.scheduled_date || '')) || (a.id - b.id)
            );
            const aiEntries = chronologicalAppts.filter(
              (a) => (a.ai_summary && Object.keys(a.ai_summary).length > 0) || a.transcript
            );

            return (
              <div style={{ display: 'grid', gap: '16px' }}>
                {/* Demographics & Profile */}
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 14px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '8px', fontSize: '12.5px', color: '#334155' }}>
                  <div><strong>Patient:</strong> {patient.full_name} ({patient.patient_code})</div>
                  <div><strong>Age / Gender:</strong> {patient.age} {patient.age_unit || 'Yrs'} / {patient.gender}</div>
                  <div><strong>Phone:</strong> {patient.phone}</div>
                  <div><strong>Guardian:</strong> {patient.guardian_name || 'Not specified'}</div>
                  <div><strong>DOB:</strong> {patient.date_of_birth || 'Not specified'}</div>
                  <div><strong>Language:</strong> {patient.preferred_language || 'English'}</div>
                  <div><strong>Address:</strong> {[patient.address, patient.city, patient.pin_code].filter(Boolean).join(', ') || 'Not specified'}</div>
                  <div><strong>Total Visits:</strong> {chronologicalVisits.length || patient.total_visits || 0} ({chronologicalAppts.length} appts)</div>
                </div>

                {/* AI Summarized Clinical Data */}
                <div style={{ background: '#ffffff', border: '1px solid #bae6fd', borderRadius: '10px', padding: '14px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <Sparkles size={16} color="#0284c7" />
                    <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 800, color: '#0f2544' }}>
                      AI Summarized Clinical Data ({aiEntries.length})
                    </h4>
                  </div>
                  {aiEntries.length === 0 ? (
                    <div style={{ fontSize: '12.5px', color: '#64748b' }}>No AI summaries recorded yet.</div>
                  ) : (
                    <div style={{ display: 'grid', gap: '10px' }}>
                      {aiEntries.map((a) => {
                        const ai = a.ai_summary || {};
                        const bullets = ai.summary_bullets || ai.key_points || ai.highlights || [];
                        return (
                          <div key={a.id} style={{ padding: '10px 12px', borderRadius: '8px', background: '#f0f9ff', border: '1px solid #e0f2fe', display: 'grid', gap: '5px', fontSize: '12.5px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                              <strong style={{ color: '#0369a1' }}>{a.scheduled_date} • {a.category_label} ({a.doctor_name})</strong>
                              <span style={{ color: '#475569', fontSize: '11.5px' }}>{a.purpose_display || a.chief_complaint}</span>
                            </div>
                            {ai.suggested_clinical_note && <div><strong>AI Clinical Note:</strong> {ai.suggested_clinical_note}</div>}
                            {Array.isArray(bullets) && bullets.length > 0 && (
                              <ul style={{ margin: '2px 0 0 18px', padding: 0, fontSize: '12px', color: '#334155' }}>
                                {bullets.map((b, idx) => <li key={idx}>{b}</li>)}
                              </ul>
                            )}
                            {ai.follow_up && <div style={{ color: '#0f766e' }}><strong>Follow-up:</strong> {ai.follow_up}</div>}
                            {a.transcript && (
                              <div style={{ fontSize: '11.5px', color: '#475569', background: '#ffffff', padding: '6px 8px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                                <strong>Transcript:</strong> {a.transcript}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Clinical Visits (1st to Latest) */}
                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px 16px' }}>
                  <h4 style={{ margin: '0 0 10px', fontSize: '14px', fontWeight: 800, color: '#0f2544' }}>
                    Clinical Visit History (1st Visit to Latest) ({chronologicalVisits.length})
                  </h4>
                  {chronologicalVisits.length === 0 ? (
                    <div style={{ fontSize: '12.5px', color: '#64748b' }}>No clinical visits recorded yet.</div>
                  ) : (
                    <div style={{ display: 'grid', gap: '10px' }}>
                      {chronologicalVisits.map((v, idx) => (
                        <div key={v.id} style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid #e2e8f0', borderLeft: '4px solid #0d9488', background: '#f8fafc', display: 'grid', gap: '5px', fontSize: '12.5px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                            <strong style={{ color: '#0f4c5c' }}>Visit #{v.visit_number || idx + 1} • {v.visit_date}</strong>
                            <span style={{ color: '#475569', fontWeight: 600 }}>Doctor: {v.doctor_name}</span>
                          </div>
                          {v.chief_complaints && <div><strong>Chief Complaints:</strong> {v.chief_complaints}</div>}
                          {v.diagnosis && <div><strong>Diagnosis:</strong> {v.diagnosis}</div>}
                          {Array.isArray(v.prescriptions) && v.prescriptions.length > 0 && (
                            <div>
                              <strong>Prescriptions:</strong>{' '}
                              {v.prescriptions.map((rx, rIdx) => (
                                <span key={rIdx} style={{ display: 'inline-block', marginRight: '6px', marginTop: '3px', padding: '2px 7px', borderRadius: '5px', background: '#ecfdf5', border: '1px solid #a7f3d0', fontSize: '11.5px', color: '#065f46' }}>
                                  {rx.medicine || rx.name} {rx.dosage ? `(${rx.dosage})` : ''} {rx.duration ? `• ${rx.duration}` : ''}
                                </span>
                              ))}
                            </div>
                          )}
                          {v.advice && <div><strong>Advice:</strong> {v.advice}</div>}
                          {v.tests_requested && <div><strong>Tests Requested:</strong> {v.tests_requested}</div>}
                          {v.next_visit_date && <div style={{ color: '#0369a1' }}><strong>Next Visit:</strong> {v.next_visit_date}</div>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* All Appointments (1st to Latest) */}
                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px 16px' }}>
                  <h4 style={{ margin: '0 0 10px', fontSize: '14px', fontWeight: 800, color: '#0f2544' }}>
                    All Appointments &amp; Tele-Consults ({chronologicalAppts.length})
                  </h4>
                  {chronologicalAppts.length === 0 ? (
                    <div style={{ fontSize: '12.5px', color: '#64748b' }}>No appointments recorded.</div>
                  ) : (
                    <div style={{ display: 'grid', gap: '6px', fontSize: '12.5px' }}>
                      {chronologicalAppts.map((a) => (
                        <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', padding: '8px 10px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                          <div>
                            <strong>{a.scheduled_date} {a.scheduled_time?.slice(0, 5)}</strong> • {a.category_label} • {a.doctor_name}
                            <div style={{ fontSize: '11.5px', color: '#64748b' }}>{a.purpose_display || a.chief_complaint}</div>
                          </div>
                          <span style={{ padding: '2px 8px', borderRadius: '999px', background: '#eff6ff', color: '#1d4ed8', fontSize: '11px', fontWeight: 700 }}>
                            {a.status_label || a.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {activeTab === 'add_bills' && (
            <div style={{ display: 'grid', gap: '20px' }}>
              {/* Top Add Bills Row matching screenshot */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 1fr) 290px',
                  gap: '20px',
                  alignItems: 'start',
                }}
              >
                <form onSubmit={handleAddBill}>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1.5fr 1fr 0.9fr 0.9fr auto',
                      background: '#e2e8f0',
                      fontSize: '12px',
                      fontWeight: 600,
                      color: '#475569',
                      borderRadius: '4px 4px 0 0',
                    }}
                  >
                    <div style={{ padding: '8px 12px' }}>Service Name</div>
                    <div style={{ padding: '8px 12px' }}>Unit Price</div>
                    <div style={{ padding: '8px 12px' }}>Discount</div>
                    <div style={{ padding: '8px 12px' }}>Paid Today</div>
                    <div style={{ padding: '8px 12px' }} />
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1.5fr 1fr 0.9fr 0.9fr auto',
                      gap: '10px',
                      padding: '12px 0',
                      alignItems: 'center',
                    }}
                  >
                    <select
                      value={serviceName}
                      onChange={(e) => handleSelectService(e.target.value)}
                      style={billInputStyle}
                    >
                      <option value="">Select an Option</option>
                      {SERVICE_CATALOG.map((s) => (
                        <option key={s.name} value={s.name}>
                          {s.name} (₹{s.price})
                        </option>
                      ))}
                    </select>

                    <input
                      type="number"
                      min="0"
                      value={unitPrice}
                      onChange={(e) => setUnitPrice(e.target.value)}
                      placeholder="0"
                      style={billInputStyle}
                    />

                    <input
                      type="number"
                      min="0"
                      value={discount}
                      onChange={(e) => setDiscount(e.target.value)}
                      placeholder="0"
                      style={billInputStyle}
                    />

                    <input
                      type="number"
                      min="0"
                      value={paidNow}
                      onChange={(e) => setPaidNow(e.target.value)}
                      placeholder="0"
                      style={billInputStyle}
                    />

                    <button
                      type="submit"
                      disabled={addingBill}
                      style={{
                        height: '36px',
                        padding: '0 16px',
                        borderRadius: '4px',
                        border: 'none',
                        background: '#0284c7',
                        color: '#ffffff',
                        fontSize: '12.5px',
                        fontWeight: 700,
                        cursor: addingBill ? 'wait' : 'pointer',
                      }}
                    >
                      {addingBill ? '...' : 'ADD'}
                    </button>
                  </div>
                </form>

                {/* Right Print Bill & Email panel matching screenshot */}
                <div
                  style={{
                    borderLeft: '1px solid #e2e8f0',
                    paddingLeft: '18px',
                    display: 'grid',
                    gap: '12px',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => window.print()}
                    style={{
                      justifySelf: 'center',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '6px 14px',
                      borderRadius: '4px',
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      color: '#334155',
                      fontSize: '12.5px',
                      cursor: 'pointer',
                    }}
                  >
                    <Printer size={14} color="#0284c7" />
                    Print bill
                  </button>

                  <div style={{ display: 'flex', height: '36px', border: '1px solid #cbd5e1', borderRadius: '4px', overflow: 'hidden' }}>
                    <input
                      type="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="Email"
                      style={{ flex: 1, border: 'none', padding: '0 10px', fontSize: '12.5px', outline: 'none' }}
                    />
                    <button
                      type="button"
                      onClick={() => showToast(`Invoice emailed to ${emailInput || patient.full_name}.`)}
                      style={{
                        width: '38px',
                        border: 'none',
                        borderLeft: '1px solid #cbd5e1',
                        background: '#e2e8f0',
                        color: '#475569',
                        display: 'grid',
                        placeItems: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <Mail size={14} />
                    </button>
                  </div>
                </div>
              </div>

              {/* LINE CHART + BAR CHART SECTION */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
                  gap: '18px',
                }}
              >
                <div style={chartBoxStyle}>
                  <AnimatedLineChart series={charts.line_series} />
                </div>

                <div style={chartBoxStyle}>
                  <AnimatedBarChart series={charts.bar_series} />
                </div>
              </div>

              {/* REMINDERS & RECENT BILLS SECTION */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
                  gap: '18px',
                }}
              >
                {/* Payment & Follow-up Reminders */}
                <div style={chartBoxStyle}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '13.5px', fontWeight: 700, color: '#1e293b' }}>
                      <BellRing size={16} color="#7c3aed" />
                      Payment &amp; Appointment Reminders
                    </div>
                  </div>

                  <form
                    onSubmit={handleSendReminder}
                    style={{ display: 'flex', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}
                  >
                    <input
                      value={remTitle}
                      onChange={(e) => setRemTitle(e.target.value)}
                      placeholder="Reminder message..."
                      style={{ ...billInputStyle, flex: 1, minWidth: '180px' }}
                    />
                    <select
                      value={remChannel}
                      onChange={(e) => setRemChannel(e.target.value)}
                      style={{ ...billInputStyle, width: '140px' }}
                    >
                      <option value="WhatsApp / SMS">WhatsApp / SMS</option>
                      <option value="SMS Reminder">SMS Reminder</option>
                      <option value="Email Reminder">Email Reminder</option>
                    </select>
                    <button
                      type="submit"
                      disabled={sendingRem}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        height: '36px',
                        padding: '0 14px',
                        borderRadius: '4px',
                        border: 'none',
                        background: '#6d28d9',
                        color: '#ffffff',
                        fontSize: '12.5px',
                        fontWeight: 600,
                        cursor: sendingRem ? 'wait' : 'pointer',
                      }}
                    >
                      <Send size={13} />
                      Send Reminder
                    </button>
                  </form>

                  <div style={{ display: 'grid', gap: '8px' }}>
                    {reminders.map((rem) => (
                      <div
                        key={rem.id}
                        style={{
                          padding: '9px 12px',
                          borderRadius: '6px',
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '10px',
                          fontSize: '12.5px',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, color: '#1e293b' }}>{rem.title}</div>
                          <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                            Due: {formatShortDate(rem.due_date)} • {rem.channel}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 700, color: '#1e293b' }}>{formatInr(rem.amount)}</div>
                          <span
                            style={{
                              fontSize: '10.5px',
                              fontWeight: 700,
                              color: rem.status === 'sent' ? '#059669' : '#6d28d9',
                              textTransform: 'uppercase',
                            }}
                          >
                            {rem.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recent Ledger Snapshot */}
                <div style={chartBoxStyle}>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#1e293b', marginBottom: '10px' }}>
                    Recent Bills &amp; Due Status
                  </div>
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid #e2e8f0', color: '#3b5bdb' }}>
                          <th style={thStyle}>Service</th>
                          <th style={thStyle}>Net</th>
                          <th style={thStyle}>Paid</th>
                          <th style={thStyle}>Due</th>
                          <th style={thStyle}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bills.slice(0, 5).map((b) => (
                          <tr key={b.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={tdStyle}>
                              <div style={{ fontWeight: 600, color: '#1e293b' }}>{b.service_name}</div>
                              <div style={{ fontSize: '11px', color: '#64748b' }}>{formatShortDate(b.bill_date)}</div>
                            </td>
                            <td style={tdStyle}>{formatInr(b.net_amount)}</td>
                            <td style={{ ...tdStyle, color: '#059669', fontWeight: 600 }}>{formatInr(b.paid_amount)}</td>
                            <td style={{ ...tdStyle, color: b.balance_due > 0 ? '#dc2626' : '#64748b', fontWeight: 600 }}>
                              {formatInr(b.balance_due)}
                            </td>
                            <td style={tdStyle}>
                              {b.balance_due > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => handlePayBill(b)}
                                  style={{
                                    padding: '4px 10px',
                                    borderRadius: '5px',
                                    border: 'none',
                                    background: '#059669',
                                    color: '#ffffff',
                                    fontSize: '11.5px',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Pay Now
                                </button>
                              ) : (
                                <span style={{ color: '#059669', fontSize: '11.5px', fontWeight: 700 }}>PAID</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'bills' && (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #e2e8f0', color: '#3b5bdb', background: '#f8fafc' }}>
                    <th style={thStyle}>Bill #</th>
                    <th style={thStyle}>Date</th>
                    <th style={thStyle}>Service Name</th>
                    <th style={thStyle}>Unit Price</th>
                    <th style={thStyle}>Discount</th>
                    <th style={thStyle}>Net Amount</th>
                    <th style={thStyle}>Paid</th>
                    <th style={thStyle}>Balance Due</th>
                    <th style={thStyle}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {bills.map((b) => (
                    <tr key={b.id} style={{ borderBottom: '1px solid #eef2f7' }}>
                      <td style={tdStyle}>{b.bill_number}</td>
                      <td style={tdStyle}>{formatShortDate(b.bill_date)}</td>
                      <td style={{ ...tdStyle, fontWeight: 600 }}>{b.service_name}</td>
                      <td style={tdStyle}>{formatInr(b.unit_price)}</td>
                      <td style={tdStyle}>{formatInr(b.discount)}</td>
                      <td style={tdStyle}>{formatInr(b.net_amount)}</td>
                      <td style={{ ...tdStyle, color: '#059669', fontWeight: 600 }}>{formatInr(b.paid_amount)}</td>
                      <td style={{ ...tdStyle, color: b.balance_due > 0 ? '#dc2626' : '#64748b', fontWeight: 700 }}>
                        {formatInr(b.balance_due)}
                      </td>
                      <td style={tdStyle}>
                        {b.balance_due > 0 ? (
                          <button
                            type="button"
                            onClick={() => handlePayBill(b)}
                            style={{
                              padding: '5px 12px',
                              borderRadius: '5px',
                              border: 'none',
                              background: '#059669',
                              color: '#ffffff',
                              fontSize: '12px',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            Collect Due
                          </button>
                        ) : (
                          <span style={{ color: '#059669', fontWeight: 700, fontSize: '12px' }}>PAID</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'paid' && (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #e2e8f0', color: '#3b5bdb', background: '#f8fafc' }}>
                    <th style={thStyle}>Receipt</th>
                    <th style={thStyle}>Date</th>
                    <th style={thStyle}>Service</th>
                    <th style={thStyle}>Paid Amount</th>
                    <th style={thStyle}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {paidBills.map((b) => (
                    <tr key={b.id} style={{ borderBottom: '1px solid #eef2f7' }}>
                      <td style={tdStyle}>{b.bill_number}</td>
                      <td style={tdStyle}>{formatShortDate(b.bill_date)}</td>
                      <td style={{ ...tdStyle, fontWeight: 600 }}>{b.service_name}</td>
                      <td style={{ ...tdStyle, color: '#059669', fontWeight: 700 }}>{formatInr(b.paid_amount)}</td>
                      <td style={tdStyle}>
                        <span style={{ padding: '2px 8px', borderRadius: '999px', background: '#dcfce7', color: '#15803d', fontSize: '11.5px', fontWeight: 700 }}>
                          {b.status.toUpperCase()}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'appt' && (
            <div style={{ display: 'grid', gap: '10px' }}>
              {appointments.map((a) => (
                <div
                  key={a.id}
                  style={{
                    padding: '12px 16px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '10px',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, color: '#1e293b' }}>
                      {a.purpose_display || a.chief_complaint}
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>
                      {formatShortDate(a.scheduled_date)} • Token #{a.token_number} • {a.category_label}
                    </div>
                  </div>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#2563eb', textTransform: 'uppercase' }}>
                    {a.status_label}
                  </span>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'visits' && (
            <div style={{ display: 'grid', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>
                  Clinical Visits &amp; Prescriptions ({visits.length})
                </div>
                {account?.latest_appointment_id && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenClinicalVisitPad({
                        id: account.latest_appointment_id,
                        patient: patient.id,
                        patient_name: patient.full_name,
                        patient_code: patient.patient_code,
                      })
                    }
                    style={{
                      padding: '7px 14px',
                      borderRadius: '6px',
                      border: 'none',
                      background: '#059669',
                      color: '#ffffff',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Open Full Rx Visit Pad
                  </button>
                )}
              </div>

              {visits.map((v) => (
                <div
                  key={v.id}
                  style={{
                    padding: '12px 16px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    background: '#f8fafc',
                    fontSize: '13px',
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#1e293b' }}>
                    Visit #{v.visit_number} ({formatShortDate(v.visit_date)}) • {v.doctor_name}
                  </div>
                  <div style={{ color: '#475569', marginTop: '4px' }}>
                    <strong>Diagnosis:</strong> {v.diagnosis?.replace(/\n/g, ', ') || '--'}
                  </div>
                  <div style={{ color: '#475569', marginTop: '2px' }}>
                    <strong>Advice:</strong> {v.advice || '--'}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'lab' && (
            <div style={{ display: 'grid', gap: '10px' }}>
              {visits.map((v) => (
                <div
                  key={v.id}
                  style={{
                    padding: '12px 16px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '13px',
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#1e293b' }}>
                    {formatShortDate(v.visit_date)} - Requested Tests / Therapies
                  </div>
                  <div style={{ color: '#475569', marginTop: '4px' }}>
                    {v.tests_requested || 'No tests requested'}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'edit' && (
            <form onSubmit={handleSaveEdit} style={{ display: 'grid', gap: '12px', maxWidth: '640px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={editLabelStyle}>Full Name</label>
                  <input
                    value={editForm.full_name || ''}
                    onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                    style={billInputStyle}
                  />
                </div>
                <div>
                  <label style={editLabelStyle}>Phone</label>
                  <input
                    value={editForm.phone || ''}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    style={billInputStyle}
                  />
                </div>
                <div>
                  <label style={editLabelStyle}>Age</label>
                  <input
                    type="number"
                    value={editForm.age || ''}
                    onChange={(e) => setEditForm({ ...editForm, age: e.target.value })}
                    style={billInputStyle}
                  />
                </div>
                <div>
                  <label style={editLabelStyle}>City</label>
                  <input
                    value={editForm.city || ''}
                    onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                    style={billInputStyle}
                  />
                </div>
              </div>
              <div>
                <label style={editLabelStyle}>Email</label>
                <input
                  value={editForm.email || ''}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  style={billInputStyle}
                />
              </div>
              <div>
                <button
                  type="submit"
                  disabled={savingEdit}
                  style={{
                    padding: '8px 18px',
                    borderRadius: '6px',
                    border: 'none',
                    background: '#243462',
                    color: '#ffffff',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {savingEdit ? 'Saving...' : 'Save Patient Details'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* BOTTOM NAVY FOOTER BAR matching uploaded screenshot */}
        <div
          style={{
            background: '#243462',
            color: '#ffffff',
            padding: '7px 18px',
            display: 'flex',
            alignItems: 'center',
            gap: '48px',
            fontSize: '12px',
            flexWrap: 'wrap',
          }}
        >
          <span>{summary.last_payment_text}</span>
          <span>{summary.next_appt_text}</span>
        </div>
      </div>

      <CenterNotificationModal
        message={toast}
        onClose={() => setToast('')}
      />
    </div>
  );
}

const kpiCardStyle = (bg, border) => ({
  padding: '13px 15px',
  borderRadius: '8px',
  background: bg,
  border: `1px solid ${border}`,
});

const chartBoxStyle = {
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '8px',
  padding: '16px',
};

const billInputStyle = {
  width: '100%',
  height: '36px',
  padding: '0 10px',
  borderRadius: '4px',
  border: '1px solid #cbd5e1',
  background: '#ffffff',
  fontSize: '13px',
  color: '#1e293b',
  outline: 'none',
};

const thStyle = { padding: '9px 10px', fontWeight: 600 };
const tdStyle = { padding: '9px 10px', color: '#334155' };

const editLabelStyle = {
  display: 'block',
  fontSize: '12px',
  fontWeight: 600,
  color: '#475569',
  marginBottom: '4px',
};
