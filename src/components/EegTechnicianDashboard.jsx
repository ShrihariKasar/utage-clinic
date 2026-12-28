import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Download,
  FileText,
  LogOut,
  Phone,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import logoImg from '../logo.png';
import { useDebounce } from '../hooks/useDebounce';
import {
  deletePatientDocument,
  fetchCenterPatients,
  fetchEegOrders,
  fetchPatientAccount,
  updateAppointmentStatus,
  updateEegOrder,
  uploadPatientDocument,
} from '../api/client';

export default function EegTechnicianDashboard({ user, clinic, onLogout }) {
  const [patients, setPatients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [eegOrders, setEegOrders] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [myProfileId, setMyProfileId] = useState(null);
  const [orderScope, setOrderScope] = useState('mine'); // 'mine' | 'all'
  const [transferTargets, setTransferTargets] = useState({});
  const [busyOrderId, setBusyOrderId] = useState(null);
  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'patients' | 'queue'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 200);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const loadData = useCallback(async () => {
    if (!clinic?.id) return;
    setLoading(true);
    setError('');
    try {
      const [data, eegData] = await Promise.all([
        fetchCenterPatients(clinic.id),
        fetchEegOrders(clinic.id),
      ]);
      setPatients(data.patients || []);
      setAppointments(data.appointments || []);
      setEegOrders(eegData.orders || []);
      setTechnicians(eegData.technicians || []);
      setMyProfileId(eegData.myProfileId || null);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load EEG Lab data.');
    } finally {
      setLoading(false);
    }
  }, [clinic?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const myOrdersCount = useMemo(
    () => eegOrders.filter((o) => myProfileId && o.assigned_to_id === myProfileId).length,
    [eegOrders, myProfileId]
  );

  const filteredOrders = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return eegOrders.filter((o) => {
      if (orderScope === 'mine' && myProfileId && o.assigned_to_id !== myProfileId) return false;
      if (!q) return true;
      return (
        String(o.patient_name || '').toLowerCase().includes(q) ||
        String(o.patient_code || '').toLowerCase().includes(q) ||
        String(o.ordered_by_name || '').toLowerCase().includes(q) ||
        String(o.assigned_to_name || '').toLowerCase().includes(q) ||
        String(o.test_type || '').toLowerCase().includes(q)
      );
    });
  }, [eegOrders, orderScope, myProfileId, debouncedSearch]);

  const handleOrderStatus = async (order, nextStatus) => {
    setBusyOrderId(order.id);
    setError('');
    try {
      const res = await updateEegOrder(order.id, { status: nextStatus });
      setEegOrders((prev) => prev.map((o) => (o.id === order.id ? res.order : o)));
      if (res.technicians) setTechnicians(res.technicians);
      showToast(`Order for ${order.patient_name} marked ${res.order.status_label}.`);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to update EEG order.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleTransferOrder = async (order) => {
    const targetId = transferTargets[order.id];
    if (!targetId) {
      setError('Select an idle technician to transfer this request.');
      return;
    }
    setBusyOrderId(order.id);
    setError('');
    try {
      const res = await updateEegOrder(order.id, { assigned_to_id: Number(targetId) });
      setEegOrders((prev) => prev.map((o) => (o.id === order.id ? res.order : o)));
      if (res.technicians) setTechnicians(res.technicians);
      setTransferTargets((prev) => ({ ...prev, [order.id]: '' }));
      showToast(`Transferred ${order.patient_name}'s EEG to ${res.order.assigned_to_name}.`);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to transfer EEG order.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const filteredPatients = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) =>
        String(p.full_name || '').toLowerCase().includes(q) ||
        String(p.patient_code || '').toLowerCase().includes(q) ||
        String(p.phone || '').toLowerCase().includes(q)
    );
  }, [patients, debouncedSearch]);

  const filteredQueue = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return appointments;
    return appointments.filter(
      (a) =>
        String(a.patient_name || '').toLowerCase().includes(q) ||
        String(a.patient_code || '').toLowerCase().includes(q) ||
        String(a.doctor_name || '').toLowerCase().includes(q)
    );
  }, [appointments, debouncedSearch]);

  const totalEegDocs = useMemo(() => {
    return patients.reduce((acc, p) => {
      const docs = Array.isArray(p.documents) ? p.documents : [];
      return acc + docs.filter((d) => String(d.category || d.title || '').toLowerCase().includes('eeg')).length;
    }, 0);
  }, [patients]);

  const handleMarkStatus = async (appt, nextStatus) => {
    try {
      await updateAppointmentStatus(appt.id, { status: nextStatus });
      setAppointments((prev) => prev.map((a) => (a.id === appt.id ? { ...a, status: nextStatus } : a)));
      showToast(`Updated ${appt.patient_name} status.`);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to update status.');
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
                {clinic?.name || 'EEG Lab Portal'}
              </span>
            </div>
            <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.78)', marginTop: '1px' }}>
              {user?.full_name || user?.username} ({user?.doctor_code}) • EEG Recording &amp; Report Uploads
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
          <KpiBox
            label="Doctor EEG Orders"
            value={String(eegOrders.length)}
            sub={`${eegOrders.filter((o) => !o.has_eeg_report).length} pending upload`}
            icon={<Activity size={18} color="#d97706" />}
            bg="#fffbeb"
            color="#b45309"
          />
          <KpiBox label="Center Patients" value={String(patients.length)} sub={clinic?.city || 'Branch'} icon={<Users size={18} color="#2563eb" />} bg="#eff6ff" color="#1d4ed8" />
          <KpiBox label="EEG Reports Uploaded" value={String(totalEegDocs)} sub="Visible to Doctors" icon={<FileText size={18} color="#059669" />} bg="#ecfdf5" color="#059669" />
          <KpiBox label="EEG Queue" value={String(appointments.length)} sub="Assigned visits" icon={<Upload size={18} color="#0f4c5c" />} bg="#ecfeff" color="#0f4c5c" />
        </div>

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
                onClick={() => setActiveTab('orders')}
                style={{
                  height: '34px',
                  padding: '0 13px',
                  borderRadius: '9px',
                  border: activeTab === 'orders' ? '1px solid #b45309' : '1px solid #cbd5e1',
                  background: activeTab === 'orders' ? '#b45309' : '#ffffff',
                  color: activeTab === 'orders' ? '#ffffff' : '#334155',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Doctor EEG Orders ({filteredOrders.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('patients')}
                style={{
                  height: '34px',
                  padding: '0 13px',
                  borderRadius: '9px',
                  border: activeTab === 'patients' ? '1px solid #1f2d52' : '1px solid #cbd5e1',
                  background: activeTab === 'patients' ? '#1f2d52' : '#ffffff',
                  color: activeTab === 'patients' ? '#ffffff' : '#334155',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Patients &amp; EEG Reports ({filteredPatients.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('queue')}
                style={{
                  height: '34px',
                  padding: '0 13px',
                  borderRadius: '9px',
                  border: activeTab === 'queue' ? '1px solid #0f4c5c' : '1px solid #cbd5e1',
                  background: activeTab === 'queue' ? '#0f4c5c' : '#ffffff',
                  color: activeTab === 'queue' ? '#ffffff' : '#334155',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                EEG Queue ({filteredQueue.length})
              </button>
            </div>

            <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: '320px', minWidth: '160px' }}>
              <Search size={14} color="#64748b" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search patient name, UHID, phone..."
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
          </div>

          {error && (
            <div style={{ padding: '10px 16px', background: '#fef2f2', color: '#b91c1c', fontSize: '12.5px', fontWeight: 600 }}>
              {error}
            </div>
          )}

          {loading ? (
            <div style={{ padding: '36px', textAlign: 'center', color: '#64748b', fontSize: '13.5px' }}>
              Loading EEG lab workspace...
            </div>
          ) : activeTab === 'orders' ? (
            <div style={{ display: 'grid', gap: '10px', padding: '12px' }}>
              {/* Scope Toggle + Live Technician Availability Strip */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                <div style={{ display: 'inline-flex', background: '#f1f5f9', padding: '3px', borderRadius: '9px', gap: '3px' }}>
                  {[
                    { key: 'mine', label: `Assigned to Me (${myOrdersCount})` },
                    { key: 'all', label: `All Center Orders (${eegOrders.length})` },
                  ].map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => setOrderScope(s.key)}
                      style={{
                        height: '28px',
                        padding: '0 10px',
                        borderRadius: '7px',
                        border: 'none',
                        background: orderScope === s.key ? '#1f2d52' : 'transparent',
                        color: orderScope === s.key ? '#ffffff' : '#475569',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                {technicians.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#475569' }}>Team:</span>
                    {technicians.map((t) => (
                      <span
                        key={t.id}
                        style={{
                          padding: '2px 8px',
                          borderRadius: '999px',
                          fontSize: '11px',
                          fontWeight: 700,
                          background: t.is_idle ? '#dcfce7' : '#fef3c7',
                          color: t.is_idle ? '#15803d' : '#b45309',
                          border: `1px solid ${t.is_idle ? '#86efac' : '#fde68a'}`,
                        }}
                      >
                        {t.full_name} • {t.availability}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {filteredOrders.length === 0 ? (
                <div style={{ padding: '32px 16px', textAlign: 'center', color: '#64748b' }}>
                  <div style={{ fontSize: '14px', fontWeight: 700, color: '#334155' }}>
                    {orderScope === 'mine' ? 'No EEG orders assigned to you right now' : 'No Doctor EEG orders yet'}
                  </div>
                  <div style={{ fontSize: '12.5px', marginTop: '4px' }}>
                    When a Doctor assigns an EEG request in Visit Pad → Tests, it will appear here immediately.
                  </div>
                </div>
              ) : (
                filteredOrders.map((o) => {
                  const matched = patients.find((p) => p.id === o.patient_id) || {
                    id: o.patient_id,
                    patient_code: o.patient_code,
                    full_name: o.patient_name,
                    phone: o.patient_phone,
                    age: o.patient_age,
                    age_unit: o.patient_age_unit,
                    gender: o.patient_gender,
                  };
                  const otherTechs = [...technicians]
                    .filter((t) => t.id !== o.assigned_to_id)
                    .sort((a, b) => Number(b.is_idle) - Number(a.is_idle));

                  return (
                    <div
                      key={o.id}
                      style={{
                        border: '1px solid #e2e8f0',
                        borderRadius: '10px',
                        padding: '12px 14px',
                        background: '#ffffff',
                        display: 'grid',
                        gap: '10px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                        <div style={{ minWidth: 0, flex: '1 1 240px' }}>
                          <div style={{ fontWeight: 800, fontSize: '14px', color: '#0f172a' }}>
                            <span style={{ color: '#0f4c5c', marginRight: '6px' }}>[{o.patient_code}]</span>
                            {o.patient_name}
                          </div>
                          <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>
                            Ordered by <strong>{o.ordered_by_name}</strong> • {o.created_at} • {o.patient_phone}
                          </div>
                          <div style={{ fontSize: '12.5px', color: '#0f4c5c', fontWeight: 700, marginTop: '4px' }}>
                            {o.test_type} • Assigned to: <span style={{ color: '#1f2d52' }}>{o.assigned_to_name}</span>
                            {o.transferred_from_name && (
                              <span style={{ marginLeft: '6px', fontSize: '11px', color: '#b45309' }}>
                                (Transferred from {o.transferred_from_name})
                              </span>
                            )}
                          </div>
                          {o.notes && (
                            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>Note: {o.notes}</div>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <select
                            value={o.status}
                            disabled={busyOrderId === o.id}
                            onChange={(e) => handleOrderStatus(o, e.target.value)}
                            style={{
                              height: '32px',
                              padding: '0 8px',
                              borderRadius: '8px',
                              border: '1px solid #cbd5e1',
                              fontSize: '12px',
                              fontWeight: 700,
                              color: o.status === 'completed' ? '#15803d' : '#b45309',
                              background: o.status === 'completed' ? '#dcfce7' : '#fffbeb',
                            }}
                          >
                            <option value="pending">Pending</option>
                            <option value="in_progress">Recording EEG</option>
                            <option value="completed">Completed</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => setSelectedPatient({ ...matched, _eegOrderId: o.id })}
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
                            <Upload size={13} />
                            {o.has_eeg_report ? 'View / Add Report' : 'Upload EEG Report'}
                          </button>
                        </div>
                      </div>

                      {/* Transfer to Idle Technician bar (shown while order is not completed) */}
                      {o.status !== 'completed' && otherTechs.length > 0 && (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            flexWrap: 'wrap',
                            paddingTop: '8px',
                            borderTop: '1px dashed #e2e8f0',
                          }}
                        >
                          <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#475569' }}>
                            Busy? Transfer to Idle Technician:
                          </span>
                          <select
                            value={transferTargets[o.id] || ''}
                            onChange={(e) =>
                              setTransferTargets((prev) => ({ ...prev, [o.id]: e.target.value }))
                            }
                            style={{
                              height: '30px',
                              padding: '0 8px',
                              borderRadius: '7px',
                              border: '1px solid #cbd5e1',
                              fontSize: '12px',
                              fontWeight: 600,
                              color: '#0f172a',
                              background: '#f8fafc',
                              minWidth: '210px',
                            }}
                          >
                            <option value="">Select technician...</option>
                            {otherTechs.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.full_name} — {t.availability}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={busyOrderId === o.id || !transferTargets[o.id]}
                            onClick={() => handleTransferOrder(o)}
                            style={{
                              height: '30px',
                              padding: '0 12px',
                              borderRadius: '7px',
                              border: 'none',
                              background: transferTargets[o.id] ? '#0f4c5c' : '#cbd5e1',
                              color: '#ffffff',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              cursor: transferTargets[o.id] ? 'pointer' : 'not-allowed',
                            }}
                          >
                            Transfer Request
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          ) : activeTab === 'patients' ? (
            filteredPatients.length === 0 ? (
              <div style={{ padding: '38px 16px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                No patients registered at this center yet.
              </div>
            ) : (
              <>
                <div className="rx-table-desktop" style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569', fontSize: '11.5px', textTransform: 'uppercase' }}>
                        <th style={{ padding: '10px 14px' }}>UHID</th>
                        <th style={{ padding: '10px 14px' }}>Patient Name</th>
                        <th style={{ padding: '10px 14px' }}>Age / Gender</th>
                        <th style={{ padding: '10px 14px' }}>Phone</th>
                        <th style={{ padding: '10px 14px' }}>EEG Reports</th>
                        <th style={{ padding: '10px 14px', textAlign: 'right' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPatients.map((p) => {
                        const eegCount = (p.documents || []).filter((d) =>
                          String(d.category || d.title || '').toLowerCase().includes('eeg')
                        ).length;
                        return (
                          <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '11px 14px', fontWeight: 700, color: '#0f4c5c' }}>{p.patient_code}</td>
                            <td style={{ padding: '11px 14px', fontWeight: 700, color: '#0f172a' }}>
                              {p.salutation ? `${p.salutation} ` : ''}{p.full_name}
                            </td>
                            <td style={{ padding: '11px 14px', color: '#334155' }}>
                              {p.age} {p.age_unit || 'Years'} • {p.gender}
                            </td>
                            <td style={{ padding: '11px 14px', color: '#334155' }}>
                              <Phone size={12} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                              {p.phone}
                            </td>
                            <td style={{ padding: '11px 14px' }}>
                              <span
                                style={{
                                  padding: '2px 8px',
                                  borderRadius: '999px',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  background: eegCount > 0 ? '#dcfce7' : '#f1f5f9',
                                  color: eegCount > 0 ? '#15803d' : '#64748b',
                                }}
                              >
                                {eegCount} EEG {eegCount === 1 ? 'Report' : 'Reports'}
                              </span>
                            </td>
                            <td style={{ padding: '11px 14px', textAlign: 'right' }}>
                              <button
                                type="button"
                                onClick={() => setSelectedPatient(p)}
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
                                <Upload size={13} />
                                Upload / View EEG
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="rx-cards-mobile" style={{ display: 'none', padding: '10px', gap: '10px' }}>
                  {filteredPatients.map((p) => (
                    <div key={p.id} style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px', display: 'grid', gap: '8px' }}>
                      <div>
                        <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>
                          <span style={{ color: '#0f4c5c', marginRight: '6px' }}>[{p.patient_code}]</span>
                          {p.salutation ? `${p.salutation} ` : ''}{p.full_name}
                        </div>
                        <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                          {p.age} {p.age_unit || 'Years'} • {p.gender} • {p.phone}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedPatient(p)}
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
                        <Upload size={14} />
                        Upload / View EEG Reports
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )
          ) : filteredQueue.length === 0 ? (
            <div style={{ padding: '36px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
              No appointments in queue right now.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '8px', padding: '12px' }}>
              {filteredQueue.map((a) => {
                const matched = patients.find((p) => p.id === a.patient_id) || {
                  id: a.patient_id,
                  patient_code: a.patient_code,
                  full_name: a.patient_name,
                  phone: a.patient_phone,
                  age: a.patient_age,
                  age_unit: a.patient_age_unit,
                  gender: a.patient_gender,
                };
                return (
                  <div
                    key={a.id}
                    style={{
                      border: '1px solid #e2e8f0',
                      borderRadius: '10px',
                      padding: '10px 14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a' }}>
                        [{a.patient_code}] {a.patient_name}
                      </div>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>
                        {a.scheduled_date} {a.scheduled_time} • {a.doctor_name || 'Center'} • {a.chief_complaint || a.category_label}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <select
                        value={a.status}
                        onChange={(e) => handleMarkStatus(a, e.target.value)}
                        style={{ height: '30px', padding: '0 8px', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: 700 }}
                      >
                        <option value="booked">Booked</option>
                        <option value="arrived">Arrived</option>
                        <option value="in_progress">Recording EEG</option>
                        <option value="complete">Completed</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setSelectedPatient(matched)}
                        style={{
                          height: '30px',
                          padding: '0 11px',
                          borderRadius: '7px',
                          border: 'none',
                          background: '#0f4c5c',
                          color: '#ffffff',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        EEG Report
                      </button>
                    </div>
                  </div>
                );
              })}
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

      {selectedPatient && (
        <EegReportsModal
          patient={selectedPatient}
          technician={user}
          onClose={() => setSelectedPatient(null)}
          onChanged={(msg) => {
            showToast(msg);
            loadData();
          }}
        />
      )}
    </div>
  );
}

function EegReportsModal({ patient, technician, onClose, onChanged }) {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const [title, setTitle] = useState('EEG Report');
  const [recordingState, setRecordingState] = useState('Awake & Sleep');
  const [duration, setDuration] = useState('30 Minutes');
  const [montage, setMontage] = useState('Standard 10-20 Bipolar');
  const [notes, setNotes] = useState('');
  const [fileObj, setFileObj] = useState(null);

  const loadDocs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchPatientAccount(patient.id);
      setDocs(data?.patient?.documents || []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load EEG reports.');
    } finally {
      setLoading(false);
    }
  }, [patient.id]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  const handleUpload = async (e) => {
    e.preventDefault();
    setUploading(true);
    setError('');
    try {
      const techSummary = `Tech: ${technician?.full_name || technician?.username} | State: ${recordingState} | Duration: ${duration} | Montage: ${montage}${notes.trim() ? ` | Notes: ${notes.trim()}` : ''}`;

      let dataUrl = '';
      let fileName = `EEG_Log_${patient.patient_code || patient.id}.txt`;
      let mimeType = 'text/plain';

      if (fileObj) {
        fileName = fileObj.name;
        mimeType = fileObj.type || 'application/octet-stream';
        dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error('Failed to read file.'));
          reader.readAsDataURL(fileObj);
        });
      } else {
        const logText = `EEG TECHNICAL RECORDING LOG\nPatient: ${patient.full_name} (${patient.patient_code})\nTechnician: ${technician?.full_name || technician?.username}\nDate: ${new Date().toISOString().slice(0, 10)}\nRecording State: ${recordingState}\nDuration: ${duration}\nMontage: ${montage}\n\nNotes:\n${notes.trim() || 'Standard recording completed.'}`;
        dataUrl = `data:text/plain;charset=utf-8,${encodeURIComponent(logText)}`;
      }

      const sizeLabel = fileObj
        ? `${Math.max(1, Math.round(fileObj.size / 1024))} KB`
        : '1 KB';

      await uploadPatientDocument(patient.id, {
        name: title.trim() || fileName || 'EEG Report',
        title: title.trim() || fileName || 'EEG Report',
        category: 'EEG Report',
        file_name: fileName,
        mime_type: mimeType,
        size_label: sizeLabel,
        data_url: dataUrl,
        notes: techSummary,
      });

      if (patient._eegOrderId) {
        try {
          await updateEegOrder(patient._eegOrderId, { status: 'completed' });
        } catch {
          // Non-blocking if order already completed
        }
      }

      setNotes('');
      setFileObj(null);
      await loadDocs();
      onChanged(`EEG report saved for ${patient.full_name}.`);
    } catch (err) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to upload EEG report.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteDoc = async (docId) => {
    if (!window.confirm('Delete this EEG report?')) return;
    try {
      await deletePatientDocument(patient.id, docId);
      await loadDocs();
      onChanged('EEG report removed.');
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to delete document.');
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
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          minWidth: 0,
          maxWidth: '800px',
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
              {patient.salutation ? `${patient.salutation} ` : ''}{patient.full_name}{' '}
              <span style={{ color: '#7dd3fc', fontSize: '12px' }}>{patient.patient_code}</span>
            </div>
            <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.78)' }}>
              EEG Recording Log &amp; Report Upload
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

          <form onSubmit={handleUpload} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px', display: 'grid', gap: '10px' }}>
            <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Upload size={15} color="#0f4c5c" />
              Upload EEG Report / Save Technical Log
            </div>

            <div className="sa-inline-form-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
              <div>
                <label style={labelStyle}>Report Title</label>
                <input value={title} onChange={(e) => setTitle(e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Recording State</label>
                <select value={recordingState} onChange={(e) => setRecordingState(e.target.value)} style={inputStyle}>
                  <option value="Awake & Sleep">Awake &amp; Sleep</option>
                  <option value="Awake Only">Awake Only</option>
                  <option value="Sleep / Sedated">Sleep / Sedated</option>
                  <option value="Sleep-Deprived">Sleep-Deprived</option>
                  <option value="Video EEG">Video EEG</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Duration</label>
                <select value={duration} onChange={(e) => setDuration(e.target.value)} style={inputStyle}>
                  <option value="20 Minutes">20 Minutes</option>
                  <option value="30 Minutes">30 Minutes</option>
                  <option value="45 Minutes">45 Minutes</option>
                  <option value="1 Hour">1 Hour</option>
                  <option value="Long-Term Video EEG">Long-Term Video EEG</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Montage</label>
                <select value={montage} onChange={(e) => setMontage(e.target.value)} style={inputStyle}>
                  <option value="Standard 10-20 Bipolar">Standard 10-20 Bipolar</option>
                  <option value="Referential / Average">Referential / Average</option>
                  <option value="Neonatal Montage">Neonatal Montage</option>
                </select>
              </div>
            </div>

            <div>
              <label style={labelStyle}>Attach EEG Report File (PDF / Image / Trace — Optional)</label>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.txt"
                onChange={(e) => setFileObj(e.target.files?.[0] || null)}
                style={{ fontSize: '12.5px', color: '#334155' }}
              />
            </div>

            <div>
              <label style={labelStyle}>Technician Notes / Artifacts</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Electrode impedance, patient cooperation, sedative details, artifact notes..."
                style={{ ...inputStyle, height: 'auto', padding: '8px 10px', fontFamily: 'inherit' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="submit"
                disabled={uploading}
                style={{
                  height: '36px',
                  padding: '0 16px',
                  borderRadius: '9px',
                  border: 'none',
                  background: '#0f4c5c',
                  color: '#ffffff',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: uploading ? 'wait' : 'pointer',
                }}
              >
                {uploading ? 'Uploading...' : 'Save EEG Report'}
              </button>
            </div>
          </form>

          <div>
            <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a', marginBottom: '8px' }}>
              Attached Documents &amp; EEG Reports ({docs.length})
            </div>
            {loading ? (
              <div style={{ fontSize: '12.5px', color: '#64748b' }}>Loading reports...</div>
            ) : docs.length === 0 ? (
              <div style={{ padding: '14px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12.5px', color: '#64748b' }}>
                No EEG reports uploaded for this patient yet.
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '8px' }}>
                {docs.map((d) => (
                  <div
                    key={d.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                      <div style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>
                        {d.name || d.title || d.file_name}
                        <span style={{ marginLeft: '6px', fontSize: '11px', color: '#0f4c5c' }}>({d.category || 'Document'})</span>
                      </div>
                      {d.notes && <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>{d.notes}</div>}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {d.data_url && (
                        <a
                          href={d.data_url}
                          download={d.file_name || d.name || 'eeg_report'}
                          style={{
                            height: '30px',
                            padding: '0 10px',
                            borderRadius: '7px',
                            border: '1px solid #cbd5e1',
                            background: '#ffffff',
                            color: '#1e293b',
                            fontSize: '11.5px',
                            fontWeight: 600,
                            textDecoration: 'none',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          <Download size={13} />
                          Download
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteDoc(d.id)}
                        style={{
                          height: '30px',
                          width: '30px',
                          borderRadius: '7px',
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

function KpiBox({ label, value, sub, icon, bg, color }) {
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
