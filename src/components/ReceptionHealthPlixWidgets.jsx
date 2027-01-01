import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CalendarPlus,
  Clock,
  Download,
  IndianRupee,
  Printer,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  createAppointment,
  fetchPatientAccount,
  updateAppointmentStatus,
} from '../api/client';

const formatCurrency = (val) => {
  const n = Number(val || 0);
  return `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
};

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function nowTimeHHMM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function buildWhatsAppUrl(phone, text) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export const OPD_STATUS_OPTIONS = [
  { key: 'booked', label: 'Booked', bg: '#eff6ff', fg: '#1d4ed8', border: '#bfdbfe' },
  { key: 'arrived', label: 'Arrived', bg: '#fef3c7', fg: '#b45309', border: '#fde68a' },
  { key: 'on_going', label: 'On-Going', bg: '#e0e7ff', fg: '#4338ca', border: '#c7d2fe' },
  { key: 'reviewed', label: 'Reviewed', bg: '#dcfce7', fg: '#15803d', border: '#bbf7d0' },
  { key: 'rescheduled', label: 'Rescheduled', bg: '#f3e8ff', fg: '#7e22ce', border: '#e9d5ff' },
  { key: 'cancelled', label: 'Cancelled', bg: '#fee2e2', fg: '#b91c1c', border: '#fecaca' },
];

export function getStatusMeta(status) {
  const key = String(status || '').toLowerCase();
  if (key === 'pending') return { key: 'booked', label: 'Pending', bg: '#fef3c7', fg: '#b45309', border: '#fde68a' };
  if (key === 'in_progress') return { key: 'on_going', label: 'In Progress', bg: '#e0e7ff', fg: '#4338ca', border: '#c7d2fe' };
  if (key === 'complete') return { key: 'reviewed', label: 'Complete', bg: '#dcfce7', fg: '#15803d', border: '#bbf7d0' };
  return (
    OPD_STATUS_OPTIONS.find((s) => s.key === key) || {
      key,
      label: status || 'Booked',
      bg: '#f1f5f9',
      fg: '#334155',
      border: '#cbd5e1',
    }
  );
}

export function getNextStatusAction(status) {
  const key = String(status || '').toLowerCase();
  if (key === 'booked' || key === 'pending' || key === 'rescheduled') {
    return { next: 'arrived', label: 'Mark Arrived', bg: '#d97706' };
  }
  if (key === 'arrived') {
    return { next: 'on_going', label: 'Send In', bg: '#4338ca' };
  }
  if (key === 'on_going' || key === 'in_progress') {
    return { next: 'reviewed', label: 'Mark Done', bg: '#059669' };
  }
  return null;
}

export function OPDQueueBar({
  appointments = [],
  doctors = [],
  selectedDate,
  onDateChange,
  selectedDoctorName,
  onDoctorChange,
  activeStatusFilter,
  onStatusFilterChange,
}) {
  const counts = useMemo(() => {
    const out = { all: 0, booked: 0, arrived: 0, on_going: 0, reviewed: 0, cancelled: 0 };
    for (const a of appointments) {
      out.all += 1;
      const st = String(a.status || '').toLowerCase();
      if (st === 'booked' || st === 'pending' || st === 'rescheduled') out.booked += 1;
      else if (st === 'arrived') out.arrived += 1;
      else if (st === 'on_going' || st === 'in_progress') out.on_going += 1;
      else if (st === 'reviewed' || st === 'complete') out.reviewed += 1;
      else if (st === 'cancelled') out.cancelled += 1;
    }
    return out;
  }, [appointments]);

  const doctorOptions = useMemo(() => {
    const names = new Set();
    doctors.forEach((d) => {
      if (d?.full_name) names.add(d.full_name);
    });
    appointments.forEach((a) => {
      if (a?.doctor_name) names.add(a.doctor_name);
    });
    return Array.from(names);
  }, [doctors, appointments]);

  const pills = [
    { key: 'all', label: `All (${counts.all})`, bg: '#1f2d52', light: '#f1f5f9', fg: '#334155' },
    { key: 'booked', label: `Booked (${counts.booked})`, bg: '#2563eb', light: '#eff6ff', fg: '#1d4ed8' },
    { key: 'arrived', label: `Arrived (${counts.arrived})`, bg: '#d97706', light: '#fef3c7', fg: '#b45309' },
    { key: 'on_going', label: `With Dr (${counts.on_going})`, bg: '#4338ca', light: '#e0e7ff', fg: '#4338ca' },
    { key: 'reviewed', label: `Done (${counts.reviewed})`, bg: '#059669', light: '#dcfce7', fg: '#15803d' },
    { key: 'cancelled', label: `Cancelled (${counts.cancelled})`, bg: '#dc2626', light: '#fee2e2', fg: '#b91c1c' },
  ];

  return (
    <div
      style={{
        padding: '10px 14px',
        background: '#f8fafc',
        borderBottom: '1px solid #e2e8f0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '10px',
        flexWrap: 'wrap',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', overflowX: 'auto', flexWrap: 'nowrap', maxWidth: '100%', paddingBottom: '2px' }}>
        {pills.map((p) => {
          const active = activeStatusFilter === p.key;
          return (
            <button
              key={p.key}
              type="button"
              onClick={() => onStatusFilterChange(p.key)}
              style={{
                height: '28px',
                padding: '0 10px',
                borderRadius: '999px',
                border: active ? `1px solid ${p.bg}` : '1px solid #e2e8f0',
                background: active ? p.bg : p.light,
                color: active ? '#ffffff' : p.fg,
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
        <select
          value={selectedDoctorName}
          onChange={(e) => onDoctorChange(e.target.value)}
          aria-label="Filter queue by doctor"
          style={{
            height: '30px',
            padding: '0 8px',
            borderRadius: '7px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            fontSize: '12px',
            color: '#0f172a',
            fontWeight: 600,
          }}
        >
          <option value="all">All Doctors</option>
          {doctorOptions.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => onDateChange(e.target.value)}
            aria-label="Queue date"
            style={{
              height: '30px',
              padding: '0 8px',
              borderRadius: '7px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              fontSize: '12px',
              color: '#0f172a',
            }}
          />
          <button
            type="button"
            onClick={() => onDateChange(todayISO())}
            style={{
              height: '30px',
              padding: '0 8px',
              borderRadius: '7px',
              border: selectedDate === todayISO() ? '1px solid #0f4c5c' : '1px solid #cbd5e1',
              background: selectedDate === todayISO() ? '#0f4c5c' : '#ffffff',
              color: selectedDate === todayISO() ? '#ffffff' : '#334155',
              fontSize: '11.5px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Today
          </button>
          {selectedDate && (
            <button
              type="button"
              onClick={() => onDateChange('')}
              style={{
                height: '30px',
                padding: '0 8px',
                borderRadius: '7px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#475569',
                fontSize: '11.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              All Dates
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const modalInputStyle = {
  width: '100%',
  height: '36px',
  padding: '0 10px',
  borderRadius: '8px',
  border: '1px solid #cbd5e1',
  background: '#ffffff',
  color: '#0f172a',
  fontSize: '12.5px',
  boxSizing: 'border-box',
};

const modalLabelStyle = {
  display: 'block',
  fontSize: '11.5px',
  fontWeight: 700,
  color: '#334155',
  marginBottom: '4px',
};

export function BookSlotModal({ patient, clinic, doctors = [], defaultCategory = 'appointment', onClose, onBooked }) {
  const [doctorId, setDoctorId] = useState(doctors[0]?.id ? String(doctors[0].id) : '');
  const [category, setCategory] = useState(defaultCategory);
  const [scheduledDate, setScheduledDate] = useState(todayISO);
  const [scheduledTime, setScheduledTime] = useState(nowTimeHHMM);
  const [purpose, setPurpose] = useState('');
  const [meetingLink, setMeetingLink] = useState('');
  const [initialStatus, setInitialStatus] = useState('arrived');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleBook = async (e) => {
    e.preventDefault();
    if (!doctorId) {
      setError('Please select a doctor / therapist.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const created = await createAppointment({
        clinic_id: clinic.id,
        patient_id: patient.id,
        full_name: patient.full_name,
        phone: patient.phone,
        gender: patient.gender || 'Male',
        age: patient.age ?? 5,
        age_unit: patient.age_unit || 'Years',
        category,
        scheduled_date: scheduledDate,
        scheduled_time: scheduledTime,
        purpose:
          purpose.trim() ||
          (category === 'tele_consult'
            ? 'Online Tele Consultation'
            : category === 'consult'
            ? 'Consultation'
            : 'Walk-in / Follow-up'),
        chief_complaint: purpose.trim(),
      });
      const apptId = created?.appointment?.id || created?.id;
      if (apptId) {
        await updateAppointmentStatus(apptId, {
          doctor_id: Number(doctorId),
          status: scheduledDate === todayISO() ? initialStatus : 'booked',
          ...(category === 'tele_consult' && meetingLink.trim() ? { meeting_link: meetingLink.trim() } : {}),
        });
      }
      const docName = doctors.find((d) => String(d.id) === String(doctorId))?.full_name || 'Doctor';
      onBooked(`${patient.full_name} booked with ${docName} (${scheduledDate} ${scheduledTime}).`);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to book slot.');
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
        background: 'rgba(15, 23, 42, 0.56)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'max(8px, env(safe-area-inset-top)) 10px max(8px, env(safe-area-inset-bottom)) 10px',
        boxSizing: 'border-box',
        overflow: 'hidden',
        zIndex: 85,
      }}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleBook}
        style={{
          width: '100%',
          maxWidth: '520px',
          maxHeight: '100%',
          background: '#ffffff',
          borderRadius: '14px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.32)',
        }}
      >
        <div
          style={{
            padding: '13px 16px',
            background: 'linear-gradient(90deg, #1f2d52, #0f4c5c)',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CalendarPlus size={17} color="#6ee7b7" />
            <div>
              <div style={{ fontSize: '14.5px', fontWeight: 800 }}>Book Walk-in / Appointment</div>
              <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.8)' }}>
                {patient.full_name} ({patient.patient_code})
              </div>
            </div>
          </div>
          <button type="button" onClick={onClose} style={{ width: '30px', height: '30px', borderRadius: '8px', border: 'none', background: 'rgba(255,255,255,0.16)', color: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer' }}>
            <X size={15} />
          </button>
        </div>

        <div style={{ padding: '14px 16px', overflowY: 'auto', display: 'grid', gap: '10px', flex: 1, minHeight: 0 }}>
          {error && (
            <div style={{ padding: '8px 10px', borderRadius: '8px', background: '#fef2f2', color: '#b91c1c', fontSize: '12px', fontWeight: 600 }}>
              {error}
            </div>
          )}

          <div>
            <label style={modalLabelStyle}>Doctor / Therapist *</label>
            <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} style={modalInputStyle}>
              <option value="">-- Select Doctor --</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.full_name} {d.department ? `(${d.department})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: '8px' }}>
            <div>
              <label style={modalLabelStyle}>Visit Type</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} style={modalInputStyle}>
                <option value="appointment">Walk-in / Appointment</option>
                <option value="consult">Consultation</option>
                <option value="tele_consult">Online Tele Consult</option>
              </select>
            </div>
            <div>
              <label style={modalLabelStyle}>Queue Status</label>
              <select value={initialStatus} onChange={(e) => setInitialStatus(e.target.value)} style={modalInputStyle}>
                <option value="arrived">Arrived (Waiting)</option>
                <option value="booked">Booked (Advance)</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
            <div>
              <label style={modalLabelStyle}>Date</label>
              <input type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} style={modalInputStyle} />
            </div>
            <div>
              <label style={modalLabelStyle}>Time Slot</label>
              <input type="time" value={scheduledTime} onChange={(e) => setScheduledTime(e.target.value)} style={modalInputStyle} />
            </div>
          </div>

          <div>
            <label style={modalLabelStyle}>Purpose / Chief Complaint</label>
            <input value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="e.g. Follow-up, Speech Therapy, Review" style={modalInputStyle} />
          </div>

          {category === 'tele_consult' && (
            <div>
              <label style={modalLabelStyle}>Video Meeting Link (Optional)</label>
              <input value={meetingLink} onChange={(e) => setMeetingLink(e.target.value)} placeholder="Auto-generated if left blank" style={modalInputStyle} />
            </div>
          )}
        </div>

        <div style={{ padding: '10px 16px', borderTop: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'flex-end', gap: '8px', flexShrink: 0 }}>
          <button type="button" onClick={onClose} style={{ height: '34px', padding: '0 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>
            Cancel
          </button>
          <button type="submit" disabled={saving} style={{ height: '34px', padding: '0 16px', borderRadius: '8px', border: 'none', background: '#059669', color: '#ffffff', fontSize: '12px', fontWeight: 700, cursor: saving ? 'wait' : 'pointer' }}>
            {saving ? 'Booking...' : 'Confirm & Issue Token'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function RescheduleAppointmentModal({ appointment, onClose, onSaved }) {
  const [dateVal, setDateVal] = useState(appointment?.scheduled_date || todayISO());
  const [timeVal, setTimeVal] = useState((appointment?.scheduled_time || nowTimeHHMM()).slice(0, 5));
  const [meetingLink, setMeetingLink] = useState(appointment?.meeting_link || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await updateAppointmentStatus(appointment.id, {
        status: 'rescheduled',
        scheduled_date: dateVal,
        scheduled_time: timeVal,
        ...(appointment.category === 'tele_consult' ? { meeting_link: meetingLink.trim() } : {}),
      });
      onSaved(`Rescheduled ${appointment.patient_name} to ${dateVal} ${timeVal}.`);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to reschedule appointment.');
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
        background: 'rgba(15, 23, 42, 0.56)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '12px',
        zIndex: 88,
      }}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSave}
        style={{
          width: '100%',
          maxWidth: '420px',
          background: '#ffffff',
          borderRadius: '14px',
          overflow: 'hidden',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.3)',
        }}
      >
        <div style={{ padding: '12px 16px', background: 'linear-gradient(90deg, #1f2d52, #0f4c5c)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '14px', fontWeight: 800 }}>
            <Clock size={15} />
            Reschedule Slot
          </div>
          <button type="button" onClick={onClose} style={{ border: 'none', background: 'transparent', color: '#fff', cursor: 'pointer' }}>
            <X size={16} />
          </button>
        </div>
        <div style={{ padding: '14px 16px', display: 'grid', gap: '10px' }}>
          <div style={{ fontSize: '12.5px', color: '#334155' }}>
            Patient: <strong>{appointment.patient_name}</strong> ({appointment.patient_code})
          </div>
          {error && <div style={{ padding: '8px', borderRadius: '7px', background: '#fef2f2', color: '#b91c1c', fontSize: '12px' }}>{error}</div>}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <div>
              <label style={modalLabelStyle}>New Date</label>
              <input type="date" value={dateVal} onChange={(e) => setDateVal(e.target.value)} style={modalInputStyle} />
            </div>
            <div>
              <label style={modalLabelStyle}>New Time</label>
              <input type="time" value={timeVal} onChange={(e) => setTimeVal(e.target.value)} style={modalInputStyle} />
            </div>
          </div>
          {appointment.category === 'tele_consult' && (
            <div>
              <label style={modalLabelStyle}>Video Meeting Link</label>
              <input value={meetingLink} onChange={(e) => setMeetingLink(e.target.value)} placeholder="https://..." style={modalInputStyle} />
            </div>
          )}
        </div>
        <div style={{ padding: '10px 16px', borderTop: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <button type="button" onClick={onClose} style={{ height: '32px', padding: '0 12px', borderRadius: '7px', border: '1px solid #cbd5e1', background: '#fff', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>
            Cancel
          </button>
          <button type="submit" disabled={saving} style={{ height: '32px', padding: '0 14px', borderRadius: '7px', border: 'none', background: '#7c3aed', color: '#fff', fontSize: '12px', fontWeight: 700, cursor: saving ? 'wait' : 'pointer' }}>
            {saving ? 'Saving...' : 'Save Reschedule'}
          </button>
        </div>
      </form>
    </div>
  );
}

function extractPaymentMode(notes) {
  const m = String(notes || '').match(/Mode:\s*([A-Za-z ]+?)(?:\s*•|$)/i);
  const raw = (m ? m[1] : 'Cash').trim();
  if (/upi|gpay|phonepe|paytm/i.test(raw)) return 'UPI';
  if (/card|debit|credit/i.test(raw)) return 'Card';
  if (/bank|neft|rtgs|imps/i.test(raw)) return 'Bank Transfer';
  if (/cheque/i.test(raw)) return 'Cheque';
  if (/cash/i.test(raw)) return 'Cash';
  return 'Other';
}

export function DailyCollectionView({ clinic, patients = [] }) {
  const [dateFilter, setDateFilter] = useState(todayISO);
  const [allBills, setAllBills] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadAllBills = useCallback(async () => {
    const billedPatients = patients.filter((p) => Number(p.bill_count || 0) > 0 || Number(p.total_billed || 0) > 0);
    if (billedPatients.length === 0) {
      setAllBills([]);
      return;
    }
    setLoading(true);
    try {
      const results = await Promise.all(
        billedPatients.slice(0, 60).map((p) =>
          fetchPatientAccount(p.id)
            .then((acc) =>
              (acc?.bills || []).map((b) => ({
                ...b,
                patient_name: `${p.salutation ? `${p.salutation} ` : ''}${p.full_name}`.trim(),
                patient_code: p.patient_code,
                patient_phone: p.phone,
                payment_mode: extractPaymentMode(b.notes),
              }))
            )
            .catch(() => [])
        )
      );
      const merged = results.flat().sort((a, b) => String(b.bill_date || '').localeCompare(String(a.bill_date || '')) || (b.id - a.id));
      setAllBills(merged);
    } finally {
      setLoading(false);
    }
  }, [patients]);

  useEffect(() => {
    loadAllBills();
  }, [loadAllBills]);

  const filtered = useMemo(
    () => (dateFilter ? allBills.filter((b) => b.bill_date === dateFilter) : allBills),
    [allBills, dateFilter]
  );

  const stats = useMemo(() => {
    const s = { billed: 0, paid: 0, due: 0, cash: 0, upi: 0, card: 0, other: 0 };
    for (const b of filtered) {
      const net = Number(b.net_amount || 0);
      const paid = Number(b.paid_amount || 0);
      s.billed += net;
      s.paid += paid;
      s.due += Math.max(0, net - paid);
      if (b.payment_mode === 'Cash') s.cash += paid;
      else if (b.payment_mode === 'UPI') s.upi += paid;
      else if (b.payment_mode === 'Card') s.card += paid;
      else s.other += paid;
    }
    return s;
  }, [filtered]);

  const exportCsv = () => {
    const headers = ['Date', 'Bill No', 'UHID', 'Patient', 'Service', 'Mode', 'Net Amount', 'Paid', 'Due', 'Status'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = filtered.map((b) => [
      b.bill_date,
      b.bill_number,
      b.patient_code,
      b.patient_name,
      b.service_name,
      b.payment_mode,
      b.net_amount,
      b.paid_amount,
      Math.max(0, Number(b.net_amount || 0) - Number(b.paid_amount || 0)),
      String(b.status || '').toUpperCase(),
    ].map(esc).join(','));
    const csv = [headers.map(esc).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Daily_Collection_${clinic?.clinic_code || 'Center'}_${dateFilter || 'All'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const printDaySheet = () => {
    const win = window.open('', '_blank', 'width=880,height=780');
    if (!win) return;
    const rows = filtered
      .map(
        (b, i) => `<tr><td>${i + 1}</td><td>${b.bill_date}</td><td>${b.bill_number}</td><td>${b.patient_name} (${b.patient_code})</td><td>${b.service_name}</td><td>${b.payment_mode}</td><td style="text-align:right">₹${Number(b.net_amount || 0).toLocaleString('en-IN')}</td><td style="text-align:right">₹${Number(b.paid_amount || 0).toLocaleString('en-IN')}</td><td style="text-align:right">₹${Math.max(0, Number(b.net_amount || 0) - Number(b.paid_amount || 0)).toLocaleString('en-IN')}</td></tr>`
      )
      .join('');
    win.document.write(`<!DOCTYPE html><html><head><title>Daily Collection - ${clinic?.name || ''}</title><style>body{font-family:Arial,sans-serif;padding:22px;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:14px;font-size:12px}th,td{border:1px solid #cbd5e1;padding:7px 8px;text-align:left}th{background:#1f2d52;color:#fff}.kpi{display:flex;gap:10px;margin-top:12px}.k{flex:1;padding:8px 10px;border:1px solid #cbd5e1;border-radius:7px;font-size:12px}</style></head><body><h2>${clinic?.name || 'KindleCare'} — Daily Collection Sheet</h2><div>Date: <strong>${dateFilter || 'All Dates'}</strong> • Bills: <strong>${filtered.length}</strong></div><div class="kpi"><div class="k">Collected: <strong>${formatCurrency(stats.paid)}</strong></div><div class="k">Cash: <strong>${formatCurrency(stats.cash)}</strong></div><div class="k">UPI: <strong>${formatCurrency(stats.upi)}</strong></div><div class="k">Card: <strong>${formatCurrency(stats.card)}</strong></div><div class="k">Due: <strong>${formatCurrency(stats.due)}</strong></div></div><table><thead><tr><th>#</th><th>Date</th><th>Bill No</th><th>Patient</th><th>Service</th><th>Mode</th><th>Net</th><th>Paid</th><th>Due</th></tr></thead><tbody>${rows}</tbody></table><script>window.onload=function(){window.print();}</script></body></html>`);
    win.document.close();
  };

  return (
    <div style={{ padding: '14px', display: 'grid', gap: '12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <BarChart3 size={18} color="#0f4c5c" />
          <div>
            <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a' }}>
              Daily Collection &amp; Payment-Mode Report
            </div>
            <div style={{ fontSize: '11.5px', color: '#64748b' }}>
              End-of-day handover summary for {clinic?.name}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            style={{ height: '32px', padding: '0 8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
          />
          <button type="button" onClick={() => setDateFilter(todayISO())} style={{ height: '32px', padding: '0 9px', borderRadius: '8px', border: '1px solid #cbd5e1', background: dateFilter === todayISO() ? '#0f4c5c' : '#fff', color: dateFilter === todayISO() ? '#fff' : '#334155', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}>
            Today
          </button>
          <button type="button" onClick={() => setDateFilter('')} style={{ height: '32px', padding: '0 9px', borderRadius: '8px', border: '1px solid #cbd5e1', background: !dateFilter ? '#1f2d52' : '#fff', color: !dateFilter ? '#fff' : '#334155', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}>
            All
          </button>
          <button type="button" onClick={loadAllBills} title="Refresh" style={{ height: '32px', width: '32px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer' }}>
            <RefreshCw size={14} />
          </button>
          <button type="button" onClick={printDaySheet} disabled={filtered.length === 0} style={{ height: '32px', padding: '0 10px', borderRadius: '8px', border: 'none', background: '#1f2d52', color: '#fff', fontSize: '11.5px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer', opacity: filtered.length === 0 ? 0.5 : 1 }}>
            <Printer size={13} />
            Print
          </button>
          <button type="button" onClick={exportCsv} disabled={filtered.length === 0} style={{ height: '32px', padding: '0 10px', borderRadius: '8px', border: 'none', background: '#059669', color: '#fff', fontSize: '11.5px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer', opacity: filtered.length === 0 ? 0.5 : 1 }}>
            <Download size={13} />
            CSV
          </button>
        </div>
      </div>

      {/* Mode Breakdown KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: '8px' }}>
        {[
          { label: 'Total Collected', value: stats.paid, bg: '#ecfdf5', fg: '#047857', border: '#a7f3d0' },
          { label: 'Cash', value: stats.cash, bg: '#f8fafc', fg: '#0f172a', border: '#cbd5e1' },
          { label: 'UPI', value: stats.upi, bg: '#eff6ff', fg: '#1d4ed8', border: '#bfdbfe' },
          { label: 'Card', value: stats.card, bg: '#f5f3ff', fg: '#6d28d9', border: '#ddd6fe' },
          { label: 'Bank / Other', value: stats.other, bg: '#f0fdfa', fg: '#0f766e', border: '#99f6e4' },
          { label: 'Pending Due', value: stats.due, bg: '#fffbeb', fg: '#b45309', border: '#fde68a' },
        ].map((k) => (
          <div key={k.label} style={{ padding: '10px 12px', borderRadius: '10px', background: k.bg, border: `1px solid ${k.border}` }}>
            <div style={{ fontSize: '11px', fontWeight: 600, color: k.fg }}>{k.label}</div>
            <div style={{ fontSize: '16px', fontWeight: 800, color: k.fg, marginTop: '2px' }}>{formatCurrency(k.value)}</div>
          </div>
        ))}
      </div>

      {loading ? (
        <div style={{ padding: '24px', textAlign: 'center', fontSize: '13px', color: '#64748b' }}>Loading collection entries...</div>
      ) : filtered.length === 0 ? (
        <div style={{ padding: '28px', textAlign: 'center', fontSize: '13px', color: '#64748b', background: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
          No bills recorded {dateFilter ? `on ${dateFilter}` : 'yet'}.
        </div>
      ) : (
        <>
          <div className="rx-table-desktop" style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569', fontSize: '11px', textTransform: 'uppercase' }}>
                  <th style={{ padding: '9px 12px' }}>Date / Bill</th>
                  <th style={{ padding: '9px 12px' }}>Patient</th>
                  <th style={{ padding: '9px 12px' }}>Service</th>
                  <th style={{ padding: '9px 12px' }}>Mode</th>
                  <th style={{ padding: '9px 12px', textAlign: 'right' }}>Net</th>
                  <th style={{ padding: '9px 12px', textAlign: 'right' }}>Paid</th>
                  <th style={{ padding: '9px 12px', textAlign: 'right' }}>Due</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((b) => {
                  const due = Math.max(0, Number(b.net_amount || 0) - Number(b.paid_amount || 0));
                  return (
                    <tr key={`${b.patient_code}-${b.id}`} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '9px 12px', whiteSpace: 'nowrap' }}>
                        <div style={{ fontWeight: 700 }}>{b.bill_number}</div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>{b.bill_date}</div>
                      </td>
                      <td style={{ padding: '9px 12px' }}>
                        <div style={{ fontWeight: 700 }}>{b.patient_name}</div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>{b.patient_code}</div>
                      </td>
                      <td style={{ padding: '9px 12px' }}>{b.service_name}</td>
                      <td style={{ padding: '9px 12px' }}>
                        <span style={{ padding: '2px 8px', borderRadius: '999px', fontSize: '11px', fontWeight: 700, background: '#f1f5f9', color: '#334155' }}>
                          {b.payment_mode}
                        </span>
                      </td>
                      <td style={{ padding: '9px 12px', textAlign: 'right', fontWeight: 600 }}>{formatCurrency(b.net_amount)}</td>
                      <td style={{ padding: '9px 12px', textAlign: 'right', fontWeight: 700, color: '#047857' }}>{formatCurrency(b.paid_amount)}</td>
                      <td style={{ padding: '9px 12px', textAlign: 'right', fontWeight: 700, color: due > 0 ? '#b45309' : '#64748b' }}>{formatCurrency(due)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="rx-cards-mobile" style={{ display: 'none', gap: '8px' }}>
            {filtered.map((b) => {
              const due = Math.max(0, Number(b.net_amount || 0) - Number(b.paid_amount || 0));
              return (
                <div key={`${b.patient_code}-${b.id}`} style={{ border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 12px', display: 'grid', gap: '4px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', fontWeight: 700 }}>
                    <span>{b.patient_name}</span>
                    <span style={{ color: '#047857' }}>{formatCurrency(b.paid_amount)}</span>
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                    {b.service_name} • {b.payment_mode} • {b.bill_number}
                  </div>
                  {due > 0 && <div style={{ fontSize: '11px', color: '#b45309', fontWeight: 700 }}>Due: {formatCurrency(due)}</div>}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
