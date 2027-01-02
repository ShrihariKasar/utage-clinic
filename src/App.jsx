import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { fetchMe } from './api/client';
import LoginPage from './components/LoginPage';
import SelectClinicPage from './components/SelectClinicPage';
import DashboardPage from './components/DashboardPage';
import SuperAdminDashboard from './components/SuperAdminDashboard';
import ReceptionistDashboard from './components/ReceptionistDashboard';
import EegTechnicianDashboard from './components/EegTechnicianDashboard';
import HelpAssistantWidget from './components/HelpAssistantWidget';
import SearchableSelectEnhancer from './components/SearchableSelectEnhancer';

function safeParseStorage(key) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : null;
  } catch {
    localStorage.removeItem(key);
    return null;
  }
}

export default function App() {
  const [user, setUser] = useState(() => safeParseStorage('uh_user'));
  const [selectedClinic, setSelectedClinic] = useState(() => safeParseStorage('uh_clinic'));
  const [bootstrapping, setBootstrapping] = useState(() =>
    Boolean(localStorage.getItem('uh_access_token'))
  );

  useEffect(() => {
    const token = localStorage.getItem('uh_access_token');
    if (!token) {
      setBootstrapping(false);
      return;
    }

    fetchMe()
      .then((me) => {
        setUser(me);
        localStorage.setItem('uh_user', JSON.stringify(me));
        const isSingleCenterRole =
          (me.role === 'center_admin' ||
            me.role === 'receptionist' ||
            me.role === 'eeg_technician' ||
            ((me.role === 'doctor' || me.role === 'therapist') && (me.clinic_count || 1) <= 1));
        if (isSingleCenterRole && me.assigned_clinic) {
          localStorage.setItem('uh_clinic', JSON.stringify(me.assigned_clinic));
          setSelectedClinic(me.assigned_clinic);
        }
      })
      .catch(() => {
        localStorage.removeItem('uh_access_token');
        localStorage.removeItem('uh_refresh_token');
        localStorage.removeItem('uh_user');
        localStorage.removeItem('uh_clinic');
        setUser(null);
        setSelectedClinic(null);
      })
      .finally(() => setBootstrapping(false));
  }, []);

  const handleLoginSuccess = (authPayload) => {
    const loggedUser = authPayload.user;
    localStorage.setItem('uh_access_token', authPayload.access);
    localStorage.setItem('uh_refresh_token', authPayload.refresh);
    localStorage.setItem('uh_user', JSON.stringify(loggedUser));
    setUser(loggedUser);
    const isSingleCenterRole =
      loggedUser?.role === 'center_admin' ||
      loggedUser?.role === 'receptionist' ||
      loggedUser?.role === 'eeg_technician' ||
      ((loggedUser?.role === 'doctor' || loggedUser?.role === 'therapist') &&
        (loggedUser?.clinic_count || 1) <= 1);
    if (isSingleCenterRole && loggedUser?.assigned_clinic) {
      localStorage.setItem('uh_clinic', JSON.stringify(loggedUser.assigned_clinic));
      setSelectedClinic(loggedUser.assigned_clinic);
      const rolePath =
        loggedUser.role === 'center_admin'
          ? '/center-admin-portal'
          : loggedUser.role === 'receptionist'
          ? '/reception-portal'
          : loggedUser.role === 'therapist'
          ? '/therapist-portal'
          : loggedUser.role === 'eeg_technician'
          ? '/eeg-portal'
          : '/doctor-portal';
      window.history.replaceState({}, '', rolePath);
    } else {
      localStorage.removeItem('uh_clinic');
      setSelectedClinic(null);
      window.history.replaceState(
        {},
        '',
        loggedUser?.role === 'super_admin' ? '/super-admin' : '/select-clinic'
      );
    }
  };

  const handleClinicSelected = (clinic) => {
    localStorage.setItem('uh_clinic', JSON.stringify(clinic));
    setSelectedClinic(clinic);
  };

  const handleSwitchClinic = () => {
    localStorage.removeItem('uh_clinic');
    setSelectedClinic(null);
  };

  const handleLogout = () => {
    localStorage.removeItem('uh_access_token');
    localStorage.removeItem('uh_refresh_token');
    localStorage.removeItem('uh_user');
    localStorage.removeItem('uh_clinic');
    localStorage.removeItem('uh_sa_nav');
    localStorage.removeItem('uh_sa_settings_tab');
    localStorage.removeItem('uh_sa_center_id');
    localStorage.removeItem('uh_sa_patient_id');
    localStorage.removeItem('uh_dash_tab');
    localStorage.removeItem('uh_dash_account_patient_id');
    localStorage.removeItem('uh_dash_visit_appt');
    setUser(null);
    setSelectedClinic(null);
    window.history.replaceState({}, '', '/sign-in');
  };

  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
  const isLandingRoute =
    pathname === '/' || pathname === '/centres' || pathname === '/centres.html';

  if (isLandingRoute) {
    const landingSrc =
      pathname === '/centres' || pathname === '/centres.html'
        ? '/landing/centres.html'
        : '/landing/index.html';
    return (
      <iframe
        src={landingSrc}
        title="Kindlecare"
        style={{
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          border: 'none',
          display: 'block',
          background: '#071f3f',
        }}
      />
    );
  }

  if (bootstrapping) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: '#16213e',
          color: '#ffffff',
          fontSize: '14px',
        }}
      >
        Loading clinical workspace...
      </div>
    );
  }

  const isSuperAdmin = user?.role === 'super_admin';
  const isReceptionist = user?.role === 'receptionist';
  const isEegTech = user?.role === 'eeg_technician';
  const viewKey = !user
    ? 'login'
    : !selectedClinic
    ? isSuperAdmin
      ? 'super-admin'
      : 'select-clinic'
    : isReceptionist
    ? 'receptionist'
    : isEegTech
    ? 'eeg'
    : 'dashboard';

  const assistantPortalKey =
    viewKey === 'dashboard'
      ? user?.role === 'center_admin'
        ? 'center_admin'
        : user?.role === 'therapist'
        ? 'therapist'
        : 'doctor'
      : viewKey === 'super-admin'
      ? 'super_admin'
      : viewKey === 'select-clinic'
      ? 'select_clinic'
      : viewKey;

  return (
    <>
      <motion.div
        key={viewKey}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.18 }}
      >
        {viewKey === 'login' && <LoginPage onLoginSuccess={handleLoginSuccess} />}
        {viewKey === 'super-admin' && (
          <SuperAdminDashboard
            user={user}
            onOpenCenterPortal={handleClinicSelected}
            onLogout={handleLogout}
          />
        )}
        {viewKey === 'select-clinic' && (
          <SelectClinicPage
            user={user}
            onClinicSelected={handleClinicSelected}
            onLogout={handleLogout}
          />
        )}
        {viewKey === 'receptionist' && (
          <ReceptionistDashboard
            user={user}
            clinic={selectedClinic}
            onLogout={handleLogout}
          />
        )}
        {viewKey === 'eeg' && (
          <EegTechnicianDashboard
            user={user}
            clinic={selectedClinic}
            onLogout={handleLogout}
          />
        )}
        {viewKey === 'dashboard' && (
          <DashboardPage
            user={user}
            clinic={selectedClinic}
            onSwitchClinic={
              user?.role === 'center_admin' ||
              ((user?.role === 'doctor' || user?.role === 'therapist') &&
                (user?.clinic_count || 1) <= 1)
                ? null
                : handleSwitchClinic
            }
            onLogout={handleLogout}
          />
        )}
      </motion.div>

      <HelpAssistantWidget
        portalKey={assistantPortalKey}
        role={user?.role || 'guest'}
      />
      <SearchableSelectEnhancer />
    </>
  );
}
