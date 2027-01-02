import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  IndianRupee,
  LogOut,
  MessageCircle,
  Pencil,
  Phone,
  Pill,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import logoImg from '../logo.png';
import { OFFICIAL_CLINIC_SERVICES } from '../data/clinicServices';
import { useDebounce } from '../hooks/useDebounce';
import { SavedPrescriptionsLibraryView } from './DashboardPage';
import { savePrescriptionEntry, syncSavedPrescriptionsFromServer } from '../utils/savedPrescriptions';
import { openUtagePrescriptionPrint } from '../utils/printPrescription';
import { getClinicalSuggestions, recordClinicalSuggestions } from '../utils/clinicalSuggestions';
import {
  BookSlotModal,
  DailyCollectionView,
  OPD_STATUS_OPTIONS,
  OPDQueueBar,
  RescheduleAppointmentModal,
  buildWhatsAppUrl,
  getNextStatusAction,
  getStatusMeta,
} from './ReceptionHealthPlixWidgets';
import {
  addPatientBill,
  createAppointment,
  createPatient,
  deletePatient,
  deletePatientBill,
  fetchCenterPatients,
  fetchPatientAccount,
  payPatientBill,
  updateAppointmentStatus,
  updatePatientDetails,
  updatePatientTags,
} from '../api/client';

const REFERRED_DOC_PREFIX = 'referred_doc:';

const getReferredDocFromTags = (tags) => {
  if (!Array.isArray(tags)) return '';
  const hit = tags.find((t) => String(t || '').startsWith(REFERRED_DOC_PREFIX));
  if (!hit) return '';
  return String(hit).slice(REFERRED_DOC_PREFIX.length).trim();
};

const withReferredDocTag = (tags, value) => {
  const base = (Array.isArray(tags) ? tags : []).filter(
    (t) => !String(t || '').startsWith(REFERRED_DOC_PREFIX)
  );
  const clean = String(value || '').trim();
  if (clean) {
    base.push(`${REFERRED_DOC_PREFIX}${clean}`);
  }
  return base;
};

const getTodayLocalIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const HEALTHPLIX_ID_PREFIX = 'healthplix_id:';

const getHealthPlixIdFromTags = (tags) => {
  if (!Array.isArray(tags)) return '';
  const hit = tags.find((t) => String(t || '').startsWith(HEALTHPLIX_ID_PREFIX));
  if (!hit) return '';
  return String(hit).slice(HEALTHPLIX_ID_PREFIX.length).trim();
};

const withHealthPlixIdTag = (tags, value) => {
  const base = (Array.isArray(tags) ? tags : []).filter(
    (t) => !String(t || '').startsWith(HEALTHPLIX_ID_PREFIX)
  );
  const clean = String(value || '').trim();
  if (clean) {
    base.push(`${HEALTHPLIX_ID_PREFIX}${clean}`);
  }
  return base;
};

const FOLLOWUP_DISCOUNT_PREFIX = 'followup_discount:';

const getFollowupDiscountFromTags = (tags) => {
  if (!Array.isArray(tags)) return 0;
  const hit = tags.find((t) => String(t || '').startsWith(FOLLOWUP_DISCOUNT_PREFIX));
  if (!hit) return 0;
  const num = Number(String(hit).slice(FOLLOWUP_DISCOUNT_PREFIX.length));
  return Number.isFinite(num) && num > 0 ? num : 0;
};

const withFollowupDiscountTag = (tags, amount) => {
  const base = (Array.isArray(tags) ? tags : []).filter(
    (t) => !String(t || '').startsWith(FOLLOWUP_DISCOUNT_PREFIX)
  );
  const cleanAmt = Math.max(0, Number(amount || 0));
  if (cleanAmt > 0) {
    base.push(`${FOLLOWUP_DISCOUNT_PREFIX}${cleanAmt}`);
  }
  return base;
};

const formatCurrency = (val) => {
  const n = Number(val || 0);
  return `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
};

export default function ReceptionistDashboard({ user, clinic, onLogout }) {
  const canSeeKpi = Boolean(user?.permissions?.show_kpi_cards);
  const canSeeDailyCollection = Boolean(user?.permissions?.show_daily_collection);
  const canSeeSettledDue = Boolean(user?.permissions?.show_settled_due);
  const canSeePrescriptions = Boolean(user?.permissions?.show_prescriptions);
  const canSeeViewBills = Boolean(user?.permissions?.show_view_bills);

  const [patients, setPatients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [availableDoctors, setAvailableDoctors] = useState([]);
  const [activeView, setActiveView] = useState('patients'); // 'patients' | 'appointments' | 'tele_consult' | 'prescriptions' | 'collection'
  const [apptTypeFilter, setApptTypeFilter] = useState('all'); // 'all' | 'appointment' | 'consult' | 'tele_consult'
  const [queueDate, setQueueDate] = useState(() => getTodayLocalIso());
  const [patientDateFilter, setPatientDateFilter] = useState(() => getTodayLocalIso());
  const [serviceFilter, setServiceFilter] = useState('all');
  const [queueDoctor, setQueueDoctor] = useState('all');
  const [queueStatusFilter, setQueueStatusFilter] = useState('all');
  const [busyApptId, setBusyApptId] = useState(null);
  const [bookingPatient, setBookingPatient] = useState(null);
  const [reschedulingAppt, setReschedulingAppt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rxSuggestions] = useState(() => getClinicalSuggestions());
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 200);
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'due' | 'settled'

  const [showNewPatientModal, setShowNewPatientModal] = useState(false);
  const [editingPatient, setEditingPatient] = useState(null);
  const [deletingPatient, setDeletingPatient] = useState(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [billingPatient, setBillingPatient] = useState(null);
  const [billingMode, setBillingMode] = useState('add'); // 'add' | 'view'
  const [showCreateRxModal, setShowCreateRxModal] = useState(false);
  const [rxPatient, setRxPatient] = useState(null);
  const [rxRefreshKey, setRxRefreshKey] = useState(0);
  const [toast, setToast] = useState('');

  const effectiveView =
    activeView === 'collection' && !canSeeDailyCollection
      ? 'patients'
      : activeView === 'prescriptions' && !canSeePrescriptions
      ? 'patients'
      : activeView;

  const effectiveFilterMode = canSeeSettledDue ? filterMode : 'all';

  const openBillingModal = (pat, mode = 'add') => {
    setBillingMode(mode);
    setBillingPatient(pat);
  };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const loadPatients = useCallback(async (silent = false) => {
    if (!clinic?.id) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const data = await fetchCenterPatients(clinic.id);
      setPatients(data.patients || []);
      setAppointments(data.appointments || []);
      setAvailableDoctors(data.doctors || []);
    } catch (err) {
      if (!silent) {
        setError(err?.response?.data?.detail || 'Failed to load center patients.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [clinic?.id]);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  const allServiceFilterOptions = useMemo(() => {
    const names = new Set(OFFICIAL_CLINIC_SERVICES.map((s) => s.name));
    try {
      const saved = JSON.parse(localStorage.getItem(`uh_clinic_services_v3_${clinic?.id || 'default'}`) || '[]');
      if (Array.isArray(saved)) {
        saved.forEach((s) => {
          const nm = String(s?.name || '').trim();
          if (nm) names.add(nm);
        });
      }
    } catch {
      // ignore
    }
    patients.forEach((p) => {
      (p.service_names || []).forEach((nm) => {
        const clean = String(nm || '').trim();
        if (clean) names.add(clean);
      });
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [clinic?.id, patients]);

  const filteredPatients = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const sFilter = serviceFilter !== 'all' ? serviceFilter.trim().toLowerCase() : '';
    return patients.filter((p) => {
      if (!q && !sFilter && patientDateFilter) {
        const createdIso = p.created_at ? (() => {
          const d = new Date(p.created_at);
          if (Number.isNaN(d.getTime())) return String(p.created_at).slice(0, 10);
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        })() : '';
        const apptIso = String(p.latest_appointment?.scheduled_date || '');
        if (createdIso !== patientDateFilter && apptIso !== patientDateFilter) return false;
      }
      if (sFilter) {
        const svcList = Array.isArray(p.service_names) ? p.service_names.map((x) => String(x || '').toLowerCase()) : [];
        const complaintStr = String(p.latest_appointment?.chief_complaint || '').toLowerCase();
        if (!svcList.some((x) => x === sFilter || x.includes(sFilter)) && !complaintStr.includes(sFilter)) {
          return false;
        }
      }
      if (effectiveFilterMode === 'due' && Number(p.total_due || 0) <= 0) return false;
      if (effectiveFilterMode === 'settled' && Number(p.total_due || 0) > 0) return false;
      if (!q) return true;
      return (
        String(p.full_name || '').toLowerCase().includes(q) ||
        String(p.patient_code || '').toLowerCase().includes(q) ||
        getHealthPlixIdFromTags(p.tags).toLowerCase().includes(q) ||
        getReferredDocFromTags(p.tags).toLowerCase().includes(q) ||
        String(p.phone || '').toLowerCase().includes(q) ||
        String(p.guardian_name || '').toLowerCase().includes(q)
      );
    });
  }, [patients, debouncedSearch, effectiveFilterMode, patientDateFilter, serviceFilter]);

  const matchesQueueStatus = (statusVal, filterKey) => {
    if (filterKey === 'all') return true;
    const st = String(statusVal || '').toLowerCase();
    if (filterKey === 'booked') return st === 'booked' || st === 'pending' || st === 'rescheduled';
    if (filterKey === 'arrived') return st === 'arrived';
    if (filterKey === 'on_going') return st === 'on_going' || st === 'in_progress';
    if (filterKey === 'reviewed') return st === 'reviewed' || st === 'complete';
    if (filterKey === 'cancelled') return st === 'cancelled';
    return st === filterKey;
  };

  const queueScopedAppointments = useMemo(() => {
    return appointments.filter((a) => {
      if (queueDate && a.scheduled_date !== queueDate) return false;
      if (queueDoctor !== 'all' && (a.doctor_name || '') !== queueDoctor) return false;
      return true;
    });
  }, [appointments, queueDate, queueDoctor]);

  const filteredAppointments = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return queueScopedAppointments.filter((a) => {
      if (apptTypeFilter !== 'all' && a.category !== apptTypeFilter) return false;
      if (!matchesQueueStatus(a.status, queueStatusFilter)) return false;
      if (!q) return true;
      return (
        String(a.patient_name || '').toLowerCase().includes(q) ||
        String(a.patient_code || '').toLowerCase().includes(q) ||
        String(a.patient_phone || '').toLowerCase().includes(q) ||
        String(a.doctor_name || '').toLowerCase().includes(q) ||
        String(a.chief_complaint || '').toLowerCase().includes(q)
      );
    });
  }, [queueScopedAppointments, debouncedSearch, apptTypeFilter, queueStatusFilter]);

  const filteredTeleConsults = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return queueScopedAppointments.filter((a) => {
      if (a.category !== 'tele_consult') return false;
      if (!matchesQueueStatus(a.status, queueStatusFilter)) return false;
      if (!q) return true;
      return (
        String(a.patient_name || '').toLowerCase().includes(q) ||
        String(a.patient_code || '').toLowerCase().includes(q) ||
        String(a.patient_phone || '').toLowerCase().includes(q) ||
        String(a.doctor_name || '').toLowerCase().includes(q) ||
        String(a.chief_complaint || '').toLowerCase().includes(q)
      );
    });
  }, [queueScopedAppointments, debouncedSearch, queueStatusFilter]);

  const handleQueueStatusChange = async (appt, nextStatus) => {
    setBusyApptId(appt.id);
    try {
      await updateAppointmentStatus(appt.id, { status: nextStatus });
      const meta = getStatusMeta(nextStatus);
      setAppointments((prev) =>
        prev.map((item) =>
          item.id === appt.id
            ? { ...item, status: nextStatus, status_label: meta.label }
            : item
        )
      );
      showToast(`${appt.patient_name} marked ${meta.label}.`);
      loadPatients(true);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to update status.');
    } finally {
      setBusyApptId(null);
    }
  };

  const openApptWhatsApp = (a) => {
    const msg = [
      `Namaste ${a.patient_name},`,
      `Your ${a.category_label || 'appointment'} at ${clinic?.name || 'KindleCare'} is confirmed.`,
      `Doctor: ${a.doctor_name || 'Assigned Doctor'}`,
      `Date & Time: ${a.scheduled_date} ${a.scheduled_time || ''}`,
      a.category === 'tele_consult' && a.meeting_link ? `Online Video Link: ${a.meeting_link}` : '',
      `UHID: ${a.patient_code || '-'}`,
    ]
      .filter(Boolean)
      .join('\n');
    const url = buildWhatsAppUrl(a.patient_phone, msg);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  };

  const totals = useMemo(() => {
    return patients.reduce(
      (acc, p) => {
        acc.count += 1;
        acc.billed += Number(p.total_billed || 0);
        acc.paid += Number(p.total_paid || 0);
        acc.due += Number(p.total_due || 0);
        return acc;
      },
      { count: 0, billed: 0, paid: 0, due: 0 }
    );
  }, [patients]);

  const handlePatientCreated = (createdPayload, openBillsAfter) => {
    const newPatient = createdPayload?.patient || createdPayload;
    const newAppt = createdPayload?.appointment;
    setPatients((prev) => [newPatient, ...prev]);
    if (newAppt) {
      setAppointments((prev) => [newAppt, ...prev]);
    }
    setShowNewPatientModal(false);
    showToast(
      newAppt
        ? `Patient ${newPatient.full_name} registered & assigned to ${newAppt.doctor_name}.`
        : `Patient ${newPatient.full_name} (${newPatient.patient_code}) registered.`
    );
    if (openBillsAfter) {
      openBillingModal(newPatient, 'add');
    }
    loadPatients(true);
  };

  const handlePatientUpdated = (updatedAccount) => {
    const p = updatedAccount?.patient;
    if (p) {
      setPatients((prev) =>
        prev.map((item) =>
          String(item.id) === String(p.id)
            ? {
                ...item,
                ...p,
              }
            : item
        )
      );
      showToast(`Updated ${p.full_name} (${p.patient_code}).`);
    }
    setEditingPatient(null);
    loadPatients(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingPatient) return;
    setDeletingBusy(true);
    setError('');
    try {
      await deletePatient(deletingPatient.id);
      setPatients((prev) => prev.filter((item) => item.id !== deletingPatient.id));
      setAppointments((prev) => prev.filter((a) => a.patient_id !== deletingPatient.id));
      showToast(`Deleted patient ${deletingPatient.full_name} (${deletingPatient.patient_code}).`);
      setDeletingPatient(null);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to delete patient.');
    } finally {
      setDeletingBusy(false);
    }
  };

  const handleBillUpdated = (updatedAccount) => {
    const summary = updatedAccount?.summary || updatedAccount?.billing_summary;
    const pid = updatedAccount?.patient?.id;
    const billsList = updatedAccount?.bills || [];
    const totalBilled = summary
      ? Number(summary.total_billed || 0)
      : billsList.reduce((acc, b) => acc + Number(b.net_amount || 0), 0);
    const totalPaid = summary
      ? Number(summary.total_paid || 0)
      : billsList.reduce((acc, b) => acc + Number(b.paid_amount || 0), 0);
    const totalDue = summary
      ? Number(summary.total_due || 0)
      : Math.max(0, totalBilled - totalPaid);

    if (pid) {
      setPatients((prev) =>
        prev.map((p) =>
          String(p.id) === String(pid)
            ? {
                ...p,
                total_billed: totalBilled,
                total_paid: totalPaid,
                total_due: totalDue,
                bill_count: billsList.length,
                service_names: Array.from(
                  new Set(billsList.map((b) => String(b?.service_name || '').trim()).filter(Boolean))
                ),
              }
            : p
        )
      );
      setAppointments((prev) =>
        prev.map((a) =>
          String(a.patient_id) === String(pid)
            ? {
                ...a,
                total_billed: totalBilled,
                total_paid: totalPaid,
                total_due: totalDue,
                bill_count: billsList.length,
                service_names: Array.from(
                  new Set(billsList.map((b) => String(b?.service_name || '').trim()).filter(Boolean))
                ),
              }
            : a
        )
      );
      setBillingPatient((prev) =>
        prev && String(prev.id) === String(pid)
          ? {
              ...prev,
              total_billed: totalBilled,
              total_paid: totalPaid,
              total_due: totalDue,
              bill_count: billsList.length,
            }
          : prev
      );
    }
    loadPatients(true);
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f1f5f9', display: 'flex', flexDirection: 'column' }}>
      {/* Top Header */}
      <header
        style={{
          background: 'linear-gradient(90deg, #1f2d52 0%, #0f4c5c 100%)',
          color: '#ffffff',
          padding: '10px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
          position: 'sticky',
          top: 0,
          zIndex: 40,
          boxShadow: '0 4px 16px rgba(15, 23, 42, 0.16)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: '1 1 220px' }}>
          <img
            src={logoImg}
            alt="KindleCare"
            loading="lazy"
            decoding="async"
            style={{ height: '34px', width: 'auto', objectFit: 'contain', flexShrink: 0 }}
          />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '15px', fontWeight: 800, letterSpacing: '-0.01em' }}>
                {clinic?.city ? `${clinic.city} — ` : ''}
                {clinic?.name || 'Reception Desk'}
              </span>
            </div>
            <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.75)', marginTop: '1px' }}>
              {user?.full_name || user?.username} • Patient Registration &amp; Billing
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setShowNewPatientModal(true)}
            style={{
              height: '36px',
              padding: '0 14px',
              borderRadius: '9px',
              border: 'none',
              background: '#10b981',
              color: '#ffffff',
              fontSize: '12.5px',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(16, 185, 129, 0.32)',
              whiteSpace: 'nowrap',
            }}
          >
            <UserPlus size={15} />
            New Patient Entry
          </button>

          <button
            type="button"
            onClick={loadPatients}
            title="Refresh patient list"
            style={{
              height: '36px',
              width: '36px',
              borderRadius: '9px',
              border: '1px solid rgba(255,255,255,0.28)',
              background: 'rgba(255,255,255,0.1)',
              color: '#ffffff',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={15} />
          </button>

          <button
            type="button"
            onClick={onLogout}
            style={{
              height: '36px',
              padding: '0 12px',
              borderRadius: '9px',
              border: '1px solid rgba(255,255,255,0.28)',
              background: 'rgba(255,255,255,0.1)',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            <LogOut size={14} />
            Sign Out
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main
        style={{
          width: '100%',
          maxWidth: '100%',
          margin: '0 auto',
          padding: '14px clamp(10px, 1.5vw, 22px)',
          boxSizing: 'border-box',
          display: 'grid',
          gap: '14px',
          flex: 1,
          alignContent: 'start',
        }}
      >
        {/* Summary KPI Strip removed from Receptionist Portal */}

        {/* Patients List Card */}
        <section
          style={{
            background: '#ffffff',
            borderRadius: '14px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 6px 20px rgba(15, 23, 42, 0.04)',
            overflow: 'hidden',
          }}
        >
          {/* Toolbar */}
          <div
            style={{
              padding: '14px 16px',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'nowrap', overflowX: 'auto', paddingBottom: '2px' }}>
                <button
                  type="button"
                  onClick={() => setActiveView('patients')}
                  style={{
                    height: '34px',
                    padding: '0 13px',
                    borderRadius: '9px',
                    border: activeView === 'patients' ? '1px solid #1f2d52' : '1px solid #cbd5e1',
                    background: activeView === 'patients' ? '#1f2d52' : '#ffffff',
                    color: activeView === 'patients' ? '#ffffff' : '#334155',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  Patients List ({filteredPatients.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('appointments')}
                  style={{
                    height: '34px',
                    padding: '0 13px',
                    borderRadius: '9px',
                    border: activeView === 'appointments' ? '1px solid #0f4c5c' : '1px solid #cbd5e1',
                    background: activeView === 'appointments' ? '#0f4c5c' : '#ffffff',
                    color: activeView === 'appointments' ? '#ffffff' : '#334155',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  Appointments &amp; Consultations ({filteredAppointments.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('tele_consult')}
                  style={{
                    height: '34px',
                    padding: '0 13px',
                    borderRadius: '9px',
                    border: activeView === 'tele_consult' ? '1px solid #2563eb' : '1px solid #cbd5e1',
                    background: activeView === 'tele_consult' ? '#2563eb' : '#ffffff',
                    color: activeView === 'tele_consult' ? '#ffffff' : '#334155',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  <Video size={14} />
                  Online Tele Consultation ({filteredTeleConsults.length})
                </button>
                {canSeePrescriptions && (
                <button
                  type="button"
                  onClick={() => setActiveView('prescriptions')}
                  style={{
                    height: '34px',
                    padding: '0 13px',
                    borderRadius: '9px',
                    border: effectiveView === 'prescriptions' ? '1px solid #7c3aed' : '1px solid #cbd5e1',
                    background: effectiveView === 'prescriptions' ? '#7c3aed' : '#ffffff',
                    color: effectiveView === 'prescriptions' ? '#ffffff' : '#334155',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  <Pill size={14} />
                  Prescriptions
                </button>
                )}
                {canSeeDailyCollection && (
                <button
                  type="button"
                  onClick={() => setActiveView('collection')}
                  style={{
                    height: '34px',
                    padding: '0 13px',
                    borderRadius: '9px',
                    border: effectiveView === 'collection' ? '1px solid #059669' : '1px solid #cbd5e1',
                    background: effectiveView === 'collection' ? '#059669' : '#ffffff',
                    color: effectiveView === 'collection' ? '#ffffff' : '#334155',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  <BarChart3 size={14} />
                  Daily Collection
                </button>
                )}
              </div>
              <div style={{ fontSize: '12px', color: '#64748b' }}>
                {effectiveView === 'patients'
                  ? `Showing patients registered at ${clinic?.name}`
                  : effectiveView === 'tele_consult'
                  ? `Online video / tele consultations scheduled at ${clinic?.name}`
                  : effectiveView === 'prescriptions'
                  ? `Saved & doctor-added clinical prescriptions for ${clinic?.name}`
                  : effectiveView === 'collection'
                  ? `Cash / UPI / Card daily handover report for ${clinic?.name}`
                  : `Live OPD queue & appointments at ${clinic?.name}`}
              </div>
            </div>

            {effectiveView !== 'prescriptions' && effectiveView !== 'collection' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', flex: '1 1 280px', justifyContent: 'flex-end' }}>
              <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: '320px', minWidth: '160px' }}>
                <Search
                  size={15}
                  color="#64748b"
                  style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
                />
                <input
                  value={search}
                  autoFocus
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && effectiveView === 'patients' && filteredPatients.length === 1) {
                      e.preventDefault();
                      openBillingModal(filteredPatients[0], 'add');
                    }
                  }}
                  placeholder={effectiveView === 'patients' ? 'Search name, UHID, HealthPlix ID, phone...' : effectiveView === 'tele_consult' ? 'Search online consult patient, doctor...' : 'Search patient, doctor, purpose...'}
                  style={{
                    width: '100%',
                    height: '36px',
                    padding: search ? '0 30px 0 32px' : '0 10px 0 32px',
                    borderRadius: '9px',
                    border: '1px solid #cbd5e1',
                    fontSize: '13px',
                    color: '#0f172a',
                    boxSizing: 'border-box',
                  }}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    title="Clear search"
                    aria-label="Clear search"
                    style={{
                      position: 'absolute',
                      right: '7px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      border: 'none',
                      background: 'transparent',
                      color: '#64748b',
                      display: 'grid',
                      placeItems: 'center',
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {effectiveView === 'patients' && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                  <input
                    type="date"
                    value={patientDateFilter}
                    onChange={(e) => setPatientDateFilter(e.target.value)}
                    title="Filter patients by date"
                    style={{
                      height: '36px',
                      padding: '0 8px',
                      borderRadius: '9px',
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      color: '#0f172a',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      boxSizing: 'border-box',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setPatientDateFilter(getTodayLocalIso())}
                    style={{
                      height: '32px',
                      padding: '0 9px',
                      borderRadius: '8px',
                      border: `1px solid ${patientDateFilter === getTodayLocalIso() ? '#0f4c5c' : '#cbd5e1'}`,
                      background: patientDateFilter === getTodayLocalIso() ? '#0f4c5c' : '#ffffff',
                      color: patientDateFilter === getTodayLocalIso() ? '#ffffff' : '#334155',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setPatientDateFilter('')}
                    style={{
                      height: '32px',
                      padding: '0 9px',
                      borderRadius: '8px',
                      border: `1px solid ${!patientDateFilter ? '#1f2d52' : '#cbd5e1'}`,
                      background: !patientDateFilter ? '#1f2d52' : '#ffffff',
                      color: !patientDateFilter ? '#ffffff' : '#334155',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    All
                  </button>
                  <select
                    value={serviceFilter}
                    onChange={(e) => setServiceFilter(e.target.value)}
                    title="Filter by Service"
                    style={{
                      height: '36px',
                      maxWidth: '210px',
                      padding: '0 8px',
                      borderRadius: '9px',
                      border: `1px solid ${serviceFilter !== 'all' ? '#059669' : '#cbd5e1'}`,
                      background: serviceFilter !== 'all' ? '#ecfdf5' : '#ffffff',
                      color: serviceFilter !== 'all' ? '#047857' : '#0f172a',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      boxSizing: 'border-box',
                    }}
                  >
                    <option value="all">All Services</option>
                    {allServiceFilterOptions.map((nm) => (
                      <option key={nm} value={nm}>
                        {nm}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {effectiveView === 'patients' ? (
                canSeeSettledDue ? (
                <div style={{ display: 'inline-flex', background: '#f1f5f9', padding: '3px', borderRadius: '9px', gap: '3px' }}>
                  {[
                    { key: 'all', label: 'All' },
                    { key: 'due', label: 'Due' },
                    { key: 'settled', label: 'Settled' },
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setFilterMode(tab.key)}
                      style={{
                        height: '30px',
                        padding: '0 10px',
                        borderRadius: '7px',
                        border: 'none',
                        background: effectiveFilterMode === tab.key ? '#1f2d52' : 'transparent',
                        color: effectiveFilterMode === tab.key ? '#ffffff' : '#475569',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                ) : null
              ) : effectiveView === 'appointments' ? (
                <div style={{ display: 'inline-flex', background: '#f1f5f9', padding: '3px', borderRadius: '9px', gap: '3px', flexWrap: 'wrap' }}>
                  {[
                    { key: 'all', label: 'All' },
                    { key: 'appointment', label: 'Appts' },
                    { key: 'consult', label: 'Consults' },
                    { key: 'tele_consult', label: 'Tele' },
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setApptTypeFilter(tab.key)}
                      style={{
                        height: '30px',
                        padding: '0 10px',
                        borderRadius: '7px',
                        border: 'none',
                        background: apptTypeFilter === tab.key ? '#0f4c5c' : 'transparent',
                        color: apptTypeFilter === tab.key ? '#ffffff' : '#475569',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            )}
          </div>

          {error && (
            <div style={{ padding: '12px 16px', background: '#fef2f2', color: '#b91c1c', fontSize: '13px', fontWeight: 600 }}>
              {error}
            </div>
          )}

          {(activeView === 'appointments' || activeView === 'tele_consult') && (
            <OPDQueueBar
              appointments={
                activeView === 'tele_consult'
                  ? queueScopedAppointments.filter((a) => a.category === 'tele_consult')
                  : queueScopedAppointments
              }
              doctors={availableDoctors}
              selectedDate={queueDate}
              onDateChange={setQueueDate}
              selectedDoctorName={queueDoctor}
              onDoctorChange={setQueueDoctor}
              activeStatusFilter={queueStatusFilter}
              onStatusFilterChange={setQueueStatusFilter}
            />
          )}

          {loading && effectiveView !== 'prescriptions' && effectiveView !== 'collection' ? (
            <div style={{ padding: '36px', textAlign: 'center', color: '#64748b', fontSize: '13.5px' }}>
              Loading center records...
            </div>
          ) : effectiveView === 'collection' && canSeeDailyCollection ? (
            <DailyCollectionView clinic={clinic} patients={patients} />
          ) : effectiveView === 'prescriptions' && canSeePrescriptions ? (
            <div style={{ padding: '14px', display: 'grid', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setShowCreateRxModal(true)}
                  style={{
                    height: '36px',
                    padding: '0 14px',
                    borderRadius: '9px',
                    border: 'none',
                    background: '#7c3aed',
                    color: '#ffffff',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                    boxShadow: '0 4px 12px rgba(124, 58, 237, 0.25)',
                  }}
                >
                  <Plus size={15} />
                  Create Prescription
                </button>
              </div>
              <SavedPrescriptionsLibraryView
                clinic={clinic}
                filterClinicId={clinic?.id}
                refreshKey={rxRefreshKey}
              />
            </div>
          ) : activeView === 'tele_consult' ? (
            filteredTeleConsults.length === 0 ? (
              <div style={{ padding: '38px 16px', textAlign: 'center', color: '#64748b' }}>
                <Video size={26} color="#94a3b8" style={{ marginBottom: '8px' }} />
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#334155' }}>No online tele consultations found</div>
                <div style={{ fontSize: '12.5px', marginTop: '4px' }}>
                  Online / tele consultations booked for this center will appear here with Join Room links and billing buttons.
                </div>
              </div>
            ) : (
              <>
                <div className="rx-table-desktop" style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569', fontSize: '11.5px', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                        <th style={{ padding: '10px 14px' }}>Date / Time</th>
                        <th style={{ padding: '10px 14px' }}>Patient</th>
                        <th style={{ padding: '10px 14px' }}>Doctor</th>
                        <th style={{ padding: '10px 14px' }}>Purpose</th>
                        <th style={{ padding: '10px 14px' }}>Online Link</th>
                        <th style={{ padding: '10px 14px' }}>Status</th>
                        <th style={{ padding: '10px 14px', textAlign: 'right' }}>Bills</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTeleConsults.map((a) => {
                        const matchedPatient = patients.find((p) => p.id === a.patient_id) || {
                          id: a.patient_id,
                          patient_code: a.patient_code,
                          full_name: a.patient_name,
                          phone: a.patient_phone,
                          age: a.patient_age,
                          age_unit: a.patient_age_unit,
                          gender: a.patient_gender,
                          total_billed: a.total_billed,
                          total_paid: a.total_paid,
                          total_due: a.total_due,
                        };
                        return (
                          <tr key={a.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '11px 14px', whiteSpace: 'nowrap' }}>
                              <div style={{ fontWeight: 700, color: '#0f172a' }}>{a.scheduled_date}</div>
                              <div style={{ fontSize: '11.5px', color: '#64748b' }}>{a.scheduled_time || '--:--'}</div>
                            </td>
                            <td style={{ padding: '11px 14px' }}>
                              <div style={{ fontWeight: 700, color: '#0f172a' }}>{a.patient_name}</div>
                              <div style={{ fontSize: '11.5px', color: '#64748b' }}>{a.patient_code} • {a.patient_phone}</div>
                            </td>
                            <td style={{ padding: '11px 14px', fontSize: '12.5px', color: '#334155', fontWeight: 600 }}>
                              {a.doctor_name || 'Assigned Doctor'}
                            </td>
                            <td style={{ padding: '11px 14px', fontSize: '12.5px', color: '#475569' }}>
                              {a.chief_complaint || a.purpose_display || 'Online Tele Consultation'}
                            </td>
                            <td style={{ padding: '11px 14px' }}>
                              {a.meeting_link ? (
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                  <a
                                    href={a.meeting_link}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      padding: '4px 9px',
                                      borderRadius: '7px',
                                      background: '#eff6ff',
                                      color: '#2563eb',
                                      fontSize: '11.5px',
                                      fontWeight: 700,
                                      textDecoration: 'none',
                                      whiteSpace: 'nowrap',
                                    }}
                                  >
                                    <ExternalLink size={12} />
                                    Join
                                  </a>
                                  <button
                                    type="button"
                                    title="Copy meeting link"
                                    onClick={() => {
                                      navigator.clipboard?.writeText(a.meeting_link).catch(() => {});
                                      showToast('Meeting link copied.');
                                    }}
                                    style={{ width: '26px', height: '26px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', color: '#475569', display: 'grid', placeItems: 'center', cursor: 'pointer' }}
                                  >
                                    <Copy size={11} />
                                  </button>
                                </div>
                              ) : (
                                <span style={{ color: '#94a3b8', fontSize: '12px' }}>No link</span>
                              )}
                            </td>
                            <td style={{ padding: '11px 14px' }}>
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                                <select
                                  value={getStatusMeta(a.status).key}
                                  disabled={busyApptId === a.id}
                                  onChange={(e) => handleQueueStatusChange(a, e.target.value)}
                                  style={{
                                    height: '28px',
                                    padding: '0 6px',
                                    borderRadius: '7px',
                                    border: `1px solid ${getStatusMeta(a.status).border}`,
                                    background: getStatusMeta(a.status).bg,
                                    color: getStatusMeta(a.status).fg,
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                  }}
                                >
                                  {OPD_STATUS_OPTIONS.map((opt) => (
                                    <option key={opt.key} value={opt.key}>{opt.label}</option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => setReschedulingAppt(a)}
                                  title="Reschedule / Edit link"
                                  style={{ width: '26px', height: '26px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', color: '#475569', display: 'grid', placeItems: 'center', cursor: 'pointer' }}
                                >
                                  <Clock size={12} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openApptWhatsApp(a)}
                                  title="Send link on WhatsApp"
                                  style={{ width: '26px', height: '26px', borderRadius: '6px', border: '1px solid #bbf7d0', background: '#f0fdf4', color: '#15803d', display: 'grid', placeItems: 'center', cursor: 'pointer' }}
                                >
                                  <MessageCircle size={12} />
                                </button>
                              </div>
                            </td>
                            <td style={{ padding: '11px 14px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                <button
                                  type="button"
                                  onClick={() => openBillingModal(matchedPatient, 'add')}
                                  style={{
                                    height: '32px',
                                    padding: '0 10px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    background: '#059669',
                                    color: '#ffffff',
                                    fontSize: '12px',
                                    fontWeight: 700,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    cursor: 'pointer',
                                  }}
                                >
                                  <Plus size={13} />
                                  Add Bill
                                </button>
                                {canSeeViewBills && (
                                <button
                                  type="button"
                                  onClick={() => openBillingModal(matchedPatient, 'view')}
                                  style={{
                                    height: '32px',
                                    padding: '0 10px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    background: '#1f2d52',
                                    color: '#ffffff',
                                    fontSize: '12px',
                                    fontWeight: 700,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    cursor: 'pointer',
                                  }}
                                >
                                  <Receipt size={13} />
                                  View Bills
                                </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="rx-cards-mobile" style={{ display: 'none', padding: '12px', gap: '10px' }}>
                  {filteredTeleConsults.map((a) => {
                    const matchedPatient = patients.find((p) => p.id === a.patient_id) || {
                      id: a.patient_id,
                      patient_code: a.patient_code,
                      full_name: a.patient_name,
                      phone: a.patient_phone,
                      age: a.patient_age,
                      age_unit: a.patient_age_unit,
                      gender: a.patient_gender,
                      total_billed: a.total_billed,
                      total_paid: a.total_paid,
                      total_due: a.total_due,
                    };
                    return (
                      <div
                        key={a.id}
                        style={{
                          border: '1px solid #e2e8f0',
                          borderRadius: '12px',
                          padding: '12px',
                          background: '#ffffff',
                          display: 'grid',
                          gap: '8px',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                          <div>
                            <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>{a.patient_name}</div>
                            <div style={{ fontSize: '11.5px', color: '#64748b' }}>{a.patient_code} • {a.patient_phone}</div>
                          </div>
                          <span style={{ padding: '2px 8px', borderRadius: '999px', fontSize: '10.5px', fontWeight: 700, background: '#dbeafe', color: '#1d4ed8' }}>
                            {a.status_label || a.status}
                          </span>
                        </div>
                        <div style={{ fontSize: '12px', color: '#334155' }}>
                          {a.scheduled_date} • {a.scheduled_time || '--:--'} • {a.doctor_name || 'Assigned Doctor'}
                        </div>
                        {a.meeting_link && (
                          <a
                            href={a.meeting_link}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '5px',
                              height: '32px',
                              borderRadius: '8px',
                              background: '#eff6ff',
                              border: '1px solid #bfdbfe',
                              color: '#2563eb',
                              fontSize: '12px',
                              fontWeight: 700,
                              textDecoration: 'none',
                            }}
                          >
                            <ExternalLink size={13} />
                            Join Online Room
                          </a>
                        )}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <button
                            type="button"
                            onClick={() => openBillingModal(matchedPatient, 'add')}
                            style={{
                              flex: 1,
                              height: '34px',
                              borderRadius: '9px',
                              border: 'none',
                              background: '#059669',
                              color: '#ffffff',
                              fontSize: '12px',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '5px',
                              cursor: 'pointer',
                            }}
                          >
                            <Plus size={14} />
                            Add Bill
                          </button>
                          {canSeeViewBills && (
                          <button
                            type="button"
                            onClick={() => openBillingModal(matchedPatient, 'view')}
                            style={{
                              flex: 1,
                              height: '34px',
                              borderRadius: '9px',
                              border: 'none',
                              background: '#1f2d52',
                              color: '#ffffff',
                              fontSize: '12px',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '5px',
                              cursor: 'pointer',
                            }}
                          >
                            <Receipt size={14} />
                            View Bills
                          </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )
          ) : activeView === 'appointments' ? (
            filteredAppointments.length === 0 ? (
              <div style={{ padding: '38px 16px', textAlign: 'center', color: '#64748b' }}>
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#334155' }}>No appointments or consultations found</div>
                <div style={{ fontSize: '12.5px', marginTop: '4px' }}>
                  Appointments and consultations created by doctors for this center will appear here.
                </div>
              </div>
            ) : (
              <>
                <div className="rx-table-desktop" style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569', fontSize: '11.5px', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                        <th style={{ padding: '10px 14px' }}>Date / Time</th>
                        <th style={{ padding: '10px 14px' }}>Patient</th>
                        <th style={{ padding: '10px 14px' }}>Doctor</th>
                        <th style={{ padding: '10px 14px' }}>Type / Purpose</th>
                        <th style={{ padding: '10px 14px' }}>Status</th>
                        {canSeeSettledDue && <th style={{ padding: '10px 14px', textAlign: 'right' }}>Due</th>}
                        <th style={{ padding: '10px 14px', textAlign: 'right' }}>Bills</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAppointments.map((a) => {
                        const due = Number(a.total_due || 0);
                        const matchedPatient = patients.find((p) => p.id === a.patient_id) || {
                          id: a.patient_id,
                          patient_code: a.patient_code,
                          full_name: a.patient_name,
                          phone: a.patient_phone,
                          age: a.patient_age,
                          age_unit: a.patient_age_unit,
                          gender: a.patient_gender,
                          total_billed: a.total_billed,
                          total_paid: a.total_paid,
                          total_due: a.total_due,
                        };
                        return (
                          <tr key={a.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '11px 14px', whiteSpace: 'nowrap' }}>
                              <div style={{ fontWeight: 700, color: '#0f172a' }}>{a.scheduled_date}</div>
                              <div style={{ fontSize: '11.5px', color: '#64748b' }}>{a.scheduled_time || '--:--'}</div>
                            </td>
                            <td style={{ padding: '11px 14px' }}>
                              <div style={{ fontWeight: 700, color: '#0f172a' }}>{a.patient_name}</div>
                              <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                                {a.patient_code} • {a.patient_phone}
                              </div>
                            </td>
                            <td style={{ padding: '11px 14px', fontWeight: 600, color: '#1e293b', whiteSpace: 'nowrap' }}>
                              {a.doctor_name || 'Center Doctor'}
                            </td>
                            <td style={{ padding: '11px 14px' }}>
                              <span
                                style={{
                                  display: 'inline-block',
                                  padding: '2px 7px',
                                  borderRadius: '999px',
                                  fontSize: '10.5px',
                                  fontWeight: 700,
                                  background:
                                    a.category === 'consult'
                                      ? '#ede9fe'
                                      : a.category === 'tele_consult'
                                      ? '#e0f2fe'
                                      : '#f1f5f9',
                                  color:
                                    a.category === 'consult'
                                      ? '#6d28d9'
                                      : a.category === 'tele_consult'
                                      ? '#0369a1'
                                      : '#334155',
                                }}
                              >
                                {a.category_label}
                              </span>
                              {a.chief_complaint && (
                                <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '3px' }}>
                                  {a.chief_complaint}
                                </div>
                              )}
                            </td>
                            <td style={{ padding: '11px 14px', whiteSpace: 'nowrap' }}>
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                                <select
                                  value={getStatusMeta(a.status).key}
                                  disabled={busyApptId === a.id}
                                  onChange={(e) => handleQueueStatusChange(a, e.target.value)}
                                  aria-label="Update appointment status"
                                  style={{
                                    height: '28px',
                                    padding: '0 6px',
                                    borderRadius: '7px',
                                    border: `1px solid ${getStatusMeta(a.status).border}`,
                                    background: getStatusMeta(a.status).bg,
                                    color: getStatusMeta(a.status).fg,
                                    fontSize: '11.5px',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                  }}
                                >
                                  {OPD_STATUS_OPTIONS.map((opt) => (
                                    <option key={opt.key} value={opt.key}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                                {(() => {
                                  const nxt = getNextStatusAction(a.status);
                                  if (!nxt) return null;
                                  return (
                                    <button
                                      type="button"
                                      disabled={busyApptId === a.id}
                                      onClick={() => handleQueueStatusChange(a, nxt.next)}
                                      style={{
                                        height: '28px',
                                        padding: '0 8px',
                                        borderRadius: '7px',
                                        border: 'none',
                                        background: nxt.bg,
                                        color: '#ffffff',
                                        fontSize: '11px',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                      }}
                                    >
                                      {nxt.label}
                                    </button>
                                  );
                                })()}
                                <button
                                  type="button"
                                  onClick={() => setReschedulingAppt(a)}
                                  title="Reschedule date / time"
                                  style={{
                                    width: '28px',
                                    height: '28px',
                                    borderRadius: '7px',
                                    border: '1px solid #cbd5e1',
                                    background: '#ffffff',
                                    color: '#475569',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer',
                                  }}
                                >
                                  <Clock size={12} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openApptWhatsApp(a)}
                                  title="Send WhatsApp reminder"
                                  style={{
                                    width: '28px',
                                    height: '28px',
                                    borderRadius: '7px',
                                    border: '1px solid #bbf7d0',
                                    background: '#f0fdf4',
                                    color: '#15803d',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer',
                                  }}
                                >
                                  <MessageCircle size={12} />
                                </button>
                              </div>
                            </td>
                            {canSeeSettledDue && (
                            <td style={{ padding: '11px 14px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                              <span
                                style={{
                                  display: 'inline-block',
                                  padding: '2px 8px',
                                  borderRadius: '999px',
                                  fontSize: '11.5px',
                                  fontWeight: 700,
                                  background: due > 0 ? '#fef3c7' : '#dcfce7',
                                  color: due > 0 ? '#b45309' : '#15803d',
                                }}
                              >
                                {due > 0 ? formatCurrency(due) : 'Settled'}
                              </span>
                            </td>
                            )}
                            <td style={{ padding: '11px 14px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                <button
                                  type="button"
                                  onClick={() => openBillingModal(matchedPatient, 'add')}
                                  style={{
                                    height: '32px',
                                    padding: '0 10px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    background: '#059669',
                                    color: '#ffffff',
                                    fontSize: '12px',
                                    fontWeight: 700,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    cursor: 'pointer',
                                  }}
                                >
                                  <Plus size={13} />
                                  Add Bill
                                </button>
                                {canSeeViewBills && (
                                <button
                                  type="button"
                                  onClick={() => openBillingModal(matchedPatient, 'view')}
                                  style={{
                                    height: '32px',
                                    padding: '0 10px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    background: '#1f2d52',
                                    color: '#ffffff',
                                    fontSize: '12px',
                                    fontWeight: 700,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    cursor: 'pointer',
                                  }}
                                >
                                  <Receipt size={13} />
                                  View Bills
                                </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="rx-cards-mobile" style={{ display: 'none', padding: '10px', gap: '10px' }}>
                  {filteredAppointments.map((a) => {
                    const due = Number(a.total_due || 0);
                    const matchedPatient = patients.find((p) => p.id === a.patient_id) || {
                      id: a.patient_id,
                      patient_code: a.patient_code,
                      full_name: a.patient_name,
                      phone: a.patient_phone,
                      age: a.patient_age,
                      age_unit: a.patient_age_unit,
                      gender: a.patient_gender,
                      total_billed: a.total_billed,
                      total_paid: a.total_paid,
                      total_due: a.total_due,
                    };
                    return (
                      <div
                        key={a.id}
                        style={{
                          border: '1px solid #e2e8f0',
                          borderRadius: '12px',
                          padding: '12px',
                          background: '#ffffff',
                          display: 'grid',
                          gap: '7px',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>
                              <span style={{ color: '#0f4c5c', marginRight: '6px' }}>[{a.patient_code}]</span>
                              {a.patient_name}
                            </div>
                            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                              {a.scheduled_date} {a.scheduled_time} • {a.doctor_name || 'Center Doctor'}
                            </div>
                          </div>
                          {canSeeSettledDue && (
                          <span
                            style={{
                              padding: '2px 8px',
                              borderRadius: '999px',
                              fontSize: '11px',
                              fontWeight: 700,
                              background: due > 0 ? '#fef3c7' : '#dcfce7',
                              color: due > 0 ? '#b45309' : '#15803d',
                              whiteSpace: 'nowrap',
                              flexShrink: 0,
                            }}
                          >
                            {due > 0 ? `Due ${formatCurrency(due)}` : 'Settled'}
                          </span>
                          )}
                        </div>
                        <div style={{ fontSize: '12px', color: '#334155' }}>
                          <strong>{a.category_label}</strong> • {a.status_label}
                          {a.chief_complaint ? ` — ${a.chief_complaint}` : ''}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <button
                            type="button"
                            onClick={() => openBillingModal(matchedPatient, 'add')}
                            style={{
                              flex: 1,
                              height: '34px',
                              borderRadius: '9px',
                              border: 'none',
                              background: '#059669',
                              color: '#ffffff',
                              fontSize: '12px',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '5px',
                              cursor: 'pointer',
                            }}
                          >
                            <Plus size={14} />
                            Add Bill
                          </button>
                          {canSeeViewBills && (
                          <button
                            type="button"
                            onClick={() => openBillingModal(matchedPatient, 'view')}
                            style={{
                              flex: 1,
                              height: '34px',
                              borderRadius: '9px',
                              border: 'none',
                              background: '#1f2d52',
                              color: '#ffffff',
                              fontSize: '12px',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '5px',
                              cursor: 'pointer',
                            }}
                          >
                            <Receipt size={14} />
                            View Bills
                          </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )
          ) : filteredPatients.length === 0 ? (
            <div style={{ padding: '38px 16px', textAlign: 'center', color: '#64748b' }}>
              <div style={{ fontSize: '14px', fontWeight: 700, color: '#334155' }}>No patients found</div>
              <div style={{ fontSize: '12.5px', marginTop: '4px' }}>
                Click <strong>New Patient Entry</strong> to register a patient for this center.
              </div>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="rx-table-desktop" style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569', fontSize: '11.5px', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                      <th style={{ padding: '10px 14px' }}>UHID</th>
                      <th style={{ padding: '10px 14px' }}>HealthPlix ID</th>
                      <th style={{ padding: '10px 14px' }}>Patient Name</th>
                      <th style={{ padding: '10px 14px' }}>Age / Gender</th>
                      <th style={{ padding: '10px 14px' }}>Phone</th>
                      <th style={{ padding: '10px 14px', textAlign: 'right' }}>Billed</th>
                      <th style={{ padding: '10px 14px', textAlign: 'right' }}>Paid</th>
                      {canSeeSettledDue && <th style={{ padding: '10px 14px', textAlign: 'right' }}>Due</th>}
                      <th style={{ padding: '10px 14px', textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPatients.map((p) => {
                      const due = Number(p.total_due || 0);
                      return (
                        <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '11px 14px', fontWeight: 700, color: '#0f4c5c', whiteSpace: 'nowrap' }}>
                            {p.patient_code}
                          </td>
                          <td style={{ padding: '11px 14px', fontWeight: 600, color: getHealthPlixIdFromTags(p.tags) ? '#1d4ed8' : '#94a3b8', whiteSpace: 'nowrap' }}>
                            {getHealthPlixIdFromTags(p.tags) || '--'}
                          </td>
                          <td style={{ padding: '11px 14px' }}>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>
                              {p.salutation ? `${p.salutation} ` : ''}
                              {p.full_name}
                            </div>
                            {p.guardian_name && (
                              <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                                Guardian: {p.guardian_name}
                              </div>
                            )}
                            {p.latest_appointment && (
                              <div style={{ fontSize: '11px', color: '#0f4c5c', marginTop: '2px', fontWeight: 600 }}>
                                {p.latest_appointment.category_label}
                                {p.latest_appointment.doctor_name ? ` • ${p.latest_appointment.doctor_name}` : ''}
                                {p.latest_appointment.scheduled_date ? ` (${p.latest_appointment.scheduled_date})` : ''}
                              </div>
                            )}
                          </td>
                          <td style={{ padding: '11px 14px', color: '#334155', whiteSpace: 'nowrap' }}>
                            {p.age} {p.age_unit || 'Years'} • {p.gender}
                          </td>
                          <td style={{ padding: '11px 14px', color: '#334155', whiteSpace: 'nowrap' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                              <Phone size={13} color="#64748b" />
                              {p.phone}
                            </span>
                          </td>
                          <td style={{ padding: '11px 14px', textAlign: 'right', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap' }}>
                            {formatCurrency(p.total_billed)}
                          </td>
                          <td style={{ padding: '11px 14px', textAlign: 'right', fontWeight: 700, color: '#059669', whiteSpace: 'nowrap' }}>
                            {formatCurrency(p.total_paid)}
                          </td>
                          {canSeeSettledDue && (
                          <td style={{ padding: '11px 14px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <span
                              style={{
                                display: 'inline-block',
                                padding: '2px 8px',
                                borderRadius: '999px',
                                fontSize: '11.5px',
                                fontWeight: 700,
                                background: due > 0 ? '#fef3c7' : '#dcfce7',
                                color: due > 0 ? '#b45309' : '#15803d',
                              }}
                            >
                              {due > 0 ? formatCurrency(due) : 'Settled'}
                            </span>
                          </td>
                          )}
                          <td style={{ padding: '11px 14px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                              <button
                                type="button"
                                onClick={() => openBillingModal(p, 'add')}
                                style={{
                                  height: '32px',
                                  padding: '0 10px',
                                  borderRadius: '8px',
                                  border: 'none',
                                  background: '#059669',
                                  color: '#ffffff',
                                  fontSize: '12px',
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  cursor: 'pointer',
                                }}
                              >
                                <Plus size={13} />
                                Add Bill
                              </button>
                              <button
                                type="button"
                                onClick={() => setRxPatient(p)}
                                title="View prescriptions added by doctors"
                                style={{
                                  height: '32px',
                                  padding: '0 10px',
                                  borderRadius: '8px',
                                  border: '1px solid #ddd6fe',
                                  background: '#f5f3ff',
                                  color: '#6d28d9',
                                  fontSize: '12px',
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  cursor: 'pointer',
                                }}
                              >
                                <Pill size={13} />
                                View Rx
                              </button>
                              {canSeeViewBills && (
                              <button
                                type="button"
                                onClick={() => openBillingModal(p, 'view')}
                                style={{
                                  height: '32px',
                                  padding: '0 10px',
                                  borderRadius: '8px',
                                  border: 'none',
                                  background: '#1f2d52',
                                  color: '#ffffff',
                                  fontSize: '12px',
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  cursor: 'pointer',
                                }}
                              >
                                <Receipt size={13} />
                                View Bills
                              </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setEditingPatient(p)}
                                title="Edit patient"
                                aria-label="Edit patient"
                                style={{
                                  height: '32px',
                                  width: '32px',
                                  borderRadius: '8px',
                                  border: '1px solid #cbd5e1',
                                  background: '#ffffff',
                                  color: '#1e293b',
                                  display: 'grid',
                                  placeItems: 'center',
                                  cursor: 'pointer',
                                }}
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingPatient(p)}
                                title="Delete patient"
                                aria-label="Delete patient"
                                style={{
                                  height: '32px',
                                  width: '32px',
                                  borderRadius: '8px',
                                  border: '1px solid #fecaca',
                                  background: '#fef2f2',
                                  color: '#dc2626',
                                  display: 'grid',
                                  placeItems: 'center',
                                  cursor: 'pointer',
                                }}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="rx-cards-mobile" style={{ display: 'none', padding: '10px', gap: '10px' }}>
                {filteredPatients.map((p) => {
                  const due = Number(p.total_due || 0);
                  return (
                    <div
                      key={p.id}
                      style={{
                        border: '1px solid #e2e8f0',
                        borderRadius: '12px',
                        padding: '12px',
                        background: '#ffffff',
                        display: 'grid',
                        gap: '8px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', wordBreak: 'break-word' }}>
                            <span style={{ color: '#0f4c5c', marginRight: '6px' }}>[{p.patient_code}]</span>
                            {getHealthPlixIdFromTags(p.tags) && (
                              <span style={{ color: '#1d4ed8', fontSize: '12px', fontWeight: 700, marginRight: '6px' }}>
                                [HP: {getHealthPlixIdFromTags(p.tags)}]
                              </span>
                            )}
                            {p.salutation ? `${p.salutation} ` : ''}
                            {p.full_name}
                          </div>
                          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                            {p.age} {p.age_unit || 'Years'} • {p.gender} • {p.phone}
                          </div>
                        </div>
                        {canSeeSettledDue && (
                        <span
                          style={{
                            padding: '2px 8px',
                            borderRadius: '999px',
                            fontSize: '11px',
                            fontWeight: 700,
                            background: due > 0 ? '#fef3c7' : '#dcfce7',
                            color: due > 0 ? '#b45309' : '#15803d',
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                          }}
                        >
                          {due > 0 ? `Due ${formatCurrency(due)}` : 'Settled'}
                        </span>
                        )}
                      </div>

                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: canSeeSettledDue ? 'repeat(3, 1fr)' : 'repeat(2, 1fr)',
                          gap: '6px',
                          background: '#f8fafc',
                          padding: '7px 8px',
                          borderRadius: '8px',
                          fontSize: '11.5px',
                        }}
                      >
                        <div>
                          <div style={{ color: '#64748b', fontSize: '10.5px' }}>Billed</div>
                          <div style={{ fontWeight: 700, color: '#0f172a' }}>{formatCurrency(p.total_billed)}</div>
                        </div>
                        <div>
                          <div style={{ color: '#64748b', fontSize: '10.5px' }}>Paid</div>
                          <div style={{ fontWeight: 700, color: '#059669' }}>{formatCurrency(p.total_paid)}</div>
                        </div>
                        {canSeeSettledDue && (
                        <div>
                          <div style={{ color: '#64748b', fontSize: '10.5px' }}>Due</div>
                          <div style={{ fontWeight: 700, color: due > 0 ? '#b45309' : '#15803d' }}>
                            {formatCurrency(due)}
                          </div>
                        </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => openBillingModal(p, 'add')}
                          style={{
                            flex: 1,
                            height: '36px',
                            borderRadius: '9px',
                            border: 'none',
                            background: '#059669',
                            color: '#ffffff',
                            fontSize: '12px',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '5px',
                            cursor: 'pointer',
                          }}
                        >
                          <Plus size={14} />
                          Add Bill
                        </button>
                        <button
                          type="button"
                          onClick={() => setRxPatient(p)}
                          title="View prescriptions"
                          style={{
                            height: '36px',
                            padding: '0 10px',
                            borderRadius: '9px',
                            border: '1px solid #ddd6fe',
                            background: '#f5f3ff',
                            color: '#6d28d9',
                            fontSize: '12px',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '4px',
                            cursor: 'pointer',
                            flexShrink: 0,
                          }}
                        >
                          <Pill size={14} />
                          Rx
                        </button>
                        {canSeeViewBills && (
                        <button
                          type="button"
                          onClick={() => openBillingModal(p, 'view')}
                          style={{
                            flex: 1,
                            height: '36px',
                            borderRadius: '9px',
                            border: 'none',
                            background: '#1f2d52',
                            color: '#ffffff',
                            fontSize: '12px',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '5px',
                            cursor: 'pointer',
                          }}
                        >
                          <Receipt size={14} />
                          View ({p.bill_count || 0})
                        </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingPatient(p)}
                          title="Edit patient"
                          style={{
                            height: '36px',
                            width: '36px',
                            borderRadius: '9px',
                            border: '1px solid #cbd5e1',
                            background: '#ffffff',
                            color: '#1e293b',
                            display: 'grid',
                            placeItems: 'center',
                            cursor: 'pointer',
                            flexShrink: 0,
                          }}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingPatient(p)}
                          title="Delete patient"
                          style={{
                            height: '36px',
                            width: '36px',
                            borderRadius: '9px',
                            border: '1px solid #fecaca',
                            background: '#fef2f2',
                            color: '#dc2626',
                            display: 'grid',
                            placeItems: 'center',
                            cursor: 'pointer',
                            flexShrink: 0,
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </main>

      {/* Toast Notification */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: '18px',
            right: '18px',
            background: '#0f172a',
            color: '#ffffff',
            padding: '10px 16px',
            borderRadius: '10px',
            fontSize: '12.5px',
            fontWeight: 600,
            boxShadow: '0 12px 30px rgba(15, 23, 42, 0.25)',
            zIndex: 90,
          }}
        >
          {toast}
        </div>
      )}

      {/* New / Edit Patient Entry Modal */}
      {(showNewPatientModal || editingPatient) && (
        <ReceptionNewPatientModal
          clinic={clinic}
          doctors={availableDoctors}
          existingPatients={patients}
          initialPatient={editingPatient}
          onOpenExistingBilling={(p) => {
            setShowNewPatientModal(false);
            setEditingPatient(null);
            openBillingModal(p, canSeeViewBills ? 'view' : 'add');
          }}
          onOpenExistingBook={(p) => {
            setShowNewPatientModal(false);
            setEditingPatient(null);
            setBookingPatient(p);
          }}
          onClose={() => {
            setShowNewPatientModal(false);
            setEditingPatient(null);
          }}
          onCreated={handlePatientCreated}
          onUpdated={handlePatientUpdated}
        />
      )}

      {/* Delete Patient Confirmation Modal */}
      {deletingPatient && (
        <div
          onClick={() => !deletingBusy && setDeletingPatient(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.56)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '14px',
            zIndex: 85,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '400px',
              background: '#ffffff',
              borderRadius: '14px',
              padding: '18px',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.3)',
              display: 'grid',
              gap: '12px',
            }}
          >
            <div style={{ fontSize: '15.5px', fontWeight: 800, color: '#0f172a' }}>Delete Patient?</div>
            <div style={{ fontSize: '13px', color: '#475569', lineHeight: 1.5 }}>
              Are you sure you want to delete{' '}
              <strong>
                {deletingPatient.salutation ? `${deletingPatient.salutation} ` : ''}
                {deletingPatient.full_name}
              </strong>{' '}
              ({deletingPatient.patient_code})? This will also remove their bills and cannot be undone.
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
              <button
                type="button"
                disabled={deletingBusy}
                onClick={() => setDeletingPatient(null)}
                style={{
                  height: '34px',
                  padding: '0 14px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingBusy}
                onClick={handleConfirmDelete}
                style={{
                  height: '34px',
                  padding: '0 14px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#dc2626',
                  color: '#ffffff',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: deletingBusy ? 'wait' : 'pointer',
                }}
              >
                {deletingBusy ? 'Deleting...' : 'Delete Patient'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Patient Bills Modal */}
      {billingPatient && (
        <PatientBillsModal
          patient={billingPatient}
          initialMode={billingMode}
          clinic={clinic}
          showSummary={canSeeKpi}
          showViewBills={canSeeViewBills}
          onClose={() => setBillingPatient(null)}
          onUpdated={handleBillUpdated}
          onToast={showToast}
        />
      )}

      {/* Patient Doctor Prescriptions Viewer Modal */}
      {rxPatient && (
        <PatientPrescriptionsModal
          patient={rxPatient}
          clinic={clinic}
          refreshKey={rxRefreshKey}
          onClose={() => setRxPatient(null)}
        />
      )}

      {/* Create Prescription Modal */}
      {showCreateRxModal && (
        <ReceptionCreatePrescriptionModal
          clinic={clinic}
          patients={patients}
          doctors={availableDoctors}
          onClose={() => setShowCreateRxModal(false)}
          onSaved={(savedEntry) => {
            setRxRefreshKey((k) => k + 1);
            setShowCreateRxModal(false);
            showToast(`Prescription saved for ${savedEntry.patient_name}.`);
          }}
        />
      )}

      {/* Quick Walk-in / Book Slot Modal */}
      {bookingPatient && (
        <BookSlotModal
          patient={bookingPatient}
          clinic={clinic}
          doctors={availableDoctors}
          onClose={() => setBookingPatient(null)}
          onBooked={(msg) => {
            setBookingPatient(null);
            showToast(msg);
            loadPatients(true);
          }}
        />
      )}

      {/* Reschedule / Edit Meeting Link Modal */}
      {reschedulingAppt && (
        <RescheduleAppointmentModal
          appointment={reschedulingAppt}
          onClose={() => setReschedulingAppt(null)}
          onSaved={(msg) => {
            setReschedulingAppt(null);
            showToast(msg);
            loadPatients(true);
          }}
        />
      )}
    </div>
  );
}

function KpiCard({ label, value, sub, icon, iconBg, accent }) {
  return (
    <div
      style={{
        background: '#ffffff',
        borderRadius: '12px',
        border: '1px solid #e2e8f0',
        padding: '12px 14px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '10px',
        boxShadow: '0 4px 12px rgba(15, 23, 42, 0.03)',
      }}
    >
      <div>
        <div style={{ fontSize: '11.5px', fontWeight: 600, color: '#64748b' }}>{label}</div>
        <div style={{ fontSize: '20px', fontWeight: 800, color: accent || '#0f172a', marginTop: '2px' }}>
          {value}
        </div>
        <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '1px' }}>{sub}</div>
      </div>
      <div
        style={{
          width: '38px',
          height: '38px',
          borderRadius: '10px',
          background: iconBg,
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
    </div>
  );
}

function ReceptionNewPatientModal({
  clinic,
  doctors = [],
  existingPatients = [],
  initialPatient,
  onOpenExistingBilling,
  onOpenExistingBook,
  onClose,
  onCreated,
  onUpdated,
}) {
  const isEdit = Boolean(initialPatient);
  const [salutation, setSalutation] = useState(initialPatient?.salutation || 'Mr.');
  const [fullName, setFullName] = useState(initialPatient?.full_name || '');
  const [phone, setPhone] = useState(initialPatient?.phone || '');
  const [gender, setGender] = useState(initialPatient?.gender || 'Male');
  const [dob, setDob] = useState(initialPatient?.date_of_birth || '');
  const [age, setAge] = useState(
    initialPatient?.age !== undefined && initialPatient?.age !== null ? String(initialPatient.age) : ''
  );
  const [ageUnit, setAgeUnit] = useState(initialPatient?.age_unit || 'Years');
  const [guardianName, setGuardianName] = useState(initialPatient?.guardian_name || '');
  const [city, setCity] = useState(initialPatient?.city || clinic?.city || '');
  const [address, setAddress] = useState(initialPatient?.address || '');
  const [pinCode, setPinCode] = useState(initialPatient?.pin_code || '');
  const [email, setEmail] = useState(initialPatient?.email || '');
  const [healthPlixId, setHealthPlixId] = useState(() => getHealthPlixIdFromTags(initialPatient?.tags));
  const [referredDoctor, setReferredDoctor] = useState(() => getReferredDocFromTags(initialPatient?.tags));
  const matchedInitialDoc = initialPatient?.latest_appointment?.doctor_name
    ? doctors.find((d) => d.full_name === initialPatient.latest_appointment.doctor_name)
    : null;
  const defaultPrashantDoc = doctors.find((d) => /prashant/i.test(String(d.full_name || '')));
  const [doctorId, setDoctorId] = useState(() => {
    if (matchedInitialDoc) return String(matchedInitialDoc.id);
    return defaultPrashantDoc ? String(defaultPrashantDoc.id) : '';
  });
  useEffect(() => {
    if (!doctorId && !isEdit && defaultPrashantDoc?.id) {
      setDoctorId(String(defaultPrashantDoc.id));
    }
  }, [defaultPrashantDoc?.id, doctorId, isEdit]);
  const [visitCategory] = useState(
    initialPatient?.latest_appointment?.category || 'appointment'
  );
  const [dpdpConsent, setDpdpConsent] = useState(initialPatient?.dpdp_consent_given ?? true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [rxSuggestions] = useState(() => getClinicalSuggestions());

  const handleDobChange = (nextDob) => {
    setDob(nextDob);
    if (!nextDob) return;
    const [y, m, d] = nextDob.split('-').map(Number);
    if (!y || !m || !d) return;
    const birth = new Date(y, m - 1, d);
    const today = new Date();
    if (birth > today) return;
    let years = today.getFullYear() - birth.getFullYear();
    const mDiff = today.getMonth() - birth.getMonth();
    if (mDiff < 0 || (mDiff === 0 && today.getDate() < birth.getDate())) years -= 1;
    if (years >= 1) {
      setAge(String(years));
      setAgeUnit('Years');
      return;
    }
    let months = (today.getFullYear() - birth.getFullYear()) * 12 + (today.getMonth() - birth.getMonth());
    if (today.getDate() < birth.getDate()) months -= 1;
    if (months >= 1) {
      setAge(String(months));
      setAgeUnit('Months');
      return;
    }
    const days = Math.max(0, Math.floor((today - birth) / (1000 * 60 * 60 * 24)));
    setAge(String(days));
    setAgeUnit('Days');
  };

  const handleSubmit = async (openBillsAfter) => {
    if (!fullName.trim()) {
      setError('Please enter patient full name.');
      return;
    }
    if (!phone.trim()) {
      setError('Please enter phone number.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        clinic_id: clinic.id,
        salutation,
        full_name: fullName.trim(),
        phone: phone.trim(),
        gender,
        date_of_birth: dob || null,
        age: age === '' ? 0 : Number(age),
        age_unit: ageUnit,
        guardian_name: guardianName.trim(),
        city: city.trim(),
        address: address.trim(),
        pin_code: pinCode.trim(),
        email: email.trim(),
        dpdp_consent_given: dpdpConsent,
        ...(doctorId && !isEdit ? { doctor_id: Number(doctorId), visit_category: visitCategory } : {}),
      };
      if (isEdit) {
        const updatedAccount = await updatePatientDetails(initialPatient.id, payload);
        const prevHp = getHealthPlixIdFromTags(initialPatient?.tags);
        const nextHp = healthPlixId.trim();
        const prevRef = getReferredDocFromTags(initialPatient?.tags);
        const nextRef = referredDoctor.trim();
        if (nextHp !== prevHp || nextRef !== prevRef) {
          let nextTags = withHealthPlixIdTag(updatedAccount?.patient?.tags || initialPatient?.tags, nextHp);
          nextTags = withReferredDocTag(nextTags, nextRef);
          await updatePatientTags(initialPatient.id, nextTags);
          if (updatedAccount?.patient) {
            updatedAccount.patient = { ...updatedAccount.patient, tags: nextTags };
          }
        }
        if (doctorId) {
          const pickedId = Number(doctorId);
          const existingAppt = initialPatient?.latest_appointment;
          const prevDocId = matchedInitialDoc?.id ? Number(matchedInitialDoc.id) : null;
          if (existingAppt?.id && pickedId !== prevDocId) {
            await updateAppointmentStatus(existingAppt.id, { doctor_id: pickedId });
          } else if (!existingAppt?.id) {
            const now = new Date();
            const yyyy = now.getFullYear();
            const mm = String(now.getMonth() + 1).padStart(2, '0');
            const dd = String(now.getDate()).padStart(2, '0');
            const hh = String(now.getHours()).padStart(2, '0');
            const min = String(now.getMinutes()).padStart(2, '0');
            const createdAppt = await createAppointment({
              clinic_id: clinic.id,
              patient_id: initialPatient.id,
              full_name: fullName.trim(),
              phone: phone.trim(),
              gender,
              age: age === '' ? 0 : Number(age),
              age_unit: ageUnit,
              category: visitCategory,
              scheduled_date: `${yyyy}-${mm}-${dd}`,
              scheduled_time: `${hh}:${min}`,
              purpose:
                visitCategory === 'tele_consult'
                  ? 'Online Tele Consultation'
                  : visitCategory === 'consult'
                  ? 'Consultation'
                  : 'Appointment',
            });
            const apptId = createdAppt?.appointment?.id || createdAppt?.id;
            if (apptId) {
              await updateAppointmentStatus(apptId, { doctor_id: pickedId });
            }
          }
        }
        onUpdated(updatedAccount);
      } else {
        const created = await createPatient(payload);
        const createdPatient = created?.patient || created;
        const cleanHp = healthPlixId.trim();
        const cleanRef = referredDoctor.trim();
        if ((cleanHp || cleanRef) && createdPatient?.id) {
          let nextTags = withHealthPlixIdTag(createdPatient?.tags, cleanHp);
          nextTags = withReferredDocTag(nextTags, cleanRef);
          await updatePatientTags(createdPatient.id, nextTags);
          if (created?.patient) {
            created.patient = { ...created.patient, tags: nextTags };
          } else {
            created.tags = nextTags;
          }
        }
        onCreated(created, openBillsAfter);
      }
    } catch (err) {
      setError(err?.response?.data?.detail || (isEdit ? 'Failed to update patient.' : 'Failed to register patient.'));
    } finally {
      setSubmitting(false);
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
        zIndex: 75,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          minWidth: 0,
          maxWidth: '760px',
          maxHeight: '100%',
          background: '#ffffff',
          borderRadius: '14px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxSizing: 'border-box',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.3)',
        }}
      >
        <div
          style={{
            padding: '14px 18px',
            background: 'linear-gradient(90deg, #1f2d52, #0f4c5c)',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexShrink: 0,
          }}
        >
          <div>
            <div style={{ fontSize: '15.5px', fontWeight: 800 }}>
              {isEdit ? `Edit Patient (${initialPatient.patient_code})` : 'New Patient Entry'}
            </div>
            <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.78)' }}>
              {isEdit ? `Update details at ${clinic?.name}` : `Register patient at ${clinic?.name}`}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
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

        <div style={{ padding: '16px 18px', overflowY: 'auto', display: 'grid', gap: '12px' }}>
          {error && (
            <div style={{ padding: '9px 12px', borderRadius: '8px', background: '#fef2f2', color: '#b91c1c', fontSize: '12.5px', fontWeight: 600 }}>
              {error}
            </div>
          )}

          <div
            className="sa-inline-form-grid"
            style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}
          >
            <div>
              <label style={labelStyle}>Salutation &amp; Full Name *</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <select
                  value={salutation}
                  onChange={(e) => setSalutation(e.target.value)}
                  style={{ ...inputStyle, width: '88px', flexShrink: 0 }}
                >
                  <option value="Mr.">Mr.</option>
                  <option value="Mrs.">Mrs.</option>
                  <option value="Ms.">Ms.</option>
                  <option value="Master">Master</option>
                  <option value="Miss">Miss</option>
                  <option value="Baby">Baby</option>
                </select>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter patient full name"
                  style={{ ...inputStyle, flex: 1, minWidth: 0 }}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>Phone Number *</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile number"
                style={inputStyle}
              />
              {!isEdit && (() => {
                const digits = phone.replace(/\D/g, '');
                if (digits.length < 7) return null;
                const dup = existingPatients.find((ep) =>
                  String(ep.phone || '').replace(/\D/g, '').endsWith(digits.slice(-10))
                );
                if (!dup) return null;
                return (
                  <div style={{ marginTop: '6px', padding: '7px 9px', borderRadius: '8px', background: '#fffbeb', border: '1px solid #fde68a', fontSize: '11.5px', color: '#92400e', display: 'grid', gap: '5px' }}>
                    <div>
                      Duplicate phone found: <strong>{dup.full_name}</strong> ({dup.patient_code})
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {onOpenExistingBilling && (
                        <button type="button" onClick={() => onOpenExistingBilling(dup)} style={{ border: '1px solid #f59e0b', background: '#ffffff', color: '#b45309', borderRadius: '6px', padding: '2px 8px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>
                          Open Billing
                        </button>
                      )}
                      {onOpenExistingBook && (
                        <button type="button" onClick={() => onOpenExistingBook(dup)} style={{ border: 'none', background: '#059669', color: '#ffffff', borderRadius: '6px', padding: '2px 8px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>
                          Book Slot
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>

            <div>
              <label style={labelStyle}>Gender</label>
              <select value={gender} onChange={(e) => setGender(e.target.value)} style={inputStyle}>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label style={labelStyle}>Date of Birth</label>
              <input
                type="date"
                value={dob}
                onChange={(e) => handleDobChange(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Age</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="number"
                  min="0"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="Age"
                  style={{ ...inputStyle, flex: 1, minWidth: 0 }}
                />
                <select
                  value={ageUnit}
                  onChange={(e) => setAgeUnit(e.target.value)}
                  style={{ ...inputStyle, width: '100px', flexShrink: 0 }}
                >
                  <option value="Years">Years</option>
                  <option value="Months">Months</option>
                  <option value="Days">Days</option>
                </select>
              </div>
            </div>

            <div>
              <label style={labelStyle}>HealthPlix ID (Optional)</label>
              <input
                value={healthPlixId}
                onChange={(e) => setHealthPlixId(e.target.value)}
                placeholder="e.g. 40434"
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Parent / Guardian Name</label>
              <input
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                placeholder="Optional guardian name"
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>City</label>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Pin Code</label>
              <input
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value)}
                placeholder="Pin code"
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Address</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street / Locality"
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Email (Optional)</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="patient@example.com"
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>
                {isEdit ? 'Assign / Change Doctor' : 'Assign to Available Doctor'}
              </label>
              <select
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                style={inputStyle}
              >
                <option value="">
                  {isEdit ? '-- Keep / No Doctor Assigned --' : '-- Register Only (No Doctor Assigned) --'}
                </option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.full_name} {d.department ? `(${d.department})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={labelStyle}>Referred Doctor</label>
              <input
                value={referredDoctor}
                onChange={(e) => setReferredDoctor(e.target.value)}
                list="rx-sug-referrals"
                placeholder="e.g. Dr. Krishna Mohan"
                style={inputStyle}
              />
              <datalist id="rx-sug-referrals">
                {(rxSuggestions.referrals || []).map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#475569', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={dpdpConsent}
              onChange={(e) => setDpdpConsent(e.target.checked)}
            />
            Patient / Guardian consent recorded as per DPDP Act 2023
          </label>
        </div>

        <div
          style={{
            padding: '12px 18px',
            borderTop: '1px solid #e2e8f0',
            background: '#f8fafc',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              height: '36px',
              padding: '0 14px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#334155',
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit(false)}
            style={{
              height: '36px',
              padding: '0 14px',
              borderRadius: '8px',
              border: 'none',
              background: '#1f2d52',
              color: '#ffffff',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: submitting ? 'wait' : 'pointer',
            }}
          >
            {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Save Patient'}
          </button>
          {!isEdit && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit(true)}
              style={{
                height: '36px',
                padding: '0 14px',
                borderRadius: '8px',
                border: 'none',
                background: '#10b981',
                color: '#ffffff',
                fontSize: '12.5px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                cursor: submitting ? 'wait' : 'pointer',
              }}
            >
              <Receipt size={14} />
              Save &amp; Add Bill
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function PatientBillsModal({ patient, initialMode = 'add', clinic, showSummary = false, showViewBills = false, onClose, onUpdated, onToast }) {
  const [modalMode, setModalMode] = useState(showViewBills ? initialMode : 'add');
  const [account, setAccount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [payingBillId, setPayingBillId] = useState(null);
  const [confirmDeleteBillId, setConfirmDeleteBillId] = useState(null);
  const [deletingBillId, setDeletingBillId] = useState(null);
  const [sessionBillIds, setSessionBillIds] = useState([]);
  const [editingBill, setEditingBill] = useState(null);
  const [showCombinedPreview, setShowCombinedPreview] = useState(false);
  const [error, setError] = useState('');
  const [rxSuggestions] = useState(() => getClinicalSuggestions());

  const quickServicesKey = `uh_clinic_services_v3_${clinic?.id || 'default'}`;
  const loadQuickServices = () => {
    try {
      const raw = localStorage.getItem(quickServicesKey);
      if (!raw) {
        localStorage.setItem(quickServicesKey, JSON.stringify(OFFICIAL_CLINIC_SERVICES));
        return [...OFFICIAL_CLINIC_SERVICES];
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : [...OFFICIAL_CLINIC_SERVICES];
    } catch {
      return [...OFFICIAL_CLINIC_SERVICES];
    }
  };
  const [savedQuickServices, setSavedQuickServices] = useState(() => loadQuickServices());
  const [addingQuickService, setAddingQuickService] = useState(false);
  const [editingQuickServiceName, setEditingQuickServiceName] = useState('');
  const [newQuickName, setNewQuickName] = useState('');
  const [newQuickPrice, setNewQuickPrice] = useState('');

  const [serviceName, setServiceName] = useState(() => {
    const list = loadQuickServices();
    return list[0]?.name || '__custom__';
  });
  const [customService, setCustomService] = useState('');
  const [unitPrice, setUnitPrice] = useState(() => {
    const list = loadQuickServices();
    return list[0]?.price !== undefined ? String(list[0].price) : '';
  });
  const [discount, setDiscount] = useState(() => String(getFollowupDiscountFromTags(patient?.tags)));
  const [savedFollowupDiscount, setSavedFollowupDiscount] = useState(() => getFollowupDiscountFromTags(patient?.tags));
  const [applyOngoingFollowup, setApplyOngoingFollowup] = useState(() => getFollowupDiscountFromTags(patient?.tags) > 0);
  const [paidAmount, setPaidAmount] = useState(() => {
    const list = loadQuickServices();
    const basePrice = Number(list[0]?.price || 0);
    return basePrice > 0
      ? String(Math.max(0, basePrice - getFollowupDiscountFromTags(patient?.tags)))
      : '';
  });
  const readRecPrefs = () => {
    try {
      const raw = localStorage.getItem('uh_reception_prefs_v1');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  };
  const saveRecPref = (patch) => {
    try {
      localStorage.setItem('uh_reception_prefs_v1', JSON.stringify({ ...readRecPrefs(), ...patch }));
    } catch {
      // ignore
    }
  };
  const [paymentMode, setPaymentMode] = useState(() => readRecPrefs().paymentMode || 'Cash');
  const [notes, setNotes] = useState('');

  const hiddenServicesKey = `uh_hidden_services_v3_${clinic?.id || 'default'}`;
  const loadHiddenServices = () => {
    try {
      const raw = localStorage.getItem(hiddenServicesKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map((x) => String(x || '').trim().toLowerCase()) : [];
    } catch {
      return [];
    }
  };

  const persistQuickServices = (next) => {
    setSavedQuickServices(next);
    try {
      localStorage.setItem(quickServicesKey, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const upsertQuickService = (name, price, unhide = true) => {
    const cleanName = String(name || '').trim();
    const cleanPrice = Math.max(0, Number(price || 0));
    if (!cleanName) return savedQuickServices;
    if (unhide) {
      try {
        const nextHidden = loadHiddenServices().filter((h) => h !== cleanName.toLowerCase());
        localStorage.setItem(hiddenServicesKey, JSON.stringify(nextHidden));
      } catch {
        // ignore
      }
    }
    const currentList = loadQuickServices();
    const baseList = currentList.length >= savedQuickServices.length ? currentList : savedQuickServices;
    const filtered = baseList.filter(
      (s) => String(s.name || '').trim().toLowerCase() !== cleanName.toLowerCase()
    );
    const existingObj = baseList.find(
      (s) => String(s.name || '').trim().toLowerCase() === cleanName.toLowerCase()
    );
    const nextOut = [
      { name: cleanName, price: cleanPrice, owner: existingObj?.owner || '' },
      ...filtered,
    ].slice(0, 120);
    setSavedQuickServices(nextOut);
    try {
      localStorage.setItem(quickServicesKey, JSON.stringify(nextOut));
    } catch {
      // ignore
    }
    return nextOut;
  };

  const mergeServicesFromBills = () => {
    // Keep the clean official v2 catalog; do not re-import old/removed service typos from past bills.
  };

  const removeQuickService = (name) => {
    const target = String(name || '').trim().toLowerCase();
    try {
      const nextHidden = Array.from(new Set([...loadHiddenServices(), target]));
      localStorage.setItem(hiddenServicesKey, JSON.stringify(nextHidden));
    } catch {
      // ignore
    }
    const next = savedQuickServices.filter(
      (s) => String(s.name || '').trim().toLowerCase() !== target
    );
    persistQuickServices(next);
    if (String(serviceName || '').trim().toLowerCase() === target) {
      const fallback = next[0];
      setServiceName(fallback?.name || '__custom__');
      setCustomService('');
      setUnitPrice(fallback?.price !== undefined ? String(fallback.price) : '');
      setPaidAmount(fallback?.price !== undefined ? String(fallback.price) : '');
    }
  };

  const selectQuickService = (item) => {
    const keepDisc = savedFollowupDiscount > 0 ? savedFollowupDiscount : Number(discount || 0);
    setServiceName(item.name);
    setCustomService('');
    setUnitPrice(String(item.price));
    setDiscount(String(savedFollowupDiscount > 0 ? savedFollowupDiscount : 0));
    setPaidAmount(String(Math.max(0, Number(item.price || 0) - (savedFollowupDiscount > 0 ? keepDisc : 0))));
  };

  const startEditQuickService = (name) => {
    const item = savedQuickServices.find((s) => s.name === name);
    if (!item) return;
    setEditingQuickServiceName(item.name);
    setNewQuickName(item.name);
    setNewQuickPrice(String(item.price ?? ''));
    setAddingQuickService(true);
  };

  const handleSaveQuickService = () => {
    const cleanName = newQuickName.trim();
    const cleanPrice = Math.max(0, Number(newQuickPrice || 0));
    if (!cleanName) return;
    const oldName = editingQuickServiceName;
    if (oldName && oldName.toLowerCase() !== cleanName.toLowerCase()) {
      removeQuickService(oldName);
    }
    upsertQuickService(cleanName, cleanPrice, true);
    selectQuickService({ name: cleanName, price: cleanPrice });
    setEditingQuickServiceName('');
    setNewQuickName('');
    setNewQuickPrice('');
    setAddingQuickService(false);
    onToast(
      oldName
        ? `Updated "${cleanName}" (₹${cleanPrice}).`
        : `Saved "${cleanName}" (₹${cleanPrice}) for future bills.`
    );
  };

  const loadAccount = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchPatientAccount(patient.id);
      setAccount(data);
      mergeServicesFromBills(data?.bills || []);
      const disc = getFollowupDiscountFromTags(data?.patient?.tags || patient?.tags);
      setSavedFollowupDiscount(disc);
      if (disc > 0) {
        setDiscount(String(disc));
        setApplyOngoingFollowup(true);
        const curPrice = savedQuickServices.find((s) => s.name === serviceName)?.price ?? Number(unitPrice || 0);
        setPaidAmount(curPrice > 0 ? String(Math.max(0, curPrice - disc)) : '');
      }
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load patient bills.');
    } finally {
      setLoading(false);
    }
  }, [patient.id]);

  useEffect(() => {
    setModalMode(initialMode);
    setSessionBillIds([]);
    setEditingBill(null);
  }, [initialMode, patient.id]);

  useEffect(() => {
    loadAccount();
  }, [loadAccount]);

  const handlePresetChange = (val) => {
    setServiceName(val);
    const preset = savedQuickServices.find((s) => s.name === val);
    if (preset) {
      const keepDisc = savedFollowupDiscount > 0 ? savedFollowupDiscount : Number(discount || 0);
      setUnitPrice(String(preset.price));
      setDiscount(String(savedFollowupDiscount > 0 ? savedFollowupDiscount : 0));
      setPaidAmount(String(Math.max(0, preset.price - (savedFollowupDiscount > 0 ? keepDisc : 0))));
    } else if (val === '__custom__') {
      setCustomService('');
      setUnitPrice('');
      setPaidAmount('');
    }
  };

  const handleDiscountChange = (val) => {
    setDiscount(val);
    const dNum = Math.max(0, Number(val || 0));
    const uNum = Math.max(0, Number(unitPrice || 0));
    setPaidAmount(String(Math.max(0, uNum - dNum)));
  };

  const handleRemoveFollowupDiscount = async () => {
    try {
      const curTags = account?.patient?.tags || patient?.tags || [];
      const nextTags = withFollowupDiscountTag(curTags, 0);
      await updatePatientTags(patient.id, nextTags);
      setSavedFollowupDiscount(0);
      setApplyOngoingFollowup(false);
      setDiscount('0');
      setPaidAmount(String(Math.max(0, Number(unitPrice || 0))));
      setAccount((prev) => (prev?.patient ? { ...prev, patient: { ...prev.patient, tags: nextTags } } : prev));
      onToast(`Removed ongoing follow-up discount for ${patient.full_name}.`);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to remove follow-up discount.');
    }
  };

  const netCalc = Math.max(0, Number(unitPrice || 0) - Number(discount || 0));
  const dueCalc = Math.max(0, netCalc - Number(paidAmount || 0));

  const handleAddBill = async (e, postAction = null) => {
    e?.preventDefault?.();
    const finalService = serviceName === '__custom__' ? customService.trim() : serviceName.trim();
    if (!finalService) {
      setError('Please enter a service name.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const discAmt = Math.max(0, Number(discount || 0));
      const modeTag = paymentMode ? `Mode: ${paymentMode}` : '';
      const followupTag = applyOngoingFollowup && discAmt > 0 ? `Follow-up Discount: ₹${discAmt}` : '';
      const combinedNotes = [modeTag, followupTag, notes.trim()].filter(Boolean).join(' • ');

      // Persist or clear ongoing follow-up discount on patient record for all future bills
      let latestTags = account?.patient?.tags || patient?.tags || [];
      if (applyOngoingFollowup && discAmt > 0) {
        if (discAmt !== savedFollowupDiscount) {
          latestTags = withFollowupDiscountTag(latestTags, discAmt);
          await updatePatientTags(patient.id, latestTags);
          setSavedFollowupDiscount(discAmt);
        }
      } else if (!applyOngoingFollowup && savedFollowupDiscount > 0) {
        latestTags = withFollowupDiscountTag(latestTags, 0);
        await updatePatientTags(patient.id, latestTags);
        setSavedFollowupDiscount(0);
      }

      const prevIds = new Set((account?.bills || []).map((b) => b.id));
      const editingId = editingBill?.id || null;
      if (editingId) {
        await deletePatientBill(patient.id, editingId);
        prevIds.delete(editingId);
      }

      const updated = await addPatientBill(patient.id, {
        service_name: finalService,
        unit_price: Number(unitPrice || 0),
        discount: discAmt,
        paid_amount: Number(paidAmount || 0),
        notes: combinedNotes,
      });
      if (updated?.patient) {
        updated.patient = { ...updated.patient, tags: latestTags };
      }
      setAccount(updated);
      onUpdated(updated);

      const newBill = (updated?.bills || []).find((b) => !prevIds.has(b.id)) || (updated?.bills || [])[0];
      if (newBill?.id) {
        setSessionBillIds((prev) => {
          const withoutOld = editingId ? prev.filter((id) => id !== editingId) : prev;
          return withoutOld.includes(newBill.id) ? withoutOld : [newBill.id, ...withoutOld];
        });
      }
      setEditingBill(null);

      if (postAction === 'print' && newBill) {
        handlePrintReceipt(newBill);
      } else if (postAction === 'whatsapp' && newBill) {
        const due = Math.max(0, Number(newBill.net_amount || 0) - Number(newBill.paid_amount || 0));
        const msg = [
          `Namaste ${patient.full_name},`,
          `Receipt from ${clinic?.name || 'KindleCare'}:`,
          `Service: ${newBill.service_name}`,
          `Invoice: ${newBill.bill_number || '-'} • Date: ${newBill.bill_date || '-'}`,
          `Paid: ${formatCurrency(newBill.paid_amount)} (${paymentMode})`,
          due > 0 ? `Balance Due: ${formatCurrency(due)}` : 'Status: Paid',
        ].join('\n');
        const url = buildWhatsAppUrl(patient.phone, msg);
        if (url) window.open(url, '_blank', 'noopener,noreferrer');
      }

      // Automatically save custom services for future 1-tap reuse (using fresh list)
      let latestServices = savedQuickServices;
      if (finalService) {
        latestServices = upsertQuickService(finalService, Number(unitPrice || 0), true);
      }

      // Reset Add New Bill form cleanly while preserving remembered payment mode & active ongoing follow-up discount
      const nextFollowupDisc = applyOngoingFollowup ? discAmt : 0;
      const firstSaved = latestServices[0];
      setServiceName(firstSaved?.name || '__custom__');
      setCustomService('');
      setUnitPrice(firstSaved?.price !== undefined ? String(firstSaved.price) : '');
      setDiscount(String(nextFollowupDisc));
      setPaidAmount(
        firstSaved?.price !== undefined
          ? String(Math.max(0, Number(firstSaved.price || 0) - nextFollowupDisc))
          : ''
      );
      setNotes('');
      onToast(
        editingId
          ? `Bill updated for ${patient.full_name}.`
          : nextFollowupDisc > 0
          ? `Bill added & ₹${nextFollowupDisc} follow-up discount saved for future visits.`
          : `Bill added for ${patient.full_name}.`
      );
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to add bill.');
    } finally {
      setSaving(false);
    }
  };

  const startEditBill = (bill) => {
    setEditingBill(bill);
    setModalMode('add');
    const matchedSaved = savedQuickServices.find(
      (s) => String(s.name || '').trim().toLowerCase() === String(bill.service_name || '').trim().toLowerCase()
    );
    if (matchedSaved) {
      setServiceName(matchedSaved.name);
      setCustomService('');
    } else {
      setServiceName('__custom__');
      setCustomService(bill.service_name || '');
    }
    setUnitPrice(String(bill.unit_price ?? bill.net_amount ?? ''));
    setDiscount(String(bill.discount || 0));
    setPaidAmount(String(bill.paid_amount ?? bill.net_amount ?? ''));
    const rawNotes = String(bill.notes || '');
    const modeMatch = rawNotes.match(/Mode:\s*([^•]+)/i);
    if (modeMatch && modeMatch[1]) {
      setPaymentMode(modeMatch[1].trim());
    }
    const cleanRemark = rawNotes
      .split('•')
      .map((s) => s.trim())
      .filter((s) => s && !/^Mode:/i.test(s) && !/^Follow-up Discount:/i.test(s))
      .join(' • ');
    setNotes(cleanRemark);
  };

  const cancelEditBill = () => {
    setEditingBill(null);
    const firstSaved = savedQuickServices[0];
    setServiceName(firstSaved?.name || '__custom__');
    setCustomService('');
    setUnitPrice(firstSaved?.price !== undefined ? String(firstSaved.price) : '');
    setDiscount('0');
    setPaidAmount(firstSaved?.price !== undefined ? String(firstSaved.price) : '');
    setNotes('');
  };

  const handleDeleteBill = async (bill) => {
    setDeletingBillId(bill.id);
    setError('');
    try {
      const updated = await deletePatientBill(patient.id, bill.id);
      setAccount(updated);
      onUpdated(updated);
      setSessionBillIds((prev) => prev.filter((id) => id !== bill.id));
      if (editingBill?.id === bill.id) cancelEditBill();
      setConfirmDeleteBillId(null);
      onToast(`Deleted bill ${bill.bill_number} (${bill.service_name}).`);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to delete bill entry.');
    } finally {
      setDeletingBillId(null);
    }
  };

  const handleCollectDue = async (bill) => {
    setPayingBillId(bill.id);
    setError('');
    try {
      const updated = await payPatientBill(patient.id, bill.id);
      setAccount(updated);
      onUpdated(updated);
      onToast(`Bill ${bill.bill_number} marked as PAID.`);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to record payment.');
    } finally {
      setPayingBillId(null);
    }
  };

  const handlePrintReceipt = (bill) => {
    const win = window.open('', '_blank', 'width=640,height=720');
    if (!win) return;
    const due = Math.max(0, Number(bill.net_amount || 0) - Number(bill.paid_amount || 0));
    win.document.write(`
      <html>
        <head>
          <title>Receipt ${bill.bill_number}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 28px; color: #0f172a; }
            .head { border-bottom: 2px solid #0f4c5c; padding-bottom: 12px; margin-bottom: 18px; }
            .title { font-size: 18px; font-weight: 800; color: #1f2d52; }
            .sub { font-size: 12px; color: #475569; margin-top: 3px; }
            table { width: 100%; border-collapse: collapse; margin-top: 16px; }
            th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; font-size: 13px; }
            th { background: #f1f5f9; }
            .right { text-align: right; }
            .foot { margin-top: 28px; font-size: 11.5px; color: #64748b; }
          </style>
        </head>
        <body>
          <div class="head">
            <div class="title">${clinic?.name || 'KindleCare Clinic'}</div>
            <div class="sub">${clinic?.address || ''}</div>
          </div>
          <div><strong>Receipt No:</strong> ${bill.bill_number} &nbsp;|&nbsp; <strong>Date:</strong> ${bill.bill_date}</div>
          <div style="margin-top:6px;"><strong>Patient:</strong> ${patient.full_name} (${patient.patient_code}) &nbsp;|&nbsp; <strong>Phone:</strong> ${patient.phone}</div>
          <table>
            <thead>
              <tr>
                <th>Service</th>
                <th class="right">Unit Price</th>
                <th class="right">Discount</th>
                <th class="right">Net Amount</th>
                <th class="right">Paid</th>
                <th class="right">Due</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>${bill.service_name}</td>
                <td class="right">₹${Number(bill.unit_price || 0).toLocaleString('en-IN')}</td>
                <td class="right">₹${Number(bill.discount || 0).toLocaleString('en-IN')}</td>
                <td class="right">₹${Number(bill.net_amount || 0).toLocaleString('en-IN')}</td>
                <td class="right">₹${Number(bill.paid_amount || 0).toLocaleString('en-IN')}</td>
                <td class="right">₹${due.toLocaleString('en-IN')}</td>
              </tr>
            </tbody>
          </table>
          ${bill.notes ? `<div style="margin-top:12px;font-size:12.5px;"><strong>Notes:</strong> ${bill.notes}</div>` : ''}
          <div class="foot">Generated by KindleCare Reception Desk • Status: <strong>${String(bill.status || '').toUpperCase()}</strong></div>
          <script>window.onload = function() { window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const buildCombinedInvoiceHtml = (autoPrint = false) => {
    const todayStr = new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const fullPatientName = `${patient.salutation ? `${patient.salutation} ` : ''}${patient.full_name || ''}`.trim();
    const totalUnit = bills.reduce((acc, b) => acc + Number(b.unit_price || 0), 0);
    const totalDisc = bills.reduce((acc, b) => acc + Number(b.discount || 0), 0);
    const totalNet = bills.reduce((acc, b) => acc + Number(b.net_amount || 0), 0);
    const totalPaidVal = bills.reduce((acc, b) => acc + Number(b.paid_amount || 0), 0);
    const totalDueVal = Math.max(0, totalNet - totalPaidVal);

    const rowsHtml = bills
      .map((b, idx) => {
        const due = Math.max(0, Number(b.net_amount || 0) - Number(b.paid_amount || 0));
        const st = due <= 0 ? 'PAID' : String(b.status || 'DUE').toUpperCase();
        return `
          <tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td>${b.bill_number || '-'}</td>
            <td>${b.bill_date || '-'}</td>
            <td>
              <div style="font-weight:700;color:#0f172a;">${b.service_name || '-'}</div>
              ${b.notes ? `<div style="font-size:11px;color:#64748b;margin-top:2px;">${b.notes}</div>` : ''}
            </td>
            <td class="right">₹${Number(b.unit_price || 0).toLocaleString('en-IN')}</td>
            <td class="right">₹${Number(b.discount || 0).toLocaleString('en-IN')}</td>
            <td class="right" style="font-weight:700;">₹${Number(b.net_amount || 0).toLocaleString('en-IN')}</td>
            <td class="right" style="color:#047857;font-weight:700;">₹${Number(b.paid_amount || 0).toLocaleString('en-IN')}</td>
            <td class="right" style="color:${due > 0 ? '#b45309' : '#047857'};font-weight:700;">₹${due.toLocaleString('en-IN')}</td>
            <td style="text-align:center;"><span class="badge ${due <= 0 ? 'paid' : 'due'}">${st}</span></td>
          </tr>
        `;
      })
      .join('');

    return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Consolidated Bill - ${fullPatientName} (${patient.patient_code})</title>
    <style>
      body { font-family: Arial, Helvetica, sans-serif; padding: 26px; color: #0f172a; margin: 0; background: #ffffff; }
      .banner { background: linear-gradient(90deg, #1f2d52, #0f4c5c); color: #ffffff; padding: 16px 20px; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
      .clinic-name { font-size: 18px; font-weight: 800; }
      .clinic-sub { font-size: 11.5px; color: rgba(255,255,255,0.82); margin-top: 3px; }
      .doc-label { text-align: right; font-size: 12px; }
      .doc-label strong { display: block; font-size: 14px; color: #6ee7b7; }
      .meta { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 12px; margin: 16px 0; padding: 12px 14px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 12.5px; }
      table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12px; }
      th, td { border: 1px solid #cbd5e1; padding: 8px 9px; text-align: left; vertical-align: top; }
      th { background: #1f2d52; color: #ffffff; font-size: 11px; text-transform: uppercase; letter-spacing: 0.03em; }
      .right { text-align: right; white-space: nowrap; }
      .badge { display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: 10px; font-weight: 700; }
      .badge.paid { background: #dcfce7; color: #15803d; }
      .badge.due { background: #fef3c7; color: #b45309; }
      .totals-row td { background: #f1f5f9; font-weight: 800; font-size: 12.5px; }
      .summary-cards { display: flex; gap: 12px; margin-top: 16px; }
      .s-card { flex: 1; padding: 10px 14px; border-radius: 8px; border: 1px solid #cbd5e1; }
      .s-card .lbl { font-size: 11px; color: #475569; font-weight: 600; }
      .s-card .val { font-size: 17px; font-weight: 800; margin-top: 3px; }
      .footer { margin-top: 28px; display: flex; justify-content: space-between; font-size: 11.5px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px; }
      @media print { body { padding: 12px; } }
    </style>
  </head>
  <body>
    <div class="banner">
      <div>
        <div class="clinic-name">${clinic?.name || 'KindleCare Clinic'}</div>
        <div class="clinic-sub">${clinic?.address || ''}</div>
      </div>
      <div class="doc-label">
        <strong>CONSOLIDATED BILL STATEMENT</strong>
        Date: ${todayStr}
      </div>
    </div>

    <div class="meta">
      <div>
        <div><strong>Patient:</strong> ${fullPatientName}</div>
        <div style="margin-top:4px;"><strong>UHID:</strong> ${patient.patient_code || '-'}</div>
      </div>
      <div>
        <div><strong>Age / Gender:</strong> ${patient.age} ${patient.age_unit || 'Years'} • ${patient.gender || '-'}</div>
        <div style="margin-top:4px;"><strong>Phone:</strong> ${patient.phone || '-'}</div>
      </div>
      <div>
        <div><strong>Total Bills:</strong> ${bills.length}</div>
        <div style="margin-top:4px;"><strong>Overall Status:</strong> ${totalDueVal <= 0 ? 'SETTLED' : 'BALANCE DUE'}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="text-align:center;">#</th>
          <th>Bill No.</th>
          <th>Date</th>
          <th>Service &amp; Mode</th>
          <th class="right">Unit Price</th>
          <th class="right">Discount</th>
          <th class="right">Net</th>
          <th class="right">Paid</th>
          <th class="right">Due</th>
          <th style="text-align:center;">Status</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
        <tr class="totals-row">
          <td colspan="4" class="right">GRAND TOTAL (${bills.length} Bills)</td>
          <td class="right">₹${totalUnit.toLocaleString('en-IN')}</td>
          <td class="right">₹${totalDisc.toLocaleString('en-IN')}</td>
          <td class="right">₹${totalNet.toLocaleString('en-IN')}</td>
          <td class="right" style="color:#047857;">₹${totalPaidVal.toLocaleString('en-IN')}</td>
          <td class="right" style="color:${totalDueVal > 0 ? '#b45309' : '#047857'};">₹${totalDueVal.toLocaleString('en-IN')}</td>
          <td style="text-align:center;">${totalDueVal <= 0 ? 'PAID' : 'DUE'}</td>
        </tr>
      </tbody>
    </table>

    <div class="summary-cards">
      <div class="s-card" style="background:#eff6ff;border-color:#bfdbfe;">
        <div class="lbl">Total Billed</div>
        <div class="val" style="color:#1d4ed8;">₹${totalNet.toLocaleString('en-IN')}</div>
      </div>
      <div class="s-card" style="background:#ecfdf5;border-color:#a7f3d0;">
        <div class="lbl">Total Paid</div>
        <div class="val" style="color:#047857;">₹${totalPaidVal.toLocaleString('en-IN')}</div>
      </div>
      <div class="s-card" style="background:#fffbeb;border-color:#fde68a;">
        <div class="lbl">Pending Due</div>
        <div class="val" style="color:#b45309;">₹${totalDueVal.toLocaleString('en-IN')}</div>
      </div>
    </div>

    <div class="footer">
      <div>Generated by KindleCare Reception Desk</div>
      <div>Authorized Signatory</div>
    </div>
    ${autoPrint ? '<script>window.onload = function() { window.print(); };</script>' : ''}
  </body>
</html>`;
  };

  const handlePrintAllBills = () => {
    if (bills.length === 0) return;
    const win = window.open('', '_blank', 'width=860,height=780');
    if (!win) return;
    win.document.write(buildCombinedInvoiceHtml(true));
    win.document.close();
  };

  const handleDownloadAllBills = () => {
    if (bills.length === 0) return;
    const html = buildCombinedInvoiceHtml(false);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${patient.patient_code || 'Patient'}_All_Bills.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
    onToast(`Downloaded consolidated bill for ${patient.full_name}.`);
  };

  const summary = account?.summary ||
    account?.billing_summary || {
      total_billed: patient.total_billed || 0,
      total_paid: patient.total_paid || 0,
      total_due: patient.total_due || 0,
    };
  const bills = account?.bills || [];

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
        zIndex: 80,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          minWidth: 0,
          maxWidth: '860px',
          maxHeight: '100%',
          background: '#ffffff',
          borderRadius: '14px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxSizing: 'border-box',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.32)',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '13px 16px',
            background: 'linear-gradient(90deg, #1f2d52, #0f4c5c)',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexShrink: 0,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '15.5px', fontWeight: 800 }}>
              {patient.salutation ? `${patient.salutation} ` : ''}
              {patient.full_name}
              <span style={{ marginLeft: '8px', fontSize: '12px', color: '#6ee7b7', fontWeight: 700 }}>
                {patient.patient_code}
              </span>
            </div>
            <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.78)' }}>
              {patient.age} {patient.age_unit || 'Years'} • {patient.gender} • {patient.phone}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => {
                setModalMode('add');
                setEditingQuickServiceName('');
                setNewQuickName('');
                setNewQuickPrice('');
                setAddingQuickService(true);
              }}
              style={{
                height: '32px',
                padding: '0 11px',
                borderRadius: '8px',
                border: '1px solid rgba(110, 231, 183, 0.55)',
                background: 'rgba(16, 185, 129, 0.22)',
                color: '#ecfdf5',
                fontSize: '12px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              <Plus size={14} />
              Add
            </button>
            <button
              type="button"
              onClick={onClose}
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
                flexShrink: 0,
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div style={{ padding: '14px 16px', overflowY: 'auto', display: 'grid', gap: '14px' }}>
          {/* Billing Summary (hidden by default; follows KPI Summary Cards permission) */}
          {showSummary && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
            <div style={{ padding: '10px 12px', borderRadius: '10px', background: '#eff6ff', border: '1px solid #bfdbfe' }}>
              <div style={{ fontSize: '11px', fontWeight: 600, color: '#1d4ed8' }}>Total Billed</div>
              <div style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>
                {formatCurrency(summary.total_billed)}
              </div>
            </div>
            <div style={{ padding: '10px 12px', borderRadius: '10px', background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
              <div style={{ fontSize: '11px', fontWeight: 600, color: '#047857' }}>Paid</div>
              <div style={{ fontSize: '16px', fontWeight: 800, color: '#047857', marginTop: '2px' }}>
                {formatCurrency(summary.total_paid)}
              </div>
            </div>
            <div style={{ padding: '10px 12px', borderRadius: '10px', background: '#fffbeb', border: '1px solid #fde68a' }}>
              <div style={{ fontSize: '11px', fontWeight: 600, color: '#b45309' }}>Pending Due</div>
              <div style={{ fontSize: '16px', fontWeight: 800, color: '#b45309', marginTop: '2px' }}>
                {formatCurrency(summary.total_due)}
              </div>
            </div>
          </div>
          )}

          {error && (
            <div style={{ padding: '9px 12px', borderRadius: '8px', background: '#fef2f2', color: '#b91c1c', fontSize: '12.5px', fontWeight: 600 }}>
              {error}
            </div>
          )}

          {/* Separate Add Bill / View Bills Tabs */}
          {showViewBills && (
          <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px' }}>
            <button
              type="button"
              onClick={() => setModalMode('add')}
              style={{
                flex: 1,
                height: '36px',
                borderRadius: '9px',
                border: modalMode === 'add' ? '1px solid #059669' : '1px solid #cbd5e1',
                background: modalMode === 'add' ? '#059669' : '#ffffff',
                color: modalMode === 'add' ? '#ffffff' : '#334155',
                fontSize: '12.5px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
            >
              <Plus size={14} />
              Add New Bill
            </button>
            <button
              type="button"
              onClick={() => setModalMode('view')}
              style={{
                flex: 1,
                height: '36px',
                borderRadius: '9px',
                border: modalMode === 'view' ? '1px solid #1f2d52' : '1px solid #cbd5e1',
                background: modalMode === 'view' ? '#1f2d52' : '#ffffff',
                color: modalMode === 'view' ? '#ffffff' : '#334155',
                fontSize: '12.5px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
            >
              <Receipt size={14} />
              View Bills ({bills.length})
            </button>
          </div>
          )}

          {/* Add New Bill Form */}
          {modalMode === 'add' && (
          <form
            onSubmit={handleAddBill}
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '12px',
              padding: '14px',
              display: 'grid',
              gap: '10px',
            }}
          >
            <div style={{ fontSize: '13.5px', fontWeight: 800, color: editingBill ? '#1d4ed8' : '#0f172a', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                {editingBill ? <Pencil size={14} color="#1d4ed8" /> : <Plus size={15} color="#059669" />}
                {editingBill ? `Edit Bill (${editingBill.bill_number || editingBill.service_name})` : 'Add New Bill'}
              </span>
              {editingBill && (
                <button
                  type="button"
                  onClick={cancelEditBill}
                  style={{ height: '26px', padding: '0 9px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#475569', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Cancel
                </button>
              )}
            </div>

            {/* Inline Add New Saved Service Row (triggered from + Add near X) */}
            {addingQuickService && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', padding: '8px 10px', borderRadius: '9px', background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
                <input
                  value={newQuickName}
                  onChange={(e) => setNewQuickName(e.target.value)}
                  placeholder="Service name"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveQuickService();
                    }
                  }}
                  style={{ ...inputStyle, height: '32px', flex: '1 1 160px', fontSize: '12px', padding: '0 9px' }}
                />
                <input
                  type="number"
                  min="0"
                  value={newQuickPrice}
                  onChange={(e) => setNewQuickPrice(e.target.value)}
                  placeholder="₹ Price"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveQuickService();
                    }
                  }}
                  style={{ ...inputStyle, height: '32px', width: '92px', fontSize: '12px', padding: '0 9px' }}
                />
                <button
                  type="button"
                  onClick={handleSaveQuickService}
                  style={{ height: '32px', padding: '0 12px', borderRadius: '8px', border: 'none', background: '#059669', color: '#ffffff', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                >
                  {editingQuickServiceName ? 'Update' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddingQuickService(false);
                    setEditingQuickServiceName('');
                    setNewQuickName('');
                    setNewQuickPrice('');
                  }}
                  title="Cancel"
                  style={{ height: '32px', width: '32px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#64748b', display: 'grid', placeItems: 'center', cursor: 'pointer', padding: 0 }}
                >
                  <X size={13} />
                </button>
              </div>
            )}

            <div
              className="sa-inline-form-grid"
              style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}
            >
              <div>
                <label style={labelStyle}>Service *</label>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <select
                    value={serviceName}
                    onChange={(e) => handlePresetChange(e.target.value)}
                    style={{ ...inputStyle, flex: 1, minWidth: 0 }}
                  >
                    {savedQuickServices.map((s) => (
                      <option key={s.name} value={s.name}>
                        {s.name} (₹{s.price})
                      </option>
                    ))}
                    <option value="__custom__">
                      {savedQuickServices.length === 0 ? '+ Add / Enter Service...' : 'Custom Service...'}
                    </option>
                  </select>
                  {serviceName !== '__custom__' && savedQuickServices.some((s) => s.name === serviceName) && (
                    <>
                      <button
                        type="button"
                        title={`Edit "${serviceName}"`}
                        aria-label={`Edit ${serviceName}`}
                        onClick={() => startEditQuickService(serviceName)}
                        style={{
                          height: '36px',
                          width: '36px',
                          borderRadius: '8px',
                          border: '1px solid #bfdbfe',
                          background: '#eff6ff',
                          color: '#1d4ed8',
                          display: 'grid',
                          placeItems: 'center',
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        title={`Delete "${serviceName}" from saved services`}
                        aria-label={`Delete ${serviceName}`}
                        onClick={() => removeQuickService(serviceName)}
                        style={{
                          height: '36px',
                          width: '36px',
                          borderRadius: '8px',
                          border: '1px solid #fecaca',
                          background: '#fef2f2',
                          color: '#dc2626',
                          display: 'grid',
                          placeItems: 'center',
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {serviceName === '__custom__' ? (
                <div>
                  <label style={labelStyle}>Custom Service Name *</label>
                  <input
                    value={customService}
                    onChange={(e) => setCustomService(e.target.value)}
                    placeholder="Enter service / procedure name"
                    style={inputStyle}
                  />
                </div>
              ) : (
                <div>
                  <label style={labelStyle}>Payment Mode &amp; Notes (Optional)</label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <select
                      value={paymentMode}
                      onChange={(e) => {
                        setPaymentMode(e.target.value);
                        saveRecPref({ paymentMode: e.target.value });
                      }}
                      style={{ ...inputStyle, width: '122px', flexShrink: 0 }}
                    >
                      <option value="Cash">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="Card">Card</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Cheque">Cheque</option>
                      <option value="Other">Other</option>
                    </select>
                    <input
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Remarks / Ref No."
                      style={{ ...inputStyle, flex: 1, minWidth: 0 }}
                    />
                  </div>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: serviceName === '__custom__' ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)', gap: '8px', gridColumn: '1 / -1' }}>
                {serviceName === '__custom__' && (
                  <div>
                    <label style={labelStyle}>Amount (₹) *</label>
                    <input
                      type="number"
                      min="0"
                      value={unitPrice}
                      onChange={(e) => {
                        setUnitPrice(e.target.value);
                        setPaidAmount(e.target.value);
                      }}
                      style={inputStyle}
                    />
                  </div>
                )}
                <div>
                  <label style={labelStyle}>Paid Now (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>

              {serviceName === '__custom__' && (
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={labelStyle}>Payment Mode &amp; Notes (Optional)</label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <select
                      value={paymentMode}
                      onChange={(e) => setPaymentMode(e.target.value)}
                      style={{ ...inputStyle, width: '130px', flexShrink: 0 }}
                    >
                      <option value="Cash">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="Card">Card</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Cheque">Cheque</option>
                      <option value="Other">Other</option>
                    </select>
                    <input
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Remarks / Ref No."
                      style={{ ...inputStyle, flex: 1, minWidth: 0 }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', paddingTop: '4px' }}>
              <div style={{ fontSize: '12.5px', color: '#334155', fontWeight: 600 }}>
                Net Payable: <strong style={{ color: '#0f172a' }}>{formatCurrency(netCalc)}</strong>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    height: '36px',
                    padding: '0 14px',
                    borderRadius: '9px',
                    border: 'none',
                    background: '#10b981',
                    color: '#ffffff',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    cursor: saving ? 'wait' : 'pointer',
                  }}
                >
                  <Plus size={14} />
                  {saving ? (editingBill ? 'Saving...' : 'Adding...') : editingBill ? 'Save Changes' : 'Add Bill'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={(e) => handleAddBill(e, 'print')}
                  style={{
                    height: '36px',
                    padding: '0 12px',
                    borderRadius: '9px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#0f172a',
                    fontSize: '12px',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    cursor: saving ? 'wait' : 'pointer',
                  }}
                >
                  <Printer size={13} />
                  Add &amp; Print
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={(e) => handleAddBill(e, 'whatsapp')}
                  style={{
                    height: '36px',
                    padding: '0 12px',
                    borderRadius: '9px',
                    border: 'none',
                    background: '#16a34a',
                    color: '#ffffff',
                    fontSize: '12px',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    cursor: saving ? 'wait' : 'pointer',
                  }}
                >
                  <MessageCircle size={13} />
                  Add &amp; WA
                </button>
              </div>
            </div>
          </form>
          )}

          {/* Added Bills for This Patient (with Print, Edit & Delete) */}
          {modalMode === 'add' && bills.length > 0 && (
            <div style={{ display: 'grid', gap: '7px' }}>
              <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#0f172a' }}>
                Added Bills ({bills.length})
              </div>
              {bills.map((b) => (
                <div
                  key={b.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    flexWrap: 'wrap',
                    padding: '9px 12px',
                    borderRadius: '10px',
                    border: `1px solid ${editingBill?.id === b.id ? '#93c5fd' : '#e2e8f0'}`,
                    background: editingBill?.id === b.id ? '#eff6ff' : '#ffffff',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                      {b.service_name}
                      <span style={{ marginLeft: '6px', fontSize: '11px', fontWeight: 600, color: '#64748b' }}>
                        {b.bill_number || ''} {b.bill_date ? `• ${b.bill_date}` : ''}
                      </span>
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>
                      Amount: <strong style={{ color: '#0f172a' }}>{formatCurrency(b.net_amount)}</strong>
                      {' • '}Paid: <strong style={{ color: '#059669' }}>{formatCurrency(b.paid_amount)}</strong>
                      {b.notes ? ` • ${b.notes}` : ''}
                    </div>
                  </div>

                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                    {confirmDeleteBillId === b.id ? (
                      <>
                        <button
                          type="button"
                          disabled={deletingBillId === b.id}
                          onClick={() => handleDeleteBill(b)}
                          style={{ height: '28px', padding: '0 9px', borderRadius: '7px', border: 'none', background: '#dc2626', color: '#ffffff', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}
                        >
                          {deletingBillId === b.id ? 'Deleting...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteBillId(null)}
                          style={{ height: '28px', padding: '0 8px', borderRadius: '7px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#475569', fontSize: '11.5px', fontWeight: 600, cursor: 'pointer' }}
                        >
                          No
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handlePrintReceipt(b)}
                          title="Print receipt"
                          style={{ height: '28px', padding: '0 9px', borderRadius: '7px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#0f172a', fontSize: '11.5px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
                        >
                          <Printer size={12} />
                          Print
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditBill(b)}
                          title="Edit bill"
                          style={{ height: '28px', padding: '0 9px', borderRadius: '7px', border: '1px solid #bfdbfe', background: '#eff6ff', color: '#1d4ed8', fontSize: '11.5px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
                        >
                          <Pencil size={12} />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteBillId(b.id)}
                          title="Delete bill"
                          style={{ height: '28px', padding: '0 9px', borderRadius: '7px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontSize: '11.5px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
                        >
                          <Trash2 size={12} />
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Existing Bills List */}
          {modalMode === 'view' && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>
                Patient Bills ({bills.length})
              </div>
              {bills.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => setShowCombinedPreview(true)}
                    style={{
                      height: '30px',
                      padding: '0 10px',
                      borderRadius: '7px',
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      color: '#1f2d52',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      cursor: 'pointer',
                    }}
                  >
                    <Eye size={13} />
                    Preview All
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintAllBills}
                    style={{
                      height: '30px',
                      padding: '0 10px',
                      borderRadius: '7px',
                      border: 'none',
                      background: '#1f2d52',
                      color: '#ffffff',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      cursor: 'pointer',
                    }}
                  >
                    <Printer size={13} />
                    Print All
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadAllBills}
                    style={{
                      height: '30px',
                      padding: '0 10px',
                      borderRadius: '7px',
                      border: 'none',
                      background: '#0f4c5c',
                      color: '#ffffff',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      cursor: 'pointer',
                    }}
                  >
                    <Download size={13} />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const dueAmt = Number(summary.total_due || 0);
                      const msg = [
                        `Namaste ${patient.full_name},`,
                        `Billing summary from ${clinic?.name || 'KindleCare'}:`,
                        `Total Billed: ${formatCurrency(summary.total_billed)}`,
                        `Paid: ${formatCurrency(summary.total_paid)}`,
                        dueAmt > 0 ? `Balance Due: ${formatCurrency(dueAmt)} (kindly clear at your convenience).` : `Status: Settled. Thank you!`,
                        `UHID: ${patient.patient_code || '-'}`,
                      ].join('\n');
                      const url = buildWhatsAppUrl(patient.phone, msg);
                      if (url) window.open(url, '_blank', 'noopener,noreferrer');
                    }}
                    style={{
                      height: '30px',
                      padding: '0 10px',
                      borderRadius: '7px',
                      border: 'none',
                      background: '#16a34a',
                      color: '#ffffff',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      cursor: 'pointer',
                    }}
                  >
                    <MessageCircle size={13} />
                    WhatsApp
                  </button>
                </div>
              )}
            </div>

            {loading ? (
              <div style={{ padding: '18px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                Loading bills...
              </div>
            ) : bills.length === 0 ? (
              <div style={{ padding: '18px', textAlign: 'center', color: '#64748b', fontSize: '12.5px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                No bills recorded for this patient yet.
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '8px' }}>
                {bills.map((b) => {
                  const due = Math.max(0, Number(b.net_amount || 0) - Number(b.paid_amount || 0));
                  const isPaid = due <= 0;
                  return (
                    <div
                      key={b.id}
                      style={{
                        border: '1px solid #e2e8f0',
                        borderRadius: '10px',
                        padding: '10px 12px',
                        background: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                          {b.service_name}
                          <span style={{ marginLeft: '8px', fontSize: '11px', color: '#64748b', fontWeight: 600 }}>
                            {b.bill_number} • {b.bill_date}
                          </span>
                        </div>
                        <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
                          Net: <strong>{formatCurrency(b.net_amount)}</strong> • Paid:{' '}
                          <strong style={{ color: '#059669' }}>{formatCurrency(b.paid_amount)}</strong>
                          {due > 0 && (
                            <>
                              {' • '}Due: <strong style={{ color: '#b45309' }}>{formatCurrency(due)}</strong>
                            </>
                          )}
                        </div>
                        {b.notes && (
                          <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>{b.notes}</div>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span
                          style={{
                            padding: '2px 8px',
                            borderRadius: '999px',
                            fontSize: '11px',
                            fontWeight: 700,
                            background: isPaid ? '#dcfce7' : '#fef3c7',
                            color: isPaid ? '#15803d' : '#b45309',
                          }}
                        >
                          {isPaid ? 'PAID' : String(b.status || 'DUE').toUpperCase()}
                        </span>

                        {!isPaid && (
                          <button
                            type="button"
                            disabled={payingBillId === b.id}
                            onClick={() => handleCollectDue(b)}
                            style={{
                              height: '30px',
                              padding: '0 10px',
                              borderRadius: '7px',
                              border: 'none',
                              background: '#059669',
                              color: '#ffffff',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              cursor: payingBillId === b.id ? 'wait' : 'pointer',
                            }}
                          >
                            {payingBillId === b.id ? 'Updating...' : 'Collect Due'}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handlePrintReceipt(b)}
                          title="Print receipt"
                          style={{
                            height: '30px',
                            padding: '0 9px',
                            borderRadius: '7px',
                            border: '1px solid #cbd5e1',
                            background: '#ffffff',
                            color: '#334155',
                            fontSize: '11.5px',
                            fontWeight: 600,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            cursor: 'pointer',
                          }}
                        >
                          <Printer size={13} />
                          Receipt
                        </button>

                        {confirmDeleteBillId === b.id ? (
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <button
                              type="button"
                              disabled={deletingBillId === b.id}
                              onClick={() => handleDeleteBill(b)}
                              style={{
                                height: '30px',
                                padding: '0 9px',
                                borderRadius: '7px',
                                border: 'none',
                                background: '#dc2626',
                                color: '#ffffff',
                                fontSize: '11px',
                                fontWeight: 700,
                                cursor: deletingBillId === b.id ? 'wait' : 'pointer',
                              }}
                            >
                              {deletingBillId === b.id ? 'Deleting...' : 'Delete'}
                            </button>
                            <button
                              type="button"
                              disabled={deletingBillId === b.id}
                              onClick={() => setConfirmDeleteBillId(null)}
                              style={{
                                height: '30px',
                                padding: '0 8px',
                                borderRadius: '7px',
                                border: '1px solid #cbd5e1',
                                background: '#ffffff',
                                color: '#475569',
                                fontSize: '11px',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteBillId(b.id)}
                            title="Delete bill entry"
                            aria-label="Delete bill entry"
                            style={{
                              width: '30px',
                              height: '30px',
                              padding: 0,
                              borderRadius: '7px',
                              border: '1px solid #fecaca',
                              background: '#fef2f2',
                              color: '#dc2626',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          )}
        </div>
      </div>

      {/* Consolidated All-Bills Preview Modal */}
      {showCombinedPreview && (
        <div
          onClick={() => setShowCombinedPreview(false)}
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
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.38)',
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
                  Consolidated Bill Preview ({bills.length} Bills)
                </div>
                <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.8)' }}>
                  {patient.salutation ? `${patient.salutation} ` : ''}{patient.full_name} • {patient.patient_code}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  onClick={handlePrintAllBills}
                  style={{
                    height: '32px',
                    padding: '0 12px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#10b981',
                    color: '#ffffff',
                    fontSize: '12px',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    cursor: 'pointer',
                  }}
                >
                  <Printer size={14} />
                  Print
                </button>
                <button
                  type="button"
                  onClick={handleDownloadAllBills}
                  style={{
                    height: '32px',
                    padding: '0 12px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255,255,255,0.35)',
                    background: 'rgba(255,255,255,0.14)',
                    color: '#ffffff',
                    fontSize: '12px',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    cursor: 'pointer',
                  }}
                >
                  <Download size={14} />
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => setShowCombinedPreview(false)}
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

            <div style={{ flex: 1, minHeight: '420px', overflow: 'hidden', background: '#f1f5f9', padding: '10px' }}>
              <iframe
                title="Consolidated Bill Preview"
                srcDoc={buildCombinedInvoiceHtml(false)}
                style={{
                  width: '100%',
                  height: '72vh',
                  border: '1px solid #cbd5e1',
                  borderRadius: '10px',
                  background: '#ffffff',
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const labelStyle = {
  display: 'block',
  fontSize: '11.5px',
  fontWeight: 700,
  color: '#334155',
  marginBottom: '4px',
};

const inputStyle = {
  width: '100%',
  height: '36px',
  padding: '0 10px',
  borderRadius: '8px',
  border: '1px solid #cbd5e1',
  background: '#ffffff',
  color: '#0f172a',
  fontSize: '13px',
  boxSizing: 'border-box',
};

function ReceptionCreatePrescriptionModal({ clinic, patients = [], doctors = [], onClose, onSaved }) {
  const rxDraftKey = `uh_rec_rx_draft_${clinic?.id || 'default'}`;
  const readRecRxPrefs = () => {
    try {
      return JSON.parse(localStorage.getItem('uh_reception_prefs_v1') || '{}');
    } catch {
      return {};
    }
  };
  const readDraft = () => {
    try {
      return JSON.parse(localStorage.getItem(rxDraftKey) || 'null');
    } catch {
      return null;
    }
  };
  const initDraft = readDraft();
  const [hasDraftNotice, setHasDraftNotice] = useState(
    Boolean(
      initDraft &&
        (initDraft.complaints ||
          initDraft.diagnosis ||
          initDraft.advice ||
          initDraft.tests ||
          (Array.isArray(initDraft.meds) && initDraft.meds.some((m) => String(m?.medicine || '').trim())))
    )
  );
  const [patientId, setPatientId] = useState(initDraft?.patientId || (patients[0]?.id ? String(patients[0].id) : ''));
  const [doctorName, setDoctorName] = useState(initDraft?.doctorName || readRecRxPrefs().lastDoctorName || doctors[0]?.full_name || '');
  const [complaints, setComplaints] = useState(initDraft?.complaints || '');
  const [diagnosis, setDiagnosis] = useState(initDraft?.diagnosis || '');
  const [tests, setTests] = useState(initDraft?.tests || '');
  const [advice, setAdvice] = useState(initDraft?.advice || '');
  const [meds, setMeds] = useState(
    Array.isArray(initDraft?.meds) && initDraft.meds.length > 0
      ? initDraft.meds
      : [{ medicine: '', dosage: '', frequency: '1-0-1', duration: '7 days', timing: 'After food' }]
  );
  const [error, setError] = useState('');
  const [rxSuggestions] = useState(() => getClinicalSuggestions());

  useEffect(() => {
    const hasContent =
      complaints.trim() ||
      diagnosis.trim() ||
      tests.trim() ||
      advice.trim() ||
      meds.some((m) => String(m?.medicine || '').trim());
    try {
      if (!hasContent) {
        localStorage.removeItem(rxDraftKey);
        return;
      }
      localStorage.setItem(
        rxDraftKey,
        JSON.stringify({ patientId, doctorName, complaints, diagnosis, tests, advice, meds })
      );
      if (doctorName) {
        localStorage.setItem(
          'uh_reception_prefs_v1',
          JSON.stringify({ ...readRecRxPrefs(), lastDoctorName: doctorName })
        );
      }
    } catch {
      // ignore
    }
  }, [rxDraftKey, patientId, doctorName, complaints, diagnosis, tests, advice, meds]);

  const handleDiscardRxDraft = () => {
    try {
      localStorage.removeItem(rxDraftKey);
    } catch {
      // ignore
    }
    setComplaints('');
    setDiagnosis('');
    setTests('');
    setAdvice('');
    setMeds([{ medicine: '', dosage: '', frequency: '1-0-1', duration: '7 days', timing: 'After food' }]);
    setHasDraftNotice(false);
  };

  const selectedPatient = patients.find((p) => String(p.id) === String(patientId)) || null;

  const updateMed = (idx, key, val) => {
    setMeds((prev) => {
      const next = prev.map((m, i) => (i === idx ? { ...m, [key]: val } : m));
      const last = next[next.length - 1];
      if (last && String(last.medicine || '').trim() !== '') {
        next.push({ medicine: '', dosage: '', frequency: '1-0-1', duration: '7 days', timing: 'After food' });
      }
      return next;
    });
  };

  const addMedRow = () => {
    setMeds((prev) => [
      ...prev,
      { medicine: '', dosage: '', frequency: '1-0-1', duration: '7 days', timing: 'After food' },
    ]);
  };

  const removeMedRow = (idx) => {
    setMeds((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const printRx = (entry) => {
    openUtagePrescriptionPrint({ entry, patient: selectedPatient, clinic });
  };

  const handleSave = (shouldPrint = false) => {
    if (!selectedPatient) {
      setError('Please select a patient.');
      return;
    }
    const cleanMeds = meds.filter((m) => m.medicine.trim());
    const cleanComplaints = complaints.split(',').map((s) => s.trim()).filter(Boolean);
    const cleanDiag = diagnosis.split(',').map((s) => s.trim()).filter(Boolean);
    const cleanTests = tests.split(',').map((s) => s.trim()).filter(Boolean);
    if (cleanMeds.length === 0 && cleanDiag.length === 0 && !advice.trim()) {
      setError('Please enter at least one medicine, diagnosis, or advice.');
      return;
    }
    const fullName = `${selectedPatient.salutation ? `${selectedPatient.salutation} ` : ''}${selectedPatient.full_name}`.trim();
    const entry = {
      patient_id: selectedPatient.id,
      patient_name: fullName,
      patient_uhid: selectedPatient.patient_code || '',
      patient_age: selectedPatient.age !== undefined ? `${selectedPatient.age} ${selectedPatient.age_unit || 'Years'}` : '',
      patient_gender: selectedPatient.gender || '',
      patient_phone: selectedPatient.phone || '',
      clinic_id: clinic?.id || '',
      doctor_name: doctorName.trim() || 'Clinic Doctor',
      complaints: cleanComplaints,
      diagnosis: cleanDiag,
      prescriptions: cleanMeds,
      tests: cleanTests,
      advice: advice.trim(),
    };
    savePrescriptionEntry(entry);
    recordClinicalSuggestions({
      complaints: cleanComplaints,
      diagnosis: cleanDiag,
      medicines: cleanMeds.map((m) => m.medicine),
      tests: cleanTests,
      advice: advice.trim(),
    });
    if (shouldPrint) printRx(entry);
    try {
      localStorage.removeItem(rxDraftKey);
    } catch {
      // ignore
    }
    onSaved(entry);
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.58)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'max(8px, env(safe-area-inset-top)) 10px max(8px, env(safe-area-inset-bottom)) 10px',
        boxSizing: 'border-box',
        overflow: 'hidden',
        zIndex: 85,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          minWidth: 0,
          maxWidth: '780px',
          maxHeight: '100%',
          background: '#ffffff',
          borderRadius: '14px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxSizing: 'border-box',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.34)',
        }}
      >
        <div
          style={{
            padding: '13px 16px',
            background: 'linear-gradient(90deg, #1f2d52, #5b21b6)',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexShrink: 0,
          }}
        >
          <div>
            <div style={{ fontSize: '15px', fontWeight: 800 }}>Create Prescription</div>
            <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.8)' }}>
              {clinic?.name || 'Center'} — saved to Prescriptions library
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ width: '32px', height: '32px', borderRadius: '8px', border: 'none', background: 'rgba(255,255,255,0.16)', color: '#ffffff', display: 'grid', placeItems: 'center', cursor: 'pointer', flexShrink: 0 }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '14px 16px', flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', display: 'grid', gap: '12px' }}>
          {hasDraftNotice && (
            <div style={{ padding: '7px 11px', borderRadius: '8px', background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e40af', fontSize: '12px', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <span>Auto-saved draft restored.</span>
              <button
                type="button"
                onClick={handleDiscardRxDraft}
                style={{ border: '1px solid #93c5fd', background: '#ffffff', color: '#1d4ed8', borderRadius: '6px', padding: '2px 8px', fontSize: '11px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px', cursor: 'pointer' }}
              >
                <X size={11} />
                Discard
              </button>
            </div>
          )}
          {error && (
            <div style={{ padding: '8px 12px', borderRadius: '8px', background: '#fef2f2', color: '#b91c1c', fontSize: '12.5px', fontWeight: 600 }}>
              {error}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '10px' }}>
            <div>
              <label style={labelStyle}>Patient *</label>
              <select value={patientId} onChange={(e) => setPatientId(e.target.value)} style={inputStyle}>
                <option value="">-- Select Patient --</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.salutation ? `${p.salutation} ` : ''}{p.full_name} ({p.patient_code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Doctor / Clinician</label>
              <select value={doctorName} onChange={(e) => setDoctorName(e.target.value)} style={inputStyle}>
                <option value="">-- Select Doctor --</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.full_name}>
                    {d.full_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '10px' }}>
            <div>
              <label style={labelStyle}>Chief Complaints (comma-separated)</label>
              <input list="rx-sug-complaints" value={complaints} onChange={(e) => setComplaints(e.target.value)} placeholder="e.g. Speech delay, Poor eye contact" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Diagnosis (comma-separated)</label>
              <input list="rx-sug-diagnosis" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} placeholder="e.g. Developmental Delay" style={inputStyle} />
            </div>
          </div>

          {/* Medicines */}
          <div style={{ display: 'grid', gap: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>Medicines (Rx)</span>
              <button
                type="button"
                onClick={addMedRow}
                style={{ height: '28px', padding: '0 10px', borderRadius: '7px', border: '1px solid #c4b5fd', background: '#f5f3ff', color: '#6d28d9', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              >
                <Plus size={12} />
                Add Medicine
              </button>
            </div>
            {meds.map((m, idx) => (
              <div key={idx} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 120px), 1fr))', gap: '6px', alignItems: 'center', background: '#ffffff', padding: '8px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <input list="rx-sug-medicines" value={m.medicine} onChange={(e) => updateMed(idx, 'medicine', e.target.value)} placeholder="Medicine name *" style={inputStyle} />
                <input value={m.dosage} onChange={(e) => updateMed(idx, 'dosage', e.target.value)} placeholder="Dosage (e.g. 5 ml)" style={inputStyle} />
                <input value={m.frequency} onChange={(e) => updateMed(idx, 'frequency', e.target.value)} placeholder="Freq (1-0-1)" style={inputStyle} />
                <input value={m.duration} onChange={(e) => updateMed(idx, 'duration', e.target.value)} placeholder="Duration (7 days)" style={inputStyle} />
                <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                  <input value={m.timing} onChange={(e) => updateMed(idx, 'timing', e.target.value)} placeholder="Timing" style={{ ...inputStyle, flex: 1, minWidth: 0 }} />
                  {meds.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeMedRow(idx)}
                      style={{ width: '32px', height: '32px', borderRadius: '7px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', display: 'grid', placeItems: 'center', cursor: 'pointer', flexShrink: 0 }}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '10px' }}>
            <div>
              <label style={labelStyle}>Tests / Referrals (Optional)</label>
              <input list="rx-sug-tests" value={tests} onChange={(e) => setTests(e.target.value)} placeholder="e.g. EEG, BERA, Speech Therapy" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Advice / Instructions (Optional)</label>
              <input list="rx-sug-advice" value={advice} onChange={(e) => setAdvice(e.target.value)} placeholder="e.g. Review after 15 days" style={inputStyle} />
            </div>
          </div>
          <datalist id="rx-sug-complaints">{rxSuggestions.complaints.map((v) => <option key={v} value={v} />)}</datalist>
          <datalist id="rx-sug-diagnosis">{rxSuggestions.diagnosis.map((v) => <option key={v} value={v} />)}</datalist>
          <datalist id="rx-sug-medicines">{rxSuggestions.medicines.map((v) => <option key={v} value={v} />)}</datalist>
          <datalist id="rx-sug-tests">{rxSuggestions.tests.map((v) => <option key={v} value={v} />)}</datalist>
          <datalist id="rx-sug-advice">{rxSuggestions.advice.map((v) => <option key={v} value={v} />)}</datalist>
        </div>

        <div style={{ padding: '10px 16px', borderTop: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: '8px', flexShrink: 0 }}>
          <button
            type="button"
            onClick={onClose}
            style={{ height: '36px', padding: '0 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => handleSave(false)}
            style={{ height: '36px', padding: '0 16px', borderRadius: '8px', border: 'none', background: '#7c3aed', color: '#ffffff', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}
          >
            Save Prescription
          </button>
          <button
            type="button"
            onClick={() => handleSave(true)}
            style={{ height: '36px', padding: '0 16px', borderRadius: '8px', border: 'none', background: '#1f2d52', color: '#ffffff', fontSize: '12.5px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
          >
            <Printer size={14} />
            Save &amp; Print
          </button>
          <button
            type="button"
            onClick={() => {
              if (!selectedPatient) {
                setError('Please select a patient.');
                return;
              }
              const medsLines = meds
                .filter((m) => m.medicine.trim())
                .map((m, i) => `${i + 1}. ${m.medicine} (${m.dosage || ''} ${m.frequency || ''} ${m.duration || ''})`)
                .join('\n');
              const msg = [
                `Namaste ${selectedPatient.full_name},`,
                `Prescription from ${clinic?.name || 'KindleCare'} (${doctorName || 'Doctor'}):`,
                diagnosis.trim() ? `Diagnosis: ${diagnosis.trim()}` : '',
                medsLines ? `Medicines:\n${medsLines}` : '',
                advice.trim() ? `Advice: ${advice.trim()}` : '',
              ]
                .filter(Boolean)
                .join('\n');
              handleSave(false);
              const url = buildWhatsAppUrl(selectedPatient.phone, msg);
              if (url) window.open(url, '_blank', 'noopener,noreferrer');
            }}
            style={{ height: '36px', padding: '0 14px', borderRadius: '8px', border: 'none', background: '#16a34a', color: '#ffffff', fontSize: '12.5px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
          >
            <MessageCircle size={14} />
            Save &amp; WhatsApp
          </button>
        </div>
      </div>
    </div>
  );
}

function PatientPrescriptionsModal({ patient, clinic, refreshKey = 0, onClose }) {
  const [rxList, setRxList] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const loadPatientRx = async () => {
      try {
        const list = await syncSavedPrescriptionsFromServer(clinic?.id || null);
        if (!active) return;
        const pid = patient?.id ? String(patient.id) : '';
        const uhid = String(patient?.patient_code || '').trim().toLowerCase();
        const pname = String(patient?.full_name || '').trim().toLowerCase();
        const matched = (Array.isArray(list) ? list : []).filter((item) => {
          const itemPid = item?.patient_id ? String(item.patient_id) : '';
          const itemUhid = String(item?.patient_uhid || '').trim().toLowerCase();
          const itemName = String(item?.patient_name || '').trim().toLowerCase();
          if (pid && itemPid && itemPid === pid) return true;
          if (uhid && itemUhid && itemUhid === uhid) return true;
          if (!itemPid && !itemUhid && pname && itemName === pname) return true;
          return false;
        });
        setRxList(matched);
      } catch {
        if (active) setRxList([]);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadPatientRx();
    return () => {
      active = false;
    };
  }, [patient?.id, patient?.patient_code, patient?.full_name, clinic?.id, refreshKey]);

  const handlePrintRx = (entry) => {
    openUtagePrescriptionPrint({ entry, patient, clinic });
  };

  const handleWhatsAppRx = (entry) => {
    const medsLines = (entry.prescriptions || [])
      .filter((m) => String(m?.medicine || '').trim())
      .map((m, i) => `${i + 1}. ${m.medicine} (${[m.dosage, m.frequency, m.duration].filter(Boolean).join(' ')})`)
      .join('\n');
    const msg = [
      `Namaste ${patient?.full_name || entry.patient_name},`,
      `Prescription from ${clinic?.name || 'KindleCare'}${entry.doctor_name ? ` (Dr. ${String(entry.doctor_name).replace(/^Dr\.?\s*/i, '')})` : ''}:`,
      entry.saved_at ? `Date: ${entry.saved_at}` : '',
      (entry.diagnosis || []).length ? `Diagnosis: ${entry.diagnosis.join(', ')}` : '',
      medsLines ? `Medicines:\n${medsLines}` : '',
      entry.advice ? `Advice: ${entry.advice}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    const url = buildWhatsAppUrl(patient?.phone || entry.patient_phone, msg);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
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
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '860px',
          maxHeight: '100%',
          background: '#ffffff',
          borderRadius: '14px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.32)',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '13px 16px',
            background: 'linear-gradient(90deg, #4c1d95, #6d28d9)',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexShrink: 0,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '15.5px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <Pill size={16} />
              <span>
                Prescriptions — {patient?.salutation ? `${patient.salutation} ` : ''}
                {patient?.full_name}
              </span>
              <span style={{ fontSize: '12px', color: '#ddd6fe', fontWeight: 700 }}>
                {patient?.patient_code}
              </span>
            </div>
            <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.82)', marginTop: '2px' }}>
              {patient?.age} {patient?.age_unit || 'Years'} • {patient?.gender} • {patient?.phone}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              border: 'none',
              background: 'rgba(255,255,255,0.18)',
              color: '#ffffff',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '14px 16px', overflowY: 'auto', WebkitOverflowScrolling: 'touch', display: 'grid', gap: '12px', flex: 1 }}>
          {loading ? (
            <div style={{ padding: '28px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
              Loading prescriptions for {patient?.full_name}...
            </div>
          ) : rxList.length === 0 ? (
            <div style={{ padding: '32px 16px', textAlign: 'center', color: '#64748b' }}>
              <Pill size={26} color="#94a3b8" style={{ marginBottom: '8px' }} />
              <div style={{ fontSize: '14px', fontWeight: 700, color: '#334155' }}>
                No prescriptions added yet for this patient
              </div>
              <div style={{ fontSize: '12px', marginTop: '4px' }}>
                Prescriptions saved by doctors in the Visit Pad will automatically appear here.
              </div>
            </div>
          ) : (
            rxList.map((entry, idx) => (
              <div
                key={entry.id || idx}
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '12px 14px',
                  background: '#f8fafc',
                  display: 'grid',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
                      {entry.saved_at || '--'}
                    </span>
                    {entry.doctor_name && (
                      <span style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>
                        • Dr. {String(entry.doctor_name).replace(/^Dr\.?\s*/i, '')}
                      </span>
                    )}
                    {entry.source === 'doctor_visit' && (
                      <span
                        style={{
                          fontSize: '10.5px',
                          fontWeight: 700,
                          padding: '2px 7px',
                          borderRadius: '999px',
                          background: '#eff6ff',
                          color: '#1d4ed8',
                          border: '1px solid #bfdbfe',
                        }}
                      >
                        Doctor Rx
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <button
                      type="button"
                      onClick={() => handlePrintRx(entry)}
                      style={{
                        height: '30px',
                        padding: '0 10px',
                        borderRadius: '7px',
                        border: '1px solid #cbd5e1',
                        background: '#ffffff',
                        color: '#0f172a',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        cursor: 'pointer',
                      }}
                    >
                      <Printer size={13} />
                      Print
                    </button>
                    <button
                      type="button"
                      onClick={() => handleWhatsAppRx(entry)}
                      style={{
                        height: '30px',
                        padding: '0 10px',
                        borderRadius: '7px',
                        border: 'none',
                        background: '#16a34a',
                        color: '#ffffff',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        cursor: 'pointer',
                      }}
                    >
                      <MessageCircle size={13} />
                      WhatsApp
                    </button>
                  </div>
                </div>

                {(entry.complaints || []).length > 0 && (
                  <div style={{ fontSize: '12px', color: '#334155' }}>
                    <strong>Complaints:</strong> {entry.complaints.join(', ')}
                  </div>
                )}
                {(entry.diagnosis || []).length > 0 && (
                  <div style={{ fontSize: '12px', color: '#334155' }}>
                    <strong>Diagnosis:</strong> {entry.diagnosis.join(', ')}
                  </div>
                )}

                <div style={{ overflowX: 'auto', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                    <thead>
                      <tr style={{ background: '#f1f5f9', textAlign: 'left', color: '#475569' }}>
                        <th style={{ padding: '6px 8px' }}>#</th>
                        <th style={{ padding: '6px 8px' }}>Type</th>
                        <th style={{ padding: '6px 8px' }}>Medicine</th>
                        <th style={{ padding: '6px 8px' }}>Dosage</th>
                        <th style={{ padding: '6px 8px' }}>Frequency</th>
                        <th style={{ padding: '6px 8px' }}>Duration</th>
                        <th style={{ padding: '6px 8px' }}>When</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(entry.prescriptions || [])
                        .filter((m) => String(m?.medicine || '').trim())
                        .map((m, mi) => (
                          <tr key={mi} style={{ borderTop: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '6px 8px' }}>{mi + 1}</td>
                            <td style={{ padding: '6px 8px', whiteSpace: 'nowrap' }}>{m.type || 'TAB.'}</td>
                            <td style={{ padding: '6px 8px', fontWeight: 700, color: '#0f172a' }}>{m.medicine}</td>
                            <td style={{ padding: '6px 8px', whiteSpace: 'nowrap' }}>{[m.dosage, m.unit].filter(Boolean).join(' ')}</td>
                            <td style={{ padding: '6px 8px', whiteSpace: 'nowrap' }}>{m.frequency || '--'}</td>
                            <td style={{ padding: '6px 8px', whiteSpace: 'nowrap' }}>{m.duration || '--'}</td>
                            <td style={{ padding: '6px 8px', whiteSpace: 'nowrap' }}>{m.when || '--'}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>

                {(entry.tests || []).length > 0 && (
                  <div style={{ fontSize: '12px', color: '#334155' }}>
                    <strong>Tests:</strong> {entry.tests.join(', ')}
                  </div>
                )}
                {entry.advice && (
                  <div style={{ fontSize: '12px', color: '#334155' }}>
                    <strong>Advice:</strong> {entry.advice}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
