import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import logoImg from '../logo.png';
import {
  BarChart3,
  Bell,
  Building2,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  EyeOff,
  FileText,
  Headphones,
  Info,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Phone,
  Pill,
  Plus,
  RefreshCw,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  Table2,
  Upload,
  User,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  downloadFormatTemplate,
  fetchDashboard,
  fetchFormatTemplates,
  updateAppointmentStatus,
} from '../api/client';
import AddDoctorWizardModal from './AddDoctorWizardModal';
import { CenterNotificationModal, DeleteConfirmModal } from './CenterActionModal';
import {
  deleteSavedPrescription,
  getSavedPrescriptions,
  syncSavedPrescriptionsFromServer,
} from '../utils/savedPrescriptions';
import { openUtagePrescriptionPrint } from '../utils/printPrescription';
import AppointmentsTableView from './AppointmentsTableView';
import ClinicOverviewDashboard from './ClinicOverviewDashboard';
import ConsultationsTableView from './ConsultationsTableView';
import DoctorsManagementView from './DoctorsManagementView';
import ReceptionistsManagementView from './ReceptionistsManagementView';
import HideDataTabView from './HideDataTabView';
import PatientAccountPage from './PatientAccountPage';
import VisitPadPage from './VisitPadPage';
import {
  ConsultSessionModal,
  NewPatientModal,
  ReportsModal,
  UploadPatientsModal,
} from './DashboardModals';

function formatDisplayDate(isoDate) {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const day = String(d.getDate()).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${day} ${months[d.getMonth()]},${d.getFullYear()}`;
}

function shiftIsoDate(isoDate, deltaDays) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const next = new Date(y, m - 1, d + deltaDays);
  const yy = next.getFullYear();
  const mm = String(next.getMonth() + 1).padStart(2, '0');
  const dd = String(next.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function formatTime12h(timeStr) {
  if (!timeStr) return '';
  const [hStr, mStr] = timeStr.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${mStr} ${suffix}`;
}

function AnimatedCounter({ value }) {
  return (
    <motion.span
      key={value}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      style={{ fontWeight: 700, color: '#1e293b', display: 'inline-block', minWidth: '14px' }}
    >
      {value}
    </motion.span>
  );
}

export default function DashboardPage({ user, clinic, onSwitchClinic, onLogout }) {
  const todayIso = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [activeCategory, setActiveCategory] = useState(
    () => localStorage.getItem('uh_dash_tab') || 'overview'
  );
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [dashboardData, setDashboardData] = useState({
    doctor_code: user?.doctor_code || 'HPL6338',
    counts: { total: 0, pending: 0, complete: 0 },
    tab_counts: { appointments: 0, consults: 0, tele_consults: 0 },
    appointments: [],
  });
  const [loading, setLoading] = useState(true);

  // Popovers & Modals
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [doctorsRefreshKey, setDoctorsRefreshKey] = useState(0);
  const [profileOpen, setProfileOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [doctorInfoOpen, setDoctorInfoOpen] = useState(false);
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [reportsModalOpen, setReportsModalOpen] = useState(false);
  const [activeSession, setActiveSession] = useState(null);
  const [visitPadAppointment, setVisitPadAppointment] = useState(() => {
    try {
      const raw = localStorage.getItem('uh_dash_visit_appt');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [accountPatientId, setAccountPatientId] = useState(() => {
    const raw = localStorage.getItem('uh_dash_account_patient_id');
    return raw ? Number(raw) : null;
  });

  useEffect(() => {
    localStorage.setItem('uh_dash_tab', activeCategory);
  }, [activeCategory]);

  useEffect(() => {
    if (visitPadAppointment) {
      localStorage.setItem('uh_dash_visit_appt', JSON.stringify(visitPadAppointment));
    } else {
      localStorage.removeItem('uh_dash_visit_appt');
    }
  }, [visitPadAppointment]);

  useEffect(() => {
    if (accountPatientId) {
      localStorage.setItem('uh_dash_account_patient_id', String(accountPatientId));
    } else {
      localStorage.removeItem('uh_dash_account_patient_id');
    }
  }, [accountPatientId]);
  const [updatingId, setUpdatingId] = useState(null);
  const [toastMessage, setToastMessage] = useState('');
  const [visitPadRefreshKey, setVisitPadRefreshKey] = useState(0);
  const [openCreateVisitKey, setOpenCreateVisitKey] = useState(0);
  const [addDocOpen, setAddDocOpen] = useState(false);
  const [gridHoverOpen, setGridHoverOpen] = useState(false);
  const [formsModalOpen, setFormsModalOpen] = useState(false);
  const [centerForms, setCenterForms] = useState([]);
  const [loadingCenterForms, setLoadingCenterForms] = useState(false);
  const [formsSearch, setFormsSearch] = useState('');

  const dateInputRef = useRef(null);

  const loadDashboard = useCallback(async (silent = false) => {
    if (!clinic?.id) return;
    if (!silent) setLoading(true);
    try {
      const data = await fetchDashboard({
        clinicId: clinic.id,
        date: selectedDate,
        category:
          activeCategory === 'overview' ||
          activeCategory === 'hide_data' ||
          activeCategory === 'saved_prescriptions'
            ? 'tele_consult'
            : activeCategory,
        status: statusFilter,
        search: searchQuery,
      });
      setDashboardData(data);
    } catch (err) {
      if (!silent) console.error('Failed to fetch dashboard:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [clinic?.id, selectedDate, activeCategory, statusFilter, searchQuery]);

  // Keep doctor dashboard live without manual refresh when new patients/appointments are added
  useEffect(() => {
    if (!clinic?.id) return undefined;
    const refreshSilently = () => {
      if (document.visibilityState === 'visible') {
        loadDashboard(true);
      }
    };
    const timer = setInterval(refreshSilently, 10000);
    window.addEventListener('focus', refreshSilently);
    document.addEventListener('visibilitychange', refreshSilently);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refreshSilently);
      document.removeEventListener('visibilitychange', refreshSilently);
    };
  }, [clinic?.id, loadDashboard]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadDashboard();
    }, searchQuery ? 220 : 0);
    return () => clearTimeout(timer);
  }, [loadDashboard, searchQuery]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (!e.target.closest('[data-popover="true"]')) {
        setOptionsOpen(false);
        setSupportOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
        setGridHoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleToggleComplete = async (appt) => {
    const isDone = appt.status === 'reviewed' || appt.status === 'complete';
    const nextStatus = isDone ? 'booked' : 'reviewed';
    setUpdatingId(appt.id);
    try {
      await updateAppointmentStatus(appt.id, { status: nextStatus });
      await loadDashboard();
    } catch (err) {
      setToastMessage(err?.response?.data?.detail || 'Failed to update appointment status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleStatusChange = async (apptId, newStatus) => {
    setUpdatingId(apptId);
    try {
      await updateAppointmentStatus(apptId, { status: newStatus });
      await loadDashboard();
    } catch (err) {
      setToastMessage(err?.response?.data?.detail || 'Failed to update appointment status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDoctorAssign = async (apptId, doctorId) => {
    setUpdatingId(apptId);
    try {
      await updateAppointmentStatus(apptId, { doctor_id: doctorId });
      await loadDashboard();
      setToastMessage('Appointment assigned to doctor!');
    } catch (err) {
      setToastMessage(err?.response?.data?.detail || 'Failed to assign doctor.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handlePatientCreated = async (created, actionType) => {
    if (created?.scheduled_date && created.scheduled_date !== selectedDate) {
      setSelectedDate(created.scheduled_date);
    }
    if (actionType === 'appointment' && activeCategory !== 'appointment') {
      setActiveCategory('appointment');
    }
    await loadDashboard();
    if (actionType === 'rx' && created) {
      setVisitPadAppointment(created);
      setToastMessage(`Patient ${created.patient_name} added - Visit Pad ready.`);
    } else if (actionType === 'bill' && created) {
      setToastMessage(`Patient ${created.patient_name} (${created.patient_code}) added & Bill initiated.`);
    } else if (created) {
      setToastMessage(`Appointment #${created.token_number} booked for ${created.patient_name}.`);
    }
    setTimeout(() => setToastMessage(''), 4000);
  };

  const hasPerm = (permKey) => {
    if (user?.role === 'super_admin') return true;
    const perms = user?.permissions;
    if (!perms || Object.keys(perms).length === 0) return true;
    return perms[permKey] !== false;
  };

  const isTherapist = user?.role === 'therapist';

  const navItems = [
    {
      key: 'overview',
      label: 'Dashboard',
      icon: LayoutDashboard,
      badge: 0,
      visible: true,
    },
    {
      key: 'appointment',
      label: isTherapist ? 'Therapy Sessions' : 'Appointments',
      icon: CalendarDays,
      badge: dashboardData.tab_counts?.appointments ?? 0,
      visible: hasPerm('appointments'),
    },
    {
      key: 'consult',
      label: isTherapist ? 'Assessments' : 'Consultation',
      icon: Users,
      badge: dashboardData.tab_counts?.consults ?? 0,
      visible: hasPerm('consultations'),
    },
    {
      key: 'tele_consult',
      label: isTherapist ? 'Tele Therapy' : 'Tele Consults',
      icon: Video,
      badge: dashboardData.tab_counts?.tele_consults ?? 0,
      visible: hasPerm('tele_consult'),
    },
    {
      key: 'saved_prescriptions',
      label: 'Saved Prescriptions',
      icon: Pill,
      badge: 0,
      visible: !isTherapist,
    },
    {
      key: 'hide_data',
      label: 'Hide Data',
      icon: EyeOff,
      badge: dashboardData.hidden_ranges_count ?? 0,
      visible: user?.role === 'super_admin' || user?.role === 'center_admin',
    },
    {
      key: 'doctors',
      label: 'Doctors',
      icon: Stethoscope,
      badge: 0,
      visible: user?.role === 'super_admin' || user?.role === 'center_admin',
    },
    {
      key: 'receptionists',
      label: 'Receptionists',
      icon: Users,
      badge: 0,
      visible: user?.role === 'super_admin' || user?.role === 'center_admin',
    },
  ].filter((item) => item.visible);

  const doctorCode = dashboardData.doctor_code || user?.doctor_code || 'HPL6338';

  return (
    <div
      className="dash-shell"
      style={{
        minHeight: '100vh',
        background: '#eef2f6',
        display: 'grid',
        gridTemplateColumns: `${sidebarCollapsed ? '72px' : '232px'} minmax(0, 1fr)`,
        transition: 'grid-template-columns 0.2s ease',
      }}
    >
      {/* LEFT SIDEBAR (Matches Super Admin) */}
      <aside
        className="dash-sidebar"
        style={{
          background: 'linear-gradient(180deg, #0b1930 0%, #16294b 100%)',
          color: '#ffffff',
          padding: sidebarCollapsed ? '16px 10px' : '18px 14px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          position: 'sticky',
          top: 0,
          height: '100vh',
          boxShadow: '4px 0 24px rgba(15, 23, 42, 0.14)',
          zIndex: 45,
          overflow: 'visible',
        }}
      >
        <div>
          {/* Brand + Minimize Toggle */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: sidebarCollapsed ? 'center' : 'space-between',
              gap: '8px',
              padding: sidebarCollapsed ? '4px 0 14px' : '4px 6px 16px',
              borderBottom: '1px solid rgba(255,255,255,0.1)',
            }}
          >
            {!sidebarCollapsed && (
              <div
                onClick={() => {
                  setVisitPadAppointment(null);
                  setAccountPatientId(null);
                  setActiveCategory('overview');
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  cursor: 'pointer',
                }}
              >
                <img
                  src={logoImg}
                  alt="Kindlecare"
                  style={{ height: '30px', width: 'auto', display: 'block', objectFit: 'contain' }}
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              title={sidebarCollapsed ? 'Expand Sidebar' : 'Minimize Sidebar'}
              style={{
                width: '30px',
                height: '30px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.18)',
                background: 'rgba(255,255,255,0.08)',
                color: '#e2e8f0',
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              {sidebarCollapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
            </button>
          </div>

          {/* Sidebar Nav Items */}
          <nav style={{ marginTop: '16px', display: 'grid', gap: '6px' }}>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeCategory === item.key && !visitPadAppointment && !accountPatientId;
              return (
                <button
                  key={item.key}
                  type="button"
                  title={item.label}
                  onClick={() => {
                    setVisitPadAppointment(null);
                    setAccountPatientId(null);
                    setActiveCategory(item.key);
                    setStatusFilter('');
                  }}
                  style={{
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: sidebarCollapsed ? 'center' : 'space-between',
                    gap: '10px',
                    width: '100%',
                    padding: sidebarCollapsed ? '11px 0' : '11px 12px',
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
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
                    <Icon size={17} color={isActive ? '#34d399' : '#94a3b8'} />
                    {!sidebarCollapsed && <span>{item.label}</span>}
                  </span>
                  {item.badge > 0 && (
                    <span
                      style={{
                        position: sidebarCollapsed ? 'absolute' : 'static',
                        top: sidebarCollapsed ? '4px' : undefined,
                        right: sidebarCollapsed ? '8px' : undefined,
                        background: isActive ? '#00c896' : 'rgba(255,255,255,0.2)',
                        color: '#ffffff',
                        fontSize: '9.5px',
                        fontWeight: 700,
                        padding: '1px 5px',
                        borderRadius: '999px',
                        lineHeight: '14px',
                      }}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom: Options Popover + Logout */}
        <div style={{ display: 'grid', gap: '8px', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '12px' }}>
          <div data-popover="true" style={{ position: 'relative' }}>
            <button
              type="button"
              title="Options"
              onClick={() => setOptionsOpen((v) => !v)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: sidebarCollapsed ? 'center' : 'space-between',
                gap: '8px',
                width: '100%',
                padding: sidebarCollapsed ? '9px 0' : '9px 12px',
                borderRadius: '9px',
                border: '1px solid rgba(255,255,255,0.16)',
                background: 'rgba(255,255,255,0.06)',
                color: '#e2e8f0',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <SlidersHorizontal size={15} />
                {!sidebarCollapsed && <span>Options</span>}
              </span>
              {!sidebarCollapsed && <ChevronDown size={13} />}
            </button>

            <AnimatePresence>
              {optionsOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  style={{
                    ...dropdownMenuStyle,
                    top: 'auto',
                    bottom: 'calc(100% + 6px)',
                    left: sidebarCollapsed ? 'calc(100% + 8px)' : 0,
                  }}
                >
                  {onSwitchClinic && (
                    <button
                      type="button"
                      onClick={() => {
                        setOptionsOpen(false);
                        onSwitchClinic();
                      }}
                      style={dropdownItemStyle}
                    >
                      <Building2 size={15} /> Switch Clinic Branch
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setOptionsOpen(false);
                      loadDashboard();
                    }}
                    style={dropdownItemStyle}
                  >
                    <RefreshCw size={15} /> Refresh Queue
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOptionsOpen(false);
                      setReportsModalOpen(true);
                    }}
                    style={dropdownItemStyle}
                  >
                    <Table2 size={15} /> Clinic Analytics
                  </button>
                  {(user?.role === 'super_admin' || user?.role === 'center_admin') && (
                    <button
                      type="button"
                      onClick={() => {
                        setOptionsOpen(false);
                        setAddDocOpen(true);
                      }}
                      style={dropdownItemStyle}
                    >
                      <UserPlus size={15} /> Add Doctor
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button
            type="button"
            title="Logout"
            onClick={onLogout}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
              gap: '8px',
              width: '100%',
              padding: sidebarCollapsed ? '9px 0' : '9px 12px',
              borderRadius: '9px',
              border: '1px solid rgba(248, 113, 113, 0.3)',
              background: 'rgba(239, 68, 68, 0.14)',
              color: '#fecaca',
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <LogOut size={15} />
            {!sidebarCollapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* RIGHT COLUMN: TOP HEADER (Profile, Notifications, Msgs/Support, Search, +New) + CONTENT */}
      <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      {/* PRIMARY TOP NAVBAR */}
      <header
        className="dash-header"
        style={{
          background: 'linear-gradient(90deg, #1f2d52 0%, #263661 100%)',
          color: '#ffffff',
          padding: '0 20px',
          position: 'sticky',
          top: 0,
          zIndex: 60,
          boxShadow: '0 4px 18px rgba(15, 23, 42, 0.18)',
        }}
      >
        <div className="dash-container dash-header-inner">
        {/* Left: Brand Logo & Portal Badge */}
        <div className="dash-nav-group">
          <motion.div
            whileHover={{ scale: 1.03 }}
            onClick={() => {
              setVisitPadAppointment(null);
              setAccountPatientId(null);
              setActiveCategory('overview');
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              cursor: 'pointer',
              marginRight: '8px',
            }}
          >
            <img
              src={logoImg}
              alt="Kindlecare"
              style={{ height: '32px', width: 'auto', display: 'block', objectFit: 'contain' }}
            />
          </motion.div>
        </div>

        {/* Right: + New, Search Patient, Support, Bell, Grid, Profile Avatar */}
        <div className="dash-actions-group">
          {/* + New Button */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setNewModalOpen(true)}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#ffffff',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '2px',
              cursor: 'pointer',
              padding: '4px 6px',
            }}
          >
            <UserPlus size={17} />
            <span style={{ fontSize: '11.5px', fontWeight: 500 }}>New</span>
          </motion.button>

          {/* Pill Search Patient Input */}
          <div className="dash-search-wrap" style={{ position: 'relative', width: '190px' }}>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Patient"
              aria-label="Search Patient"
              style={{
                width: '100%',
                height: '36px',
                borderRadius: '999px',
                border: '1px solid rgba(255,255,255,0.12)',
                background: 'rgba(15, 23, 42, 0.34)',
                color: '#ffffff',
                padding: '0 36px 0 15px',
                fontSize: '12.5px',
                outline: 'none',
              }}
            />
            <Search
              size={15}
              color="#f472b6"
              style={{
                position: 'absolute',
                right: '13px',
                top: '50%',
                transform: 'translateY(-50%)',
                pointerEvents: 'none',
              }}
            />
          </div>

          {/* Support Button */}
          <div data-popover="true" style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setSupportOpen((v) => !v)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#ffffff',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '2px',
                cursor: 'pointer',
              }}
            >
              <div
                style={{
                  width: '22px',
                  height: '22px',
                  borderRadius: '50%',
                  background: 'rgba(255,255,255,0.14)',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                <Headphones size={14} color="#fda4af" />
              </div>
              <span style={{ fontSize: '11.5px', fontWeight: 500 }}>Support</span>
            </button>

            <AnimatePresence>
              {supportOpen && (
                <motion.div
                  className="dash-header-dropdown"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  style={{ ...dropdownMenuStyle, right: 0, left: 'auto', width: '240px', padding: '14px' }}
                >
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>
                    Clinical Desk Support
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px', lineHeight: 1.5 }}>
                    Helpline: +91 800-419-6338
                    <br />
                    Email: support@utagehealthcare.in
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Notification Bell */}
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              aria-label="Notifications"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#ffffff',
                cursor: 'pointer',
                position: 'relative',
                padding: '4px',
              }}
            >
              <Bell size={18} />
              <span
                className="pulse-dot"
                style={{
                  position: 'absolute',
                  top: '3px',
                  right: '3px',
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  background: '#34d399',
                  color: '#34d399',
                }}
              />
            </button>

            <AnimatePresence>
              {notifOpen && (
                <motion.div
                  className="dash-header-dropdown"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  style={{ ...dropdownMenuStyle, right: 0, left: 'auto', width: '260px', padding: '14px' }}
                >
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b', marginBottom: '6px' }}>
                    Notifications
                  </div>
                  <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.5 }}>
                    • {dashboardData.counts.pending} patients waiting in {clinic?.city || 'Clinic'} queue.
                    <br />• Tele-Consult video bridge is online.
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Quick Actions Grid (hover on desktop, tap on mobile) */}
          <div
            data-popover="true"
            onMouseEnter={() => {
              if (typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches) {
                setGridHoverOpen(true);
              }
            }}
            onMouseLeave={() => {
              if (typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches) {
                setGridHoverOpen(false);
              }
            }}
            style={{ position: 'relative', display: 'flex', alignItems: 'center' }}
          >
            <AnimatePresence>
              {gridHoverOpen && (
                <motion.div
                  className="dash-grid-popover"
                  initial={{ opacity: 0, x: 10, scale: 0.96 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: 10, scale: 0.96 }}
                  transition={{ duration: 0.16 }}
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
                    className="dash-grid-popover-inner"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 11px',
                      borderRadius: '14px',
                      background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.97), rgba(30, 58, 95, 0.96))',
                      backdropFilter: 'blur(12px)',
                      border: '1px solid rgba(255,255,255,0.24)',
                      boxShadow: '0 16px 38px rgba(15, 23, 42, 0.45)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {[
                      ...(user?.role === 'super_admin' || user?.role === 'center_admin'
                        ? [
                            {
                              label: 'Add Doc',
                              icon: UserPlus,
                              bg: 'linear-gradient(145deg, #3b82f6, #1d4ed8)',
                              shadow: '0 3px 0 #1e3a8a',
                              onClick: () => {
                                setGridHoverOpen(false);
                                setAddDocOpen(true);
                              },
                            },
                          ]
                        : []),
                      {
                        label: 'View Reports',
                        icon: BarChart3,
                        bg: 'linear-gradient(145deg, #10b981, #047857)',
                        shadow: '0 3px 0 #065f46',
                        onClick: () => {
                          setGridHoverOpen(false);
                          setReportsModalOpen(true);
                        },
                      },
                      {
                        label: 'View Forms',
                        icon: FileText,
                        bg: 'linear-gradient(145deg, #8b5cf6, #6d28d9)',
                        shadow: '0 3px 0 #4c1d95',
                        onClick: () => {
                          setGridHoverOpen(false);
                          setFormsModalOpen(true);
                          setLoadingCenterForms(true);
                          fetchFormatTemplates()
                            .then((list) => setCenterForms(list || []))
                            .catch(() => setCenterForms([]))
                            .finally(() => setLoadingCenterForms(false));
                        },
                      },
                      {
                        label: 'New Patient',
                        icon: Users,
                        bg: 'linear-gradient(145deg, #f59e0b, #d97706)',
                        shadow: '0 3px 0 #92400e',
                        onClick: () => {
                          setGridHoverOpen(false);
                          setNewModalOpen(true);
                        },
                      },
                      {
                        label: 'Upload',
                        icon: Upload,
                        bg: 'linear-gradient(145deg, #14b8a6, #0f766e)',
                        shadow: '0 3px 0 #115e59',
                        onClick: () => {
                          setGridHoverOpen(false);
                          setUploadModalOpen(true);
                        },
                      },
                    ].map((btn) => {
                      const Icon = btn.icon;
                      return (
                        <button
                          key={btn.label}
                          type="button"
                          onClick={btn.onClick}
                          style={{
                            minWidth: '64px',
                            height: '52px',
                            padding: '5px 8px',
                            borderRadius: '11px',
                            border: '1px solid rgba(255,255,255,0.28)',
                            background: btn.bg,
                            boxShadow: `${btn.shadow}, inset 0 1px 0 rgba(255,255,255,0.35)`,
                            color: '#ffffff',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '3px',
                            cursor: 'pointer',
                          }}
                        >
                          <Icon size={18} />
                          <span style={{ fontSize: '9.5px', fontWeight: 700, lineHeight: 1 }}>{btn.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <motion.button
              type="button"
              whileHover={{ rotate: 90 }}
              transition={{ duration: 0.25 }}
              onClick={() => setGridHoverOpen((v) => !v)}
              title="Quick Actions"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#ffffff',
                cursor: 'pointer',
                padding: '4px',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <LayoutGrid size={18} />
            </motion.button>
          </div>

          {/* Gold Profile Circle */}
          <div style={{ position: 'relative' }}>
            <motion.button
              type="button"
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setProfileOpen((v) => !v)}
              title="Doctor Profile"
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '50%',
                background: '#f5cf5e',
                border: '2px solid rgba(255,255,255,0.35)',
                color: '#1e293b',
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
              }}
            >
              <User size={17} />
            </motion.button>

            <AnimatePresence>
              {profileOpen && (
                <motion.div
                  className="dash-header-dropdown"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  style={{ ...dropdownMenuStyle, right: 0, left: 'auto', width: '240px' }}
                >
                  <div style={{ padding: '12px 14px', borderBottom: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>
                      {user?.full_name || 'Dr. Rajesh Utage'}
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                      Doctor Code: <strong>{doctorCode}</strong>
                    </div>
                  </div>
                  {onSwitchClinic && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onSwitchClinic();
                      }}
                      style={dropdownItemStyle}
                    >
                      <Building2 size={15} />
                      Change Clinic
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onLogout}
                    style={{ ...dropdownItemStyle, color: '#dc2626' }}
                  >
                    <LogOut size={15} />
                    Sign Out
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
        </div>
      </header>

      {visitPadAppointment ? (
        <VisitPadPage
          appointment={visitPadAppointment}
          refreshKey={visitPadRefreshKey}
          openCreateVisitKey={openCreateVisitKey}
          onBack={() => setVisitPadAppointment(null)}
          onOpenAIScribe={(appt) => setActiveSession(appt)}
          onVisitSaved={loadDashboard}
        />
      ) : accountPatientId ? (
        <PatientAccountPage
          patientId={accountPatientId}
          user={user}
          onClose={() => setAccountPatientId(null)}
          onOpenClinicalVisitPad={(appt) => setVisitPadAppointment(appt)}
        />
      ) : activeCategory === 'overview' ? (
        <ClinicOverviewDashboard
          clinic={clinic}
          user={user}
          selectedDate={selectedDate}
          doctorCode={doctorCode}
          onNavigateTab={(tabKey) => setActiveCategory(tabKey)}
          onSwitchClinic={onSwitchClinic}
          onOpenNewPatient={() => setNewModalOpen(true)}
          onOpenVisitPad={(appt) => setVisitPadAppointment(appt)}
          onOpenPatientAccount={(pid) => setAccountPatientId(pid)}
        />
      ) : activeCategory === 'appointment' ? (
        <main style={{ width: '100%', padding: '14px 20px 32px' }}>
          <div style={{ marginBottom: '10px' }}>
            <button
              type="button"
              onClick={() => setActiveCategory('overview')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#1e293b',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <ChevronLeft size={14} />
              Back to Dashboard
            </button>
          </div>
          <AppointmentsTableView
            appointments={dashboardData.appointments}
            doctors={dashboardData.doctors || []}
            counts={dashboardData.counts}
            selectedDate={selectedDate}
            todayIso={todayIso}
            searchQuery={searchQuery}
            statusFilter={statusFilter}
            loading={loading}
            onSearchChange={setSearchQuery}
            onStatusFilterChange={setStatusFilter}
            onDateApply={(nextDate) => setSelectedDate(nextDate)}
            onRefresh={loadDashboard}
            onOpenDetails={() => setReportsModalOpen(true)}
            onOpenVisitPad={(appt) => setVisitPadAppointment(appt)}
            onStatusChange={handleStatusChange}
            onDoctorAssign={handleDoctorAssign}
            showAssignedDoctor={user?.role === 'super_admin' || user?.role === 'center_admin'}
          />
        </main>
      ) : activeCategory === 'consult' ? (
        <main style={{ width: '100%', padding: '14px 20px 32px' }}>
          <div style={{ marginBottom: '10px' }}>
            <button
              type="button"
              onClick={() => setActiveCategory('overview')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#1e293b',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <ChevronLeft size={14} />
              Back to Dashboard
            </button>
          </div>
          <ConsultationsTableView
            clinicId={clinic?.id}
            searchQuery={searchQuery}
            onOpenVisitPad={(appt) => setAccountPatientId(appt.patient)}
          />
        </main>
      ) : activeCategory === 'hide_data' ? (
        <div>
          <div style={{ padding: '12px 20px 0' }}>
            <button
              type="button"
              onClick={() => setActiveCategory('overview')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#1e293b',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <ChevronLeft size={14} />
              Back to Dashboard
            </button>
          </div>
          <HideDataTabView
            clinic={clinic}
            onRulesChanged={() => loadDashboard()}
          />
        </div>
      ) : activeCategory === 'doctors' ? (
        <main style={{ width: '100%', padding: '14px 20px 32px' }}>
          <div style={{ marginBottom: '10px' }}>
            <button
              type="button"
              onClick={() => setActiveCategory('overview')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#1e293b',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <ChevronLeft size={14} />
              Back to Dashboard
            </button>
          </div>
          <DoctorsManagementView
            clinicId={clinic?.id}
            canChangeCenter={false}
            onAddDoctor={() => setAddDocOpen(true)}
            refreshTrigger={doctorsRefreshKey}
          />
        </main>
      ) : activeCategory === 'receptionists' ? (
        <main style={{ width: '100%', padding: '14px 20px 32px' }}>
          <div style={{ marginBottom: '10px' }}>
            <button
              type="button"
              onClick={() => setActiveCategory('overview')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#1e293b',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <ChevronLeft size={14} />
              Back to Dashboard
            </button>
          </div>
          <ReceptionistsManagementView
            defaultClinicId={clinic?.id}
            isSuperAdmin={false}
            centerName={clinic?.name}
          />
        </main>
      ) : activeCategory === 'saved_prescriptions' ? (
        <main style={{ width: '100%', padding: '14px 20px 32px' }}>
          <div style={{ marginBottom: '10px' }}>
            <button
              type="button"
              onClick={() => setActiveCategory('overview')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#1e293b',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <ChevronLeft size={14} />
              Back to Dashboard
            </button>
          </div>
          <SavedPrescriptionsLibraryView clinic={clinic} />
        </main>
      ) : (
      <>
      <div style={{ padding: '10px 20px 0', background: '#ffffff' }}>
        <button
          type="button"
          onClick={() => setActiveCategory('overview')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '5px 11px',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            background: '#f8fafc',
            color: '#1e293b',
            fontSize: '12px',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <ChevronLeft size={14} />
          Back to Dashboard
        </button>
      </div>
      {/* SECONDARY TOOLBAR */}
      <div
        style={{
          background: '#ffffff',
          borderBottom: '1px solid #dce3ec',
          padding: '10px 20px',
        }}
      >
        <div className="dash-container dash-subbar-inner">
        {/* Left: Date Selector + Total / Pending / Complete */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftIsoDate(d, -1))}
              title="Previous Day"
              style={dateArrowBtnStyle}
            >
              <ChevronLeft size={15} />
            </button>

            <div
              onClick={() => dateInputRef.current?.showPicker?.() || dateInputRef.current?.click()}
              style={{
                position: 'relative',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '9px',
                padding: '7px 14px',
                borderRadius: '4px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                fontSize: '13.5px',
                fontWeight: 500,
                color: '#334155',
                cursor: 'pointer',
              }}
            >
              <Calendar size={15} color="#64748b" />
              <span>{formatDisplayDate(selectedDate)}</span>
              <input
                ref={dateInputRef}
                type="date"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                style={{
                  position: 'absolute',
                  opacity: 0,
                  inset: 0,
                  cursor: 'pointer',
                }}
              />
            </div>

            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftIsoDate(d, 1))}
              title="Next Day"
              style={dateArrowBtnStyle}
            >
              <ChevronRight size={15} />
            </button>
          </div>

          {/* Total / Pending / Complete Counters matching Image 2 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '13.5px' }}>
            <button
              type="button"
              onClick={() => setStatusFilter('')}
              style={{
                ...statFilterBtnStyle,
                background: statusFilter === '' ? '#f1f5f9' : 'transparent',
              }}
            >
              <span style={{ color: '#475569' }}>Total :</span>{' '}
              <AnimatedCounter value={dashboardData.counts.total} />
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter((s) => (s === 'pending' ? '' : 'pending'))}
              style={{
                ...statFilterBtnStyle,
                background: statusFilter === 'pending' ? '#fef3c7' : 'transparent',
              }}
            >
              <span style={{ color: '#475569' }}>Pending :</span>{' '}
              <AnimatedCounter value={dashboardData.counts.pending} />
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter((s) => (s === 'complete' ? '' : 'complete'))}
              style={{
                ...statFilterBtnStyle,
                background: statusFilter === 'complete' ? '#dcfce7' : 'transparent',
              }}
            >
              <span style={{ color: '#475569' }}>Complete :</span>{' '}
              <AnimatedCounter value={dashboardData.counts.complete} />
            </button>
          </div>
        </div>

        {/* Right: Upload Patient List, View Reports, Settings Gear */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setUploadModalOpen(true)}
            style={toolbarActionBtnStyle}
          >
            <Upload size={14} color="#334155" />
            Upload Patient List
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setReportsModalOpen(true)}
            style={toolbarActionBtnStyle}
          >
            <Table2 size={14} color="#334155" />
            View Reports
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ rotate: 45 }}
            onClick={loadDashboard}
            title="Refresh & Sync Settings"
            style={{
              ...toolbarActionBtnStyle,
              padding: '8px 11px',
            }}
          >
            <Settings size={15} color="#334155" />
          </motion.button>
        </div>
        </div>
      </div>

      {/* MAIN CONTENT AREA */}
      <main className="dash-main-grid">
        {/* Left: Clinic Context & Patient Queue */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Active Clinic Strip */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              background: '#ffffff',
              border: '1px solid #dce3ec',
              borderRadius: '10px',
              padding: '14px 18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
              boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, #ecfdf5, #d1fae5)',
                  display: 'grid',
                  placeItems: 'center',
                  color: '#059669',
                }}
              >
                <Building2 size={19} />
              </div>
              <div>
                <div style={{ fontSize: '14.5px', fontWeight: 700, color: '#1e293b' }}>
                  {clinic?.name}
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                  {clinic?.address}
                </div>
              </div>
            </div>

            {onSwitchClinic && (
              <button
                type="button"
                onClick={onSwitchClinic}
                style={{
                  padding: '7px 12px',
                  borderRadius: '7px',
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  color: '#1f2d52',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Switch Clinic
              </button>
            )}
          </motion.div>

          {/* Queue Cards */}
          {loading ? (
            <div style={{ display: 'grid', gap: '10px' }}>
              {[1, 2, 3].map((sk) => (
                <motion.div
                  key={sk}
                  animate={{ opacity: [0.5, 0.85, 0.5] }}
                  transition={{ duration: 1.2, repeat: Infinity }}
                  style={{
                    height: '86px',
                    background: '#ffffff',
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                  }}
                />
              ))}
            </div>
          ) : dashboardData.appointments.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              style={{
                background: '#ffffff',
                border: '1px dashed #cbd5e1',
                borderRadius: '12px',
                padding: '44px 24px',
                textAlign: 'center',
              }}
            >
              <Sparkles size={28} color="#94a3b8" style={{ marginBottom: '10px' }} />
              <div style={{ fontSize: '15.5px', fontWeight: 700, color: '#334155' }}>
                No patients in this queue
              </div>
              <div style={{ fontSize: '13px', color: '#64748b', marginTop: '4px', marginBottom: '16px' }}>
                Schedule a new patient or switch date/tab to view appointments.
              </div>
              <button
                type="button"
                onClick={() => setNewModalOpen(true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 16px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#1f2d52',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Plus size={15} />
                Add New Patient
              </button>
            </motion.div>
          ) : activeCategory === 'consult' ? (
        <main style={{ width: '100%', padding: '14px 20px 32px' }}>
          <div style={{ marginBottom: '10px' }}>
            <button
              type="button"
              onClick={() => setActiveCategory('overview')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#1e293b',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <ChevronLeft size={14} />
              Back to Dashboard
            </button>
          </div>
          <ConsultationsTableView
            clinicId={clinic?.id}
            searchQuery={searchQuery}
            onOpenVisitPad={(appt) => setAccountPatientId(appt.patient)}
          />
        </main>
      ) : activeCategory === 'hide_data' ? (
        <HideDataTabView
          clinic={clinic}
          onRulesChanged={() => loadDashboard()}
        />
      ) : (
            <AnimatePresence mode="popLayout">
              {dashboardData.appointments.map((appt, index) => {
                const isComplete = appt.status === 'reviewed' || appt.status === 'complete';
                const isInProgress = appt.status === 'on_going' || appt.status === 'in_progress';
                return (
                  <motion.div
                    key={appt.id}
                    layout
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={{ duration: 0.26, delay: index * 0.04 }}
                    whileHover={{ y: -2, boxShadow: '0 10px 24px rgba(31, 45, 82, 0.08)' }}
                    style={{
                      background: '#ffffff',
                      border: '1px solid #dce3ec',
                      borderLeft: `4px solid ${
                        isComplete ? '#10b981' : isInProgress ? '#0ea5e9' : '#f59e0b'
                      }`,
                      borderRadius: '10px',
                      padding: '15px 18px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '14px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: '250px' }}>
                      <div
                        style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: '12px',
                          background: '#f1f5f9',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#1f2d52',
                          fontWeight: 800,
                          fontSize: '13.5px',
                          flexShrink: 0,
                        }}
                      >
                        #{appt.token_number}
                      </div>

                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
                            {appt.patient_name}
                          </span>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 600,
                              padding: '2px 7px',
                              borderRadius: '6px',
                              background: '#eef2ff',
                              color: '#3730a3',
                            }}
                          >
                            {appt.patient_code}
                          </span>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: '999px',
                              background: isComplete
                                ? '#dcfce7'
                                : isInProgress
                                ? '#e0f2fe'
                                : '#fef3c7',
                              color: isComplete
                                ? '#15803d'
                                : isInProgress
                                ? '#0369a1'
                                : '#b45309',
                            }}
                          >
                            {appt.status_label}
                          </span>
                        </div>

                        <div
                          style={{
                            fontSize: '12.5px',
                            color: '#64748b',
                            marginTop: '4px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            flexWrap: 'wrap',
                          }}
                        >
                          <span>
                            {appt.patient_age} yrs • {appt.patient_gender}
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Clock size={12} />
                            {formatTime12h(appt.scheduled_time)}
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Phone size={12} />
                            {appt.patient_phone}
                          </span>
                        </div>

                        {appt.chief_complaint && (
                          <div style={{ fontSize: '12.5px', color: '#334155', marginTop: '5px' }}>
                            <strong>Focus:</strong> {appt.chief_complaint}
                          </div>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => setActiveSession(appt)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '8px 13px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          color: '#1f2d52',
                          fontSize: '12.5px',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        <Video size={14} color="#059669" />
                        {appt.category === 'tele_consult' ? 'Start Tele-Consult' : 'Consult Notes'}
                      </motion.button>

                      <motion.button
                        type="button"
                        disabled={updatingId === appt.id}
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => handleToggleComplete(appt)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '8px 13px',
                          borderRadius: '8px',
                          border: 'none',
                          background: isComplete ? '#e2e8f0' : '#1f2d52',
                          color: isComplete ? '#334155' : '#ffffff',
                          fontSize: '12.5px',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        <CheckCircle2 size={14} />
                        {isComplete ? 'Reopen' : 'Complete'}
                      </motion.button>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>

        {/* Right Side Panel: Exact Doctor Code Card from Screenshot 2 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <motion.div
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4 }}
            style={{
              background: '#ffffff',
              border: '1px solid #dce3ec',
              borderRadius: '4px',
              padding: '22px 18px',
              textAlign: 'center',
              boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)',
              position: 'relative',
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '14px',
                color: '#334155',
                fontWeight: 500,
              }}
            >
              <span>
                Doctor Code : <strong style={{ color: '#0f172a' }}>{doctorCode}</strong>
              </span>
              <button
                type="button"
                onClick={() => setDoctorInfoOpen((v) => !v)}
                aria-label="Doctor Code Details"
                style={{
                  background: '#334155',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '50%',
                  width: '17px',
                  height: '17px',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                <Info size={11} />
              </button>
            </div>

            <AnimatePresence>
              {doctorInfoOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  style={{
                    marginTop: '14px',
                    paddingTop: '12px',
                    borderTop: '1px solid #e2e8f0',
                    fontSize: '12px',
                    color: '#64748b',
                    textAlign: 'left',
                    lineHeight: 1.55,
                  }}
                >
                  <div>
                    <strong>Physician:</strong> {user?.full_name || 'Dr. Rajesh Utage'}
                  </div>
                  <div>
                    <strong>Specialty:</strong> {user?.specialization || 'Child Development'}
                  </div>
                  <div>
                    <strong>Clinic Code:</strong> {clinic?.clinic_code}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* Compact Quick Tele-Consult Status Card */}
          <motion.div
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45, delay: 0.08 }}
            style={{
              background: '#ffffff',
              border: '1px solid #dce3ec',
              borderRadius: '8px',
              padding: '16px',
              boxShadow: '0 2px 6px rgba(15, 23, 42, 0.03)',
            }}
          >
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b', marginBottom: '10px' }}>
              Today&apos;s Quick Actions
            </div>
            <div style={{ display: 'grid', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setNewModalOpen(true)}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '7px',
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  color: '#1f2d52',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <UserPlus size={15} color="#059669" />
                Register &amp; Book Patient
              </button>
              <button
                type="button"
                onClick={() => setReportsModalOpen(true)}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '7px',
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  color: '#1f2d52',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <Table2 size={15} color="#0284c7" />
                Open Clinic Reports
              </button>
            </div>
          </motion.div>
        </div>
      </main>
      </>
      )}

      {/* Modals */}
      <NewPatientModal
        isOpen={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        clinic={clinic}
        defaultDate={selectedDate}
        defaultCategory={activeCategory}
        onCreated={handlePatientCreated}
      />

      <UploadPatientsModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        clinic={clinic}
        targetDate={selectedDate}
        category={activeCategory}
        onUploaded={loadDashboard}
      />

      <ReportsModal
        isOpen={reportsModalOpen}
        onClose={() => setReportsModalOpen(false)}
        clinic={clinic}
      />

      <ConsultSessionModal
        key={activeSession?.id || 'none'}
        appointment={activeSession}
        onClose={() => setActiveSession(null)}
        onUpdated={() => {
          loadDashboard();
          setVisitPadRefreshKey((k) => k + 1);
          setOpenCreateVisitKey((k) => k + 1);
        }}
      />

      <AddDoctorWizardModal
        isOpen={addDocOpen}
        onClose={() => setAddDocOpen(false)}
        defaultClinic={clinic}
        onCreated={() => {
          setDoctorsRefreshKey((k) => k + 1);
          loadDashboard();
          setToastMessage('Doctor added to center successfully!');
        }}
      />

      {formsModalOpen && (
        <div
          onClick={() => setFormsModalOpen(false)}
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
            zIndex: 70,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              minWidth: 0,
              maxWidth: '720px',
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
                padding: '13px 18px',
                background: 'linear-gradient(90deg, #1f2d52, #0f4c5c)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                flexShrink: 0,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px', fontWeight: 700 }}>
                <FileText size={17} />
                Clinical Forms ({user?.role === 'doctor' ? (user?.assigned_forms || []).length : centerForms.length})
              </div>
              <button
                type="button"
                onClick={() => setFormsModalOpen(false)}
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '8px',
                  border: 'none',
                  background: 'rgba(255,255,255,0.15)',
                  color: '#ffffff',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={15} />
              </button>
            </div>
            <div style={{ padding: '12px 16px', borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
              <input
                value={formsSearch}
                onChange={(e) => setFormsSearch(e.target.value)}
                placeholder="Search clinical forms..."
                style={{ width: '100%', boxSizing: 'border-box', height: '34px', padding: '0 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
              />
            </div>
            <div style={{ padding: '14px 16px', overflowY: 'auto', display: 'grid', gap: '8px', flex: 1 }}>
              {(user?.assigned_forms || []).length > 0 && (
                <div style={{ display: 'grid', gap: '6px', marginBottom: '6px' }}>
                  <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#059669', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Assigned to {user?.full_name || 'You'} ({user.assigned_forms.length})
                  </div>
                  {user.assigned_forms
                    .filter((af) => {
                      const q = formsSearch.trim().toLowerCase();
                      return !q || (af.template_title || af.template_filename || '').toLowerCase().includes(q);
                    })
                    .map((af) => {
                    const enabledCnt = (af.field_config || []).filter((fc) => fc.enabled !== false).length;
                    return (
                      <div
                        key={`assigned-${af.id}`}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '10px',
                          padding: '10px 12px',
                          borderRadius: '10px',
                          border: '1.5px solid #86efac',
                          background: '#f0fdf4',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>{af.template_title}</div>
                          <div style={{ fontSize: '11.5px', color: '#166534', fontWeight: 600 }}>
                            Assigned Form • {enabledCnt} / {(af.field_config || []).length} customized fields ON
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => downloadFormatTemplate(af.template_filename)}
                          style={{
                            height: '32px',
                            padding: '0 12px',
                            borderRadius: '8px',
                            border: 'none',
                            background: '#059669',
                            color: '#ffffff',
                            fontSize: '12px',
                            fontWeight: 600,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            cursor: 'pointer',
                            flexShrink: 0,
                          }}
                        >
                          <Download size={13} />
                          Download
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {user?.role === 'doctor' && (user?.assigned_forms || []).length === 0 && (
                <div style={{ padding: '24px', textAlign: 'center', fontSize: '13px', color: '#64748b' }}>
                  No clinical forms are assigned to you yet. Super Admin can assign forms in Settings -&gt; Clinical Format Templates.
                </div>
              )}

              {user?.role !== 'doctor' && (
                loadingCenterForms ? (
                  <div style={{ fontSize: '13px', color: '#64748b' }}>Loading forms...</div>
                ) : (
                  centerForms
                    .filter((f) => {
                      const q = formsSearch.trim().toLowerCase();
                      return !q || f.title.toLowerCase().includes(q) || f.category.toLowerCase().includes(q);
                    })
                    .map((f) => (
                      <div
                        key={f.filename}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '10px',
                          padding: '10px 12px',
                          borderRadius: '10px',
                          border: '1px solid #e2e8f0',
                          background: '#ffffff',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>{f.title}</div>
                          <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                            {f.category} • {f.line_count} fields
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => downloadFormatTemplate(f.filename)}
                          style={{
                            height: '32px',
                            padding: '0 12px',
                            borderRadius: '8px',
                            border: 'none',
                            background: '#0f4c5c',
                            color: '#ffffff',
                            fontSize: '12px',
                            fontWeight: 600,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            cursor: 'pointer',
                            flexShrink: 0,
                          }}
                        >
                          <Download size={13} />
                          Download
                        </button>
                      </div>
                    ))
                )
              )}
            </div>
          </div>
        </div>
      )}

      <CenterNotificationModal
        message={toastMessage}
        onClose={() => setToastMessage('')}
      />
      </div>
    </div>
  );
}

const dropdownMenuStyle = {
  position: 'absolute',
  top: 'calc(100% + 6px)',
  left: 0,
  minWidth: '205px',
  background: '#ffffff',
  borderRadius: '10px',
  border: '1px solid #e2e8f0',
  boxShadow: '0 16px 36px rgba(15, 23, 42, 0.18)',
  padding: '6px',
  zIndex: 55,
  color: '#1e293b',
};

const dropdownItemStyle = {
  width: '100%',
  padding: '9px 11px',
  borderRadius: '7px',
  border: 'none',
  background: 'transparent',
  color: '#334155',
  fontSize: '13px',
  fontWeight: 500,
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  cursor: 'pointer',
  textAlign: 'left',
};

const dateArrowBtnStyle = {
  width: '28px',
  height: '32px',
  borderRadius: '4px',
  border: '1px solid #dce3ec',
  background: '#f8fafc',
  color: '#475569',
  display: 'grid',
  placeItems: 'center',
  cursor: 'pointer',
};

const statFilterBtnStyle = {
  border: 'none',
  borderRadius: '6px',
  padding: '5px 9px',
  cursor: 'pointer',
  fontSize: '13.5px',
  transition: 'background 0.2s',
};

const toolbarActionBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '7px',
  padding: '8px 14px',
  borderRadius: '4px',
  border: '1px solid #e2e8f0',
  background: '#f8fafc',
  color: '#334155',
  fontSize: '13px',
  fontWeight: 500,
  cursor: 'pointer',
};

export function SavedPrescriptionsLibraryView({ clinic = null, filterClinicId = null, refreshKey = 0 }) {
  const [items, setItems] = useState(() => getSavedPrescriptions());
  const [query, setQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [viewingRx, setViewingRx] = useState(null);

  const getTodayIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const getItemIsoDate = (item) => {
    const rawIso = String(item?.saved_iso || '').trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(rawIso)) return rawIso.slice(0, 10);
    const rawAt = String(item?.saved_at || '').trim();
    if (!rawAt) return '';
    const parsed = new Date(rawAt);
    if (Number.isNaN(parsed.getTime())) return '';
    return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
  };

  useEffect(() => {
    setItems(getSavedPrescriptions());
    let active = true;
    syncSavedPrescriptionsFromServer(filterClinicId || null).then((synced) => {
      if (active && Array.isArray(synced)) {
        setItems(synced);
      }
    });
    return () => {
      active = false;
    };
  }, [clinic?.id, filterClinicId, refreshKey]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filterClinicId && item.clinic_id && String(item.clinic_id) !== String(filterClinicId)) {
        return false;
      }
      if (dateFilter && getItemIsoDate(item) !== dateFilter) {
        return false;
      }
      if (!q) return true;
      const meds = (item.prescriptions || []).map((m) => m.medicine).join(' ').toLowerCase();
      const diag = (item.diagnosis || []).join(' ').toLowerCase();
      return (
        String(item.patient_name || '').toLowerCase().includes(q) ||
        String(item.patient_uhid || '').toLowerCase().includes(q) ||
        String(item.patient_phone || '').toLowerCase().includes(q) ||
        String(item.doctor_name || '').toLowerCase().includes(q) ||
        meds.includes(q) ||
        diag.includes(q)
      );
    });
  }, [items, query, filterClinicId, dateFilter]);

  return (
    <div style={{ display: 'grid', gap: '14px' }}>
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #d5dde7',
          borderRadius: '12px',
          padding: '16px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
            Saved Prescriptions ({filtered.length})
          </div>
          <div style={{ fontSize: '12.5px', color: '#64748b', marginTop: '2px' }}>
            All saved prescriptions across patients{clinic?.name ? ` • ${clinic.name}` : ''}.
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', flex: '1 1 360px', justifyContent: 'flex-end' }}>
          <div style={{ position: 'relative', minWidth: '210px', flex: '1 1 240px', maxWidth: '300px' }}>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search patient, UHID, phone, medicine..."
              style={{
                width: '100%',
                height: '36px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                padding: '0 32px 0 12px',
                fontSize: '12.5px',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
            <Search
              size={14}
              color="#64748b"
              style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
            />
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter prescriptions by date"
              style={{
                height: '36px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                padding: '0 8px',
                fontSize: '12.5px',
                fontWeight: 600,
                color: '#0f172a',
                background: '#ffffff',
                boxSizing: 'border-box',
              }}
            />
            <button
              type="button"
              onClick={() => setDateFilter(getTodayIso())}
              style={{
                height: '32px',
                padding: '0 10px',
                borderRadius: '8px',
                border: `1px solid ${dateFilter === getTodayIso() ? '#0f4c5c' : '#cbd5e1'}`,
                background: dateFilter === getTodayIso() ? '#0f4c5c' : '#ffffff',
                color: dateFilter === getTodayIso() ? '#ffffff' : '#334155',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setDateFilter('')}
              style={{
                height: '32px',
                padding: '0 10px',
                borderRadius: '8px',
                border: `1px solid ${!dateFilter ? '#1f2d52' : '#cbd5e1'}`,
                background: !dateFilter ? '#1f2d52' : '#ffffff',
                color: !dateFilter ? '#ffffff' : '#334155',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              All
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div
          style={{
            background: '#ffffff',
            border: '1px solid #d5dde7',
            borderRadius: '12px',
            padding: '36px 20px',
            textAlign: 'center',
            color: '#64748b',
            fontSize: '13.5px',
          }}
        >
          No saved prescriptions found. Open any patient&apos;s <strong>Visit Pad -&gt; Create New Visit</strong> and click <strong>Save Prescription</strong> or <strong>Save &amp; End Consultation</strong>.
        </div>
      ) : (
        <div
          style={{
            background: '#ffffff',
            borderRadius: '10px',
            border: '1px solid #d5dde7',
            overflow: 'hidden',
          }}
        >
          <div className="rx-table-desktop" style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr
                  style={{
                    background: '#f8fafc',
                    color: '#2563eb',
                    textAlign: 'left',
                    borderBottom: '1px solid #e2e8f0',
                    fontSize: '12.5px',
                  }}
                >
                  <th style={{ padding: '12px 16px', fontWeight: 700 }}>ID</th>
                  <th style={{ padding: '12px 16px', fontWeight: 700 }}>Patient name</th>
                  <th style={{ padding: '12px 16px', fontWeight: 700 }}>Phone</th>
                  <th style={{ padding: '12px 16px', fontWeight: 700 }}>Saved date</th>
                  <th style={{ padding: '12px 16px', fontWeight: 700 }}>View</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const ageGender =
                    item.patient_age || item.patient_gender
                      ? `(${item.patient_age ? `${item.patient_age}Y` : ''}${
                          item.patient_age && item.patient_gender ? ', ' : ''
                        }${item.patient_gender ? String(item.patient_gender)[0].toUpperCase() : ''})`
                      : '';
                  return (
                    <tr
                      key={item.id}
                      style={{
                        borderBottom: '1px solid #f1f5f9',
                        color: '#1e293b',
                      }}
                    >
                      <td style={{ padding: '13px 16px', color: '#475569', fontWeight: 500 }}>
                        {item.patient_uhid || '--'}
                      </td>
                      <td style={{ padding: '13px 16px', fontWeight: 700, color: '#0f172a' }}>
                        <div>
                          {item.patient_name || 'Patient'}{' '}
                          {ageGender && (
                            <span style={{ fontWeight: 600, color: '#334155' }}>{ageGender}</span>
                          )}
                          {item.source === 'doctor_visit' && (
                            <span
                              style={{
                                marginLeft: '6px',
                                fontSize: '10px',
                                fontWeight: 700,
                                padding: '2px 6px',
                                borderRadius: '999px',
                                background: '#eff6ff',
                                color: '#1d4ed8',
                                border: '1px solid #bfdbfe',
                                verticalAlign: 'middle',
                              }}
                            >
                              Doctor Rx
                            </span>
                          )}
                        </div>
                        {item.doctor_name && (
                          <div style={{ fontSize: '11.5px', fontWeight: 500, color: '#64748b', marginTop: '2px' }}>
                            Dr. {String(item.doctor_name).replace(/^Dr\.?\s*/i, '')}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '13px 16px', color: '#334155' }}>
                        {item.patient_phone || '--'}
                      </td>
                      <td style={{ padding: '13px 16px', color: '#334155' }}>
                        {item.saved_at || '--'}
                      </td>
                      <td style={{ padding: '13px 16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <button
                            type="button"
                            onClick={() => setViewingRx(item)}
                            style={{
                              padding: '6px 14px',
                              borderRadius: '6px',
                              border: '1px solid #cbd5e1',
                              background: '#ffffff',
                              color: '#1e293b',
                              fontSize: '12.5px',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            Show Prescription
                          </button>
                          {item.db_id && (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(item.id)}
                              style={{
                                padding: '6px 10px',
                                borderRadius: '6px',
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
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="rx-cards-mobile" style={{ display: 'none', padding: '10px' }}>
            {filtered.map((item) => {
              const ageGender =
                item.patient_age || item.patient_gender
                  ? `(${item.patient_age ? `${item.patient_age}Y` : ''}${
                      item.patient_age && item.patient_gender ? ', ' : ''
                    }${item.patient_gender ? String(item.patient_gender)[0].toUpperCase() : ''})`
                  : '';
              return (
                <div
                  key={item.id}
                  style={{
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    padding: '12px',
                    display: 'grid',
                    gap: '8px',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>
                      {item.patient_name || 'Patient'}{' '}
                      {ageGender && <span style={{ fontWeight: 600, color: '#334155' }}>{ageGender}</span>}
                      {item.source === 'doctor_visit' && (
                        <span
                          style={{
                            marginLeft: '6px',
                            fontSize: '10px',
                            fontWeight: 700,
                            padding: '1px 6px',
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
                    <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                      {item.patient_uhid || '--'} • {item.patient_phone || '--'} • {item.saved_at || '--'}
                      {item.doctor_name ? ` • Dr. ${String(item.doctor_name).replace(/^Dr\.?\s*/i, '')}` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => setViewingRx(item)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        background: '#ffffff',
                        color: '#1e293b',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Show Prescription
                    </button>
                    {item.db_id && (
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(item.id)}
                        style={{
                          padding: '6px 10px',
                          borderRadius: '6px',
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
              );
            })}
          </div>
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
                  Clinical Prescription {clinic?.name ? `— ${clinic.name}` : ''}
                </div>
                <div style={{ fontSize: '12.5px', color: '#334155', marginTop: '4px', fontWeight: 600 }}>
                  {viewingRx.patient_name || 'Patient'}
                  {viewingRx.patient_uhid ? ` • ${viewingRx.patient_uhid}` : ''}
                  {viewingRx.patient_age ? ` • ${viewingRx.patient_age} Y` : ''}
                  {viewingRx.patient_gender ? `, ${viewingRx.patient_gender}` : ''}
                  {viewingRx.patient_phone ? ` • ${viewingRx.patient_phone}` : ''}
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
                onClick={() => openUtagePrescriptionPrint({ entry: viewingRx, clinic })}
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

      <DeleteConfirmModal
        isOpen={pendingDeleteId !== null}
        title="Delete Saved Prescription"
        message="Do you really want to delete this saved prescription?"
        onCancel={() => setPendingDeleteId(null)}
        onConfirm={() => {
          const next = deleteSavedPrescription(pendingDeleteId);
          setItems(next);
          setPendingDeleteId(null);
        }}
      />
    </div>
  );
}
