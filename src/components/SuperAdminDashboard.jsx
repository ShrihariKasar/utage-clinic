import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import logoImg from '../logo.png';
import {
  Activity,
  Bell,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Grip,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  MapPin,
  Pill,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  Trash2,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  createCenterAdmin,
  createClinic,
  deleteDoctorFormAssignment,
  downloadFormatTemplate,
  fetchCenterAdmins,
  fetchClinicOverview,
  fetchClinics,
  fetchConsultations,
  fetchDashboard,
  fetchDoctorFormAssignments,
  fetchFormatTemplates,
  fetchPatientAccount,
  fetchSuperAdminActivityLogs,
  fetchSuperAdminAlerts,
  saveDoctorFormAssignment,
  updateCenterAdmin,
  updateSuperAdminAlerts,
} from '../api/client';
import { ReportsModal } from './DashboardModals';
import AddDoctorWizardModal from './AddDoctorWizardModal';
import DoctorsManagementView from './DoctorsManagementView';
import ReceptionistsManagementView from './ReceptionistsManagementView';
import { SavedPrescriptionsLibraryView } from './DashboardPage';
import { CenterNotificationModal, DeleteConfirmModal } from './CenterActionModal';

const todayISO = () => {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const monthAgoISO = () => {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const formatCurrency = (val) => {
  const num = Number(val || 0);
  return `₹${num.toLocaleString('en-IN')}`;
};

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'appointments', label: 'Appointments', icon: Calendar },
  { key: 'consultation', label: 'Consultation', icon: Stethoscope },
  { key: 'telecom_appointments', label: 'Tele Consults', icon: Video },
  { key: 'prescriptions', label: 'Saved Prescriptions', icon: Pill },
  { key: 'settings', label: 'Settings', icon: Settings },
  { key: 'logs', label: 'Activity Logs', icon: Activity },
];

export default function SuperAdminDashboard({ user, onOpenCenterPortal, onLogout }) {
  const [activeNav, setActiveNav] = useState(() => localStorage.getItem('uh_sa_nav') || 'dashboard');
  const [centerScope, setCenterScope] = useState(
    () => localStorage.getItem('uh_sa_center_scope') || 'all'
  );
  const [clinics, setClinics] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('uh_sa_cache_clinics') || '[]');
    } catch {
      return [];
    }
  });
  const [selectedCenter, setSelectedCenter] = useState(() => {
    try {
      const list = JSON.parse(localStorage.getItem('uh_sa_cache_clinics') || '[]');
      const savedId = localStorage.getItem('uh_sa_center_id');
      return (savedId && list.find((c) => String(c.id) === savedId)) || list[0] || null;
    } catch {
      return null;
    }
  });
  const [centerAdmins, setCenterAdmins] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('uh_sa_cache_admins') || '[]');
    } catch {
      return [];
    }
  });
  const [loadingClinics, setLoadingClinics] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('uh_sa_cache_clinics') || '[]').length === 0;
    } catch {
      return true;
    }
  });

  // Dashboard tab state (hydrated from cache for instant open)
  const [overview, setOverview] = useState(() => {
    try {
      const scope = localStorage.getItem('uh_sa_center_scope') || 'all';
      const cid = localStorage.getItem('uh_sa_center_id');
      const key = scope === 'all' ? 'uh_sa_cache_overview_all' : `uh_sa_cache_overview_${cid}`;
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [dashSummary, setDashSummary] = useState(null);
  const [loadingDash, setLoadingDash] = useState(false);

  // Consultation tab state
  const [consultations, setConsultations] = useState([]);
  const [consultFrom, setConsultFrom] = useState(monthAgoISO);
  const [consultTo, setConsultTo] = useState(todayISO);
  const [consultSearch, setConsultSearch] = useState('');
  const [loadingConsults, setLoadingConsults] = useState(false);

  // Telecom Appointments tab state (no date filter by default; latest entries first)
  const [apptDate, setApptDate] = useState('');
  const [apptSearch, setApptSearch] = useState('');

  // Activity Logs tab state
  const [activityLogs, setActivityLogs] = useState([]);
  const [activityCounts, setActivityCounts] = useState({ all: 0, auth: 0, patient: 0, appointment: 0, visit: 0, billing: 0, eeg: 0, document: 0, staff: 0, system: 0 });
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [logCategory, setLogCategory] = useState('all');
  const [logSearch, setLogSearch] = useState('');
  const [logDate, setLogDate] = useState('');
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [alertsData, setAlertsData] = useState({ alerts: [], unread_count: 0, receive_alerts: true });
  const [dismissedAlertIds, setDismissedAlertIds] = useState([]);
  const [actionPopup, setActionPopup] = useState('');
  const [pendingDeleteAssignmentId, setPendingDeleteAssignmentId] = useState(null);

  const loadAlerts = useCallback(async () => {
    try {
      const res = await fetchSuperAdminAlerts();
      if (res) setAlertsData(res);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadAlerts();
    const timer = setInterval(loadAlerts, 15000);
    return () => clearInterval(timer);
  }, [loadAlerts]);
  const [appointments, setAppointments] = useState([]);
  const [loadingAppts, setLoadingAppts] = useState(false);

  // Settings / Admin assignment state
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminUsername, setNewAdminUsername] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [newAdminClinicId, setNewAdminClinicId] = useState('');
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [adminMsg, setAdminMsg] = useState('');
  const [adminErr, setAdminErr] = useState('');
  const [newCenterName, setNewCenterName] = useState('');
  const [newCenterCode, setNewCenterCode] = useState('');
  const [newCenterCity, setNewCenterCity] = useState('');
  const [newCenterAddress, setNewCenterAddress] = useState('');
  const [newCenterPhone, setNewCenterPhone] = useState('');
  const [savingCenter, setSavingCenter] = useState(false);
  const [editingAdminId, setEditingAdminId] = useState(null);
  const [editAdminForm, setEditAdminForm] = useState({ full_name: '', email: '', password: '' });

  // Clinical Format Templates state
  const [templates, setTemplates] = useState([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [templateSearch, setTemplateSearch] = useState('');
  const [templateCategory, setTemplateCategory] = useState('All');
  const [previewTemplate, setPreviewTemplate] = useState(null);

  // Doctor Form Assignment & Field Toggle Customization state
  const [doctorsList, setDoctorsList] = useState([]);
  const [formAssignments, setFormAssignments] = useState([]);
  const [assignModalTemplate, setAssignModalTemplate] = useState(null);
  const [assignDoctorId, setAssignDoctorId] = useState('');
  const [assignDoctorDropdownOpen, setAssignDoctorDropdownOpen] = useState(false);
  const [assignDoctorSearch, setAssignDoctorSearch] = useState('');
  const [assignFormActive, setAssignFormActive] = useState(true);
  const [assignFields, setAssignFields] = useState([]);
  const [assignFieldSearch, setAssignFieldSearch] = useState('');
  const [savingAssignment, setSavingAssignment] = useState(false);
  const [assignPreviewMode, setAssignPreviewMode] = useState(false);

  // Right-sidebar 9-dots quick launcher state
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [doctorFormsModalOpen, setDoctorFormsModalOpen] = useState(false);
  const [selectedDocForForms, setSelectedDocForForms] = useState(null);
  const [addDoctorModalOpen, setAddDoctorModalOpen] = useState(false);
  const [settingsSubTab, setSettingsSubTab] = useState(
    () => localStorage.getItem('uh_sa_settings_tab') || 'admins'
  );
  const [doctorsRefreshKey, setDoctorsRefreshKey] = useState(0);
  const [leftCollapsed, setLeftCollapsed] = useState(true);
  const [rightCollapsed, setRightCollapsed] = useState(true);
  const [reportsModalOpen, setReportsModalOpen] = useState(false);
  const [patientHistoryModal, setPatientHistoryModal] = useState({
    open: false,
    loading: false,
    data: null,
    error: '',
  });
  const [patientDetailFilter, setPatientDetailFilter] = useState('all');

  const openPatientHistory = async (patientId) => {
    if (!patientId) return;
    localStorage.setItem('uh_sa_patient_id', String(patientId));
    setPatientHistoryModal({ open: true, loading: true, data: null, error: '' });
    try {
      const payload = await fetchPatientAccount(patientId);
      setPatientHistoryModal({ open: true, loading: false, data: payload, error: '' });
    } catch (err) {
      setPatientHistoryModal({
        open: true,
        loading: false,
        data: null,
        error: err.response?.data?.detail || 'Unable to load patient history.',
      });
    }
  };

  useEffect(() => {
    localStorage.setItem('uh_sa_nav', activeNav);
  }, [activeNav]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (!e.target.closest('[data-sa-popover="true"]')) {
        setQuickMenuOpen(false);
        setAlertsOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, []);

  useEffect(() => {
    localStorage.setItem('uh_sa_center_scope', centerScope);
  }, [centerScope]);

  useEffect(() => {
    localStorage.setItem('uh_sa_settings_tab', settingsSubTab);
  }, [settingsSubTab]);

  useEffect(() => {
    if (selectedCenter?.id) {
      localStorage.setItem('uh_sa_center_id', String(selectedCenter.id));
    }
  }, [selectedCenter?.id]);

  useEffect(() => {
    const savedPid = localStorage.getItem('uh_sa_patient_id');
    if (savedPid) {
      openPatientHistory(Number(savedPid));
    }
  }, []);

  // Load clinics & center admins initially
  useEffect(() => {
    let active = true;
    setLoadingClinics(true);
    Promise.all([
      fetchClinics(),
      fetchCenterAdmins().catch(() => []),
      fetchDoctorFormAssignments().catch(() => ({ doctors: [], assignments: [] })),
      fetchFormatTemplates().catch(() => []),
    ])
      .then(([clinicList, adminList, formRes, tplList]) => {
        if (!active) return;
        setClinics(clinicList || []);
        setCenterAdmins(adminList || []);
        try {
          localStorage.setItem('uh_sa_cache_clinics', JSON.stringify(clinicList || []));
          localStorage.setItem('uh_sa_cache_admins', JSON.stringify(adminList || []));
        } catch {
          // ignore storage quota errors
        }
        setDoctorsList(formRes?.doctors || []);
        setFormAssignments(formRes?.assignments || []);
        setTemplates(tplList || []);
        if (clinicList?.length > 0) {
          const savedCenterId = localStorage.getItem('uh_sa_center_id');
          const matchedCenter = savedCenterId
            ? clinicList.find((c) => String(c.id) === savedCenterId)
            : null;
          setSelectedCenter((prev) => prev || matchedCenter || clinicList[0]);
          setNewAdminClinicId(String((matchedCenter || clinicList[0]).id));
        }
      })
      .finally(() => {
        if (active) setLoadingClinics(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Keep default clinic_id synced in Settings form when switching center
  useEffect(() => {
    if (selectedCenter?.id) {
      setNewAdminClinicId(String(selectedCenter.id));
    }
  }, [selectedCenter]);

  const loadCenterDashboard = useCallback(async () => {
    if (centerScope === 'all') {
      if (!clinics.length) return;
      setLoadingDash(true);
      try {
        const results = await Promise.all(
          clinics.map((c) => fetchClinicOverview(c.id, todayISO()).catch(() => null))
        );
        const valid = results
          .map((ov, i) => (ov ? { clinic: clinics[i], ov } : null))
          .filter(Boolean);

        const aggKpis = {
          registered_patients: 0,
          total_visits_recorded: 0,
          today_total: 0,
          today_pending: 0,
          today_complete: 0,
          total_paid: 0,
          today_paid: 0,
          total_due: 0,
          total_billed: 0,
          active_reminders: 0,
        };
        const lineMap = new Map();
        const barMap = new Map();
        const statusMap = new Map();
        const allPriority = [];
        const allPending = [];

        valid.forEach(({ ov }) => {
          const k = ov.kpis || {};
          Object.keys(aggKpis).forEach((key) => {
            aggKpis[key] += Number(k[key] || 0);
          });

          (ov.charts?.line_series || []).forEach((pt) => {
            const cur = lineMap.get(pt.label) || { label: pt.label, billed: 0, collected: 0, due: 0 };
            cur.billed += Number(pt.billed || 0);
            cur.collected += Number(pt.collected || 0);
            cur.due += Number(pt.due || 0);
            lineMap.set(pt.label, cur);
          });

          (ov.charts?.bar_series || []).forEach((svc) => {
            const cur = barMap.get(svc.service) || { service: svc.service, billed: 0, paid: 0, due: 0, count: 0 };
            cur.billed += Number(svc.billed || 0);
            cur.paid += Number(svc.paid || 0);
            cur.due += Number(svc.due || 0);
            cur.count += Number(svc.count || 0);
            barMap.set(svc.service, cur);
          });

          (ov.charts?.status_breakdown || []).forEach((st) => {
            const cur = statusMap.get(st.key) || { ...st, count: 0 };
            cur.count += Number(st.count || 0);
            statusMap.set(st.key, cur);
          });

          (ov.priority_queue || []).forEach((item) => allPriority.push(item));
          (ov.pending_accounts || []).forEach((acc) => allPending.push(acc));
        });

        const allPayload = {
          kpis: aggKpis,
          charts: {
            line_series: Array.from(lineMap.values()),
            bar_series: Array.from(barMap.values())
              .sort((a, b) => b.billed - a.billed)
              .slice(0, 6),
            status_breakdown: Array.from(statusMap.values()),
          },
          priority_queue: allPriority.slice(0, 8),
          pending_accounts: allPending.sort((a, b) => Number(b.total_due || 0) - Number(a.total_due || 0)).slice(0, 8),
          per_center: valid.map(({ clinic, ov }) => ({ clinic, kpis: ov.kpis || {} })),
        };
        setOverview(allPayload);
        try {
          localStorage.setItem('uh_sa_cache_overview_all', JSON.stringify(allPayload));
          valid.forEach(({ clinic, ov }) => {
            localStorage.setItem(`uh_sa_cache_overview_${clinic.id}`, JSON.stringify(ov));
          });
        } catch {
          // ignore storage quota errors
        }
      } finally {
        setLoadingDash(false);
      }
      return;
    }

    if (!selectedCenter?.id) return;
    try {
      const cached = localStorage.getItem(`uh_sa_cache_overview_${selectedCenter.id}`);
      if (cached) {
        setOverview(JSON.parse(cached));
      }
    } catch {
      // ignore
    }
    setLoadingDash(true);
    try {
      const [ov, dash] = await Promise.all([
        fetchClinicOverview(selectedCenter.id, todayISO()),
        fetchDashboard({
          clinicId: selectedCenter.id,
          date: todayISO(),
          category: 'appointment',
        }),
      ]);
      setOverview(ov);
      setDashSummary(dash);
      try {
        localStorage.setItem(`uh_sa_cache_overview_${selectedCenter.id}`, JSON.stringify(ov));
      } catch {
        // ignore
      }
    } finally {
      setLoadingDash(false);
    }
  }, [centerScope, clinics, selectedCenter]);

  const loadCenterConsultations = useCallback(async () => {
    if (centerScope === 'all') {
      if (!clinics.length) return;
      setLoadingConsults(true);
      try {
        const responses = await Promise.all(
          clinics.map((c) =>
            fetchConsultations({
              clinicId: c.id,
              fromDate: consultFrom,
              toDate: consultTo,
              search: consultSearch,
              pageSize: 50,
            })
              .then((res) =>
                (res?.results || res?.consultations || []).map((item) => ({
                  ...item,
                  _centerLabel: c.city || c.name,
                  _centerFullName: c.name,
                }))
              )
              .catch(() => [])
          )
        );
        const merged = responses.flat().sort((a, b) => {
          const da = String(a.last_visit || a.scheduled_date || a.visit_date || '');
          const db = String(b.last_visit || b.scheduled_date || b.visit_date || '');
          return db.localeCompare(da);
        });
        setConsultations(merged);
      } catch {
        setConsultations([]);
      } finally {
        setLoadingConsults(false);
      }
      return;
    }

    if (!selectedCenter?.id) return;
    setLoadingConsults(true);
    try {
      const res = await fetchConsultations({
        clinicId: selectedCenter.id,
        fromDate: consultFrom,
        toDate: consultTo,
        search: consultSearch,
        pageSize: 50,
      });
      setConsultations(res?.results || res?.consultations || []);
    } catch {
      setConsultations([]);
    } finally {
      setLoadingConsults(false);
    }
  }, [centerScope, clinics, selectedCenter, consultFrom, consultTo, consultSearch]);

  const loadCenterTelecomAppointments = useCallback(async () => {
    const category = activeNav === 'appointments' ? 'appointment' : 'tele_consult';
    if (centerScope === 'all') {
      if (!clinics.length) return;
      setLoadingAppts(true);
      try {
        const responses = await Promise.all(
          clinics.map((c) =>
            fetchDashboard({
              clinicId: c.id,
              date: apptDate || 'all',
              category,
              search: apptSearch,
            })
              .then((res) =>
                (res?.appointments || []).map((item) => ({
                  ...item,
                  _centerLabel: c.city || c.name,
                  _centerFullName: c.name,
                }))
              )
              .catch(() => [])
          )
        );
        const merged = responses.flat().sort((a, b) => {
          const da = `${a.scheduled_date || ''} ${a.scheduled_time || ''}`;
          const db = `${b.scheduled_date || ''} ${b.scheduled_time || ''}`;
          return db.localeCompare(da);
        });
        setAppointments(merged);
      } catch {
        setAppointments([]);
      } finally {
        setLoadingAppts(false);
      }
      return;
    }

    if (!selectedCenter?.id) return;
    setLoadingAppts(true);
    try {
      const res = await fetchDashboard({
        clinicId: selectedCenter.id,
        date: apptDate || 'all',
        category,
        search: apptSearch,
      });
      setAppointments(res?.appointments || []);
    } catch {
      setAppointments([]);
    } finally {
      setLoadingAppts(false);
    }
  }, [centerScope, clinics, selectedCenter, activeNav, apptDate, apptSearch]);

  const refreshAdmins = useCallback(async () => {
    try {
      const list = await fetchCenterAdmins();
      setCenterAdmins(list || []);
    } catch {
      // ignore
    }
  }, []);

  const loadTemplates = useCallback(async () => {
    setLoadingTemplates(true);
    try {
      const list = await fetchFormatTemplates();
      setTemplates(list || []);
    } catch {
      setTemplates([]);
    } finally {
      setLoadingTemplates(false);
    }
  }, []);

  const loadFormAssignments = useCallback(async () => {
    try {
      const res = await fetchDoctorFormAssignments();
      setDoctorsList(res?.doctors || []);
      setFormAssignments(res?.assignments || []);
    } catch {
      // ignore
    }
  }, []);

  const loadActivityLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const res = await fetchSuperAdminActivityLogs({
        clinicId: centerScope === 'single' ? selectedCenter?.id : 'all',
        category: logCategory,
        search: logSearch,
        date: logDate,
        limit: 300,
      });
      setActivityLogs(res?.logs || []);
      if (res?.counts) setActivityCounts(res.counts);
    } catch {
      // Fallback to alerts if backend hasn't been restarted with /activity-logs/ yet
      try {
        const res = await fetchSuperAdminAlerts();
        const mapped = (res?.alerts || []).map((a) => ({
          id: `alert-${a.id}`,
          timestamp: a.created_at,
          category: 'system',
          action: a.alert_type || 'Alert',
          title: a.title,
          details: a.message,
          actor: a.sent_by_name || 'System',
          clinic_id: a.clinic_id,
          clinic_name: a.clinic_name || 'All Centers',
          clinic_city: a.clinic_name || 'All Centers',
          clinic_code: a.clinic_code || '',
          patient_id: a.patient_id,
          patient_name: a.patient_name || '',
          patient_code: a.patient_code || '',
        }));
        setActivityLogs(mapped);
        setActivityCounts({ all: mapped.length, patient: 0, appointment: 0, visit: 0, billing: 0, eeg: 0, system: mapped.length });
      } catch {
        setActivityLogs([]);
      }
    } finally {
      setLoadingLogs(false);
    }
  }, [centerScope, selectedCenter?.id, logCategory, logSearch, logDate]);

  const exportLogsCSV = () => {
    const headers = ['Timestamp', 'Center', 'Branch Code', 'Category', 'Action', 'Title', 'Details', 'Staff / Actor', 'Patient', 'UHID'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = activityLogs.map((l) => [
      l.timestamp ? new Date(l.timestamp).toLocaleString('en-IN') : '',
      l.clinic_name || l.clinic_city || '',
      l.clinic_code || '',
      l.category || '',
      l.action || '',
      l.title || '',
      l.details || '',
      l.actor || '',
      l.patient_name || '',
      l.patient_code || '',
    ].map(esc).join(','));
    const csv = [headers.map(esc).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KindleCare_Activity_Logs_${centerScope === 'all' ? 'All_Centers' : (selectedCenter?.clinic_code || 'Center')}_${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Reload active view whenever centerScope, selectedCenter, or activeNav changes
  useEffect(() => {
    if (centerScope !== 'all' && !selectedCenter?.id) return;
    if (centerScope === 'all' && !clinics.length && activeNav !== 'logs') return;
    if (activeNav === 'dashboard') {
      loadCenterDashboard();
    } else if (activeNav === 'consultation') {
      loadCenterConsultations();
    } else if (activeNav === 'appointments' || activeNav === 'telecom_appointments') {
      loadCenterTelecomAppointments();
    } else if (activeNav === 'settings') {
      refreshAdmins();
      loadTemplates();
      loadFormAssignments();
    } else if (activeNav === 'logs') {
      loadActivityLogs();
    }
  }, [
    centerScope,
    clinics.length,
    selectedCenter,
    activeNav,
    loadCenterDashboard,
    loadCenterConsultations,
    loadCenterTelecomAppointments,
    refreshAdmins,
    loadTemplates,
    loadFormAssignments,
    loadActivityLogs,
  ]);

  const adminsByClinicId = useMemo(() => {
    const map = {};
    centerAdmins.forEach((adm) => {
      if (adm.clinic?.id) {
        if (!map[adm.clinic.id]) map[adm.clinic.id] = [];
        map[adm.clinic.id].push(adm);
      }
    });
    return map;
  }, [centerAdmins]);

  const selectedCenterAdmins = selectedCenter ? adminsByClinicId[selectedCenter.id] || [] : [];

  const handleCreateCenter = async (e) => {
    e.preventDefault();
    setAdminErr('');
    setAdminMsg('');
    if (!newCenterName.trim() || !newCenterCode.trim()) {
      setAdminErr('Center Name and Center Code are required.');
      return;
    }
    setSavingCenter(true);
    try {
      const created = await createClinic({
        name: newCenterName.trim(),
        clinic_code: newCenterCode.trim().toUpperCase(),
        city: newCenterCity.trim(),
        address: newCenterAddress.trim(),
        phone: newCenterPhone.trim(),
      });
      const updatedClinics = await fetchClinics();
      setClinics(updatedClinics || []);
      setNewCenterName('');
      setNewCenterCode('');
      setNewCenterCity('');
      setNewCenterAddress('');
      setNewCenterPhone('');
      if (created?.id) {
        setNewAdminClinicId(String(created.id));
      }
      setAdminMsg(`Center "${created?.name || newCenterName}" created successfully.`);
    } catch (err) {
      setAdminErr(err.response?.data?.detail || 'Failed to create center.');
    } finally {
      setSavingCenter(false);
    }
  };

  const handleSaveAdminEdit = async (admId) => {
    setAdminErr('');
    setAdminMsg('');
    try {
      const payload = {
        full_name: editAdminForm.full_name.trim(),
        email: editAdminForm.email.trim(),
      };
      if (editAdminForm.password.trim()) {
        payload.password = editAdminForm.password.trim();
      }
      await updateCenterAdmin(admId, payload);
      setEditingAdminId(null);
      setAdminMsg('Center admin details updated.');
      await refreshAdmins();
    } catch (err) {
      setAdminErr(err.response?.data?.detail || 'Failed to update admin details.');
    }
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    setAdminErr('');
    setAdminMsg('');
    if (!newAdminUsername.trim() || !newAdminPassword.trim() || !newAdminClinicId) {
      setAdminErr('Username, password, and assigned center are required.');
      return;
    }
    setSavingAdmin(true);
    try {
      await createCenterAdmin({
        full_name: newAdminName.trim() || newAdminUsername.trim(),
        username: newAdminUsername.trim(),
        email: newAdminEmail.trim(),
        password: newAdminPassword.trim(),
        clinic_id: Number(newAdminClinicId),
      });
      setNewAdminName('');
      setNewAdminUsername('');
      setNewAdminEmail('');
      setNewAdminPassword('');
      setAdminMsg('Center admin created and assigned successfully.');
      await refreshAdmins();
    } catch (err) {
      setAdminErr(err.response?.data?.detail || 'Failed to create center admin.');
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleReassignAdmin = async (adminId, nextClinicId) => {
    setAdminErr('');
    setAdminMsg('');
    try {
      await updateCenterAdmin(adminId, { clinic_id: Number(nextClinicId) });
      setAdminMsg('Center assignment updated.');
      await refreshAdmins();
    } catch (err) {
      setAdminErr(err.response?.data?.detail || 'Failed to update assignment.');
    }
  };

  const handleToggleAdminActive = async (adm) => {
    setAdminErr('');
    setAdminMsg('');
    try {
      await updateCenterAdmin(adm.id, { is_active: !adm.is_active });
      await refreshAdmins();
    } catch (err) {
      setAdminErr(err.response?.data?.detail || 'Failed to update admin status.');
    }
  };

  const buildFieldsForDoctorAndTemplate = useCallback(
    (tpl, docId) => {
      const existing = formAssignments.find(
        (a) => String(a.doctor_id) === String(docId) && a.template_filename === tpl.filename
      );
      const baseFields = (tpl.fields || []).map((f) => ({
        size: 'md',
        width: 'full',
        fieldType: 'auto',
        ...f,
      }));
      if (!existing) {
        return { isActive: true, fields: baseFields };
      }
      const savedMap = {};
      (existing.field_config || []).forEach((sf) => {
        savedMap[sf.id || sf.label] = sf;
      });
      const merged = baseFields.map((f) => {
        const saved = savedMap[f.id] || savedMap[f.label];
        if (!saved) return f;
        return {
          ...f,
          label: saved.label || f.label,
          enabled: saved.enabled !== false,
          size: saved.size || 'md',
          width: saved.width || 'full',
          fieldType: saved.fieldType || 'auto',
        };
      });
      // Include any custom fields added by the admin
      (existing.field_config || []).forEach((sf) => {
        if (sf.isCustom && !merged.some((m) => m.id === sf.id)) {
          merged.push({
            size: 'md',
            width: 'full',
            fieldType: 'auto',
            ...sf,
          });
        }
      });
      return {
        isActive: existing.is_active !== false,
        fields: merged,
      };
    },
    [formAssignments]
  );

  const openAssignModal = (tpl, preferredDocId) => {
    const defaultDocId =
      preferredDocId ||
      (doctorsList[0]?.id ? String(doctorsList[0].id) : '');
    setAssignModalTemplate(tpl);
    setAssignDoctorId(String(defaultDocId));
    setAssignFieldSearch('');
    setAssignPreviewMode(false);
    const { isActive, fields } = buildFieldsForDoctorAndTemplate(tpl, defaultDocId);
    setAssignFormActive(isActive);
    setAssignFields(fields);
  };

  const handleAssignDoctorChange = (nextDocId) => {
    setAssignDoctorId(nextDocId);
    if (!assignModalTemplate) return;
    const { isActive, fields } = buildFieldsForDoctorAndTemplate(assignModalTemplate, nextDocId);
    setAssignFormActive(isActive);
    setAssignFields(fields);
  };

  const handleToggleField = (fieldId) => {
    setAssignFields((prev) =>
      prev.map((f) => (f.id === fieldId ? { ...f, enabled: !f.enabled } : f))
    );
  };

  const handleUpdateFieldProp = (fieldId, patch) => {
    setAssignFields((prev) =>
      prev.map((f) => (f.id === fieldId ? { ...f, ...patch } : f))
    );
  };

  const handleAddCustomField = () => {
    const newId = `custom_${Date.now()}`;
    setAssignFields((prev) => [
      ...prev,
      {
        id: newId,
        label: 'New Custom Field:',
        enabled: true,
        size: 'md',
        width: 'full',
        fieldType: 'input',
        isCustom: true,
      },
    ]);
  };

  const handleSaveAssignment = async () => {
    if (!assignModalTemplate || !assignDoctorId) return;
    setSavingAssignment(true);
    try {
      await saveDoctorFormAssignment({
        doctor_id: Number(assignDoctorId),
        template_filename: assignModalTemplate.filename,
        template_title: assignModalTemplate.title,
        is_active: assignFormActive,
        field_config: assignFields,
      });
      await loadFormAssignments();
      setAssignModalTemplate(null);
      setActionPopup('Doctor form assignment & fields saved.');
    } finally {
      setSavingAssignment(false);
    }
  };

  const handleDeleteAssignment = (assignmentId) => {
    setPendingDeleteAssignmentId(assignmentId);
  };

  const confirmDeleteAssignment = async () => {
    if (!pendingDeleteAssignmentId) return;
    try {
      await deleteDoctorFormAssignment(pendingDeleteAssignmentId);
      await loadFormAssignments();
      setActionPopup('Form assignment deleted.');
    } catch {
      setActionPopup('Failed to delete form assignment.');
    } finally {
      setPendingDeleteAssignmentId(null);
    }
  };

  const kpis = overview?.kpis || {};
  const charts = overview?.charts || {};
  const counts = dashSummary?.counts || {};

  return (
    <div
      className="sa-shell"
      style={{
        display: 'grid',
        gridTemplateColumns: `${leftCollapsed ? '72px' : '240px'} minmax(0, 1fr)`,
        transition: 'grid-template-columns 0.22s ease',
        height: '100vh',
        overflow: 'hidden',
        background: '#f1f5f9',
        color: '#0f172a',
        fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
      }}
    >
      {/* LEFT SIDEBAR: Navigation */}
      <aside
        className="sa-left-aside"
        style={{
          background: 'linear-gradient(180deg, #16213e 0%, #0f172a 100%)',
          color: '#ffffff',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: leftCollapsed ? '16px 10px' : '20px 14px',
          borderRight: '1px solid rgba(255,255,255,0.08)',
          height: '100%',
          overflowY: 'auto',
          boxSizing: 'border-box',
        }}
      >
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: leftCollapsed ? 'center' : 'space-between',
              gap: '8px',
              padding: leftCollapsed ? '4px 0 14px' : '4px 8px 18px',
              borderBottom: '1px solid rgba(255,255,255,0.1)',
            }}
          >
            {!leftCollapsed && (
              <div style={{ display: 'grid', gap: '4px', minWidth: 0 }}>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                  }}
                >
                  <img
                    src={logoImg}
                    alt="Kindlecare"
                    style={{ height: '30px', width: 'auto', display: 'block', objectFit: 'contain' }}
                  />
                </div>
                <div
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    color: '#34d399',
                    paddingLeft: '4px',
                  }}
                >
                  Super Admin
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setLeftCollapsed((v) => !v)}
              title={leftCollapsed ? 'Expand Left Sidebar' : 'Minimize Left Sidebar'}
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.18)',
                background: 'rgba(255,255,255,0.08)',
                color: '#cbd5e1',
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              {leftCollapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
            </button>
          </div>

          <nav style={{ marginTop: '18px', display: 'grid', gap: '6px' }}>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  title={item.label}
                  onClick={() => {
                    localStorage.removeItem('uh_sa_patient_id');
                    setActiveNav(item.key);
                    setPatientHistoryModal({ open: false, loading: false, data: null, error: '' });
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: leftCollapsed ? 'center' : 'flex-start',
                    gap: '11px',
                    width: '100%',
                    padding: leftCollapsed ? '11px 0' : '11px 12px',
                    borderRadius: '10px',
                    border: 'none',
                    background: isActive
                      ? 'linear-gradient(90deg, rgba(16, 185, 129, 0.22), rgba(14, 165, 233, 0.16))'
                      : 'transparent',
                    color: isActive ? '#ffffff' : '#cbd5e1',
                    fontSize: '13.5px',
                    fontWeight: isActive ? 600 : 500,
                    textAlign: 'left',
                    cursor: 'pointer',
                    boxShadow: isActive ? 'inset 3px 0 0 #34d399' : 'none',
                  }}
                >
                  <Icon size={17} color={isActive ? '#34d399' : '#94a3b8'} />
                  {!leftCollapsed && <span>{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        <div style={{ display: 'grid', gap: '8px', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '14px' }}>
          {!leftCollapsed && (
            <div style={{ padding: '0 6px 4px', fontSize: '12px', color: '#94a3b8' }}>
              Signed in as <strong style={{ color: '#e2e8f0' }}>{user?.full_name || user?.username}</strong>
            </div>
          )}
          {selectedCenter && (
            <button
              type="button"
              title="Open Center Portal"
              onClick={() => onOpenCenterPortal(selectedCenter)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '7px',
                padding: leftCollapsed ? '9px 0' : '9px 12px',
                borderRadius: '8px',
                border: '1px solid rgba(52, 211, 153, 0.45)',
                background: 'rgba(16, 185, 129, 0.14)',
                color: '#a7f3d0',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <ExternalLink size={14} />
              {!leftCollapsed && 'Open Center Portal'}
            </button>
          )}
          <button
            type="button"
            title="Logout"
            onClick={onLogout}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '7px',
              padding: leftCollapsed ? '9px 0' : '9px 12px',
              borderRadius: '8px',
              border: '1px solid rgba(255,255,255,0.16)',
              background: 'rgba(255,255,255,0.06)',
              color: '#f8fafc',
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <LogOut size={14} />
            {!leftCollapsed && 'Logout'}
          </button>
        </div>
      </aside>

      {/* RIGHT WORKSPACE: Full-width Top Center Bar + (Main Content | Centers Sidebar) */}
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', minWidth: 0 }}>
        {/* Active Center Header Banner — Expanded all the way to the right end */}
        <div
          className="sa-header"
          style={{
            background: 'linear-gradient(120deg, #1f2d52 0%, #0f4c5c 100%)',
            color: '#ffffff',
            padding: '14px 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '14px',
            flexWrap: 'wrap',
            boxShadow: '0 6px 20px rgba(15, 23, 42, 0.14)',
            borderBottom: '1px solid rgba(255,255,255,0.12)',
            flexShrink: 0,
          }}
        >
          <div style={{ minWidth: 0, flex: '1 1 auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span className="sa-header-title" style={{ fontSize: '17px', fontWeight: 700 }}>
                {centerScope === 'all'
                  ? activeNav === 'dashboard'
                    ? 'All Centers - Overall Network Dashboard'
                    : `All Centers — ${activeNav === 'appointments' ? 'Appointments' : activeNav === 'consultation' ? 'Consultations' : activeNav === 'telecom_appointments' ? 'Tele Consults' : activeNav === 'prescriptions' ? 'Saved Prescriptions' : activeNav === 'logs' ? 'Activity Logs' : 'Settings'}`
                  : selectedCenter
                  ? selectedCenter.city && !selectedCenter.name.toLowerCase().startsWith(selectedCenter.city.toLowerCase())
                    ? `${selectedCenter.city} — ${selectedCenter.name}`
                    : selectedCenter.name
                  : 'Select a Center'}
              </span>
            </div>
            {centerScope === 'all' ? (
              <div className="mob-hide-text" style={{ fontSize: '12.5px', color: 'rgba(255,255,255,0.82)', marginTop: '4px' }}>
                Combined metrics across all {clinics.length} Utage &amp; Umang centers • Select any center on the right to view its individual dashboard.
              </div>
            ) : selectedCenter && (
              <div className="mob-hide-text" style={{ fontSize: '12.5px', color: 'rgba(255,255,255,0.8)', marginTop: '4px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                <span>{selectedCenter.address}</span>
                <span>•</span>
                <span>
                  Assigned Admin:{' '}
                  <strong style={{ color: '#a7f3d0' }}>
                    {selectedCenterAdmins.length > 0
                      ? selectedCenterAdmins.map((a) => a.username).join(', ')
                      : 'Unassigned'}
                  </strong>
                </span>
              </div>
            )}
          </div>
          <div className="sa-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {activeNav !== 'dashboard' && !patientHistoryModal.open && (
              <button
                type="button"
                title="Back to Dashboard"
                className="mob-icon-btn"
                onClick={() => setActiveNav('dashboard')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  borderRadius: '8px',
                  border: '1px solid rgba(255,255,255,0.28)',
                  background: 'rgba(255,255,255,0.12)',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <ChevronLeft size={15} />
                <span className="mob-hide-text">Back to Dashboard</span>
              </button>
            )}
            <div className="mob-hide-text" style={{ fontSize: '12px', fontWeight: 600, background: 'rgba(255,255,255,0.12)', padding: '6px 12px', borderRadius: '8px' }}>
              {NAV_ITEMS.find((n) => n.key === activeNav)?.label}
            </div>

            {/* Super Admin Alerts & Completion Notifications */}
            <div data-sa-popover="true" style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => {
                  setAlertsOpen((prev) => !prev);
                  loadAlerts();
                }}
                title="Super Admin Alerts"
                style={{
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  border: '1px solid rgba(255,255,255,0.2)',
                  background: alertsOpen ? 'rgba(255,255,255,0.22)' : 'rgba(15, 23, 42, 0.42)',
                  color: '#ffffff',
                  cursor: 'pointer',
                }}
              >
                <Bell size={16} />
                {alertsData.unread_count > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '-5px',
                      right: '-5px',
                      minWidth: '18px',
                      height: '18px',
                      borderRadius: '999px',
                      background: '#ef4444',
                      color: '#ffffff',
                      fontSize: '10px',
                      fontWeight: 700,
                      display: 'grid',
                      placeItems: 'center',
                      padding: '0 4px',
                    }}
                  >
                    {alertsData.unread_count > 99 ? '99+' : alertsData.unread_count}
                  </span>
                )}
              </button>

              {alertsOpen && (
                <div
                  className="sa-alerts-dropdown"
                  style={{
                    position: 'absolute',
                    top: '44px',
                    right: 0,
                    width: '360px',
                    maxWidth: '90vw',
                    background: '#ffffff',
                    color: '#0f172a',
                    borderRadius: '14px',
                    boxShadow: '0 20px 50px rgba(15, 23, 42, 0.28)',
                    border: '1px solid #e2e8f0',
                    zIndex: 1200,
                    overflow: 'hidden',
                  }}
                >
                  <div style={{ padding: '12px 14px', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', display: 'grid', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '13.5px', fontWeight: 700 }}>Super Admin Alerts</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {alertsData.unread_count > 0 && (
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await updateSuperAdminAlerts({ mark_all_read: true });
                              setAlertsData(res);
                            }}
                            style={{ background: 'none', border: 'none', color: '#2563eb', fontSize: '11.5px', fontWeight: 600, cursor: 'pointer' }}
                          >
                            Mark all read
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setAlertsOpen(false)}
                          style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', padding: '2px' }}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>

                    <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', color: '#475569', cursor: 'pointer' }}>
                      <span>Receive Alerts on Session/Appt Completion</span>
                      <input
                        type="checkbox"
                        checked={Boolean(alertsData.receive_alerts)}
                        onChange={async (e) => {
                          const res = await updateSuperAdminAlerts({ receive_alerts: e.target.checked });
                          setAlertsData(res);
                        }}
                      />
                    </label>
                  </div>

                  <div style={{ maxHeight: '320px', overflowY: 'auto' }}>
                    {(!alertsData.alerts || alertsData.alerts.length === 0) ? (
                      <div style={{ padding: '24px 16px', textAlign: 'center', fontSize: '12.5px', color: '#64748b' }}>
                        No alerts yet. Completed sessions and doctor notifications will appear here.
                      </div>
                    ) : (
                      alertsData.alerts.map((al) => (
                        <div
                          key={al.id}
                          onClick={async () => {
                            if (!al.is_read) {
                              const res = await updateSuperAdminAlerts({ alert_id: al.id });
                              setAlertsData(res);
                            }
                          }}
                          style={{
                            padding: '10px 14px',
                            borderBottom: '1px solid #f1f5f9',
                            background: al.is_read ? '#ffffff' : '#eff6ff',
                            cursor: al.is_read ? 'default' : 'pointer',
                            display: 'grid',
                            gap: '3px',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                            <span
                              style={{
                                fontSize: '10.5px',
                                fontWeight: 700,
                                padding: '2px 6px',
                                borderRadius: '999px',
                                background: al.alert_type === 'doctor_notify' ? '#fef3c7' : '#dcfce7',
                                color: al.alert_type === 'doctor_notify' ? '#92400e' : '#166534',
                              }}
                            >
                              {al.alert_type === 'doctor_notify' ? 'Doctor Alert' : 'Completed'}
                            </span>
                            <span style={{ fontSize: '10.5px', color: '#94a3b8' }}>
                              {al.created_at?.slice(0, 16).replace('T', ' ')}
                            </span>
                          </div>
                          <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#0f172a' }}>{al.title}</div>
                          <div style={{ fontSize: '11.5px', color: '#475569', lineHeight: 1.4 }}>{al.message}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 9-dots Quick Actions: hover or click expands big 3D icons from this position to the left */}
            <div
              data-sa-popover="true"
              onMouseEnter={() => {
                if (typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches) {
                  setQuickMenuOpen(true);
                }
              }}
              onMouseLeave={() => {
                if (typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches) {
                  setQuickMenuOpen(false);
                }
              }}
              style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                padding: '5px',
                borderRadius: '12px',
                background: 'rgba(15, 23, 42, 0.42)',
                border: '1px solid rgba(255,255,255,0.16)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.1)',
              }}
            >
              {quickMenuOpen && (
                <div
                  className="sa-grid-popover"
                  style={{
                    position: 'absolute',
                    right: '100%',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    paddingRight: '10px',
                    zIndex: 60,
                  }}
                >
                  <div
                    className="sa-grid-popover-inner"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '2px 0',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {[
                      {
                        label: 'Doctor',
                        icon: DoctorTileIcon,
                        onClick: () => {
                          setQuickMenuOpen(false);
                          setAdminErr('');
                          setAdminMsg('');
                          setAddDoctorModalOpen(true);
                        },
                      },
                      {
                        label: 'Frontdesk',
                        icon: FrontdeskTileIcon,
                        onClick: () => {
                          setQuickMenuOpen(false);
                          setActiveNav('appointments');
                        },
                      },
                      {
                        label: 'Admin',
                        icon: AdminTileIcon,
                        onClick: () => {
                          setQuickMenuOpen(false);
                          setActiveNav('settings');
                          setSettingsSubTab('admins');
                        },
                      },
                      {
                        label: 'Lab',
                        icon: LabTileIcon,
                        onClick: () => {
                          setQuickMenuOpen(false);
                          setSelectedDocForForms(doctorsList[0] || null);
                          setDoctorFormsModalOpen(true);
                        },
                      },
                      {
                        label: 'IPD',
                        icon: IpdTileIcon,
                        onClick: () => {
                          setQuickMenuOpen(false);
                          setActiveNav('consultation');
                        },
                      },
                      {
                        label: 'Reports',
                        icon: ReportsTileIcon,
                        onClick: () => {
                          setQuickMenuOpen(false);
                          setReportsModalOpen(true);
                        },
                      },
                      {
                        label: 'Pharmacy',
                        icon: PharmacyTileIcon,
                        onClick: () => {
                          setQuickMenuOpen(false);
                          setActiveNav('settings');
                          setSettingsSubTab('templates');
                        },
                      },
                      {
                        label: 'Robin',
                        icon: RobinTileIcon,
                        onClick: () => {
                          setQuickMenuOpen(false);
                          setActiveNav('dashboard');
                          loadCenterDashboard();
                        },
                      },
                    ].map((tile, idx, arr) => {
                      const TileIcon = tile.icon;
                      const rtlDelay = (arr.length - 1 - idx) * 0.035;
                      return (
                        <motion.button
                          key={tile.label}
                          type="button"
                          initial={{ opacity: 0, x: 24, scale: 0.7 }}
                          animate={{ opacity: 1, x: 0, scale: 1 }}
                          transition={{ type: 'spring', stiffness: 420, damping: 24, delay: rtlDelay }}
                          whileHover={{ y: -3, scale: 1.07 }}
                          whileTap={{ scale: 0.94 }}
                          onClick={tile.onClick}
                          style={{
                            width: '62px',
                            height: '54px',
                            borderRadius: '13px',
                            border: '1px solid rgba(255,255,255,0.9)',
                            background: 'linear-gradient(160deg, rgba(255,255,255,0.98) 0%, rgba(241,245,249,0.95) 100%)',
                            boxShadow: '0 6px 16px rgba(15, 23, 42, 0.28), 0 3px 0 #cbd5e1, inset 0 1px 0 #ffffff',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '2px',
                            cursor: 'pointer',
                            padding: '3px',
                            flexShrink: 0,
                          }}
                        >
                          <div style={{ transform: 'scale(0.84)', display: 'grid', placeItems: 'center', lineHeight: 0 }}>
                            <TileIcon />
                          </div>
                          <span style={{ fontSize: '9.5px', fontWeight: 700, color: '#1e293b', lineHeight: 1 }}>
                            {tile.label}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setQuickMenuOpen((v) => !v)}
                title="Quick Actions (Doctors & Forms)"
                style={{
                  ...threeDIconBtnBase,
                  background: quickMenuOpen
                    ? 'linear-gradient(145deg, #10b981, #047857)'
                    : 'linear-gradient(145deg, #334155, #1e293b)',
                  boxShadow: quickMenuOpen
                    ? '0 4px 0 #065f46, 0 6px 14px rgba(16, 185, 129, 0.38), inset 0 1px 0 rgba(255,255,255,0.35)'
                    : '0 4px 0 #0f172a, 0 6px 12px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.22)',
                }}
              >
                <Grip size={18} />
              </button>
            </div>
          </div>
        </div>

        {/* Lower Split: Main Content (Left) | Centers Sidebar Moved Down (Right) */}
        <div
          className="sa-lower-split"
          style={{
            display: 'grid',
            gridTemplateColumns: `minmax(0, 1fr) ${rightCollapsed ? '66px' : '295px'}`,
            transition: 'grid-template-columns 0.22s ease',
            flex: 1,
            minHeight: 0,
            overflow: 'hidden',
          }}
        >
      {/* MAIN CONTENT AREA */}
      <main
        className="sa-main"
        style={{
          padding: activeNav === 'settings' ? '16px 24px' : '22px 26px',
          overflowY: activeNav === 'settings' ? 'hidden' : 'auto',
          display: activeNav === 'settings' ? 'flex' : 'grid',
          flexDirection: 'column',
          gap: '18px',
          alignContent: 'start',
          minHeight: 0,
        }}
      >

        {/* FULL-PAGE PATIENT DETAIL & COMPLETE HISTORY VIEW */}
        {patientHistoryModal.open ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '14px', minWidth: 0, width: '100%' }}>
            {/* Top Back & Patient Hero Header */}
            <div
              style={{
                background: 'linear-gradient(135deg, #0f2544 0%, #0f4c5c 100%)',
                color: '#ffffff',
                padding: '16px 18px',
                borderRadius: '14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                flexWrap: 'wrap',
                minWidth: 0,
                boxShadow: '0 8px 24px rgba(15, 37, 68, 0.16)',
              }}
            >
              <div style={{ minWidth: 0, flex: '1 1 220px' }}>
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem('uh_sa_patient_id');
                    setPatientHistoryModal({ open: false, loading: false, data: null, error: '' });
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '5px 11px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255,255,255,0.28)',
                    background: 'rgba(255,255,255,0.12)',
                    color: '#ffffff',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    marginBottom: '10px',
                  }}
                >
                  <ChevronLeft size={14} />
                  Back to {NAV_ITEMS.find((n) => n.key === activeNav)?.label || 'List'}
                </button>
                <div style={{ fontSize: '21px', fontWeight: 800, letterSpacing: '-0.01em' }}>
                  {patientHistoryModal.data?.patient?.full_name || 'Patient Complete Record'}
                </div>
                {patientHistoryModal.data?.patient && (
                  <div style={{ fontSize: '12.5px', color: 'rgba(226, 232, 240, 0.9)', marginTop: '4px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                    <span>Code: <strong style={{ color: '#6ee7b7' }}>{patientHistoryModal.data.patient.patient_code}</strong></span>
                    <span>• {patientHistoryModal.data.patient.age} {patientHistoryModal.data.patient.age_unit || 'Years'} / {patientHistoryModal.data.patient.gender}</span>
                    <span>• Phone: {patientHistoryModal.data.patient.phone}</span>
                    {patientHistoryModal.data.patient.guardian_name && (
                      <span>• Parent/Guardian: {patientHistoryModal.data.patient.guardian_name}</span>
                    )}
                    {(patientHistoryModal.data.patient.clinic_name || (centerScope === 'single' && selectedCenter?.name)) && (
                      <span>• Center: {patientHistoryModal.data.patient.clinic_name || selectedCenter?.name}</span>
                    )}
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                {patientHistoryModal.data?.patient?.blood_group && (
                  <span style={{ padding: '6px 12px', borderRadius: '8px', background: 'rgba(255,255,255,0.14)', fontSize: '12px', fontWeight: 700, marginRight: '4px' }}>
                    Blood Group: {patientHistoryModal.data.patient.blood_group}
                  </span>
                )}
                {[
                  { key: 'all', label: 'All' },
                  { key: 'history', label: 'Visit History' },
                  { key: 'lab', label: 'Lab & Tests' },
                  { key: 'therapy', label: 'Therapy Sessions' },
                  { key: 'ai', label: 'AI Summary' },
                  { key: 'billing', label: 'Billing' },
                ].map((flt) => {
                  const active = patientDetailFilter === flt.key;
                  return (
                    <button
                      key={flt.key}
                      type="button"
                      onClick={() => setPatientDetailFilter(flt.key)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '999px',
                        border: active ? '1px solid #34d399' : '1px solid rgba(255,255,255,0.25)',
                        background: active ? '#10b981' : 'rgba(255,255,255,0.1)',
                        color: '#ffffff',
                        fontSize: '12px',
                        fontWeight: active ? 700 : 600,
                        cursor: 'pointer',
                      }}
                    >
                      {flt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {patientHistoryModal.loading ? (
              <div style={{ ...cardStyle, padding: '40px', textAlign: 'center', color: '#64748b', fontSize: '14px' }}>
                Loading complete patient profile, AI summaries, and visit history...
              </div>
            ) : patientHistoryModal.error ? (
              <div style={{ padding: '20px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', color: '#b91c1c', fontSize: '13px' }}>
                {patientHistoryModal.error}
              </div>
            ) : patientHistoryModal.data ? (
              (() => {
                const { patient, summary, appointments: ptAppts = [], visits: ptVisits = [], bills = [], reminders = [] } = patientHistoryModal.data;
                const chronologicalVisits = [...ptVisits].sort(
                  (a, b) => (a.visit_number || 0) - (b.visit_number || 0) || String(a.visit_date || '').localeCompare(String(b.visit_date || ''))
                );
                const chronologicalAppts = [...ptAppts].sort(
                  (a, b) => String(a.scheduled_date || '').localeCompare(String(b.scheduled_date || '')) || (a.id - b.id)
                );
                const aiEntries = chronologicalAppts.filter(
                  (a) => (a.ai_summary && Object.keys(a.ai_summary).length > 0) || a.transcript
                );

                return (
                  <>
                    {/* Summary KPIs */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: '10px', minWidth: 0 }}>
                      <div style={cardStyle}>
                        <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600 }}>Total Clinical Visits</div>
                        <div style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
                          {chronologicalVisits.length || patient.total_visits || 0}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#0d9488', marginTop: '2px' }}>
                          {chronologicalAppts.length} total appointments
                        </div>
                      </div>
                      <div style={cardStyle}>
                        <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600 }}>Total Billed</div>
                        <div style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
                          ₹{Number(summary?.total_billed || 0).toLocaleString('en-IN')}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>{bills.length} invoices</div>
                      </div>
                      <div style={cardStyle}>
                        <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600 }}>Total Paid</div>
                        <div style={{ fontSize: '22px', fontWeight: 800, color: '#059669', marginTop: '4px' }}>
                          ₹{Number(summary?.total_paid || 0).toLocaleString('en-IN')}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>{summary?.last_payment_text || ''}</div>
                      </div>
                      <div style={cardStyle}>
                        <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600 }}>Pending Balance</div>
                        <div style={{ fontSize: '22px', fontWeight: 800, color: summary?.total_due > 0 ? '#d97706' : '#059669', marginTop: '4px' }}>
                          ₹{Number(summary?.total_due || 0).toLocaleString('en-IN')}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>{summary?.next_appt_text || ''}</div>
                      </div>
                    </div>

                    {/* Full Demographics & Contact Details */}
                    {patientDetailFilter === 'all' && (
                    <div style={{ ...cardStyle, minWidth: 0 }}>
                      <h3 style={{ ...sectionTitleStyle, marginBottom: '10px' }}>Patient Profile &amp; Contact Details</h3>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '10px', fontSize: '13px', color: '#334155' }}>
                        <div><strong>Full Name:</strong> {patient.salutation ? `${patient.salutation} ` : ''}{patient.full_name}</div>
                        <div><strong>Patient ID:</strong> {patient.patient_code}</div>
                        <div><strong>DOB:</strong> {patient.date_of_birth || 'Not specified'}</div>
                        <div><strong>Age / Gender:</strong> {patient.age} {patient.age_unit || 'Years'} / {patient.gender}</div>
                        <div><strong>Phone:</strong> {patient.phone}</div>
                        <div><strong>Email:</strong> {patient.email || 'Not specified'}</div>
                        <div><strong>Parent / Guardian:</strong> {patient.guardian_name || 'Not specified'}</div>
                        <div><strong>Address:</strong> {[patient.address, patient.city, patient.pin_code].filter(Boolean).join(', ') || 'Not specified'}</div>
                        {Array.isArray(patient.tags) && patient.tags.length > 0 && (
                          <div style={{ gridColumn: '1 / -1' }}>
                            <strong>Clinical Tags:</strong>{' '}
                            {patient.tags.map((t, i) => (
                              <span key={i} style={{ display: 'inline-block', marginRight: '6px', padding: '2px 8px', borderRadius: '999px', background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', fontSize: '11.5px', fontWeight: 600 }}>
                                {t}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    )}

                    {/* Lab & Tests Filtered Card */}
                    {patientDetailFilter === 'lab' && (
                      <div style={cardStyle}>
                        <h3 style={{ ...sectionTitleStyle, marginBottom: '10px' }}>
                          Lab Tests &amp; Referrals ({chronologicalVisits.filter((v) => v.tests_requested || v.referred_to).length})
                        </h3>
                        {chronologicalVisits.filter((v) => v.tests_requested || v.referred_to).length === 0 ? (
                          <div style={{ fontSize: '13px', color: '#64748b' }}>No lab tests or referrals recorded for this patient.</div>
                        ) : (
                          <div style={{ display: 'grid', gap: '10px' }}>
                            {chronologicalVisits
                              .filter((v) => v.tests_requested || v.referred_to)
                              .map((v, idx) => (
                                <div key={v.id} style={{ padding: '10px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', borderLeft: '4px solid #7c3aed', background: '#faf5ff', fontSize: '13px', display: 'grid', gap: '4px' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                                    <strong style={{ color: '#5b21b6' }}>Visit #{v.visit_number || idx + 1} • {v.visit_date}</strong>
                                    <span style={{ fontSize: '12px', color: '#64748b' }}>Doctor: {v.doctor_name}</span>
                                  </div>
                                  {v.tests_requested && <div><strong>Tests Requested:</strong> {v.tests_requested}</div>}
                                  {v.referred_to && <div><strong>Referred To:</strong> {v.referred_to}</div>}
                                </div>
                              ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Therapy Sessions Filtered Card */}
                    {patientDetailFilter === 'therapy' && (
                      <div style={cardStyle}>
                        <h3 style={{ ...sectionTitleStyle, marginBottom: '10px' }}>
                          Therapy &amp; Assessment Sessions ({chronologicalAppts.length})
                        </h3>
                        {chronologicalAppts.length === 0 ? (
                          <div style={{ fontSize: '13px', color: '#64748b' }}>No therapy sessions found.</div>
                        ) : (
                          <div style={{ display: 'grid', gap: '8px' }}>
                            {chronologicalAppts.map((a) => (
                              <div key={a.id} style={{ padding: '10px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', borderLeft: '4px solid #0284c7', background: '#f0f9ff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '13px' }}>
                                <div>
                                  <div style={{ fontWeight: 700, color: '#0369a1' }}>
                                    {a.scheduled_date} {a.scheduled_time?.slice(0, 5)} • {a.category_label}
                                  </div>
                                  <div style={{ color: '#1e293b', marginTop: '2px' }}>
                                    {a.purpose_display || a.chief_complaint || 'Therapy Session'} • <strong>Doctor:</strong> {a.doctor_name}
                                  </div>
                                  {a.notes && <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>Notes: {a.notes}</div>}
                                </div>
                                <StatusBadge status={a.status} />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* AI Summarized Clinical Data */}
                    {(patientDetailFilter === 'all' || patientDetailFilter === 'ai') && (
                    <div style={{ ...cardStyle, borderColor: '#bae6fd' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                        <Sparkles size={17} color="#0284c7" />
                        <h3 style={sectionTitleStyle}>AI Summarized Clinical Data ({aiEntries.length})</h3>
                      </div>
                      {aiEntries.length === 0 ? (
                        <div style={{ fontSize: '13px', color: '#64748b' }}>
                          No AI conversation summaries recorded for this patient yet.
                        </div>
                      ) : (
                        <div style={{ display: 'grid', gap: '10px' }}>
                          {aiEntries.map((a) => {
                            const ai = a.ai_summary || {};
                            const bullets = ai.summary_bullets || ai.key_points || ai.highlights || [];
                            return (
                              <div key={a.id} style={{ padding: '12px 14px', borderRadius: '10px', background: '#f0f9ff', border: '1px solid #e0f2fe', display: 'grid', gap: '6px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#0369a1' }}>
                                    {a.scheduled_date} • {a.category_label} ({a.doctor_name})
                                  </span>
                                  <span style={{ fontSize: '12px', color: '#475569' }}>
                                    {a.purpose_display || a.chief_complaint}
                                  </span>
                                </div>
                                {ai.suggested_clinical_note && (
                                  <div style={{ fontSize: '13px', color: '#1e293b' }}>
                                    <strong>AI Clinical Note:</strong> {ai.suggested_clinical_note}
                                  </div>
                                )}
                                {Array.isArray(bullets) && bullets.length > 0 && (
                                  <ul style={{ margin: '2px 0 0 18px', padding: 0, fontSize: '12.5px', color: '#334155' }}>
                                    {bullets.map((b, idx) => <li key={idx}>{b}</li>)}
                                  </ul>
                                )}
                                {ai.follow_up && (
                                  <div style={{ fontSize: '12.5px', color: '#0f766e' }}>
                                    <strong>Follow-up Plan:</strong> {ai.follow_up}
                                  </div>
                                )}
                                {a.transcript && (
                                  <div style={{ fontSize: '12px', color: '#475569', background: '#ffffff', padding: '8px 10px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                                    <strong>Recorded Transcript:</strong> {a.transcript}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    )}

                    {/* Clinical Visit History (1st Visit to Latest) */}
                    {(patientDetailFilter === 'all' || patientDetailFilter === 'history') && (
                    <div style={cardStyle}>
                      <h3 style={{ ...sectionTitleStyle, marginBottom: '10px' }}>
                        Clinical Visit History (1st Visit to Latest) ({chronologicalVisits.length})
                      </h3>
                      {chronologicalVisits.length === 0 ? (
                        <div style={{ fontSize: '13px', color: '#64748b' }}>No clinical Visit Pad records yet.</div>
                      ) : (
                        <div style={{ display: 'grid', gap: '10px' }}>
                          {chronologicalVisits.map((v, idx) => (
                            <div key={v.id} style={{ padding: '12px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', borderLeft: '4px solid #0d9488', background: '#f8fafc', display: 'grid', gap: '6px', fontSize: '13px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                <span style={{ fontWeight: 800, color: '#0f4c5c' }}>
                                  Visit #{v.visit_number || idx + 1} • {v.visit_date}
                                </span>
                                <span style={{ fontSize: '12px', color: '#475569', fontWeight: 600 }}>
                                  Doctor: {v.doctor_name}
                                </span>
                              </div>
                              {v.chief_complaints && <div><strong>Chief Complaints:</strong> {v.chief_complaints}</div>}
                              {v.diagnosis && <div><strong>Diagnosis:</strong> {v.diagnosis}</div>}
                              {Array.isArray(v.prescriptions) && v.prescriptions.length > 0 && (
                                <div>
                                  <strong>Prescriptions:</strong>{' '}
                                  {v.prescriptions.map((rx, rIdx) => (
                                    <span key={rIdx} style={{ display: 'inline-block', marginRight: '6px', marginTop: '3px', padding: '2px 8px', borderRadius: '5px', background: '#ecfdf5', border: '1px solid #a7f3d0', fontSize: '12px', color: '#065f46' }}>
                                      {rx.medicine || rx.name} {rx.dosage ? `(${rx.dosage})` : ''} {rx.duration ? `• ${rx.duration}` : ''}
                                    </span>
                                  ))}
                                </div>
                              )}
                              {v.advice && <div><strong>Advice:</strong> {v.advice}</div>}
                              {v.tests_requested && <div><strong>Tests Requested:</strong> {v.tests_requested}</div>}
                              {v.referred_to && <div><strong>Referred To:</strong> {v.referred_to}</div>}
                              {v.next_visit_date && <div style={{ color: '#0369a1' }}><strong>Next Visit:</strong> {v.next_visit_date}</div>}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    )}

                    {/* All Appointments & Tele-Consults (1st to Latest) */}
                    {(patientDetailFilter === 'all' || patientDetailFilter === 'history') && (
                    <div style={cardStyle}>
                      <h3 style={{ ...sectionTitleStyle, marginBottom: '10px' }}>
                        All Appointments &amp; Tele-Consults (1st to Latest) ({chronologicalAppts.length})
                      </h3>
                      {chronologicalAppts.length === 0 ? (
                        <div style={{ fontSize: '13px', color: '#64748b' }}>No appointments found.</div>
                      ) : (
                        <>
                          <div className="rx-table-desktop" style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                              <thead>
                                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                                  <th style={thStyle}>Date &amp; Time</th>
                                  <th style={thStyle}>Type</th>
                                  <th style={thStyle}>Doctor</th>
                                  <th style={thStyle}>Purpose / Notes</th>
                                  <th style={thStyle}>Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                {chronologicalAppts.map((a) => (
                                  <tr key={a.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                    <td style={tdStyle}>{a.scheduled_date} {a.scheduled_time?.slice(0, 5)}</td>
                                    <td style={tdStyle}>{a.category_label}</td>
                                    <td style={tdStyle}>{a.doctor_name}</td>
                                    <td style={tdStyle}>
                                      <div>{a.purpose_display || a.chief_complaint || '-'}</div>
                                      {a.notes && <div style={{ fontSize: '11.5px', color: '#64748b' }}>Notes: {a.notes}</div>}
                                    </td>
                                    <td style={tdStyle}><StatusBadge status={a.status} /></td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          <div className="rx-cards-mobile" style={{ display: 'none' }}>
                            {chronologicalAppts.map((a) => (
                              <div
                                key={a.id}
                                style={{
                                  background: '#f8fafc',
                                  border: '1px solid #e2e8f0',
                                  borderRadius: '10px',
                                  padding: '10px 12px',
                                  display: 'grid',
                                  gap: '6px',
                                  fontSize: '12px',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                                  <span style={{ fontWeight: 700, color: '#0f172a' }}>
                                    {a.scheduled_date} • {a.scheduled_time?.slice(0, 5)}
                                  </span>
                                  <StatusBadge status={a.status} />
                                </div>
                                <div style={{ fontSize: '11.5px', color: '#475569' }}>
                                  <strong>{a.category_label}</strong>{a.doctor_name ? ` • ${a.doctor_name}` : ''}
                                </div>
                                <div style={{ fontSize: '12px', color: '#1e293b', wordBreak: 'break-word' }}>
                                  {a.purpose_display || a.chief_complaint || '-'}
                                </div>
                                {a.notes && (
                                  <div style={{ fontSize: '11.5px', color: '#64748b', wordBreak: 'break-word', background: '#ffffff', padding: '6px 8px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                                    <strong>Notes:</strong> {a.notes}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                    )}

                    {/* Billing Invoices & Reminders */}
                    {(patientDetailFilter === 'all' || patientDetailFilter === 'billing') && (bills.length > 0 || reminders.length > 0) && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '14px' }}>
                        <div style={cardStyle}>
                          <h3 style={{ ...sectionTitleStyle, marginBottom: '10px' }}>Billing &amp; Invoices ({bills.length})</h3>
                          <div style={{ display: 'grid', gap: '8px', fontSize: '12.5px' }}>
                            {bills.map((b) => (
                              <div key={b.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                                <div>
                                  <div style={{ fontWeight: 700, color: '#0f172a' }}>{b.service_name}</div>
                                  <div style={{ fontSize: '11px', color: '#64748b' }}>{b.bill_number} • {b.bill_date}</div>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                  <div style={{ fontWeight: 700 }}>₹{Number(b.net_amount).toLocaleString('en-IN')}</div>
                                  <div style={{ fontSize: '11px', color: b.status === 'paid' ? '#059669' : '#d97706', fontWeight: 700 }}>
                                    Paid: ₹{Number(b.paid_amount).toLocaleString('en-IN')} ({b.status})
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                        <div style={cardStyle}>
                          <h3 style={{ ...sectionTitleStyle, marginBottom: '10px' }}>Follow-up &amp; Payment Reminders ({reminders.length})</h3>
                          {reminders.length === 0 ? (
                            <div style={{ fontSize: '12.5px', color: '#64748b' }}>No reminders scheduled.</div>
                          ) : (
                            <div style={{ display: 'grid', gap: '8px', fontSize: '12.5px' }}>
                              {reminders.map((r) => (
                                <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                                  <div>
                                    <div style={{ fontWeight: 700 }}>{r.title}</div>
                                    <div style={{ fontSize: '11px', color: '#64748b' }}>Due: {r.due_date} • {r.channel}</div>
                                  </div>
                                  <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#0369a1' }}>{r.status}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()
            ) : null}
          </div>
        ) : (
          <>
        {/* TAB 1: DASHBOARD */}
        {activeNav === 'dashboard' && (
          <div style={{ display: 'grid', gap: '18px' }}>
            {loadingDash && !overview ? (
              <div style={cardStyle}>Loading center dashboard metrics...</div>
            ) : (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '12px' }}>
                  <KpiCard
                    index={0}
                    label="Registered Patients"
                    value={kpis.registered_patients ?? selectedCenter?.patient_count ?? 0}
                    sub={`${kpis.total_visits_recorded ?? 0} total clinical visits`}
                    icon={Users}
                    accent="#2563eb"
                  />
                  <KpiCard
                    index={1}
                    label="Today's Appointments"
                    value={kpis.today_total ?? counts.all ?? 0}
                    sub={`${kpis.today_pending ?? counts.pending ?? 0} pending • ${kpis.today_complete ?? counts.reviewed ?? 0} reviewed`}
                    icon={Calendar}
                    accent="#7c3aed"
                  />
                  <KpiCard
                    index={2}
                    label="Revenue Collected"
                    value={formatCurrency(kpis.total_paid)}
                    sub={`Today Paid: ${formatCurrency(kpis.today_paid)}`}
                    icon={IndianRupee}
                    accent="#059669"
                  />
                  <KpiCard
                    index={3}
                    label="Pending Balance (Due)"
                    value={formatCurrency(kpis.total_due)}
                    sub={`Out of ${formatCurrency(kpis.total_billed)} billed`}
                    icon={IndianRupee}
                    accent="#d97706"
                  />
                  <KpiCard
                    index={4}
                    label="Active Reminders"
                    value={kpis.active_reminders ?? 0}
                    sub="Payment & follow-up alerts"
                    icon={CheckCircle2}
                    accent="#0284c7"
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '14px' }}>
                  {/* 2027 Animated SVG Revenue & Collection Trend */}
                  <motion.div
                    key={`trend-${centerScope === 'all' ? 'all' : selectedCenter?.id}`}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    style={{
                      ...cardStyle,
                      background: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',
                      border: '1px solid #dbe4f0',
                      display: 'flex',
                      flexDirection: 'column',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                      <h3 style={sectionTitleStyle}>Center Revenue &amp; Collection Trend</h3>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '11px', fontWeight: 700 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#2563eb' }}>
                          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#3b82f6' }} />
                          Billed
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#059669' }}>
                          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981' }} />
                          Collected
                        </span>
                      </div>
                    </div>
                    {(charts.line_series || []).length === 0 ? (
                      <div style={{ fontSize: '13px', color: '#64748b', marginTop: '12px' }}>No billing history for this center yet.</div>
                    ) : (
                      <AnimatedRevenueTrendChart series={charts.line_series} />
                    )}
                  </motion.div>

                  {/* 2027 Animated Therapy & Service Revenue */}
                  <motion.div
                    key={`services-${centerScope === 'all' ? 'all' : selectedCenter?.id}`}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.06 }}
                    style={{
                      ...cardStyle,
                      background: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',
                      border: '1px solid #dbe4f0',
                      display: 'flex',
                      flexDirection: 'column',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                      <h3 style={sectionTitleStyle}>Therapy &amp; Service Revenue</h3>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '11px', fontWeight: 700 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#059669' }}>
                          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981' }} />
                          Paid
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#d97706' }}>
                          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#f59e0b' }} />
                          Due
                        </span>
                      </div>
                    </div>
                    {(charts.bar_series || []).length === 0 ? (
                      <div style={{ fontSize: '13px', color: '#64748b', marginTop: '12px' }}>No service revenue recorded for this center yet.</div>
                    ) : (
                      <AnimatedServiceBars services={charts.bar_series.slice(0, 6)} />
                    )}
                  </motion.div>
                </div>

                {/* Row 3: Today's Priority Queue & Top Pending Balance Accounts */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '14px' }}>
                  <motion.div
                    key={`queue-${centerScope === 'all' ? 'all' : selectedCenter?.id}`}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.1 }}
                    style={cardStyle}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <h3 style={sectionTitleStyle}>Today&apos;s Priority Queue</h3>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 700, color: '#059669', background: '#ecfdf5', padding: '3px 9px', borderRadius: '999px' }}>
                        <motion.span
                          animate={{ scale: [1, 1.4, 1], opacity: [1, 0.45, 1] }}
                          transition={{ duration: 1.8, repeat: Infinity }}
                          style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#10b981', display: 'inline-block' }}
                        />
                        Live Queue
                      </span>
                    </div>
                    {(overview?.priority_queue || []).length === 0 ? (
                      <div style={{ fontSize: '13px', color: '#64748b', marginTop: '10px' }}>No active appointments in today&apos;s queue.</div>
                    ) : (
                      <div style={{ display: 'grid', gap: '8px', marginTop: '12px' }}>
                        {overview.priority_queue.map((q, idx) => (
                          <motion.div
                            key={q.id}
                            initial={{ opacity: 0, x: -8 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: idx * 0.05 }}
                            whileHover={{ x: 4, boxShadow: '0 6px 16px rgba(15, 23, 42, 0.06)' }}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              padding: '10px 12px',
                              borderRadius: '10px',
                              background: 'linear-gradient(135deg, #f8fafc, #ffffff)',
                              border: '1px solid #e2e8f0',
                              fontSize: '12.5px',
                              cursor: 'default',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              <span style={{ width: '28px', height: '28px', borderRadius: '8px', background: 'linear-gradient(135deg, #1f2d52, #2563eb)', color: '#fff', fontSize: '11.5px', fontWeight: 800, display: 'grid', placeItems: 'center' }}>
                                #{q.token_number}
                              </span>
                              <div>
                                <div style={{ fontWeight: 700, color: '#0f172a' }}>{q.patient_name}</div>
                                <div style={{ fontSize: '11px', color: '#64748b' }}>
                                  {q.patient_code} • {q.purpose_display || q.chief_complaint || 'Consultation'}
                                </div>
                              </div>
                            </div>
                            <StatusBadge status={q.status} />
                          </motion.div>
                        ))}
                      </div>
                    )}
                  </motion.div>

                  <motion.div
                    key={`dues-${centerScope === 'all' ? 'all' : selectedCenter?.id}`}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.14 }}
                    style={cardStyle}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <h3 style={sectionTitleStyle}>Top Pending Balance Accounts</h3>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: '#b45309', background: '#fef3c7', padding: '3px 9px', borderRadius: '999px' }}>
                        Follow-Up
                      </span>
                    </div>
                    {(overview?.pending_accounts || []).length === 0 ? (
                      <div style={{ fontSize: '13px', color: '#64748b', marginTop: '10px' }}>No pending dues for this center.</div>
                    ) : (
                      <div style={{ display: 'grid', gap: '8px', marginTop: '12px' }}>
                        {overview.pending_accounts.map((acc, idx) => (
                          <motion.div
                            key={acc.patient_id}
                            initial={{ opacity: 0, x: 8 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: idx * 0.05 }}
                            whileHover={{ x: 4, boxShadow: '0 6px 16px rgba(217, 119, 6, 0.12)' }}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              padding: '10px 12px',
                              borderRadius: '10px',
                              background: 'linear-gradient(135deg, #fffbeb 0%, #ffffff 100%)',
                              border: '1px solid #fde68a',
                              fontSize: '12.5px',
                            }}
                          >
                            <div>
                              <div style={{ fontWeight: 700, color: '#0f172a' }}>{acc.full_name}</div>
                              <div style={{ fontSize: '11px', color: '#64748b' }}>
                                {acc.patient_code} • {acc.phone} • {acc.reminder_title}
                              </div>
                            </div>
                            <div style={{ fontWeight: 800, color: '#b45309', background: '#fef3c7', padding: '4px 10px', borderRadius: '8px', fontSize: '12.5px' }}>
                              {formatCurrency(acc.total_due)}
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    )}
                  </motion.div>
                </div>

                {/* Center-Wise Breakdown when viewing All Centers */}
                {centerScope === 'all' && Array.isArray(overview?.per_center) && overview.per_center.length > 0 && (
                  <div style={cardStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                      <h3 style={sectionTitleStyle}>Center-Wise Breakdown (Click a Center to Switch)</h3>
                      <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                        {overview.per_center.length} active branches
                      </span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '12px' }}>
                      {overview.per_center.map(({ clinic: cItem, kpis: cKpis }) => (
                        <button
                          key={cItem.id}
                          type="button"
                          onClick={() => {
                            setCenterScope('single');
                            setSelectedCenter(cItem);
                          }}
                          style={{
                            textAlign: 'left',
                            padding: '12px 14px',
                            borderRadius: '11px',
                            border: '1px solid #cbd5e1',
                            background: '#f8fafc',
                            cursor: 'pointer',
                            display: 'grid',
                            gap: '6px',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
                              {cItem.city || cItem.name}
                            </span>
                            <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', background: '#e0f2fe', color: '#0369a1' }}>
                              {cItem.clinic_code}
                            </span>
                          </div>
                          <div style={{ fontSize: '11.5px', color: '#475569' }}>
                            Patients: <strong>{cKpis.registered_patients ?? 0}</strong> • Today: <strong>{cKpis.today_total ?? 0}</strong>
                          </div>
                          <div style={{ fontSize: '12px', display: 'flex', justifyContent: 'space-between', marginTop: '2px' }}>
                            <span style={{ color: '#059669', fontWeight: 700 }}>Paid: {formatCurrency(cKpis.total_paid)}</span>
                            <span style={{ color: '#d97706', fontWeight: 700 }}>Due: {formatCurrency(cKpis.total_due)}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 2: CONSULTATION */}
        {activeNav === 'consultation' && (
          <div style={cardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', marginBottom: '14px' }}>
              <h3 style={sectionTitleStyle}>
                Consultation: {centerScope === 'all' ? 'All Centers' : selectedCenter?.name}
              </h3>
              <div className="mob-one-row" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <div
                  onClick={(e) => {
                    const inp = e.currentTarget.querySelector('input[type="date"]');
                    inp?.focus();
                    inp?.showPicker?.();
                  }}
                  title={consultFrom || 'From Date'}
                  className="mob-date-trigger"
                  style={{
                    position: 'relative',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    height: '34px',
                    padding: '0 10px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    fontSize: '12.5px',
                    color: '#334155',
                    cursor: 'pointer',
                  }}
                >
                  <Calendar size={14} color="#475569" />
                  <span className="mob-hide-text">{consultFrom || 'From'}</span>
                  <input
                    type="date"
                    value={consultFrom}
                    onChange={(e) => setConsultFrom(e.target.value)}
                    aria-label="From Date"
                    style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
                  />
                </div>
                <div
                  onClick={(e) => {
                    const inp = e.currentTarget.querySelector('input[type="date"]');
                    inp?.focus();
                    inp?.showPicker?.();
                  }}
                  title={consultTo || 'To Date'}
                  className="mob-date-trigger"
                  style={{
                    position: 'relative',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    height: '34px',
                    padding: '0 10px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    fontSize: '12.5px',
                    color: '#334155',
                    cursor: 'pointer',
                  }}
                >
                  <Calendar size={14} color="#475569" />
                  <span className="mob-hide-text">{consultTo || 'To'}</span>
                  <input
                    type="date"
                    value={consultTo}
                    onChange={(e) => setConsultTo(e.target.value)}
                    aria-label="To Date"
                    style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
                  />
                </div>
                <div className="mob-search-flex" style={{ position: 'relative' }}>
                  <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                  <input
                    value={consultSearch}
                    onChange={(e) => setConsultSearch(e.target.value)}
                    placeholder="Search patient..."
                    style={{ ...filterInputStyle, paddingLeft: '30px', width: '100%', boxSizing: 'border-box' }}
                  />
                </div>
                <button type="button" onClick={loadCenterConsultations} title="Refresh" className="mob-icon-btn" style={refreshBtnStyle}>
                  <RefreshCw size={14} />
                  <span className="mob-hide-text">Refresh</span>
                </button>
              </div>
            </div>

            {loadingConsults ? (
              <div style={{ fontSize: '13px', color: '#64748b' }}>Loading consultations...</div>
            ) : consultations.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                No consultations found {centerScope === 'all' ? 'across any center' : 'for this center'} in the selected date range.
              </div>
            ) : (
              <>
                <div className="rx-table-desktop" style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                      <th style={thStyle}>Date</th>
                      {centerScope === 'all' && <th style={thStyle}>Center</th>}
                      <th style={thStyle}>Patient</th>
                      <th style={thStyle}>Chief Complaint / Purpose</th>
                      <th style={thStyle}>Doctor</th>
                      <th style={thStyle}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {consultations.map((c) => (
                      <tr
                        key={`${c._centerLabel || 'c'}-${c.id}`}
                        onClick={() => openPatientHistory(c.id)}
                        title="Click to view full patient history & AI summaries"
                        style={{ borderBottom: '1px solid #f1f5f9', cursor: 'pointer', transition: 'background 0.15s' }}
                        onMouseEnter={(e) => { e.currentTarget.style.background = '#f0fdfa'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                      >
                        <td style={tdStyle}>{c.last_visit || c.scheduled_date || c.visit_date || '-'}</td>
                        {centerScope === 'all' && (
                          <td style={tdStyle}>
                            <span style={{ fontSize: '11.5px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: '#f1f5f9', color: '#0f4c5c', whiteSpace: 'nowrap' }}>
                              {c._centerLabel || '-'}
                            </span>
                          </td>
                        )}
                        <td style={tdStyle}>
                          <div style={{ fontWeight: 700, color: '#0f4c5c' }}>{c.full_name || c.patient_name}</div>
                          <div style={{ fontSize: '11.5px', color: '#64748b' }}>{c.patient_code}</div>
                        </td>
                        <td style={tdStyle}>{c.purpose || c.purpose_display || c.chief_complaint || 'Developmental Follow-up'}</td>
                        <td style={tdStyle}>{c.doctor_name || 'Dr. Rajesh Utage'}</td>
                        <td style={tdStyle}>
                          <StatusBadge status={c.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>

                <div className="rx-cards-mobile" style={{ display: 'none', paddingTop: '6px' }}>
                  {consultations.map((c) => (
                    <div
                      key={c.id}
                      onClick={() => openPatientHistory(c.id)}
                      style={{
                        background: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: '10px',
                        padding: '12px',
                        display: 'grid',
                        gap: '7px',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f4c5c', wordBreak: 'break-word' }}>
                        {c.full_name || c.patient_name}
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                        {centerScope === 'all' && c._centerLabel ? `${c._centerLabel} • ` : ''}
                        {c.patient_code} • {c.last_visit || c.scheduled_date || c.visit_date || '-'} • {c.doctor_name || 'Dr. Rajesh Utage'}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                        <StatusBadge status={c.status} />
                        <span style={{ fontSize: '12px', color: '#475569', fontWeight: 500 }}>
                          {c.purpose || c.purpose_display || c.chief_complaint || 'Developmental Follow-up'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 3 & 4: APPOINTMENTS / TELECOM APPOINTMENTS */}
        {(activeNav === 'appointments' || activeNav === 'telecom_appointments') && (
          <div style={cardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', marginBottom: '14px' }}>
              <h3 style={sectionTitleStyle}>
                {activeNav === 'appointments' ? 'Appointments' : 'Tele Consults'}: {centerScope === 'all' ? 'All Centers' : selectedCenter?.name}
              </h3>
              <div className="mob-one-row" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <div
                  onClick={(e) => {
                    const inp = e.currentTarget.querySelector('input[type="date"]');
                    inp?.focus();
                    inp?.showPicker?.();
                  }}
                  title={apptDate || 'Filter by Date'}
                  className="mob-date-trigger"
                  style={{
                    position: 'relative',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    height: '34px',
                    padding: '0 10px',
                    borderRadius: '8px',
                    border: `1px solid ${apptDate ? '#2563eb' : '#cbd5e1'}`,
                    background: apptDate ? '#eff6ff' : '#ffffff',
                    fontSize: '12.5px',
                    color: apptDate ? '#1d4ed8' : '#334155',
                    cursor: 'pointer',
                  }}
                >
                  <Calendar size={14} color={apptDate ? '#2563eb' : '#475569'} />
                  <span className="mob-hide-text">{apptDate || 'Date'}</span>
                  <input
                    type="date"
                    value={apptDate}
                    onChange={(e) => setApptDate(e.target.value)}
                    aria-label="Filter by Date"
                    style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
                  />
                </div>
                {apptDate && (
                  <button
                    type="button"
                    onClick={() => setApptDate('')}
                    title="Clear date filter"
                    style={{ ...refreshBtnStyle, color: '#dc2626', borderColor: '#fecaca', padding: '0 8px', flexShrink: 0 }}
                  >
                    <X size={13} />
                    <span className="mob-hide-text">All Dates</span>
                  </button>
                )}
                <div className="mob-search-flex" style={{ position: 'relative' }}>
                  <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                  <input
                    value={apptSearch}
                    onChange={(e) => setApptSearch(e.target.value)}
                    placeholder="Search patient..."
                    style={{ ...filterInputStyle, paddingLeft: '30px', width: '100%', boxSizing: 'border-box' }}
                  />
                </div>
                <button type="button" onClick={loadCenterTelecomAppointments} title="Refresh" className="mob-icon-btn" style={refreshBtnStyle}>
                  <RefreshCw size={14} />
                  <span className="mob-hide-text">Refresh</span>
                </button>
              </div>
            </div>

            {loadingAppts ? (
              <div style={{ fontSize: '13px', color: '#64748b' }}>
                Loading {activeNav === 'appointments' ? 'appointments' : 'tele consults'}...
              </div>
            ) : appointments.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                No {activeNav === 'appointments' ? 'appointments' : 'tele consults'} found
                {apptDate ? ` for ${apptDate}` : ''} {centerScope === 'all' ? 'across all centers' : 'at this center'}.
              </div>
            ) : (
              <>
                <div className="rx-table-desktop" style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                      <th style={thStyle}>Token</th>
                      {centerScope === 'all' && <th style={thStyle}>Center</th>}
                      <th style={thStyle}>Patient</th>
                      <th style={thStyle}>Time</th>
                      <th style={thStyle}>Purpose</th>
                      <th style={thStyle}>Telecom Link</th>
                      <th style={thStyle}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {appointments.map((a) => (
                      <tr
                        key={`${a._centerLabel || 'a'}-${a.id}`}
                        onClick={() => openPatientHistory(a.patient)}
                        title="Click to view full patient history & AI summaries"
                        style={{ borderBottom: '1px solid #f1f5f9', cursor: 'pointer', transition: 'background 0.15s' }}
                        onMouseEnter={(e) => { e.currentTarget.style.background = '#f0fdfa'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                      >
                        <td style={tdStyle}>
                          <span style={{ fontWeight: 700, color: '#2563eb' }}>#{a.token_number}</span>
                        </td>
                        {centerScope === 'all' && (
                          <td style={tdStyle}>
                            <span style={{ fontSize: '11.5px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: '#f1f5f9', color: '#0f4c5c', whiteSpace: 'nowrap' }}>
                              {a._centerLabel || '-'}
                            </span>
                          </td>
                        )}
                        <td style={tdStyle}>
                          <div style={{ fontWeight: 700, color: '#0f4c5c' }}>{a.patient_name}</div>
                          <div style={{ fontSize: '11.5px', color: '#64748b' }}>{a.patient_code} • {a.patient_phone}</div>
                        </td>
                        <td style={tdStyle}>{a.scheduled_time?.slice(0, 5) || '-'}</td>
                        <td style={tdStyle}>{a.purpose_display || a.chief_complaint || '-'}</td>
                        <td style={tdStyle}>
                          {a.meeting_link ? (
                            <a
                              href={a.meeting_link}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              style={{ color: '#2563eb', fontSize: '12px' }}
                            >
                              Join Room
                            </a>
                          ) : (
                            <span style={{ color: '#94a3b8' }}>-</span>
                          )}
                        </td>
                        <td style={tdStyle}>
                          <StatusBadge status={a.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>

                <div className="rx-cards-mobile" style={{ display: 'none', paddingTop: '6px' }}>
                  {appointments.map((a) => (
                    <div
                      key={a.id}
                      onClick={() => openPatientHistory(a.patient)}
                      style={{
                        background: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: '10px',
                        padding: '12px',
                        display: 'grid',
                        gap: '7px',
                        cursor: 'pointer',
                      }}
                    >
                      {/* Top Heading: Token + Patient Name */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                        <span
                          style={{
                            minWidth: '28px',
                            height: '28px',
                            borderRadius: '6px',
                            border: '1.5px solid #2563eb',
                            color: '#2563eb',
                            display: 'inline-grid',
                            placeItems: 'center',
                            fontSize: '12px',
                            fontWeight: 700,
                            flexShrink: 0,
                          }}
                        >
                          #{a.token_number}
                        </span>
                        <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f4c5c', wordBreak: 'break-word', minWidth: 0, flex: 1 }}>
                          {a.patient_name}
                        </div>
                      </div>

                      {/* UHID • Phone • Time */}
                      <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                        {centerScope === 'all' && a._centerLabel ? `${a._centerLabel} • ` : ''}
                        {a.patient_code} • {a.patient_phone} • {a.scheduled_time?.slice(0, 5) || '-'}
                      </div>

                      {/* Status + Purpose in one row */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                        <StatusBadge status={a.status} />
                        <span style={{ fontSize: '12px', color: '#475569', fontWeight: 500 }}>
                          {a.purpose_display || a.chief_complaint || '-'}
                        </span>
                      </div>

                      {a.meeting_link && (
                        <div style={{ paddingTop: '4px', borderTop: '1px solid #f1f5f9' }}>
                          <a
                            href={a.meeting_link}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            style={{ color: '#2563eb', fontSize: '12px', fontWeight: 600 }}
                          >
                            Join Telecom Room →
                          </a>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 3.5: SAVED PRESCRIPTIONS */}
        {activeNav === 'prescriptions' && (
          <SavedPrescriptionsLibraryView
            clinic={centerScope === 'all' ? null : selectedCenter}
            filterClinicId={centerScope === 'all' ? null : selectedCenter?.id}
          />
        )}

        {/* TAB 4: SETTINGS (Fixed sub-tabs, scrollable only inside Forms/Templates list) */}
        {activeNav === 'settings' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', flex: 1, minHeight: 0, overflow: 'hidden' }}>
            {/* Settings Sub-Tabs (Fixed, one-line scrollable on mobile) */}
            <div className="sa-settings-tabs" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'nowrap', overflowX: 'auto', flexShrink: 0, paddingBottom: '2px' }}>
              {[
                { key: 'admins', label: `Center Admins (${centerAdmins.length})` },
                { key: 'doctors', label: 'Doctors & Permissions' },
                { key: 'receptionists', label: 'Receptionists' },
                { key: 'templates', label: `Clinical Format Templates (${templates.length})` },
                { key: 'assignments', label: `Doctor Form Assignments (${formAssignments.length})` },
              ].map((st) => {
                const active = settingsSubTab === st.key;
                return (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => setSettingsSubTab(st.key)}
                    style={{
                      padding: '7px 14px',
                      borderRadius: '9px',
                      border: active ? '1px solid #1f2d52' : '1px solid #cbd5e1',
                      background: active ? '#1f2d52' : '#ffffff',
                      color: active ? '#ffffff' : '#334155',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>

            {settingsSubTab === 'doctors' && (
              <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingRight: '4px' }}>
                <DoctorsManagementView
                  clinicId={centerScope === 'single' ? selectedCenter?.id : null}
                  clinics={clinics}
                  canChangeCenter={true}
                  onAddDoctor={() => setAddDoctorModalOpen(true)}
                  refreshTrigger={doctorsRefreshKey}
                />
              </div>
            )}

            {settingsSubTab === 'receptionists' && (
              <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingRight: '4px' }}>
                <ReceptionistsManagementView
                  clinics={clinics}
                  defaultClinicId={centerScope === 'single' ? selectedCenter?.id : ''}
                  isSuperAdmin={true}
                />
              </div>
            )}

            {settingsSubTab === 'admins' && (
              <div style={{ display: 'grid', gap: '12px', overflowY: 'auto', paddingRight: '4px' }}>
            {/* Create New Center Card */}
            <div style={{ ...cardStyle, padding: '12px 14px' }}>
              <h3 style={{ ...sectionTitleStyle, fontSize: '14px' }}>Create New Center</h3>
              <form
                className="sa-inline-form-grid"
                onSubmit={handleCreateCenter}
                style={{ display: 'grid', gridTemplateColumns: '1.3fr 0.8fr 0.8fr 1.3fr 0.8fr auto', gap: '8px', marginTop: '8px', alignItems: 'end' }}
              >
                <div style={{ minWidth: 0 }}>
                  <label style={labelStyle}>Center Name*</label>
                  <input
                    value={newCenterName}
                    onChange={(e) => setNewCenterName(e.target.value)}
                    placeholder="Utage Child Care, MUMBAI"
                    style={{ ...filterInputStyle, width: '100%' }}
                  />
                </div>
                <div style={{ minWidth: 0 }}>
                  <label style={labelStyle}>Center Code*</label>
                  <input
                    value={newCenterCode}
                    onChange={(e) => setNewCenterCode(e.target.value)}
                    placeholder="UTG-MUM-06"
                    style={{ ...filterInputStyle, width: '100%' }}
                  />
                </div>
                <div style={{ minWidth: 0 }}>
                  <label style={labelStyle}>City</label>
                  <input
                    value={newCenterCity}
                    onChange={(e) => setNewCenterCity(e.target.value)}
                    placeholder="Mumbai"
                    style={{ ...filterInputStyle, width: '100%' }}
                  />
                </div>
                <div style={{ minWidth: 0 }}>
                  <label style={labelStyle}>Address</label>
                  <input
                    value={newCenterAddress}
                    onChange={(e) => setNewCenterAddress(e.target.value)}
                    placeholder="Andheri West, Mumbai"
                    style={{ ...filterInputStyle, width: '100%' }}
                  />
                </div>
                <div style={{ minWidth: 0 }}>
                  <label style={labelStyle}>Phone</label>
                  <input
                    value={newCenterPhone}
                    onChange={(e) => setNewCenterPhone(e.target.value)}
                    placeholder="9876543210"
                    style={{ ...filterInputStyle, width: '100%' }}
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingCenter}
                  style={{
                    height: '36px',
                    padding: '0 14px',
                    borderRadius: '9px',
                    border: 'none',
                    background: '#059669',
                    color: '#ffffff',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: savingCenter ? 'wait' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Building2 size={14} />
                  {savingCenter ? 'Creating...' : '+ Create Center'}
                </button>
              </form>
            </div>

            <div style={{ ...cardStyle, padding: '12px 14px' }}>
              <h3 style={{ ...sectionTitleStyle, fontSize: '14px' }}>Create &amp; Assign Center Admin</h3>
              <form
                className="sa-inline-form-grid"
                onSubmit={handleCreateAdmin}
                style={{ display: 'grid', gridTemplateColumns: '1fr 0.9fr 1.1fr 0.8fr 1.1fr auto', gap: '8px', marginTop: '8px', alignItems: 'end' }}
              >
                <div style={{ minWidth: 0 }}>
                  <label style={labelStyle}>Full Name</label>
                  <input
                    value={newAdminName}
                    onChange={(e) => setNewAdminName(e.target.value)}
                    placeholder="Pune Center Admin"
                    style={filterInputStyleFull}
                  />
                </div>
                <div style={{ minWidth: 0 }}>
                  <label style={labelStyle}>Username*</label>
                  <input
                    value={newAdminUsername}
                    onChange={(e) => setNewAdminUsername(e.target.value)}
                    placeholder="admin.pune2"
                    style={filterInputStyleFull}
                  />
                </div>
                <div style={{ minWidth: 0 }}>
                  <label style={labelStyle}>Email</label>
                  <input
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="admin@utagehealthcare.in"
                    style={filterInputStyleFull}
                  />
                </div>
                <div style={{ minWidth: 0 }}>
                  <label style={labelStyle}>Password*</label>
                  <input
                    type="text"
                    value={newAdminPassword}
                    onChange={(e) => setNewAdminPassword(e.target.value)}
                    style={filterInputStyleFull}
                  />
                </div>
                <div style={{ minWidth: 0 }}>
                  <label style={labelStyle}>Assigned Center*</label>
                  <select
                    value={newAdminClinicId}
                    onChange={(e) => setNewAdminClinicId(e.target.value)}
                    style={filterInputStyleFull}
                  >
                    {clinics.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.clinic_code} - {c.city || c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={savingAdmin}
                  style={{
                    height: '36px',
                    padding: '0 12px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#2563eb',
                    color: '#ffffff',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: savingAdmin ? 'wait' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '5px',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <UserPlus size={14} />
                  {savingAdmin ? 'Creating...' : 'Assign Admin'}
                </button>
              </form>
              {adminErr && <div style={{ marginTop: '6px', fontSize: '12px', color: '#dc2626', fontWeight: 600 }}>{adminErr}</div>}
              {adminMsg && <div style={{ marginTop: '6px', fontSize: '12px', color: '#059669', fontWeight: 600 }}>{adminMsg}</div>}
            </div>

            <div style={{ ...cardStyle, padding: '12px 14px' }}>
              <h3 style={{ ...sectionTitleStyle, fontSize: '14px' }}>Center-Wise Assigned Admins ({centerAdmins.length})</h3>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 240px), 1fr))',
                  gap: '10px',
                  marginTop: '10px',
                }}
              >
                {centerAdmins.map((adm) => {
                  const isForSelected = selectedCenter && adm.clinic?.id === selectedCenter.id;
                  return (
                    <motion.div
                      key={adm.id}
                      whileHover={{ y: -2, boxShadow: '0 8px 18px rgba(15, 23, 42, 0.08)' }}
                      style={{
                        borderRadius: '12px',
                        padding: '12px',
                        border: isForSelected ? '1.5px solid #10b981' : '1px solid #e2e8f0',
                        background: isForSelected ? 'linear-gradient(155deg, #f0fdf4 0%, #ffffff 100%)' : '#f8fafc',
                        display: 'grid',
                        gap: '8px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                        <div>
                          <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>{adm.full_name}</div>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>Code: {adm.doctor_code}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleAdminActive(adm)}
                          style={{
                            padding: '3px 9px',
                            borderRadius: '999px',
                            border: 'none',
                            background: adm.is_active ? '#dcfce7' : '#fee2e2',
                            color: adm.is_active ? '#166534' : '#991b1b',
                            fontSize: '11px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            flexShrink: 0,
                          }}
                        >
                          {adm.is_active ? 'Active' : 'Inactive'}
                        </button>
                      </div>

                      <div style={{ fontSize: '12px', color: '#334155', background: '#ffffff', padding: '7px 9px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                          <div style={{ fontWeight: 700, color: '#1e293b' }}>{adm.username}</div>
                          <button
                            type="button"
                            onClick={() => {
                              if (editingAdminId === adm.id) {
                                setEditingAdminId(null);
                              } else {
                                setEditingAdminId(adm.id);
                                setEditAdminForm({
                                  full_name: adm.full_name || '',
                                  email: adm.email || '',
                                  password: '',
                                });
                              }
                            }}
                            style={{
                              border: 'none',
                              background: 'transparent',
                              color: '#2563eb',
                              fontSize: '11px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              padding: 0,
                            }}
                          >
                            {editingAdminId === adm.id ? 'Cancel' : 'Edit'}
                          </button>
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b', wordBreak: 'break-all' }}>{adm.email || '-'}</div>
                      </div>

                      {editingAdminId === adm.id && (
                        <div style={{ display: 'grid', gap: '6px', padding: '8px', background: '#ffffff', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                          <input
                            value={editAdminForm.full_name}
                            onChange={(e) => setEditAdminForm({ ...editAdminForm, full_name: e.target.value })}
                            placeholder="Full Name"
                            style={{ ...filterInputStyle, height: '28px', fontSize: '11.5px' }}
                          />
                          <input
                            value={editAdminForm.email}
                            onChange={(e) => setEditAdminForm({ ...editAdminForm, email: e.target.value })}
                            placeholder="Email"
                            style={{ ...filterInputStyle, height: '28px', fontSize: '11.5px' }}
                          />
                          <input
                            type="password"
                            value={editAdminForm.password}
                            onChange={(e) => setEditAdminForm({ ...editAdminForm, password: e.target.value })}
                            placeholder="New Password (optional)"
                            style={{ ...filterInputStyle, height: '28px', fontSize: '11.5px' }}
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveAdminEdit(adm.id)}
                            style={{
                              height: '28px',
                              borderRadius: '6px',
                              border: 'none',
                              background: '#2563eb',
                              color: '#ffffff',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            Save Admin
                          </button>
                        </div>
                      )}

                      <div>
                        <label style={{ ...labelStyle, fontSize: '10.5px', marginBottom: '3px' }}>Assigned Center</label>
                        <select
                          value={adm.clinic?.id || ''}
                          onChange={(e) => handleReassignAdmin(adm.id, e.target.value)}
                          style={{ ...filterInputStyle, width: '100%', height: '30px', fontSize: '12px' }}
                        >
                          {clinics.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.clinic_code} - {c.city || c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
              </div>
            )}

            {/* CLINICAL FORMAT TEMPLATES */}
            {settingsSubTab === 'templates' && (
            <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', marginBottom: '12px', flexShrink: 0 }}>
                <div>
                  <h3 style={sectionTitleStyle}>Clinical Format Templates ({templates.length})</h3>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                    Loaded from <code>Utage Child Care</code> | preview or download any assessment format.
                  </div>
                </div>
                <div className="mob-one-row" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <select
                    value={templateCategory}
                    onChange={(e) => setTemplateCategory(e.target.value)}
                    style={{ ...filterInputStyle, maxWidth: '125px', flexShrink: 0 }}
                  >
                    {['All', ...Array.from(new Set(templates.map((t) => t.category)))].map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <div className="mob-search-flex" style={{ position: 'relative' }}>
                    <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                    <input
                      value={templateSearch}
                      onChange={(e) => setTemplateSearch(e.target.value)}
                      placeholder="Search formats..."
                      style={{ ...filterInputStyle, paddingLeft: '30px', width: '100%', boxSizing: 'border-box' }}
                    />
                  </div>
                </div>
              </div>

              {loadingTemplates ? (
                <div style={{ fontSize: '13px', color: '#64748b' }}>Loading clinical format templates...</div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 330px), 1fr))', gap: '12px', flex: 1, minHeight: 0, overflowY: 'auto', paddingRight: '4px', alignContent: 'start' }}>
                  {templates
                    .filter((t) => {
                      const matchesCat = templateCategory === 'All' || t.category === templateCategory;
                      const q = templateSearch.trim().toLowerCase();
                      const matchesSearch = !q || t.title.toLowerCase().includes(q) || t.category.toLowerCase().includes(q);
                      return matchesCat && matchesSearch;
                    })
                    .map((tpl) => (
                      <div
                        key={tpl.filename}
                        style={{
                          border: '1px solid #e2e8f0',
                          borderRadius: '10px',
                          padding: '12px',
                          background: '#f8fafc',
                          display: 'grid',
                          gap: '8px',
                          alignContent: 'space-between',
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginBottom: '6px' }}>
                            <span
                              style={{
                                padding: '2px 8px',
                                borderRadius: '999px',
                                background: '#e0f2fe',
                                color: '#0369a1',
                                fontSize: '10.5px',
                                fontWeight: 700,
                              }}
                            >
                              {tpl.category}
                            </span>
                            <span style={{ fontSize: '11px', color: '#64748b' }}>
                              {Math.max(1, Math.round(tpl.size_bytes / 1024))} KB
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '7px' }}>
                            <FileText size={15} color="#0f4c5c" style={{ flexShrink: 0, marginTop: '2px' }} />
                            <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', lineHeight: 1.35 }}>
                              {tpl.title}
                            </div>
                          </div>
                          <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px' }}>
                            {tpl.line_count} sections / lines extracted
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '6px', paddingTop: '4px', minWidth: 0 }}>
                          <button
                            type="button"
                            title="Preview"
                            onClick={() => setPreviewTemplate(tpl)}
                            style={{
                              flex: 1,
                              minWidth: 0,
                              height: '32px',
                              padding: '0 6px',
                              borderRadius: '7px',
                              border: '1px solid #cbd5e1',
                              background: '#ffffff',
                              color: '#1e293b',
                              fontSize: '11.5px',
                              fontWeight: 600,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '4px',
                              whiteSpace: 'nowrap',
                              cursor: 'pointer',
                            }}
                          >
                            <Eye size={13} />
                            <span className="mob-hide-text">Preview</span>
                          </button>
                          <button
                            type="button"
                            title="Download"
                            onClick={() => downloadFormatTemplate(tpl.filename)}
                            style={{
                              flex: 1,
                              minWidth: 0,
                              height: '32px',
                              padding: '0 6px',
                              borderRadius: '7px',
                              border: 'none',
                              background: '#0f4c5c',
                              color: '#ffffff',
                              fontSize: '11.5px',
                              fontWeight: 600,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '4px',
                              whiteSpace: 'nowrap',
                              cursor: 'pointer',
                            }}
                          >
                            <Download size={13} />
                            <span className="mob-hide-text">Download</span>
                          </button>
                          <button
                            type="button"
                            title="Assign & Fields"
                            onClick={() => openAssignModal(tpl)}
                            style={{
                              flex: 1.25,
                              minWidth: 0,
                              height: '32px',
                              padding: '0 6px',
                              borderRadius: '7px',
                              border: 'none',
                              background: '#2563eb',
                              color: '#ffffff',
                              fontSize: '11.5px',
                              fontWeight: 600,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '4px',
                              whiteSpace: 'nowrap',
                              cursor: 'pointer',
                            }}
                          >
                            <SlidersHorizontal size={13} />
                            <span className="mob-hide-text">Assign &amp; Fields</span>
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
            )}

            {/* ASSIGNED FORMS & FIELD CUSTOMIZATIONS */}
            {settingsSubTab === 'assignments' && (
            <div style={cardStyle}>
              <h3 style={sectionTitleStyle}>
                Doctor Form Assignments &amp; Customized Fields ({formAssignments.length})
              </h3>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px', marginBottom: '10px' }}>
                Each assigned doctor can have customized ON/OFF form fields for their dedicated clinical workflow.
              </div>
              {formAssignments.length === 0 ? (
                <div style={{ fontSize: '13px', color: '#64748b', padding: '12px 0' }}>
                  No forms assigned to a doctor yet. Click <strong>Assign &amp; Fields</strong> on any template above to customize fields for a doctor.
                </div>
              ) : (
                <>
                <div className="rx-table-desktop" style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                        <th style={thStyle}>Doctor</th>
                        <th style={thStyle}>Assigned Form</th>
                        <th style={thStyle}>Enabled Fields</th>
                        <th style={thStyle}>Form Status</th>
                        <th style={thStyle}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {formAssignments.map((a) => {
                        const totalFields = (a.field_config || []).length;
                        const enabledCount = (a.field_config || []).filter((f) => f.enabled !== false).length;
                        const matchedTpl = templates.find((t) => t.filename === a.template_filename);
                        return (
                          <tr key={a.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={tdStyle}>
                              <div style={{ fontWeight: 600 }}>{a.doctor_name}</div>
                              <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                                {a.doctor_username} • {a.doctor_code}
                              </div>
                            </td>
                            <td style={tdStyle}>
                              <div style={{ fontWeight: 600 }}>{a.template_title}</div>
                              <div style={{ fontSize: '11px', color: '#64748b' }}>{a.template_filename}</div>
                            </td>
                            <td style={tdStyle}>
                              <span style={{ fontWeight: 700, color: '#0f4c5c' }}>
                                {enabledCount} / {totalFields}
                              </span>{' '}
                              <span style={{ fontSize: '11.5px', color: '#64748b' }}>fields ON</span>
                            </td>
                            <td style={tdStyle}>
                              <span
                                style={{
                                  padding: '3px 9px',
                                  borderRadius: '999px',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  background: a.is_active ? '#dcfce7' : '#fee2e2',
                                  color: a.is_active ? '#166534' : '#991b1b',
                                }}
                              >
                                {a.is_active ? 'ON' : 'OFF'}
                              </span>
                            </td>
                            <td style={tdStyle}>
                              <div style={{ display: 'flex', gap: '8px' }}>
                                {matchedTpl && (
                                  <button
                                    type="button"
                                    onClick={() => openAssignModal(matchedTpl, String(a.doctor_id))}
                                    style={{
                                      padding: '5px 10px',
                                      borderRadius: '6px',
                                      border: '1px solid #cbd5e1',
                                      background: '#ffffff',
                                      color: '#1e293b',
                                      fontSize: '12px',
                                      fontWeight: 600,
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '5px',
                                    }}
                                  >
                                    <SlidersHorizontal size={12} />
                                    Customize Fields
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAssignment(a.id)}
                                  style={{
                                    padding: '5px 8px',
                                    borderRadius: '6px',
                                    border: '1px solid #fecaca',
                                    background: '#fef2f2',
                                    color: '#b91c1c',
                                    fontSize: '12px',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                  }}
                                  title="Remove Assignment"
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

                <div className="rx-cards-mobile" style={{ display: 'none' }}>
                  {formAssignments.map((a) => {
                    const totalFields = (a.field_config || []).length;
                    const enabledCount = (a.field_config || []).filter((f) => f.enabled !== false).length;
                    const matchedTpl = templates.find((t) => t.filename === a.template_filename);
                    return (
                      <div
                        key={a.id}
                        style={{
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: '10px',
                          padding: '12px',
                          display: 'grid',
                          gap: '7px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a', wordBreak: 'break-word' }}>
                              {a.doctor_name}
                            </div>
                            <div style={{ fontSize: '11.5px', color: '#64748b', wordBreak: 'break-word' }}>
                              {a.doctor_username} • {a.doctor_code}
                            </div>
                          </div>
                          <span
                            style={{
                              padding: '2px 8px',
                              borderRadius: '999px',
                              fontSize: '10.5px',
                              fontWeight: 700,
                              background: a.is_active ? '#dcfce7' : '#fee2e2',
                              color: a.is_active ? '#166534' : '#991b1b',
                              flexShrink: 0,
                            }}
                          >
                            {a.is_active ? 'ON' : 'OFF'}
                          </span>
                        </div>

                        <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#0f4c5c', wordBreak: 'break-word' }}>
                          {a.template_title}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#475569' }}>
                          <strong>{enabledCount} / {totalFields}</strong> fields ON
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingTop: '4px', borderTop: '1px solid #e2e8f0' }}>
                          {matchedTpl && (
                            <button
                              type="button"
                              onClick={() => openAssignModal(matchedTpl, String(a.doctor_id))}
                              style={{
                                flex: 1,
                                padding: '6px 10px',
                                borderRadius: '7px',
                                border: '1px solid #cbd5e1',
                                background: '#ffffff',
                                color: '#1e293b',
                                fontSize: '12px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '5px',
                              }}
                            >
                              <SlidersHorizontal size={12} />
                              Customize Fields
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteAssignment(a.id)}
                            style={{
                              padding: '6px 10px',
                              borderRadius: '7px',
                              border: '1px solid #fecaca',
                              background: '#fef2f2',
                              color: '#b91c1c',
                              fontSize: '12px',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                            title="Remove Assignment"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                </>
              )}
            </div>
            )}
          </div>
        )}

        {/* TAB 5: ACTIVITY LOGS (All Centers & Branches) */}
        {activeNav === 'logs' && (
          <div style={cardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', marginBottom: '12px' }}>
              <div>
                <h3 style={sectionTitleStyle}>
                  Activity Logs: {centerScope === 'all' ? 'All Centers & Branches' : selectedCenter?.name}
                </h3>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                  Live audit trail of registrations, appointments, visits, prescriptions, billing, EEG orders &amp; system alerts.
                </div>
              </div>
              <div className="mob-one-row" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <div
                  onClick={(e) => {
                    const inp = e.currentTarget.querySelector('input[type="date"]');
                    inp?.focus();
                    inp?.showPicker?.();
                  }}
                  title={logDate || 'Filter by Date'}
                  className="mob-date-trigger"
                  style={{
                    position: 'relative',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    height: '34px',
                    padding: '0 10px',
                    borderRadius: '8px',
                    border: `1px solid ${logDate ? '#2563eb' : '#cbd5e1'}`,
                    background: logDate ? '#eff6ff' : '#ffffff',
                    fontSize: '12.5px',
                    color: logDate ? '#1d4ed8' : '#334155',
                    cursor: 'pointer',
                  }}
                >
                  <Calendar size={14} color={logDate ? '#2563eb' : '#475569'} />
                  <span className="mob-hide-text">{logDate || 'Date'}</span>
                  <input
                    type="date"
                    value={logDate}
                    onChange={(e) => setLogDate(e.target.value)}
                    aria-label="Filter logs by Date"
                    style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
                  />
                </div>
                {logDate && (
                  <button
                    type="button"
                    onClick={() => setLogDate('')}
                    title="Clear date filter"
                    style={{ ...refreshBtnStyle, color: '#dc2626', borderColor: '#fecaca', padding: '0 8px', flexShrink: 0 }}
                  >
                    <X size={13} />
                    <span className="mob-hide-text">All Dates</span>
                  </button>
                )}
                <div className="mob-search-flex" style={{ position: 'relative' }}>
                  <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                  <input
                    value={logSearch}
                    onChange={(e) => setLogSearch(e.target.value)}
                    placeholder="Search center, patient, staff..."
                    style={{ ...filterInputStyle, paddingLeft: '30px', width: '100%', boxSizing: 'border-box' }}
                  />
                </div>
                <button type="button" onClick={loadActivityLogs} title="Refresh Logs" className="mob-icon-btn" style={refreshBtnStyle}>
                  <RefreshCw size={14} />
                  <span className="mob-hide-text">Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={exportLogsCSV}
                  disabled={activityLogs.length === 0}
                  title="Export CSV"
                  className="mob-icon-btn"
                  style={{
                    ...refreshBtnStyle,
                    background: '#0f4c5c',
                    color: '#ffffff',
                    borderColor: '#0f4c5c',
                    opacity: activityLogs.length === 0 ? 0.5 : 1,
                  }}
                >
                  <Download size={14} />
                  <span className="mob-hide-text">CSV</span>
                </button>
              </div>
            </div>

            {/* Category Filter Pills (one-line scrollable on mobile) */}
            <div className="sa-settings-tabs" style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'nowrap', overflowX: 'auto', paddingBottom: '8px', marginBottom: '10px', borderBottom: '1px solid #f1f5f9' }}>
              {[
                { key: 'all', label: `All (${activityCounts.all || 0})`, color: '#1f2d52' },
                { key: 'auth', label: `Logins (${activityCounts.auth || 0})`, color: '#0f766e' },
                { key: 'patient', label: `Patients (${activityCounts.patient || 0})`, color: '#0284c7' },
                { key: 'appointment', label: `Appointments (${activityCounts.appointment || 0})`, color: '#2563eb' },
                { key: 'visit', label: `Visits / Rx (${activityCounts.visit || 0})`, color: '#059669' },
                { key: 'billing', label: `Billing (${activityCounts.billing || 0})`, color: '#d97706' },
                { key: 'eeg', label: `EEG Lab (${activityCounts.eeg || 0})`, color: '#7c3aed' },
                { key: 'document', label: `Documents (${activityCounts.document || 0})`, color: '#0891b2' },
                { key: 'staff', label: `Staff / Settings (${activityCounts.staff || 0})`, color: '#475569' },
                { key: 'system', label: `System (${activityCounts.system || 0})`, color: '#dc2626' },
              ].map((cat) => {
                const active = logCategory === cat.key;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setLogCategory(cat.key)}
                    style={{
                      padding: '5px 12px',
                      borderRadius: '999px',
                      border: `1px solid ${active ? cat.color : '#cbd5e1'}`,
                      background: active ? cat.color : '#ffffff',
                      color: active ? '#ffffff' : '#334155',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {loadingLogs ? (
              <div style={{ padding: '24px', textAlign: 'center', fontSize: '13px', color: '#64748b' }}>
                Loading activity logs across {centerScope === 'all' ? 'all centers' : 'this center'}...
              </div>
            ) : activityLogs.length === 0 ? (
              <div style={{ padding: '28px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                No activity logs recorded yet {centerScope === 'all' ? 'across any branch' : 'at this branch'}.
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="rx-table-desktop" style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                        <th style={thStyle}>Time</th>
                        <th style={thStyle}>Center / Branch</th>
                        <th style={thStyle}>Category</th>
                        <th style={thStyle}>Activity &amp; Details</th>
                        <th style={thStyle}>Staff / Actor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activityLogs.map((log) => {
                        const catPalette = {
                          auth: { bg: '#ccfbf1', fg: '#0f766e' },
                          patient: { bg: '#e0f2fe', fg: '#0369a1' },
                          appointment: { bg: '#dbeafe', fg: '#1d4ed8' },
                          visit: { bg: '#dcfce7', fg: '#15803d' },
                          billing: { bg: '#fef3c7', fg: '#b45309' },
                          eeg: { bg: '#ede9fe', fg: '#6d28d9' },
                          document: { bg: '#cffafe', fg: '#0e7490' },
                          staff: { bg: '#e2e8f0', fg: '#334155' },
                          settings: { bg: '#e2e8f0', fg: '#334155' },
                          system: { bg: '#fee2e2', fg: '#b91c1c' },
                        }[log.category] || { bg: '#f1f5f9', fg: '#334155' };
                        return (
                          <tr
                            key={log.id}
                            onClick={() => log.patient_id && openPatientHistory(log.patient_id)}
                            title={log.patient_id ? 'Click to view patient history' : undefined}
                            style={{
                              borderBottom: '1px solid #f1f5f9',
                              cursor: log.patient_id ? 'pointer' : 'default',
                              transition: 'background 0.15s',
                            }}
                            onMouseEnter={(e) => { if (log.patient_id) e.currentTarget.style.background = '#f0fdfa'; }}
                            onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                          >
                            <td style={{ ...tdStyle, whiteSpace: 'nowrap', color: '#475569', fontSize: '11.5px' }}>
                              {log.timestamp ? new Date(log.timestamp).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'}
                            </td>
                            <td style={tdStyle}>
                              <span style={{ fontSize: '11.5px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: '#f1f5f9', color: '#0f4c5c', whiteSpace: 'nowrap' }}>
                                {log.clinic_city || log.clinic_name || 'Network'}
                              </span>
                              {log.clinic_code && (
                                <div style={{ fontSize: '10.5px', color: '#94a3b8', marginTop: '2px' }}>{log.clinic_code}</div>
                              )}
                            </td>
                            <td style={tdStyle}>
                              <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 8px', borderRadius: '999px', background: catPalette.bg, color: catPalette.fg, whiteSpace: 'nowrap' }}>
                                {log.action || log.category}
                              </span>
                            </td>
                            <td style={tdStyle}>
                              <div style={{ fontWeight: 700, color: '#0f172a' }}>{log.title}</div>
                              {log.details && <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>{log.details}</div>}
                            </td>
                            <td style={{ ...tdStyle, color: '#334155', fontWeight: 600, fontSize: '12px' }}>
                              <div>{log.actor || 'System'}</div>
                              {log.actor_role && <div style={{ fontSize: '10.5px', color: '#64748b', fontWeight: 500 }}>{log.actor_role}</div>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="rx-cards-mobile" style={{ display: 'none', paddingTop: '4px' }}>
                  {activityLogs.map((log) => {
                    const catPalette = {
                      auth: { bg: '#ccfbf1', fg: '#0f766e' },
                      patient: { bg: '#e0f2fe', fg: '#0369a1' },
                      appointment: { bg: '#dbeafe', fg: '#1d4ed8' },
                      visit: { bg: '#dcfce7', fg: '#15803d' },
                      billing: { bg: '#fef3c7', fg: '#b45309' },
                      eeg: { bg: '#ede9fe', fg: '#6d28d9' },
                      document: { bg: '#cffafe', fg: '#0e7490' },
                      staff: { bg: '#e2e8f0', fg: '#334155' },
                      settings: { bg: '#e2e8f0', fg: '#334155' },
                      system: { bg: '#fee2e2', fg: '#b91c1c' },
                    }[log.category] || { bg: '#f1f5f9', fg: '#334155' };
                    return (
                      <div
                        key={log.id}
                        onClick={() => log.patient_id && openPatientHistory(log.patient_id)}
                        style={{
                          background: '#ffffff',
                          border: '1px solid #e2e8f0',
                          borderRadius: '10px',
                          padding: '11px 12px',
                          display: 'grid',
                          gap: '6px',
                          cursor: log.patient_id ? 'pointer' : 'default',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', background: catPalette.bg, color: catPalette.fg }}>
                            {log.action || log.category}
                          </span>
                          <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', background: '#f1f5f9', color: '#0f4c5c' }}>
                            {log.clinic_city || log.clinic_name || 'Network'}
                          </span>
                        </div>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', wordBreak: 'break-word' }}>
                          {log.title}
                        </div>
                        {log.details && (
                          <div style={{ fontSize: '11.5px', color: '#64748b', wordBreak: 'break-word' }}>
                            {log.details}
                          </div>
                        )}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11px', color: '#94a3b8', paddingTop: '2px', borderTop: '1px solid #f1f5f9' }}>
                          <span>By: <strong style={{ color: '#475569' }}>{log.actor || 'System'}</strong></span>
                          <span>{log.timestamp ? new Date(log.timestamp).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
          </>
        )}
      </main>

      {/* ASSIGN FORM & FIELD ON/OFF CUSTOMIZATION MODAL */}
      {assignModalTemplate && (
        <div
          onClick={() => setAssignModalTemplate(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.58)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 'max(6px, env(safe-area-inset-top)) 8px max(6px, env(safe-area-inset-bottom)) 8px',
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
              maxWidth: assignPreviewMode ? '1380px' : '780px',
              height: '100%',
              maxHeight: '100%',
              background: '#ffffff',
              borderRadius: '10px',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              boxSizing: 'border-box',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.32)',
            }}
          >
            <div
              style={{
                padding: '10px 12px',
                background: 'linear-gradient(90deg, #1f2d52, #0f4c5c)',
                color: '#ffffff',
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr)',
                gap: '8px',
                minWidth: 0,
                flexShrink: 0,
                boxSizing: 'border-box',
              }}
            >
              {/* Row 1: Title + Close */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', minWidth: 0 }}>
                <div style={{ minWidth: 0, flex: '1 1 auto' }}>
                  <div style={{ fontSize: '14.5px', fontWeight: 700, lineHeight: 1.25, wordBreak: 'break-word' }}>
                    {assignModalTemplate.title}
                  </div>
                  <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.75)' }}>
                    Assign &amp; toggle fields ON/OFF
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAssignModalTemplate(null)}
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

              {/* Row 2: Controls */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', minWidth: 0 }}>
                <div style={{ position: 'relative', flex: '1 1 180px', minWidth: 0, maxWidth: '340px' }}>
                  {(() => {
                    const selectedDoc = doctorsList.find((d) => String(d.id) === String(assignDoctorId));
                    const filteredDocs = doctorsList.filter((doc) => {
                      const q = assignDoctorSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        String(doc.full_name || '').toLowerCase().includes(q) ||
                        String(doc.username || '').toLowerCase().includes(q) ||
                        String(doc.doctor_code || '').toLowerCase().includes(q) ||
                        String(doc.department || '').toLowerCase().includes(q) ||
                        String(doc.clinic_name || '').toLowerCase().includes(q)
                      );
                    });
                    return (
                      <>
                        <button
                          type="button"
                          onClick={() => setAssignDoctorDropdownOpen((v) => !v)}
                          aria-label="Dedicated Doctor / Staff"
                          style={{
                            height: '32px',
                            width: '100%',
                            padding: '0 26px 0 10px',
                            borderRadius: '8px',
                            border: '1px solid rgba(255,255,255,0.25)',
                            background: 'rgba(255,255,255,0.96)',
                            color: '#0f172a',
                            fontSize: '12px',
                            fontWeight: 600,
                            textAlign: 'left',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            cursor: 'pointer',
                            position: 'relative',
                            boxSizing: 'border-box',
                          }}
                        >
                          {selectedDoc
                            ? `${selectedDoc.full_name} (${selectedDoc.username} • ${selectedDoc.doctor_code})`
                            : 'Select Doctor / Staff...'}
                          <span
                            style={{
                              position: 'absolute',
                              right: '8px',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              fontSize: '10px',
                              color: '#475569',
                              pointerEvents: 'none',
                            }}
                          >
                            ▾
                          </span>
                        </button>

                        {assignDoctorDropdownOpen && (
                          <>
                            <div
                              onClick={() => setAssignDoctorDropdownOpen(false)}
                              style={{ position: 'fixed', inset: 0, zIndex: 110 }}
                            />
                            <div
                              style={{
                                position: 'absolute',
                                top: '36px',
                                left: 0,
                                right: 0,
                                minWidth: '260px',
                                maxWidth: 'min(380px, 90vw)',
                                background: '#ffffff',
                                borderRadius: '10px',
                                border: '1px solid #cbd5e1',
                                boxShadow: '0 16px 36px rgba(15, 23, 42, 0.28)',
                                zIndex: 120,
                                overflow: 'hidden',
                                display: 'flex',
                                flexDirection: 'column',
                              }}
                            >
                              <div style={{ padding: '8px', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', position: 'relative' }}>
                                <Search
                                  size={13}
                                  color="#64748b"
                                  style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
                                />
                                <input
                                  autoFocus
                                  value={assignDoctorSearch}
                                  onChange={(e) => setAssignDoctorSearch(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Escape') setAssignDoctorDropdownOpen(false);
                                  }}
                                  placeholder="Search doctor, email, code..."
                                  style={{
                                    width: '100%',
                                    height: '30px',
                                    padding: '0 8px 0 26px',
                                    borderRadius: '7px',
                                    border: '1px solid #cbd5e1',
                                    fontSize: '12px',
                                    color: '#0f172a',
                                    boxSizing: 'border-box',
                                    outline: 'none',
                                  }}
                                />
                              </div>
                              <div style={{ maxHeight: '260px', overflowY: 'auto' }}>
                                {filteredDocs.length === 0 ? (
                                  <div style={{ padding: '12px', fontSize: '12px', color: '#64748b', textAlign: 'center' }}>
                                    No matching staff found.
                                  </div>
                                ) : (
                                  filteredDocs.map((doc) => {
                                    const isSel = String(doc.id) === String(assignDoctorId);
                                    return (
                                      <button
                                        key={doc.id}
                                        type="button"
                                        onClick={() => {
                                          handleAssignDoctorChange(String(doc.id));
                                          setAssignDoctorDropdownOpen(false);
                                          setAssignDoctorSearch('');
                                        }}
                                        style={{
                                          width: '100%',
                                          textAlign: 'left',
                                          padding: '8px 10px',
                                          border: 'none',
                                          borderBottom: '1px solid #f1f5f9',
                                          background: isSel ? '#eff6ff' : '#ffffff',
                                          color: '#0f172a',
                                          cursor: 'pointer',
                                          display: 'grid',
                                          gap: '2px',
                                        }}
                                      >
                                        <div style={{ fontSize: '12px', fontWeight: 700, color: isSel ? '#1d4ed8' : '#0f172a' }}>
                                          {doc.full_name}
                                          <span style={{ marginLeft: '6px', fontSize: '10.5px', color: '#0f4c5c', fontWeight: 700 }}>
                                            {doc.doctor_code}
                                          </span>
                                        </div>
                                        <div style={{ fontSize: '11px', color: '#64748b', wordBreak: 'break-all' }}>
                                          {doc.username}
                                          {doc.department ? ` • ${doc.department}` : ''}
                                        </div>
                                      </button>
                                    );
                                  })
                                )}
                              </div>
                            </div>
                          </>
                        )}
                      </>
                    );
                  })()}
                </div>

                <button
                  type="button"
                  onClick={() => setAssignFormActive((v) => !v)}
                  style={{
                    height: '32px',
                    padding: '0 10px',
                    borderRadius: '999px',
                    border: 'none',
                    background: assignFormActive ? '#10b981' : '#64748b',
                    color: '#ffffff',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  {assignFormActive ? 'Form ON' : 'Form OFF'}
                </button>

                <div style={{ position: 'relative', flex: '1 1 110px', minWidth: '100px', maxWidth: '220px' }}>
                  <Search size={13} color="#64748b" style={{ position: 'absolute', left: '9px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                  <input
                    value={assignFieldSearch}
                    onChange={(e) => setAssignFieldSearch(e.target.value)}
                    placeholder="Filter fields..."
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      height: '32px',
                      padding: '0 8px 0 27px',
                      borderRadius: '8px',
                      border: '1px solid rgba(255,255,255,0.25)',
                      background: 'rgba(255,255,255,0.96)',
                      color: '#0f172a',
                      fontSize: '12px',
                    }}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setAssignFields((prev) => prev.map((f) => ({ ...f, enabled: true })))}
                  style={{ ...refreshBtnStyle, height: '32px', padding: '0 9px', fontSize: '11.5px', whiteSpace: 'nowrap', flexShrink: 0 }}
                >
                  All ON
                </button>
                <button
                  type="button"
                  onClick={() => setAssignFields((prev) => prev.map((f) => ({ ...f, enabled: false })))}
                  style={{ ...refreshBtnStyle, height: '32px', padding: '0 9px', fontSize: '11.5px', whiteSpace: 'nowrap', flexShrink: 0 }}
                >
                  All OFF
                </button>
                <button
                  type="button"
                  onClick={() => setAssignPreviewMode((v) => !v)}
                  title={assignPreviewMode ? 'Hide Preview' : 'Show Preview'}
                  aria-label={assignPreviewMode ? 'Hide Preview' : 'Show Preview'}
                  style={{
                    width: '32px',
                    height: '32px',
                    padding: 0,
                    borderRadius: '8px',
                    border: '1px solid rgba(255,255,255,0.35)',
                    background: assignPreviewMode ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255,255,255,0.12)',
                    color: '#ffffff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  {assignPreviewMode ? <Eye size={15} /> : <EyeOff size={15} />}
                </button>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr)',
                flex: 1,
                minHeight: 0,
                minWidth: 0,
                overflow: 'hidden',
              }}
            >
              {assignPreviewMode ? (
                /* FULL-SCREEN Live Formatted Form Preview */
                <div style={{ padding: '14px 16px', overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', background: '#e2e8f0', minWidth: 0, minHeight: 0 }}>
                  <FormattedClinicalFormPreview
                    templateTitle={assignModalTemplate.title}
                    category={assignModalTemplate.category}
                    doctor={doctorsList.find((d) => String(d.id) === String(assignDoctorId))}
                    fields={assignFields.filter((f) => f.enabled)}
                    onUpdateFieldProp={handleUpdateFieldProp}
                  />
                </div>
              ) : (
                /* FULL-SCREEN Form Fields ON/OFF Toggles */
                <div
                  style={{
                    padding: '14px 16px',
                    overflowY: 'auto',
                    WebkitOverflowScrolling: 'touch',
                    overscrollBehavior: 'contain',
                    display: 'grid',
                    gap: '8px',
                    alignContent: 'start',
                    background: '#ffffff',
                    minWidth: 0,
                    minHeight: 0,
                  }}
                >
                  {assignFields.length === 0 ? (
                  <div style={{ fontSize: '13px', color: '#64748b' }}>
                    No text fields extracted from this template.
                  </div>
                ) : (
                  assignFields
                    .filter((f) => {
                      const q = assignFieldSearch.trim().toLowerCase();
                      return !q || f.label.toLowerCase().includes(q);
                    })
                    .map((field) => (
                      <div
                        key={field.id}
                        style={{
                          display: 'grid',
                          gap: '7px',
                          padding: '8px 10px',
                          borderRadius: '9px',
                          border: `1px solid ${field.enabled ? '#bbf7d0' : '#e2e8f0'}`,
                          background: field.enabled ? '#f0fdf4' : '#f8fafc',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                          <input
                            value={field.label}
                            onChange={(e) => handleUpdateFieldProp(field.id, { label: e.target.value })}
                            style={{
                              flex: 1,
                              minWidth: 0,
                              height: '28px',
                              padding: '0 8px',
                              borderRadius: '6px',
                              border: '1px solid #cbd5e1',
                              background: field.enabled ? '#ffffff' : '#f1f5f9',
                              color: field.enabled ? '#0f172a' : '#94a3b8',
                              fontSize: '12.5px',
                              fontWeight: 600,
                              textDecoration: field.enabled ? 'none' : 'line-through',
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => handleToggleField(field.id)}
                            aria-label={`Toggle ${field.label}`}
                            style={{
                              width: '44px',
                              height: '24px',
                              borderRadius: '999px',
                              border: 'none',
                              background: field.enabled ? '#059669' : '#cbd5e1',
                              position: 'relative',
                              cursor: 'pointer',
                              flexShrink: 0,
                              transition: 'background 0.15s ease',
                            }}
                          >
                            <span
                              style={{
                                position: 'absolute',
                                top: '3px',
                                left: field.enabled ? '23px' : '3px',
                                width: '18px',
                                height: '18px',
                                borderRadius: '50%',
                                background: '#ffffff',
                                boxShadow: '0 1px 3px rgba(0,0,0,0.25)',
                                transition: 'left 0.15s ease',
                              }}
                            />
                          </button>
                        </div>
                      </div>
                    ))
                )}
                  <button
                    type="button"
                    onClick={handleAddCustomField}
                    style={{
                      height: '32px',
                      borderRadius: '8px',
                      border: '1px dashed #3b82f6',
                      background: '#eff6ff',
                      color: '#1d4ed8',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    + Add Custom Field
                  </button>
                </div>
              )}
            </div>

            <div
              style={{
                padding: '7px 14px',
                borderTop: '1px solid #e2e8f0',
                background: '#f8fafc',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                flexShrink: 0,
              }}
            >
              <span style={{ fontSize: '11.5px', color: '#475569', fontWeight: 600 }}>
                {assignFields.filter((f) => f.enabled).length} of {assignFields.length} fields ON
              </span>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => setAssignModalTemplate(null)}
                  style={{ ...refreshBtnStyle, height: '28px', padding: '0 10px', fontSize: '11.5px', borderRadius: '6px' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingAssignment}
                  onClick={handleSaveAssignment}
                  style={{
                    height: '28px',
                    padding: '0 12px',
                    borderRadius: '6px',
                    border: 'none',
                    background: '#2563eb',
                    color: '#ffffff',
                    fontSize: '11.5px',
                    fontWeight: 600,
                    cursor: savingAssignment ? 'wait' : 'pointer',
                  }}
                >
                  {savingAssignment ? 'Saving...' : 'Save Doctor Form'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FORMAT TEMPLATE PREVIEW MODAL */}
      {previewTemplate && (
        <div
          onClick={() => setPreviewTemplate(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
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
              maxWidth: '920px',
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
              <div style={{ minWidth: 0, flex: '1 1 180px' }}>
                <div style={{ fontSize: '15px', fontWeight: 700, wordBreak: 'break-word' }}>{previewTemplate.title}</div>
                <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.78)' }}>
                  {previewTemplate.category}
                  <span className="mob-hide-text"> • {previewTemplate.filename}</span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', flexShrink: 0 }}>
                <button
                  type="button"
                  title="Edit Form & Sizes"
                  onClick={() => {
                    const tpl = previewTemplate;
                    setPreviewTemplate(null);
                    openAssignModal(tpl);
                  }}
                  style={{
                    padding: '6px 11px',
                    borderRadius: '7px',
                    border: 'none',
                    background: '#2563eb',
                    color: '#ffffff',
                    fontSize: '12px',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    whiteSpace: 'nowrap',
                    cursor: 'pointer',
                  }}
                >
                  <SlidersHorizontal size={13} />
                  <span>Edit Form</span>
                </button>
                <button
                  type="button"
                  title="Download .docx"
                  onClick={() => downloadFormatTemplate(previewTemplate.filename)}
                  style={{
                    padding: '6px 11px',
                    borderRadius: '7px',
                    border: '1px solid rgba(255,255,255,0.35)',
                    background: 'rgba(255,255,255,0.12)',
                    color: '#ffffff',
                    fontSize: '12px',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    whiteSpace: 'nowrap',
                    cursor: 'pointer',
                  }}
                >
                  <Download size={13} />
                  <span className="mob-hide-text">Download .docx</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTemplate(null)}
                  style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: '8px',
                    border: 'none',
                    background: 'rgba(255,255,255,0.15)',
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
            <div style={{ padding: '18px 20px', overflowY: 'auto', background: '#e2e8f0' }}>
              {(previewTemplate.fields || previewTemplate.preview_lines || []).length === 0 ? (
                <div style={{ fontSize: '13px', color: '#64748b', background: '#ffffff', padding: '18px', borderRadius: '10px' }}>
                  No plain-text lines extracted (this template may contain embedded images). Use Download .docx to open it in Word.
                </div>
              ) : (
                <FormattedClinicalFormPreview
                  templateTitle={previewTemplate.title}
                  category={previewTemplate.category}
                  doctor={null}
                  fields={
                    previewTemplate.fields?.length
                      ? previewTemplate.fields
                      : (previewTemplate.preview_lines || []).map((line, idx) => ({
                          id: `p_${idx}`,
                          label: line,
                          enabled: true,
                        }))
                  }
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* RIGHT SIDEBAR: Centers Switcher */}
      <aside
        className="sa-right-rail"
        style={{
          background: '#ffffff',
          borderLeft: '1px solid #e2e8f0',
          padding: rightCollapsed ? '14px 8px' : '20px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          height: '100%',
          overflow: 'hidden',
          boxSizing: 'border-box',
        }}
      >
        <div
          className="sa-right-rail-header"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: rightCollapsed ? 'center' : 'space-between',
            paddingBottom: '10px',
            borderBottom: '1px solid #e2e8f0',
            flexShrink: 0,
          }}
        >
          {!rightCollapsed && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Building2 size={17} color="#0f4c5c" />
              <span style={{ fontSize: '14.5px', fontWeight: 700, color: '#0f172a' }}>Centers</span>
            </div>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {!rightCollapsed && (
              <span
                style={{
                  padding: '2px 8px',
                  borderRadius: '999px',
                  background: '#e0f2fe',
                  color: '#0369a1',
                  fontSize: '11px',
                  fontWeight: 700,
                }}
              >
                {clinics.length}
              </span>
            )}
            <button
              type="button"
              onClick={() => setRightCollapsed((v) => !v)}
              title={rightCollapsed ? 'Expand Centers Sidebar' : 'Minimize Centers Sidebar'}
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#f8fafc',
                color: '#334155',
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
              }}
            >
              {rightCollapsed ? <ChevronLeft size={15} /> : <ChevronRight size={15} />}
            </button>
          </div>
        </div>

        {!rightCollapsed && (
          <div style={{ fontSize: '11.5px', color: '#64748b', flexShrink: 0 }}>
            Select a center to switch dashboard, consults, tele consults, and settings data.
          </div>
        )}

        {loadingClinics ? (
          <div style={{ fontSize: '13px', color: '#64748b' }}>...</div>
        ) : rightCollapsed ? (
          <div className="sa-right-rail-list" style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, minHeight: 0, overflowY: 'auto', alignItems: 'center' }}>
            <button
              type="button"
              title="All Centers (Overall Dashboard)"
              onClick={() => setCenterScope('all')}
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '11px',
                border: centerScope === 'all' ? '2px solid #059669' : '1px solid #cbd5e1',
                background: centerScope === 'all' ? '#059669' : '#f8fafc',
                color: centerScope === 'all' ? '#ffffff' : '#334155',
                fontSize: '11px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
              }}
            >
              ALL
            </button>
            {clinics.map((c) => {
              const active = centerScope === 'single' && selectedCenter?.id === c.id;
              const shortTag = (c.city || c.clinic_code || 'CTR').slice(0, 3).toUpperCase();
              return (
                <button
                  key={c.id}
                  type="button"
                  title={`${c.name} (${c.clinic_code})`}
                  onClick={() => {
                    setCenterScope('single');
                    setSelectedCenter(c);
                  }}
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '11px',
                    border: active ? '2px solid #059669' : '1px solid #cbd5e1',
                    background: active ? '#ecfdf5' : '#f8fafc',
                    color: active ? '#059669' : '#334155',
                    fontSize: '11px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  {shortTag}
                </button>
              );
            })}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', flex: 1, minHeight: 0, overflowY: 'auto', paddingRight: '4px' }}>
            <button
              type="button"
              onClick={() => setCenterScope('all')}
              style={{
                textAlign: 'left',
                padding: '11px 12px',
                borderRadius: '12px',
                border: centerScope === 'all' ? '2px solid #059669' : '1px solid #e2e8f0',
                background: centerScope === 'all' ? 'linear-gradient(135deg, #ecfdf5 0%, #f0f9ff 100%)' : '#ffffff',
                cursor: 'pointer',
                display: 'grid',
                gap: '4px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>All Centers (Overall)</span>
                <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', background: '#059669', color: '#ffffff' }}>
                  ALL {clinics.length}
                </span>
              </div>
              <div style={{ fontSize: '11.5px', color: '#475569' }}>
                Combined KPIs, revenue &amp; center breakdown
              </div>
            </button>
            {clinics.map((c) => {
              const active = centerScope === 'single' && selectedCenter?.id === c.id;
              const assigned = adminsByClinicId[c.id] || [];
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCenterScope('single');
                    setSelectedCenter(c);
                  }}
                  style={{
                    textAlign: 'left',
                    padding: '12px',
                    borderRadius: '12px',
                    border: active ? '2px solid #059669' : '1px solid #e2e8f0',
                    background: active ? '#f0fdf4' : '#ffffff',
                    cursor: 'pointer',
                    display: 'grid',
                    gap: '6px',
                    boxShadow: active ? '0 4px 12px rgba(5, 150, 105, 0.12)' : 'none',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '11px',
                        fontWeight: 700,
                        color: active ? '#059669' : '#0369a1',
                      }}
                    >
                      <MapPin size={11} />
                      {c.city || 'Branch'}
                    </span>
                    <span
                      style={{
                        fontSize: '10.5px',
                        fontWeight: 700,
                        padding: '2px 6px',
                        borderRadius: '6px',
                        background: active ? '#dcfce7' : '#f1f5f9',
                        color: active ? '#166534' : '#475569',
                      }}
                    >
                      {c.clinic_code}
                    </span>
                  </div>

                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', lineHeight: 1.35 }}>
                    {c.name}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11.5px', color: '#64748b' }}>
                    <span>{c.patient_count ?? 0} Patients</span>
                    {active && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: '#059669', fontWeight: 700 }}>
                        <CheckCircle2 size={12} /> Active
                      </span>
                    )}
                  </div>

                  {assigned.length > 0 && (
                    <div style={{ fontSize: '11px', color: '#475569', borderTop: '1px dashed #cbd5e1', paddingTop: '5px' }}>
                      Admin: <strong>{assigned.map((a) => a.username).join(', ')}</strong>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </aside>
        </div>
      </div>

      {/* ADD DOCTOR 4-STEP WIZARD MODAL */}
      <AddDoctorWizardModal
        isOpen={addDoctorModalOpen}
        onClose={() => setAddDoctorModalOpen(false)}
        clinics={clinics}
        defaultClinic={selectedCenter}
        onCreated={async () => {
          setDoctorsRefreshKey((k) => k + 1);
          await Promise.all([refreshAdmins(), loadFormAssignments()]);
        }}
      />

      {/* DOCTORS -> FORMS QUICK LAUNCHER MODAL */}
      {doctorFormsModalOpen && (
        <div
          onClick={() => setDoctorFormsModalOpen(false)}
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
            zIndex: 82,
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
            <div
              style={{
                padding: '14px 18px',
                background: 'linear-gradient(90deg, #1f2d52, #0f4c5c)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexShrink: 0,
              }}
            >
              <div>
                <div style={{ fontSize: '15.5px', fontWeight: 700 }}>Doctors &amp; Clinical Forms</div>
                <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.78)' }}>
                  Select any doctor, then click Forms / Customize Fields to toggle form fields ON or OFF.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDoctorFormsModalOpen(false)}
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '8px',
                  border: 'none',
                  background: 'rgba(255,255,255,0.15)',
                  color: '#ffffff',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', flex: 1, minHeight: 0, overflow: 'hidden' }}>
              {/* Doctors list */}
              <div style={{ borderRight: '1px solid #e2e8f0', padding: '12px', overflowY: 'auto', background: '#f8fafc', display: 'grid', gap: '8px', alignContent: 'start' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>Doctors ({doctorsList.length})</span>
                  <button
                    type="button"
                    onClick={() => {
                      setDoctorFormsModalOpen(false);
                      setAddDoctorModalOpen(true);
                    }}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '6px',
                      border: 'none',
                      background: '#2563eb',
                      color: '#ffffff',
                      fontSize: '11px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <UserPlus size={12} />
                    Add
                  </button>
                </div>
                {doctorsList.map((doc) => {
                  const isSel = selectedDocForForms?.id === doc.id;
                  const docCount = formAssignments.filter((a) => a.doctor_id === doc.id).length;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => setSelectedDocForForms(doc)}
                      style={{
                        textAlign: 'left',
                        padding: '10px',
                        borderRadius: '9px',
                        border: isSel ? '2px solid #2563eb' : '1px solid #e2e8f0',
                        background: isSel ? '#eff6ff' : '#ffffff',
                        cursor: 'pointer',
                        display: 'grid',
                        gap: '3px',
                      }}
                    >
                      <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>{doc.full_name}</div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>
                        {doc.username} • {doc.doctor_code}
                      </div>
                      <div style={{ fontSize: '11px', color: '#059669', fontWeight: 600 }}>
                        {docCount} assigned forms
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Forms for selected doctor */}
              <div style={{ padding: '14px 16px', overflowY: 'auto', display: 'grid', gap: '8px', alignContent: 'start' }}>
                <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>
                  Forms for {selectedDocForForms?.full_name || 'Doctor'}
                </div>
                {templates.map((tpl) => {
                  const existing = selectedDocForForms
                    ? formAssignments.find(
                        (a) => a.doctor_id === selectedDocForForms.id && a.template_filename === tpl.filename
                      )
                    : null;
                  const enabledCount = existing
                    ? (existing.field_config || []).filter((f) => f.enabled !== false).length
                    : null;
                  return (
                    <div
                      key={tpl.filename}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        padding: '10px 12px',
                        borderRadius: '9px',
                        border: existing ? '1px solid #bbf7d0' : '1px solid #e2e8f0',
                        background: existing ? '#f0fdf4' : '#ffffff',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>{tpl.title}</div>
                        <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                          {tpl.category}
                          {existing ? ` • Assigned (${enabledCount}/${existing.field_config?.length || 0} fields ON)` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedDocForForms) {
                            openAssignModal(tpl, String(selectedDocForForms.id));
                          }
                        }}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '7px',
                          border: 'none',
                          background: existing ? '#059669' : '#2563eb',
                          color: '#ffffff',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          flexShrink: 0,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                        }}
                      >
                        <SlidersHorizontal size={13} />
                        {existing ? 'Forms (Customize)' : 'Assign Form'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
      {/* REPORTS MODAL */}
      <ReportsModal
        isOpen={reportsModalOpen}
        onClose={() => setReportsModalOpen(false)}
        clinic={selectedCenter}
      />

      <CenterNotificationModal
        message={actionPopup}
        onClose={() => setActionPopup('')}
      />
      <DeleteConfirmModal
        isOpen={Boolean(pendingDeleteAssignmentId)}
        title="Delete Form Assignment"
        message="Do you really want to remove this assigned form from the doctor?"
        onCancel={() => setPendingDeleteAssignmentId(null)}
        onConfirm={confirmDeleteAssignment}
      />

      {/* RIGHT-BOTTOM LIVE COMPLETION & DOCTOR ALERTS */}
      {alertsData.receive_alerts &&
        (alertsData.alerts || []).filter((a) => !a.is_read && !dismissedAlertIds.includes(a.id)).length > 0 && (
          <div
            className="sa-bottom-toast-wrap"
            style={{
              position: 'fixed',
              right: '20px',
              bottom: '20px',
              zIndex: 1300,
              display: 'grid',
              gap: '10px',
              width: '350px',
              maxWidth: 'calc(100vw - 32px)',
            }}
          >
            {(alertsData.alerts || [])
              .filter((a) => !a.is_read && !dismissedAlertIds.includes(a.id))
              .slice(0, 1)
              .map((al) => (
                <motion.div
                  className="sa-bottom-toast"
                  key={al.id}
                  initial={{ opacity: 0, x: 30, scale: 0.96 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  style={{
                    background: '#0f172a',
                    color: '#ffffff',
                    borderRadius: '12px',
                    padding: '12px 14px',
                    boxShadow: '0 16px 36px rgba(15, 23, 42, 0.35)',
                    border: al.alert_type === 'doctor_notify' ? '1px solid #f59e0b' : '1px solid #10b981',
                    display: 'grid',
                    gap: '6px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span
                      style={{
                        fontSize: '10.5px',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '999px',
                        background: al.alert_type === 'doctor_notify' ? '#f59e0b' : '#10b981',
                        color: '#0f172a',
                      }}
                    >
                      {al.alert_type === 'doctor_notify' ? 'Doctor Alert' : 'Completed'}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await updateSuperAdminAlerts({ alert_id: al.id });
                          setAlertsData(res);
                        }}
                        style={{
                          background: 'rgba(255,255,255,0.12)',
                          border: 'none',
                          color: '#93c5fd',
                          fontSize: '11px',
                          fontWeight: 600,
                          padding: '3px 8px',
                          borderRadius: '6px',
                          cursor: 'pointer',
                        }}
                      >
                        Mark Read
                      </button>
                      <button
                        type="button"
                        onClick={() => setDismissedAlertIds((prev) => [...prev, al.id])}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#94a3b8',
                          cursor: 'pointer',
                          padding: '2px',
                          display: 'grid',
                          placeItems: 'center',
                        }}
                        title="Dismiss popup"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                  <div className="sa-bottom-toast-title" style={{ fontSize: '13px', fontWeight: 700, lineHeight: 1.3 }}>{al.title}</div>
                  <div className="sa-bottom-toast-msg" style={{ fontSize: '11.5px', color: '#cbd5e1', lineHeight: 1.4 }}>{al.message}</div>
                </motion.div>
              ))}
          </div>
        )}
    </div>
  );
}

function FormattedClinicalFormPreview({ templateTitle, category, doctor, fields, onUpdateFieldProp }) {
  const [dragSize, setDragSize] = useState(null);

  const startResizeDrag = (e, field, boxEl, partIdx = null) => {
    if (!onUpdateFieldProp || !boxEl) return;
    e.preventDefault();
    e.stopPropagation();
    const dragKey = partIdx === null ? field.id : `${field.id}__${partIdx}`;
    const startX = e.clientX;
    const startY = e.clientY;
    const rect = boxEl.getBoundingClientRect();
    const parentRect = boxEl.parentElement ? boxEl.parentElement.getBoundingClientRect() : rect;
    const baseWidth = rect.width || 240;
    const baseHeight = rect.height || 34;
    const maxW = Math.max(parentRect.width || 480, baseWidth);

    const existing = partIdx === null ? field : field.partSizes?.[partIdx] || {};
    let latestPct = existing.customWidthPct || existing.widthPct || Math.min(100, Math.round((baseWidth / maxW) * 100));
    let latestH = existing.customHeightPx || existing.heightPx || Math.round(baseHeight);

    setDragSize({ id: dragKey, widthPct: latestPct, heightPx: latestH });

    const onMove = (moveEvt) => {
      const dx = moveEvt.clientX - startX;
      const dy = moveEvt.clientY - startY;
      const nextW = Math.max(70, Math.min(maxW, baseWidth + dx));
      latestPct = Math.max(20, Math.min(100, Math.round((nextW / maxW) * 100)));
      latestH = Math.max(24, Math.min(240, Math.round(baseHeight + dy)));
      setDragSize({ id: dragKey, widthPct: latestPct, heightPx: latestH });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setDragSize(null);
      if (partIdx === null) {
        onUpdateFieldProp(field.id, {
          customWidthPct: latestPct,
          customHeightPx: latestH,
        });
      } else {
        onUpdateFieldProp(field.id, {
          partSizes: {
            ...(field.partSizes || {}),
            [partIdx]: { widthPct: latestPct, heightPx: latestH },
          },
        });
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const renderResizeHandle = (field, partIdx = null) => {
    if (!onUpdateFieldProp) return null;
    return (
      <span
        title="Drag to resize box"
        onPointerDown={(e) => startResizeDrag(e, field, e.currentTarget.parentElement, partIdx)}
        style={{
          position: 'absolute',
          right: '2px',
          bottom: '2px',
          width: '14px',
          height: '14px',
          cursor: 'nwse-resize',
          display: 'grid',
          placeItems: 'center',
          color: '#64748b',
          userSelect: 'none',
          touchAction: 'none',
          borderRadius: '3px',
        }}
      >
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
          <path d="M9 1L1 9M9 5L5 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </span>
    );
  };

  const splitMultiColonFields = (text) => {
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
      if (dashParts.length >= 2) {
        return dashParts;
      }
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

  return (
    <div
      style={{
        background: '#ffffff',
        border: '1px solid #cbd5e1',
        borderRadius: '10px',
        padding: '22px 24px',
        boxShadow: '0 6px 20px rgba(15, 23, 42, 0.08)',
        display: 'grid',
        gap: '14px',
        alignContent: 'start',
      }}
    >
      {/* Clinic & Doctor Letterhead */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0f2544 0%, #164e63 100%)',
          borderRadius: '10px',
          padding: '14px 16px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap',
          color: '#ffffff',
          boxSizing: 'border-box',
          maxWidth: '100%',
          overflow: 'hidden',
          boxShadow: '0 4px 14px rgba(15, 37, 68, 0.16)',
        }}
      >
        <div style={{ minWidth: 0, flex: '1 1 200px' }}>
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
                flexShrink: 0,
              }}
            >
              +
            </span>
            <span style={{ fontSize: '15px', fontWeight: 800, letterSpacing: '-0.01em' }}>
              KindleCare Clinical Assessment Form
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '6px', paddingLeft: '32px' }}>
            <span style={{ fontSize: '13px', fontWeight: 700, color: '#6ee7b7' }}>
              {templateTitle}
            </span>
            <span
              style={{
                padding: '2px 8px',
                borderRadius: '999px',
                background: 'rgba(255, 255, 255, 0.14)',
                border: '1px solid rgba(255, 255, 255, 0.22)',
                fontSize: '11px',
                fontWeight: 600,
                color: '#e2e8f0',
              }}
            >
              {category}
            </span>
          </div>
        </div>
        {doctor && (
          <div
            style={{
              textAlign: 'left',
              fontSize: '11px',
              color: '#e2e8f0',
              background: 'rgba(255, 255, 255, 0.1)',
              padding: '8px 12px',
              borderRadius: '8px',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              maxWidth: '100%',
              minWidth: 0,
              boxSizing: 'border-box',
              wordBreak: 'break-word',
            }}
          >
            <div style={{ fontWeight: 700, fontSize: '12px', color: '#ffffff' }}>
              {doctor.full_name}
            </div>
            <div style={{ marginTop: '2px', color: '#cbd5e1', lineHeight: 1.35 }}>
              Code: <strong style={{ color: '#6ee7b7' }}>{doctor.doctor_code}</strong> • {doctor.clinic_name}
            </div>
          </div>
        )}
      </div>

      {fields.length === 0 ? (
        <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
          All fields are currently OFF. Switch back to <strong>Edit Fields</strong> to enable fields for this form.
        </div>
      ) : (
        <div className="visitpad-form-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: '10px' }}>
          {fields.map((field) => {
            const label = field.label.trim();
            if (!/[A-Za-z0-9]/.test(label)) return null;
            const isDraggingThis = dragSize?.id === field.id;
            const activeWidthPct = isDraggingThis ? dragSize.widthPct : field.customWidthPct;
            const activeHeightPx = isDraggingThis ? dragSize.heightPx : field.customHeightPx;
            const spanCols = field.width === 'third' ? 2 : field.width === 'half' ? 3 : 6;
            const boxHeight = activeHeightPx
              ? `${activeHeightPx}px`
              : field.size === 'sm'
              ? '26px'
              : field.size === 'lg'
              ? '64px'
              : '34px';
            const boxWidthStyle = activeWidthPct ? `${activeWidthPct}%` : '100%';
            const fType = field.fieldType || 'auto';
            const multiParts = fType === 'auto' ? splitMultiColonFields(label) : null;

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
                    const partDragKey = `${field.id}__${idx}`;
                    const isPartDragging = dragSize?.id === partDragKey;
                    const savedPart = field.partSizes?.[idx] || {};
                    const partWidthPct = isPartDragging ? dragSize.widthPct : savedPart.widthPct;
                    const partHeightPx = isPartDragging ? dragSize.heightPx : savedPart.heightPx;
                    const partBoxHeight = partHeightPx ? `${partHeightPx}px` : boxHeight;
                    const partBoxWidth = partWidthPct ? `${partWidthPct}%` : '100%';
                    return (
                      <div key={idx} style={{ display: 'grid', gap: '4px' }}>
                        <label style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>
                          {part}
                          {isPartDragging && (
                            <span style={{ marginLeft: '6px', fontSize: '10px', color: '#2563eb', fontWeight: 700 }}>
                              {partWidthPct}% × {partHeightPx}px
                            </span>
                          )}
                        </label>
                        <div
                          style={{
                            position: 'relative',
                            width: partBoxWidth,
                            maxWidth: '100%',
                            height: partBoxHeight,
                            borderRadius: '6px',
                            border: isPartDragging ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                            background: '#f8fafc',
                            padding: '6px 18px 6px 8px',
                            display: 'flex',
                            alignItems: partHeightPx >= 46 || field.size === 'lg' ? 'flex-start' : 'center',
                            fontSize: '11.5px',
                            color: '#94a3b8',
                          }}
                        >
                          Enter {part.toLowerCase()}...
                          {renderResizeHandle(field, idx)}
                        </div>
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
                    position: 'relative',
                    gridColumn: `span ${spanCols}`,
                    width: boxWidthStyle,
                    maxWidth: '100%',
                    minHeight: activeHeightPx ? `${activeHeightPx}px` : undefined,
                    marginTop: '6px',
                    padding: '7px 22px 7px 12px',
                    borderRadius: '6px',
                    background: 'linear-gradient(90deg, #eff6ff 0%, #f0fdfa 100%)',
                    border: isDraggingThis ? '1.5px solid #2563eb' : '1px solid #dbeafe',
                    borderLeft: '4px solid #0d9488',
                    fontSize: '12.5px',
                    fontWeight: 800,
                    color: '#0f2544',
                    letterSpacing: '0.03em',
                  }}
                >
                  {label}
                  {renderResizeHandle(field)}
                </div>
              );
            }

            if (fType === 'textarea') {
              const cleanLabel = label.replace(/:$/, '').trim();
              const taHeight = activeHeightPx
                ? `${activeHeightPx}px`
                : field.size === 'sm'
                ? '44px'
                : field.size === 'lg'
                ? '92px'
                : '64px';
              return (
                <div key={field.id} style={{ gridColumn: `span ${spanCols}`, display: 'grid', gap: '4px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#1e293b' }}>
                    {cleanLabel}
                    {isDraggingThis && (
                      <span style={{ marginLeft: '8px', fontSize: '10.5px', color: '#2563eb', fontWeight: 700 }}>
                        {activeWidthPct}% × {activeHeightPx}px
                      </span>
                    )}
                  </label>
                  <div
                    style={{
                      position: 'relative',
                      width: boxWidthStyle,
                      maxWidth: '100%',
                      height: taHeight,
                      borderRadius: '6px',
                      border: isDraggingThis ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                      background: '#f8fafc',
                      padding: '8px 18px 8px 10px',
                      fontSize: '11.5px',
                      color: '#94a3b8',
                    }}
                  >
                    Detailed clinical notes...
                    {renderResizeHandle(field)}
                  </div>
                </div>
              );
            }

            const hasTrailingDelim = /[:\-–—;]+$/.test(label);
            const inlineDashMatch = label.match(/^([A-Za-z0-9\s/().]+?)\s*[-–—]\s+([A-Za-z0-9\s/().,]+)$/);
            if (
              fType === 'input' ||
              (fType === 'auto' && (hasTrailingDelim || inlineDashMatch || label.includes('=') || label.includes('__')))
            ) {
              const cleanLabel = inlineDashMatch
                ? inlineDashMatch[1].trim()
                : label.replace(/[:\-–—;]+$/, '').trim();
              const placeholderText = inlineDashMatch ? inlineDashMatch[2].trim() : 'Clinical entry...';
              return (
                <div
                  key={field.id}
                  style={{
                    gridColumn: `span ${spanCols}`,
                    display: 'grid',
                    gridTemplateColumns: spanCols < 6 ? '1fr' : 'minmax(160px, 240px) 1fr',
                    alignItems: activeHeightPx >= 46 || field.size === 'lg' ? 'start' : 'center',
                    gap: spanCols < 6 ? '4px' : '10px',
                  }}
                >
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#1e293b' }}>
                    {cleanLabel}
                    {isDraggingThis && (
                      <span style={{ marginLeft: '8px', fontSize: '10.5px', color: '#2563eb', fontWeight: 700 }}>
                        {activeWidthPct}% × {activeHeightPx}px
                      </span>
                    )}
                  </label>
                  <div
                    style={{
                      position: 'relative',
                      width: boxWidthStyle,
                      maxWidth: '100%',
                      height: boxHeight,
                      borderRadius: '6px',
                      border: isDraggingThis ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                      background: '#f8fafc',
                      padding: '6px 18px 6px 10px',
                      display: 'flex',
                      alignItems: activeHeightPx >= 46 || field.size === 'lg' ? 'flex-start' : 'center',
                      fontSize: '11.5px',
                      color: '#94a3b8',
                    }}
                  >
                    {placeholderText}
                    {renderResizeHandle(field)}
                  </div>
                </div>
              );
            }

            return (
              <div
                key={field.id}
                style={{
                  position: 'relative',
                  gridColumn: `span ${spanCols}`,
                  width: boxWidthStyle,
                  maxWidth: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  minHeight: boxHeight,
                  padding: '6px 22px 6px 10px',
                  borderRadius: '6px',
                  border: isDraggingThis ? '1.5px solid #2563eb' : '1px solid #e2e8f0',
                  background: '#ffffff',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ width: '14px', height: '14px', borderRadius: '3px', border: '1.5px solid #64748b', display: 'inline-block', flexShrink: 0 }} />
                  <span style={{ fontSize: '12.5px', color: '#1e293b', fontWeight: 500 }}>{label}</span>
                  {isDraggingThis && (
                    <span style={{ fontSize: '10.5px', color: '#2563eb', fontWeight: 700 }}>
                      {activeWidthPct}% × {activeHeightPx}px
                    </span>
                  )}
                </div>
                <span style={{ fontSize: '11px', color: '#94a3b8', borderBottom: '1px dashed #cbd5e1', minWidth: '100px', textAlign: 'right' }}>
                  Notes / Score
                </span>
                {renderResizeHandle(field)}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AnimatedRevenueTrendChart({ series }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const isSinglePoint = series.length === 1;
  const w = isSinglePoint ? 390 : 480;
  const h = isSinglePoint ? 245 : 250;
  const padLeft = 58;
  const padRight = 12;
  const padTop = 26;
  const padBottom = 28;
  const maxVal = Math.max(
    1,
    ...series.map((d) => Math.max(Number(d.billed || 0), Number(d.paid || 0), Number(d.due || 0)))
  );
  const plotW = w - padLeft - padRight;
  const plotH = h - padTop - padBottom;
  const stepX = series.length > 1 ? plotW / (series.length - 1) : 0;

  const getCoords = (key) =>
    series.map((d, i) => {
      const x = series.length === 1 ? padLeft + plotW / 2 : padLeft + i * stepX;
      const y = h - padBottom - (Number(d[key] || 0) / maxVal) * plotH;
      return { x, y, item: d };
    });

  const billedPts = getCoords('billed');
  const paidPts = getCoords('paid');
  const toPath = (pts) => pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const paidArea =
    paidPts.length > 1
      ? `${toPath(paidPts)} L ${paidPts[paidPts.length - 1].x.toFixed(1)} ${h - padBottom} L ${paidPts[0].x.toFixed(1)} ${h - padBottom} Z`
      : '';

  const activePoint = hoveredIdx !== null ? series[hoveredIdx] : series[series.length - 1];
  const totalBilled = series.reduce((acc, s) => acc + Number(s.billed || 0), 0);
  const totalPaid = series.reduce((acc, s) => acc + Number(s.paid || 0), 0);
  const collectionPct = totalBilled > 0 ? Math.round((totalPaid / totalBilled) * 100) : 0;

  const singleBars = isSinglePoint
    ? [
        {
          key: 'billed',
          label: 'Billed',
          value: Number(series[0].billed || 0),
          grad: 'url(#saBarBilledGrad)',
          textColor: '#1d4ed8',
        },
        {
          key: 'paid',
          label: 'Collected',
          value: Number(series[0].paid || 0),
          grad: 'url(#saBarPaidGrad)',
          textColor: '#047857',
        },
        {
          key: 'due',
          label: 'Pending Due',
          value: Number(series[0].due || Math.max(0, Number(series[0].billed || 0) - Number(series[0].paid || 0))),
          grad: 'url(#saBarDueGrad)',
          textColor: '#b45309',
        },
      ]
    : [];

  return (
    <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '10px', flex: 1, justifyContent: 'space-between' }}>
      <div style={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'center' }}>
        <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', minHeight: '210px', maxHeight: '285px', overflow: 'visible' }}>
          <defs>
            <linearGradient id="saPaidAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.03" />
            </linearGradient>
            <linearGradient id="saBarBilledGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" />
              <stop offset="100%" stopColor="#2563eb" />
            </linearGradient>
            <linearGradient id="saBarPaidGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#059669" />
            </linearGradient>
            <linearGradient id="saBarDueGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((r) => {
            const y = h - padBottom - r * plotH;
            const tickVal = Math.round(maxVal * r);
            return (
              <g key={r}>
                <line x1={padLeft} x2={w - padRight} y1={y} y2={y} stroke="#e2e8f0" strokeDasharray={r === 0 ? undefined : '4 4'} strokeWidth="1" />
                <text x={padLeft - 8} y={y + 4} textAnchor="end" fontSize="11" fontWeight="600" fill="#94a3b8">
                  {formatCurrency(tickVal)}
                </text>
              </g>
            );
          })}

          {isSinglePoint ? (
            <g>
              {singleBars.map((bar, idx) => {
                const slotW = plotW / singleBars.length;
                const barW = Math.min(76, slotW * 0.62);
                const centerX = padLeft + slotW * idx + slotW / 2;
                const barH = Math.max(bar.value > 0 ? 6 : 2, (bar.value / maxVal) * plotH);
                const barY = h - padBottom - barH;
                return (
                  <g key={bar.key}>
                    <motion.rect
                      x={centerX - barW / 2}
                      width={barW}
                      rx={8}
                      ry={8}
                      fill={bar.grad}
                      initial={{ y: h - padBottom, height: 0 }}
                      animate={{ y: barY, height: barH }}
                      transition={{ duration: 0.55, delay: idx * 0.08, ease: 'easeOut' }}
                    />
                    <text
                      x={centerX}
                      y={barY - 8}
                      textAnchor="middle"
                      fontSize="12.5"
                      fontWeight="800"
                      fill={bar.textColor}
                    >
                      {formatCurrency(bar.value)}
                    </text>
                    <text
                      x={centerX}
                      y={h - 8}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="700"
                      fill="#475569"
                    >
                      {bar.label}
                    </text>
                  </g>
                );
              })}
            </g>
          ) : (
            <>
              {paidArea && (
                <motion.path
                  d={paidArea}
                  fill="url(#saPaidAreaGrad)"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.6 }}
                />
              )}

              <motion.path
                d={toPath(billedPts)}
                fill="none"
                stroke="#3b82f6"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.85, ease: 'easeOut' }}
              />
              <motion.path
                d={toPath(paidPts)}
                fill="none"
                stroke="#10b981"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.85, delay: 0.12, ease: 'easeOut' }}
              />

              {billedPts.map((pt, i) => (
                <g key={pt.item.label} onMouseEnter={() => setHoveredIdx(i)} onMouseLeave={() => setHoveredIdx(null)} style={{ cursor: 'pointer' }}>
                  {hoveredIdx === i && (
                    <line x1={pt.x} x2={pt.x} y1={padTop} y2={h - padBottom} stroke="#94a3b8" strokeDasharray="3 3" strokeWidth="1" />
                  )}
                  <circle cx={pt.x} cy={pt.y} r="16" fill="transparent" />
                  <circle cx={pt.x} cy={pt.y} r={hoveredIdx === i ? 6 : 4} fill="#3b82f6" stroke="#ffffff" strokeWidth="2" />
                  <circle cx={paidPts[i].x} cy={paidPts[i].y} r={hoveredIdx === i ? 6 : 4} fill="#10b981" stroke="#ffffff" strokeWidth="2" />
                  <text x={pt.x} y={h - 6} textAnchor="middle" fontSize="10.5" fontWeight={hoveredIdx === i ? '700' : '600'} fill={hoveredIdx === i ? '#0f172a' : '#64748b'}>
                    {pt.item.label}
                  </text>
                </g>
              ))}
            </>
          )}
        </svg>
      </div>

      {activePoint && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            padding: '9px 13px',
            borderRadius: '10px',
            background: 'linear-gradient(90deg, #0f172a, #1e293b)',
            color: '#ffffff',
            fontSize: '12px',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontWeight: 700, color: '#93c5fd' }}>{activePoint.label}</span>
          <span>Billed: <strong>{formatCurrency(activePoint.billed)}</strong></span>
          <span style={{ color: '#34d399' }}>Collected: <strong>{formatCurrency(activePoint.paid)}</strong></span>
          <span style={{ color: '#fbbf24' }}>Due: <strong>{formatCurrency(activePoint.due)}</strong></span>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
        <div style={{ padding: '8px 10px', borderRadius: '9px', background: '#eff6ff', border: '1px solid #bfdbfe' }}>
          <div style={{ fontSize: '10.5px', fontWeight: 600, color: '#1d4ed8' }}>Period Billed</div>
          <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>{formatCurrency(totalBilled)}</div>
        </div>
        <div style={{ padding: '8px 10px', borderRadius: '9px', background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
          <div style={{ fontSize: '10.5px', fontWeight: 600, color: '#047857' }}>Period Collected</div>
          <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>{formatCurrency(totalPaid)}</div>
        </div>
        <div style={{ padding: '8px 10px', borderRadius: '9px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '10.5px', fontWeight: 600, color: '#475569' }}>Collection Rate</div>
          <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#059669', marginTop: '2px' }}>{collectionPct}%</div>
        </div>
      </div>
    </div>
  );
}

function AnimatedServiceBars({ services }) {
  const maxBilled = Math.max(1, ...services.map((s) => Number(s.billed || 0)));
  return (
    <div style={{ display: 'grid', gap: '10px', marginTop: '12px' }}>
      {services.map((srv, idx) => {
        const paidPct = Math.min(100, Math.round((Number(srv.paid || 0) / maxBilled) * 100));
        const duePct = Math.min(100 - paidPct, Math.round((Number(srv.due || 0) / maxBilled) * 100));
        return (
          <motion.div
            key={srv.service}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.05 }}
            whileHover={{ x: 4, boxShadow: '0 6px 16px rgba(15, 23, 42, 0.06)' }}
            style={{
              padding: '9px 11px',
              borderRadius: '10px',
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              display: 'grid',
              gap: '6px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px' }}>
              <span style={{ fontWeight: 700, color: '#0f172a' }}>{srv.service}</span>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#059669' }}>
                {formatCurrency(srv.paid)}
                {Number(srv.due) > 0 && <span style={{ color: '#d97706', marginLeft: '6px' }}>• Due {formatCurrency(srv.due)}</span>}
              </span>
            </div>
            <div style={{ height: '8px', borderRadius: '999px', background: '#e2e8f0', overflow: 'hidden', display: 'flex' }}>
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${paidPct}%` }}
                transition={{ duration: 0.7, delay: idx * 0.06, ease: 'easeOut' }}
                style={{ height: '100%', background: 'linear-gradient(90deg, #059669, #34d399)' }}
              />
              {duePct > 0 && (
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${duePct}%` }}
                  transition={{ duration: 0.7, delay: 0.1 + idx * 0.06, ease: 'easeOut' }}
                  style={{ height: '100%', background: 'linear-gradient(90deg, #f59e0b, #fbbf24)' }}
                />
              )}
            </div>
            <div style={{ fontSize: '11px', color: '#64748b' }}>
              {srv.count} bills • Billed {formatCurrency(srv.billed)}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}

function DoctorTileIcon() {
  return (
    <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <circle cx="18" cy="11" r="5.5" fill="#fde68a" stroke="#1e293b" strokeWidth="1.3" />
      <path d="M12.8 10C13.2 6.8 15.3 5.2 18 5.2C20.7 5.2 22.8 6.8 23.2 10C21.5 8.8 19.8 8.3 18 8.3C16.2 8.3 14.5 8.8 12.8 10Z" fill="#334155" />
      <path d="M8 30C8 24 12.2 20 18 20C23.8 20 28 24 28 30H8Z" fill="#dbeafe" stroke="#1e293b" strokeWidth="1.3" />
      <path d="M15 20.5L18 25.5L21 20.5" fill="#ffffff" stroke="#1e293b" strokeWidth="1.1" />
      <path d="M13 21V24.5C13 26.8 15.2 28.5 18 28.5C20.8 28.5 23 26.8 23 24.5V21" stroke="#0f172a" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="23" cy="25" r="1.8" fill="#38bdf8" stroke="#0f172a" strokeWidth="1" />
    </svg>
  );
}

function FrontdeskTileIcon() {
  return (
    <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <rect x="6" y="13" width="11" height="9" rx="1.5" fill="#64748b" stroke="#1e293b" strokeWidth="1.2" />
      <circle cx="23" cy="11" r="4.8" fill="#fed7aa" stroke="#1e293b" strokeWidth="1.2" />
      <path d="M18.2 11C18.2 7.5 20.4 5.5 23 5.5C25.6 5.5 27.8 7.5 27.8 11V14H18.2V11Z" fill="#334155" />
      <path d="M17.5 23C17.5 19.5 19.9 17.5 23 17.5C26.1 17.5 28.5 19.5 28.5 23H17.5Z" fill="#a78bfa" stroke="#1e293b" strokeWidth="1.2" />
      <rect x="6" y="23" width="24" height="6" rx="1.5" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.3" />
    </svg>
  );
}

function AdminTileIcon() {
  return (
    <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path
        d="M18 5L20 8L23.5 7.5L24.5 11L28 12.5L27 16L29.5 18.5L27 21L28 24.5L24.5 26L23.5 29.5L20 29L18 32L16 29L12.5 29.5L11.5 26L8 24.5L9 21L6.5 18.5L9 16L8 12.5L11.5 11L12.5 7.5L16 8L18 5Z"
        fill="#f5d0fe"
        stroke="#1e293b"
        strokeWidth="1.2"
      />
      <circle cx="18" cy="18.5" r="7.5" fill="#ffffff" stroke="#1e293b" strokeWidth="1.2" />
      <circle cx="18" cy="15.5" r="3" fill="#fde68a" stroke="#1e293b" strokeWidth="1.1" />
      <path d="M13.5 23C13.8 20.5 15.6 19.2 18 19.2C20.4 19.2 22.2 20.5 22.5 23" fill="#60a5fa" stroke="#1e293b" strokeWidth="1.1" />
    </svg>
  );
}

function LabTileIcon() {
  return (
    <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path d="M14 7L17.5 10.5L12.5 15.5L9 12L14 7Z" fill="#93c5fd" stroke="#1e293b" strokeWidth="1.2" />
      <path d="M14.5 13.5C19 13.5 21 17 21 21.5C21 25 18.5 27.5 14.5 27.5" stroke="#1e293b" strokeWidth="2.2" strokeLinecap="round" />
      <rect x="8" y="27" width="16" height="3.5" rx="1.5" fill="#cbd5e1" stroke="#1e293b" strokeWidth="1.2" />
      <circle cx="25" cy="13" r="5" fill="#e0f2fe" stroke="#1e293b" strokeWidth="1.2" />
      <circle cx="23.5" cy="12" r="1" fill="#3b82f6" />
      <circle cx="26.5" cy="14" r="1" fill="#10b981" />
    </svg>
  );
}

function IpdTileIcon() {
  return (
    <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <circle cx="21" cy="10.5" r="4.5" fill="#ffffff" stroke="#1e293b" strokeWidth="1.2" />
      <path d="M21 8.3V12.7M18.8 10.5H23.2" stroke="#ef4444" strokeWidth="1.7" strokeLinecap="round" />
      <rect x="7" y="19" width="22" height="7" rx="2" fill="#86efac" stroke="#1e293b" strokeWidth="1.3" />
      <rect x="7" y="16" width="5" height="5" rx="1.5" fill="#ffffff" stroke="#1e293b" strokeWidth="1.2" />
      <path d="M7 15V29M29 20V29" stroke="#1e293b" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function ReportsTileIcon() {
  return (
    <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <rect x="9" y="6" width="18" height="24" rx="2.5" fill="#ffffff" stroke="#1e293b" strokeWidth="1.3" />
      <circle cx="15" cy="13.5" r="4" fill="#86efac" stroke="#1e293b" strokeWidth="1.1" />
      <path d="M15 9.5V13.5H19" stroke="#1e293b" strokeWidth="1.1" />
      <path d="M12 24L16 20L19.5 22.5L24 18" stroke="#3b82f6" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="21" y="11" width="4" height="2" rx="1" fill="#94a3b8" />
    </svg>
  );
}

function PharmacyTileIcon() {
  return (
    <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <rect x="11" y="6" width="12" height="4" rx="1.2" fill="#cbd5e1" stroke="#1e293b" strokeWidth="1.2" />
      <rect x="9" y="10" width="16" height="19" rx="2.5" fill="#a7f3d0" stroke="#1e293b" strokeWidth="1.3" />
      <rect x="11" y="15" width="12" height="8" rx="1" fill="#ffffff" stroke="#1e293b" strokeWidth="1.1" />
      <path d="M17 16.8V21.2M14.8 19H19.2" stroke="#10b981" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="21" y="23" width="9" height="4.5" rx="2.2" transform="rotate(-25 21 23)" fill="#f472b6" stroke="#1e293b" strokeWidth="1.1" />
    </svg>
  );
}

function RobinTileIcon() {
  return (
    <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <rect x="6" y="7" width="24" height="22" rx="3" fill="#ffffff" stroke="#1e293b" strokeWidth="1.3" />
      <rect x="9" y="20" width="3.5" height="6" rx="0.8" fill="#86efac" stroke="#1e293b" strokeWidth="1" />
      <rect x="14.5" y="17" width="3.5" height="9" rx="0.8" fill="#fde047" stroke="#1e293b" strokeWidth="1" />
      <rect x="20" y="19" width="3.5" height="7" rx="0.8" fill="#fca5a5" stroke="#1e293b" strokeWidth="1" />
      <rect x="25.5" y="15" width="3.5" height="11" rx="0.8" fill="#93c5fd" stroke="#1e293b" strokeWidth="1" />
      <path d="M10 14L15 11L21 13L27 9.5" stroke="#2563eb" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function KpiCard({ label, value, sub, icon: Icon, accent, index = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.28, delay: index * 0.05 }}
      whileHover={{ y: -4, boxShadow: `0 14px 28px ${accent}22` }}
      style={{
        ...cardStyle,
        position: 'relative',
        overflow: 'hidden',
        background: 'linear-gradient(155deg, #ffffff 0%, #f8fafc 100%)',
        border: '1px solid #e2e8f0',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: '-22px',
          right: '-22px',
          width: '76px',
          height: '76px',
          borderRadius: '50%',
          background: `radial-gradient(circle, ${accent}22 0%, transparent 70%)`,
          pointerEvents: 'none',
        }}
      />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b' }}>{label}</span>
        <div
          style={{
            width: '34px',
            height: '34px',
            borderRadius: '10px',
            background: `linear-gradient(135deg, ${accent}24, ${accent}10)`,
            border: `1px solid ${accent}30`,
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <Icon size={16} color={accent} />
        </div>
      </div>
      <div style={{ fontSize: '23px', fontWeight: 800, color: '#0f172a', marginTop: '6px', letterSpacing: '-0.02em' }}>{value}</div>
      <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '3px' }}>{sub}</div>
    </motion.div>
  );
}

function StatusBadge({ status }) {
  const s = String(status || '').toLowerCase();
  const isDone = s === 'reviewed' || s === 'complete' || s === 'completed';
  const isCancelled = s === 'cancelled';
  const isPending = s === 'pending' || s === 'booked' || s === 'rescheduled';
  const label = s === 'complete' ? 'Completed' : s.replace('_', ' ') || 'pending';
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '3px 9px',
        borderRadius: '999px',
        fontSize: '11px',
        fontWeight: 700,
        textTransform: 'capitalize',
        background: isDone ? '#dcfce7' : isCancelled ? '#fee2e2' : isPending ? '#fef3c7' : '#e0f2fe',
        color: isDone ? '#166534' : isCancelled ? '#991b1b' : isPending ? '#92400e' : '#075985',
      }}
    >
      {label}
    </span>
  );
}

const cardStyle = {
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '14px',
  padding: '16px 18px',
  boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
};

const sectionTitleStyle = {
  margin: 0,
  fontSize: '15px',
  fontWeight: 700,
  color: '#0f172a',
};

const thStyle = {
  padding: '10px 12px',
  fontSize: '11.5px',
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.03em',
};

const tdStyle = {
  padding: '11px 12px',
  color: '#1e293b',
  verticalAlign: 'middle',
};

const filterInputStyle = {
  height: '34px',
  padding: '0 10px',
  borderRadius: '8px',
  border: '1px solid #cbd5e1',
  fontSize: '12.5px',
  background: '#ffffff',
  color: '#0f172a',
};

const filterInputStyleFull = {
  ...filterInputStyle,
  width: '100%',
  height: '36px',
  boxSizing: 'border-box',
};

const labelStyle = {
  display: 'block',
  fontSize: '11.5px',
  fontWeight: 600,
  color: '#475569',
  marginBottom: '4px',
};

const refreshBtnStyle = {
  height: '34px',
  padding: '0 12px',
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
};

const threeDIconBtnBase = {
  width: '36px',
  height: '34px',
  borderRadius: '10px',
  border: '1px solid rgba(255,255,255,0.22)',
  color: '#ffffff',
  display: 'grid',
  placeItems: 'center',
  cursor: 'pointer',
  flexShrink: 0,
  transform: 'translateY(-1px)',
  transition: 'transform 0.12s ease, box-shadow 0.12s ease',
};

const threeDBigIconBtnBase = {
  width: '60px',
  height: '58px',
  borderRadius: '14px',
  border: '1px solid rgba(255,255,255,0.3)',
  color: '#ffffff',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '3px',
  padding: '4px',
  cursor: 'pointer',
  flexShrink: 0,
  transform: 'translateY(-1px)',
  transition: 'transform 0.12s ease, box-shadow 0.12s ease',
};

const threeDBtnLabelStyle = {
  fontSize: '9.5px',
  fontWeight: 700,
  letterSpacing: '0.02em',
  color: '#ffffff',
  lineHeight: 1,
  textShadow: '0 1px 2px rgba(0,0,0,0.35)',
};

function DoctorVectorIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      {/* Head & hair */}
      <circle cx="16" cy="11" r="6" fill="#fde68a" />
      <path d="M10.5 10.5C10.8 6.8 13.4 4.8 16.3 4.8C19.3 4.8 21.6 6.8 21.8 10.2C20.2 8.7 18.2 8 16 8C13.8 8 12 8.8 10.5 10.5Z" fill="#1e293b" />
      {/* Friendly eyes & smile */}
      <circle cx="14" cy="11.2" r="0.9" fill="#0f172a" />
      <circle cx="18" cy="11.2" r="0.9" fill="#0f172a" />
      <path d="M14.2 13.4C15 14.3 17 14.3 17.8 13.4" stroke="#b45309" strokeWidth="1.2" strokeLinecap="round" />
      {/* White coat & collar */}
      <path d="M6.5 29.5C6.5 23.4 10.6 19.2 16 19.2C21.4 19.2 25.5 23.4 25.5 29.5H6.5Z" fill="#ffffff" />
      <path d="M13 19.5L16 24.5L19 19.5" fill="#93c5fd" />
      {/* Stethoscope */}
      <path d="M11.5 20.5V23.5C11.5 25.8 13.5 27.5 16 27.5C18.5 27.5 20.5 25.8 20.5 23.5V20.5" stroke="#0f172a" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="20.5" cy="24.2" r="1.7" fill="#38bdf8" stroke="#0f172a" strokeWidth="1" />
      {/* Plus badge */}
      <circle cx="28" cy="11" r="5.5" fill="#34d399" stroke="#ffffff" strokeWidth="1.4" />
      <path d="M28 8.6V13.4M25.6 11H30.4" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function FormsVectorIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      {/* Clipboard */}
      <rect x="7" y="6" width="19" height="24" rx="3.5" fill="#ffffff" />
      <rect x="12" y="4" width="9" height="4" rx="2" fill="#fde047" stroke="#ca8a04" strokeWidth="1" />
      {/* Checklist lines & green checks */}
      <circle cx="11.5" cy="13.5" r="1.8" fill="#10b981" />
      <rect x="15" y="12.5" width="8" height="2" rx="1" fill="#64748b" />
      <circle cx="11.5" cy="19" r="1.8" fill="#10b981" />
      <rect x="15" y="18" width="7" height="2" rx="1" fill="#64748b" />
      <circle cx="11.5" cy="24.5" r="1.8" fill="#3b82f6" />
      <rect x="15" y="23.5" width="6" height="2" rx="1" fill="#94a3b8" />
      {/* Floating pen */}
      <path d="M22.5 23.5L29.5 16.5L32 19L25 26L21.5 27L22.5 23.5Z" fill="#fbbf24" stroke="#78350f" strokeWidth="1.1" strokeLinejoin="round" />
    </svg>
  );
}

function SettingsVectorIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      {/* Outer 3D Gear */}
      <path
        d="M18 6L20.3 8.8L23.9 8.2L24.8 11.7L28.2 13.1L27.1 16.5L29.5 19.3L26.9 21.8L27.4 25.4L23.9 26.2L22.4 29.5L19 28.4L16.2 30.8L13.7 28.1L10.1 28.6L9.3 25.1L6 23.7L7.1 20.3L4.7 17.5L7.3 15L6.8 11.4L10.3 10.6L11.8 7.3L15.2 8.4L18 6Z"
        fill="#ffffff"
        opacity="0.96"
      />
      <circle cx="17.1" cy="18.4" r="6.2" fill="#f59e0b" stroke="#92400e" strokeWidth="1.3" />
      <circle cx="17.1" cy="18.4" r="2.7" fill="#ffffff" />
      {/* Accent wrench / slider dot */}
      <circle cx="27.5" cy="9.5" r="4" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.4" />
      <path d="M25.8 9.5H29.2" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function RefreshVectorIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <circle cx="18" cy="18" r="12" fill="rgba(255,255,255,0.18)" />
      <path
        d="M25.5 14.5C24.1 11.2 20.8 9 17 9C12 9 8 13 8 18"
        stroke="#ffffff"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path d="M26.5 9.5L26.2 15.3L20.5 14.8" fill="#fde047" />
      <path
        d="M10.5 21.5C11.9 24.8 15.2 27 19 27C24 27 28 23 28 18"
        stroke="#a7f3d0"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path d="M9.5 26.5L9.8 20.7L15.5 21.2" fill="#fde047" />
      <circle cx="18" cy="18" r="3" fill="#ffffff" />
    </svg>
  );
}
