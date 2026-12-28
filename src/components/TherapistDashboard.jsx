import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  LogOut,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import logoImg from '../logo.png';
import { useDebounce } from '../hooks/useDebounce';
import {
  createVisitRecord,
  fetchCenterPatients,
  fetchPatientAccount,
  updateAppointmentStatus,
  uploadPatientDocument,
} from '../api/client';

const DEPT_COLORS = {
  'Speech Therapy': { bg: '#e0f2fe', text: '#0369a1', border: '#bae6fd' },
  'Occupational Therapy': { bg: '#ede9fe', text: '#6d28d9', border: '#ddd6fe' },
  Physiotherapy: { bg: '#dcfce7', text: '#15803d', border: '#bbf7d0' },
  'Behaviour Therapy': { bg: '#fef3c7', text: '#b45309', border: '#fde68a' },
};

export default function TherapistDashboard({ user, clinic, onLogout }) {
  const [patients, setPatients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [activeTab, setActiveTab] = useState('queue'); // 'queue' | 'patients'
  const [scopeFilter, setScopeFilter] = useState('mine'); // 'mine' | 'all'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 200);
  const [busyApptId, setBusyApptId] = useState(null);
  const [selectedSession, setSelectedSession] = useState(null);
  const [toast, setToast] = useState('');

  const dept = user?.department || 'Therapy Department';
  const deptPalette = DEPT_COLORS[dept] || { bg: '#ecfeff', text: '#0f4c5c', border: '#a5f3fc' };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const loadData = useCallback(async () => {
    if (!clinic?.id) return;
    setLoading(true);
    setError('');
    try {
      const data = await fetchCenterPatients(clinic.id);
      setPatients(data.patients || []);
      setAppointments(data.appointments || []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load therapy workspace.');
    } finally {
      setLoading(false);
    }
  }, [clinic?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const myNameLower = String(user?.full_name || '').trim().toLowerCase();

  const myAppointments = useMemo(() => {
    return appointments.filter((a) => {
      const docName = String(a.doctor_name || '').trim().toLowerCase();
      return docName && myNameLower && (docName === myNameLower || docName.includes(myNameLower));
    });
  }, [appointments, myNameLower]);

  const displayedAppointments = useMemo(() => {
    const base = scopeFilter === 'mine' ? myAppointments : appointments;
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (a) =>
        String(a.patient_name || '').toLowerCase().includes(q) ||
        String(a.patient_code || '').toLowerCase().includes(q) ||
        String(a.patient_phone || '').toLowerCase().includes(q) ||
        String(a.chief_complaint || '').toLowerCase().includes(q)
    );
  }, [scopeFilter, myAppointments, appointments, debouncedSearch]);

  const filteredPatients = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) =>
        String(p.full_name || '').toLowerCase().includes(q) ||
        String(p.patient_code || '').toLowerCase().includes(q) ||
        String(p.phone || '').toLowerCase().includes(q) ||
        String(p.guardian_name || '').toLowerCase().includes(q)
    );
  }, [patients, debouncedSearch]);

  const kpis = useMemo(() => {
    const mine = myAppointments;
    const pending = mine.filter((a) => !['complete', 'reviewed', 'cancelled'].includes(a.status)).length;
    const completed = mine.filter((a) => ['complete', 'reviewed'].includes(a.status)).length;
    return {
      assigned: mine.length,
      pending,
      completed,
      patientsCount: patients.length,
    };
  }, [myAppointments, patients.length]);

  const handleStatusChange = async (appt, nextStatus) => {
    setBusyApptId(appt.id);
    setError('');
    try {
      await updateAppointmentStatus(appt.id, { status: nextStatus });
      const labelMap = {
        arrived: 'Arrived',
        in_progress: 'In Progress',
        complete: 'Complete',
      };
      setAppointments((prev) =>
        prev.map((item) =>
          item.id === appt.id
            ? { ...item, status: nextStatus, status_label: labelMap[nextStatus] || nextStatus }
            : item
        )
      );
      showToast(`Session for ${appt.patient_name} marked ${labelMap[nextStatus] || nextStatus}.`);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to update session status.');
    } finally {
      setBusyApptId(null);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f1f5f9', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: '1 1 240px' }}>
          <img
            src={logoImg}
            alt="KindleCare"
            loading="lazy"
            decoding="async"
            style={{ height: '34px', width: 'auto', objectFit: 'contain', flexShrink: 0 }}
          />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '15px', fontWeight: 800 }}>
                {clinic?.city ? `${clinic.city} — ` : ''}
                {clinic?.name || 'Therapy Portal'}
              </span>
            </div>
            <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.78)', marginTop: '1px' }}>
              {user?.full_name || user?.username} ({user?.doctor_code}) • {user?.specialization || 'Therapist Portal'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={loadData}
            title="Refresh"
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

      {/* Main */}
      <main
        style={{
          width: '100%',
          maxWidth: '1280px',
          margin: '0 auto',
          padding: '16px',
          boxSizing: 'border-box',
          display: 'grid',
          gap: '14px',
          flex: 1,
          alignContent: 'start',
        }}
      >
        {/* KPI Strip */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: '10px' }}>
          <StatCard label="My Therapy Sessions" value={String(kpis.assigned)} sub={dept} icon={<Calendar size={18} color="#2563eb" />} bg="#eff6ff" color="#1d4ed8" />
          <StatCard label="Pending / Active" value={String(kpis.pending)} sub="Awaiting completion" icon={<Clock size={18} color="#d97706" />} bg="#fffbeb" color="#b45309" />
          <StatCard label="Completed Sessions" value={String(kpis.completed)} sub="Logged & done" icon={<CheckCircle2 size={18} color="#059669" />} bg="#ecfdf5" color="#059669" />
          <StatCard label="Center Patients" value={String(kpis.patientsCount)} sub={clinic?.city || 'Branch'} icon={<Users size={18} color="#0f4c5c" />} bg="#ecfeff" color="#0f4c5c" />
        </div>

        {/* Main Card */}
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
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setActiveTab('queue')}
                style={{
                  height: '34px',
                  padding: '0 13px',
                  borderRadius: '9px',
                  border: activeTab === 'queue' ? '1px solid #1f2d52' : '1px solid #cbd5e1',
                  background: activeTab === 'queue' ? '#1f2d52' : '#ffffff',
                  color: activeTab === 'queue' ? '#ffffff' : '#334155',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Therapy Queue ({displayedAppointments.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('patients')}
                style={{
                  height: '34px',
                  padding: '0 13px',
                  borderRadius: '9px',
                  border: activeTab === 'patients' ? '1px solid #0f4c5c' : '1px solid #cbd5e1',
                  background: activeTab === 'patients' ? '#0f4c5c' : '#ffffff',
                  color: activeTab === 'patients' ? '#ffffff' : '#334155',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Center Patients ({filteredPatients.length})
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', flex: '1 1 260px', justifyContent: 'flex-end' }}>
              <div style={{ position: 'relative', flex: '1 1 180px', maxWidth: '300px', minWidth: '150px' }}>
                <Search size={14} color="#64748b" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search patient, UHID, phone..."
                  style={{
                    width: '100%',
                    height: '34px',
                    padding: '0 10px 0 30px',
                    borderRadius: '9px',
                    border: '1px solid #cbd5e1',
                    fontSize: '12.5px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              {activeTab === 'queue' && (
                <div style={{ display: 'inline-flex', background: '#f1f5f9', padding: '3px', borderRadius: '9px', gap: '3px' }}>
                  {[
                    { key: 'mine', label: `My Queue (${myAppointments.length})` },
                    { key: 'all', label: `All Center (${appointments.length})` },
                  ].map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => setScopeFilter(s.key)}
                      style={{
                        height: '28px',
                        padding: '0 10px',
                        borderRadius: '7px',
                        border: 'none',
                        background: scopeFilter === s.key ? '#1f2d52' : 'transparent',
                        color: scopeFilter === s.key ? '#ffffff' : '#475569',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {error && (
            <div style={{ padding: '10px 16px', background: '#fef2f2', color: '#b91c1c', fontSize: '12.5px', fontWeight: 600 }}>
              {error}
            </div>
          )}

          {loading ? (
            <div style={{ padding: '36px', textAlign: 'center', color: '#64748b', fontSize: '13.5px' }}>
              Loading therapy sessions...
            </div>
          ) : activeTab === 'queue' ? (
            displayedAppointments.length === 0 ? (
              <div style={{ padding: '38px 16px', textAlign: 'center', color: '#64748b' }}>
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#334155' }}>No therapy sessions in queue</div>
                <div style={{ fontSize: '12.5px', marginTop: '4px' }}>
                  Sessions assigned to you by Reception or Doctors will appear here. Switch to <strong>Center Patients</strong> to log notes for any patient.
                </div>
              </div>
            ) : (
              <>
                <div className="rx-table-desktop" style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569', fontSize: '11.5px', textTransform: 'uppercase' }}>
                        <th style={{ padding: '10px 14px' }}>Date / Time</th>
                        <th style={{ padding: '10px 14px' }}>Patient</th>
                        <th style={{ padding: '10px 14px' }}>Assigned To</th>
                        <th style={{ padding: '10px 14px' }}>Purpose</th>
                        <th style={{ padding: '10px 14px' }}>Status</th>
                        <th style={{ padding: '10px 14px', textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {displayedAppointments.map((a) => (
                        <tr key={a.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '11px 14px', whiteSpace: 'nowrap' }}>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>{a.scheduled_date}</div>
                            <div style={{ fontSize: '11.5px', color: '#64748b' }}>{a.scheduled_time || '--:--'}</div>
                          </td>
                          <td style={{ padding: '11px 14px' }}>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>{a.patient_name}</div>
                            <div style={{ fontSize: '11.5px', color: '#64748b' }}>{a.patient_code} • {a.patient_phone}</div>
                          </td>
                          <td style={{ padding: '11px 14px', fontWeight: 600, color: '#334155' }}>
                            {a.doctor_name || 'Unassigned'}
                          </td>
                          <td style={{ padding: '11px 14px', color: '#334155' }}>
                            {a.chief_complaint || a.category_label}
                          </td>
                          <td style={{ padding: '11px 14px', whiteSpace: 'nowrap' }}>
                            <select
                              value={a.status}
                              disabled={busyApptId === a.id}
                              onChange={(e) => handleStatusChange(a, e.target.value)}
                              style={{
                                height: '30px',
                                padding: '0 8px',
                                borderRadius: '7px',
                                border: '1px solid #cbd5e1',
                                fontSize: '12px',
                                fontWeight: 700,
                                color: '#0f4c5c',
                                background: '#f8fafc',
                              }}
                            >
                              <option value="booked">Booked</option>
                              <option value="arrived">Arrived</option>
                              <option value="in_progress">In Progress</option>
                              <option value="complete">Complete</option>
                            </select>
                          </td>
                          <td style={{ padding: '11px 14px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedSession({
                                  appointmentId: a.id,
                                  patientId: a.patient_id,
                                  patientName: a.patient_name,
                                  patientCode: a.patient_code,
                                  phone: a.patient_phone,
                                })
                              }
                              style={{
                                height: '32px',
                                padding: '0 12px',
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
                              <ClipboardList size={13} />
                              Session Notes
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="rx-cards-mobile" style={{ display: 'none', padding: '10px', gap: '10px' }}>
                  {displayedAppointments.map((a) => (
                    <div key={a.id} style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px', display: 'grid', gap: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                        <div>
                          <div style={{ fontWeight: 800, fontSize: '14px', color: '#0f172a' }}>
                            <span style={{ color: '#0f4c5c', marginRight: '5px' }}>[{a.patient_code}]</span>
                            {a.patient_name}
                          </div>
                          <div style={{ fontSize: '12px', color: '#64748b' }}>
                            {a.scheduled_date} {a.scheduled_time} • {a.doctor_name || 'Center'}
                          </div>
                        </div>
                        <select
                          value={a.status}
                          disabled={busyApptId === a.id}
                          onChange={(e) => handleStatusChange(a, e.target.value)}
                          style={{ height: '28px', padding: '0 6px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '11.5px', fontWeight: 700 }}
                        >
                          <option value="booked">Booked</option>
                          <option value="arrived">Arrived</option>
                          <option value="in_progress">In Progress</option>
                          <option value="complete">Complete</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedSession({
                            appointmentId: a.id,
                            patientId: a.patient_id,
                            patientName: a.patient_name,
                            patientCode: a.patient_code,
                            phone: a.patient_phone,
                          })
                        }
                        style={{
                          width: '100%',
                          height: '34px',
                          borderRadius: '8px',
                          border: 'none',
                          background: '#1f2d52',
                          color: '#ffffff',
                          fontSize: '12.5px',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          cursor: 'pointer',
                        }}
                      >
                        <ClipboardList size={14} />
                        Session Notes &amp; Progress
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )
          ) : filteredPatients.length === 0 ? (
            <div style={{ padding: '36px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
              No patients registered in this center yet.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: '10px', padding: '12px' }}>
              {filteredPatients.map((p) => (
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
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>
                      <span style={{ color: '#0f4c5c', marginRight: '6px' }}>[{p.patient_code}]</span>
                      {p.salutation ? `${p.salutation} ` : ''}{p.full_name}
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                      {p.age} {p.age_unit || 'Years'} • {p.gender} • <Phone size={11} style={{ verticalAlign: 'middle' }} /> {p.phone}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedSession({
                        appointmentId: p.latest_appointment?.id || null,
                        patientId: p.id,
                        patientName: `${p.salutation ? `${p.salutation} ` : ''}${p.full_name}`,
                        patientCode: p.patient_code,
                        phone: p.phone,
                      })
                    }
                    style={{
                      width: '100%',
                      height: '34px',
                      borderRadius: '8px',
                      border: 'none',
                      background: '#0f4c5c',
                      color: '#ffffff',
                      fontSize: '12px',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      cursor: 'pointer',
                    }}
                  >
                    <Activity size={13} />
                    Log Therapy Progress
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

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

      {selectedSession && (
        <TherapyNotesModal
          session={selectedSession}
          therapist={user}
          dept={dept}
          onClose={() => setSelectedSession(null)}
          onSaved={(msg) => {
            showToast(msg);
            loadData();
          }}
        />
      )}
    </div>
  );
}

function TherapyNotesModal({ session, therapist, dept, onClose, onSaved }) {
  const [account, setAccount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [goal, setGoal] = useState(`${dept} Session`);
  const [progress, setProgress] = useState('Improving');
  const [notes, setNotes] = useState('');
  const [homeExercises, setHomeExercises] = useState('');

  const loadAccount = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchPatientAccount(session.patientId);
      setAccount(data);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load patient history.');
    } finally {
      setLoading(false);
    }
  }, [session.patientId]);

  useEffect(() => {
    loadAccount();
  }, [loadAccount]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!notes.trim()) {
      setError('Please enter therapy session notes.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const apptId = session.appointmentId || account?.latest_appointment_id;
      if (apptId) {
        await createVisitRecord(apptId, {
          complaints: [`${dept}: ${goal.trim()}`],
          diagnosis: [`Progress: ${progress}`],
          examination_notes: `[${dept} — ${therapist?.full_name || therapist?.username}]\nGoal: ${goal.trim()}\nProgress: ${progress}\n\n${notes.trim()}`,
          advice: homeExercises.trim(),
          prescriptions: [],
        });
      } else {
        const textBody = `THERAPY SESSION LOG (${dept})\nTherapist: ${therapist?.full_name || therapist?.username}\nDate: ${new Date().toISOString().slice(0, 10)}\nGoal: ${goal.trim()}\nProgress: ${progress}\n\nNotes:\n${notes.trim()}\n\nHome Exercises / Parent Advice:\n${homeExercises.trim() || 'None'}`;
        await uploadPatientDocument(session.patientId, {
          title: `${dept} Note (${new Date().toISOString().slice(0, 10)})`,
          category: dept,
          file_name: `${dept.replace(/\s+/g, '_')}_Note.txt`,
          mime_type: 'text/plain',
          data_url: `data:text/plain;charset=utf-8,${encodeURIComponent(textBody)}`,
          notes: `Progress: ${progress} • ${notes.trim().slice(0, 120)}`,
        });
      }
      setNotes('');
      setHomeExercises('');
      await loadAccount();
      onSaved(`Therapy session note saved for ${session.patientName}.`);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to save therapy note.');
    } finally {
      setSaving(false);
    }
  };

  const visits = account?.visits || [];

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
          minWidth: 0,
          maxWidth: '780px',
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
        <div style={{ padding: '13px 16px', background: 'linear-gradient(90deg, #1f2d52, #0f4c5c)', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexShrink: 0 }}>
          <div>
            <div style={{ fontSize: '15px', fontWeight: 800 }}>
              {session.patientName} <span style={{ color: '#6ee7b7', fontSize: '12px' }}>{session.patientCode}</span>
            </div>
            <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.78)' }}>
              {dept} • Session Progress &amp; Home Exercises
            </div>
          </div>
          <button type="button" onClick={onClose} style={{ width: '32px', height: '32px', borderRadius: '8px', border: 'none', background: 'rgba(255,255,255,0.16)', color: '#ffffff', display: 'grid', placeItems: 'center', cursor: 'pointer', flexShrink: 0 }}>
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '14px 16px', flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', display: 'grid', gap: '14px' }}>
          {error && (
            <div style={{ padding: '9px 12px', borderRadius: '8px', background: '#fef2f2', color: '#b91c1c', fontSize: '12.5px', fontWeight: 600 }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSave} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px', display: 'grid', gap: '10px' }}>
            <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Plus size={15} color="#059669" />
              Log New Therapy Session
            </div>

            <div className="sa-inline-form-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
              <div>
                <label style={labelStyle}>Session Focus / Goal</label>
                <input value={goal} onChange={(e) => setGoal(e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Progress Status</label>
                <select value={progress} onChange={(e) => setProgress(e.target.value)} style={inputStyle}>
                  <option value="Improving">Improving</option>
                  <option value="Steady">Steady</option>
                  <option value="Milestone Achieved">Milestone Achieved</option>
                  <option value="Needs Follow-up">Needs Follow-up</option>
                </select>
              </div>
            </div>

            <div>
              <label style={labelStyle}>Session Notes &amp; Clinical Observations *</label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Activities performed, child response, attention, motor/speech/behavioural observations..."
                style={{ ...inputStyle, height: 'auto', padding: '8px 10px', fontFamily: 'inherit' }}
              />
            </div>

            <div>
              <label style={labelStyle}>Home Exercises / Parent Advice</label>
              <textarea
                rows={2}
                value={homeExercises}
                onChange={(e) => setHomeExercises(e.target.value)}
                placeholder="Daily practice tasks for parents at home..."
                style={{ ...inputStyle, height: 'auto', padding: '8px 10px', fontFamily: 'inherit' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="submit"
                disabled={saving}
                style={{
                  height: '36px',
                  padding: '0 16px',
                  borderRadius: '9px',
                  border: 'none',
                  background: '#10b981',
                  color: '#ffffff',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: saving ? 'wait' : 'pointer',
                }}
              >
                {saving ? 'Saving...' : 'Save Session Note'}
              </button>
            </div>
          </form>

          <div>
            <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a', marginBottom: '8px' }}>
              Previous Session History ({visits.length})
            </div>
            {loading ? (
              <div style={{ fontSize: '12.5px', color: '#64748b' }}>Loading history...</div>
            ) : visits.length === 0 ? (
              <div style={{ padding: '14px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12.5px', color: '#64748b' }}>
                No previous session records yet.
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '8px' }}>
                {visits.slice(0, 10).map((v) => (
                  <div key={v.id} style={{ padding: '10px 12px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#ffffff', fontSize: '12.5px' }}>
                    <div style={{ fontWeight: 700, color: '#0f172a' }}>
                      {v.visit_date || 'Session'} {v.diagnosis?.length ? `• ${v.diagnosis.join(', ')}` : ''}
                    </div>
                    {v.examination_notes && (
                      <div style={{ color: '#334155', marginTop: '4px', whiteSpace: 'pre-wrap' }}>{v.examination_notes}</div>
                    )}
                    {v.advice && (
                      <div style={{ color: '#0f4c5c', marginTop: '4px', fontWeight: 600 }}>Advice: {v.advice}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, icon, bg, color }) {
  return (
    <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
      <div>
        <div style={{ fontSize: '11.5px', fontWeight: 600, color: '#64748b' }}>{label}</div>
        <div style={{ fontSize: '20px', fontWeight: 800, color, marginTop: '2px' }}>{value}</div>
        <div style={{ fontSize: '11px', color: '#94a3b8' }}>{sub}</div>
      </div>
      <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: bg, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
        {icon}
      </div>
    </div>
  );
}

const labelStyle = { display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#334155', marginBottom: '4px' };
const inputStyle = { width: '100%', height: '36px', padding: '0 10px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#0f172a', fontSize: '13px', boxSizing: 'border-box' };
