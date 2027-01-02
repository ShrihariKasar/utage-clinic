import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Phone,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import {
  createReceptionist,
  deleteReceptionist,
  fetchReceptionists,
  updateReceptionist,
} from '../api/client';

export default function ReceptionistsManagementView({
  clinics = [],
  defaultClinicId = '',
  isSuperAdmin = false,
  centerName = '',
}) {
  const [receptionists, setReceptionists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [search, setSearch] = useState('');

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('Reception@2026!');
  const [phone, setPhone] = useState('');
  const [clinicId, setClinicId] = useState(defaultClinicId ? String(defaultClinicId) : '');
  const [allowKpiCards, setAllowKpiCards] = useState(false);
  const [allowDailyCollection, setAllowDailyCollection] = useState(false);
  const [allowSettledDue, setAllowSettledDue] = useState(false);
  const [allowPrescriptions, setAllowPrescriptions] = useState(false);
  const [allowViewBills, setAllowViewBills] = useState(false);
  const [allowSearchAllCenters, setAllowSearchAllCenters] = useState(false);
  const [allowReportBilling, setAllowReportBilling] = useState(false);
  const [allowReportRx, setAllowReportRx] = useState(false);
  const [allowReportTests, setAllowReportTests] = useState(false);
  const [allowReportAttachments, setAllowReportAttachments] = useState(false);
  const [creating, setCreating] = useState(false);

  const [resetId, setResetId] = useState(null);
  const [resetPassword, setResetPassword] = useState('');
  const [busyId, setBusyId] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  useEffect(() => {
    if (defaultClinicId) {
      setClinicId(String(defaultClinicId));
    } else if (clinics.length > 0 && !clinicId) {
      setClinicId(String(clinics[0].id));
    }
  }, [defaultClinicId, clinics]);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchReceptionists(isSuperAdmin ? (defaultClinicId || undefined) : defaultClinicId);
      setReceptionists(list);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load receptionists.');
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, defaultClinicId]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return receptionists;
    return receptionists.filter((r) => {
      return (
        String(r.full_name || '').toLowerCase().includes(q) ||
        String(r.username || '').toLowerCase().includes(q) ||
        String(r.doctor_code || '').toLowerCase().includes(q) ||
        String(r.phone || '').toLowerCase().includes(q) ||
        String(r.clinic?.name || '').toLowerCase().includes(q) ||
        String(r.clinic?.city || '').toLowerCase().includes(q)
      );
    });
  }, [receptionists, search]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!fullName.trim() || !username.trim() || !password.trim()) {
      setError('Full name, email/username, and password are required.');
      return;
    }
    const targetClinicId = isSuperAdmin ? clinicId : defaultClinicId;
    if (!targetClinicId) {
      setError('Please select a center to assign.');
      return;
    }
    setCreating(true);
    setError('');
    try {
      const created = await createReceptionist({
        full_name: fullName.trim(),
        username: username.trim(),
        email: username.includes('@') ? username.trim() : '',
        password: password.trim(),
        phone: phone.trim(),
        clinic_id: Number(targetClinicId),
        permissions: {
          show_kpi_cards: allowKpiCards,
          show_daily_collection: allowDailyCollection,
          show_settled_due: allowSettledDue,
          show_prescriptions: allowPrescriptions,
          show_view_bills: allowViewBills,
          search_all_centers: allowSearchAllCenters,
          report_show_billing: allowReportBilling,
          report_show_prescriptions: allowReportRx,
          report_show_test_results: allowReportTests,
          report_show_attachments: allowReportAttachments,
        },
      });
      setReceptionists((prev) => [...prev, created]);
      setFullName('');
      setUsername('');
      setPhone('');
      setPassword('Reception@2026!');
      setAllowKpiCards(false);
      setAllowDailyCollection(false);
      setAllowSettledDue(false);
      setAllowPrescriptions(false);
      setAllowViewBills(false);
      setAllowSearchAllCenters(false);
      setAllowReportBilling(false);
      setAllowReportRx(false);
      setAllowReportTests(false);
      setAllowReportAttachments(false);
      setShowCreateForm(false);
      showToast(`Assigned ${created.full_name} to ${created.clinic?.city || created.clinic?.name || 'center'}.`);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to assign receptionist.');
    } finally {
      setCreating(false);
    }
  };

  const handleTogglePermission = async (rec, permKey, label) => {
    setBusyId(rec.id);
    setError('');
    const current = Boolean(rec.permissions?.[permKey]);
    try {
      const updated = await updateReceptionist(rec.id, {
        permissions: { ...(rec.permissions || {}), [permKey]: !current },
      });
      setReceptionists((prev) => prev.map((r) => (r.id === rec.id ? updated : r)));
      showToast(
        `${label} ${!current ? 'enabled' : 'hidden'} for ${updated.full_name}.`
      );
    } catch (err) {
      setError(err?.response?.data?.detail || `Failed to update ${label} permission.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (rec) => {
    setBusyId(rec.id);
    setError('');
    try {
      const updated = await updateReceptionist(rec.id, { is_active: !rec.is_active });
      setReceptionists((prev) => prev.map((r) => (r.id === rec.id ? updated : r)));
      showToast(`${updated.full_name} is now ${updated.is_active ? 'Active' : 'Disabled'}.`);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to update status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReassignCenter = async (rec, nextClinicId) => {
    if (!nextClinicId) return;
    setBusyId(rec.id);
    setError('');
    try {
      const updated = await updateReceptionist(rec.id, { clinic_id: Number(nextClinicId) });
      setReceptionists((prev) => prev.map((r) => (r.id === rec.id ? updated : r)));
      showToast(`Reassigned ${updated.full_name} to ${updated.clinic?.city || updated.clinic?.name}.`);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to reassign center.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSavePassword = async (rec) => {
    if (!resetPassword.trim()) return;
    setBusyId(rec.id);
    setError('');
    try {
      await updateReceptionist(rec.id, { password: resetPassword.trim() });
      setResetId(null);
      setResetPassword('');
      showToast(`Password updated for ${rec.full_name}.`);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to reset password.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (rec) => {
    if (!window.confirm(`Remove receptionist ${rec.full_name} (${rec.username})?`)) return;
    setBusyId(rec.id);
    setError('');
    try {
      await deleteReceptionist(rec.id);
      setReceptionists((prev) => prev.filter((r) => r.id !== rec.id));
      showToast(`Removed receptionist ${rec.full_name}.`);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to remove receptionist.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '14px', minWidth: 0 }}>
      {/* Header & Controls */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '14px',
          border: '1px solid #e2e8f0',
          padding: '14px 16px',
          display: 'grid',
          gap: '12px',
          boxShadow: '0 4px 14px rgba(15, 23, 42, 0.04)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 800, color: '#0f172a' }}>
              Receptionists ({filtered.length})
            </h3>
            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
              {isSuperAdmin
                ? 'Assign receptionists center-wise for patient registration & billing only'
                : `Assign receptionists for ${centerName || 'this center'} (patient list, new entry & bills only)`}
            </div>
          </div>

          <div className="mob-one-row" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div className="mob-search-flex" style={{ position: 'relative', width: '210px' }}>
              <Search
                size={14}
                color="#64748b"
                style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search receptionists..."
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

            <button
              type="button"
              onClick={loadList}
              title="Refresh"
              className="mob-icon-btn"
              style={{
                height: '34px',
                padding: '0 10px',
                borderRadius: '9px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#334155',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <RefreshCw size={14} />
              <span className="mob-hide-text">Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              title="Assign Receptionist"
              className="mob-icon-btn"
              style={{
                height: '34px',
                padding: '0 12px',
                borderRadius: '9px',
                border: 'none',
                background: '#10b981',
                color: '#ffffff',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {showCreateForm ? <X size={14} /> : <UserPlus size={14} />}
              <span className="mob-hide-text">{showCreateForm ? 'Close' : 'Assign Receptionist'}</span>
            </button>
          </div>
        </div>

        {error && (
          <div style={{ padding: '9px 12px', borderRadius: '8px', background: '#fef2f2', color: '#b91c1c', fontSize: '12.5px', fontWeight: 600 }}>
            {error}
          </div>
        )}

        {toast && (
          <div style={{ padding: '9px 12px', borderRadius: '8px', background: '#ecfdf5', color: '#047857', fontSize: '12.5px', fontWeight: 600 }}>
            {toast}
          </div>
        )}

        {/* Assign New Receptionist Form */}
        {showCreateForm && (
          <form
            onSubmit={handleCreate}
            style={{
              background: '#f8fafc',
              border: '1px solid #cbd5e1',
              borderRadius: '12px',
              padding: '14px',
              display: 'grid',
              gap: '10px',
            }}
          >
            <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>
              Create &amp; Assign Receptionist
            </div>
            <div
              className="sa-inline-form-grid"
              style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}
            >
              <div>
                <label style={labelStyle}>Full Name *</label>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Priya Deshmukh"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Email / Username *</label>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. reception.latur@kindlecare.in"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Password *</label>
                <input
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Initial login password"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Phone</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  style={inputStyle}
                />
              </div>
              {isSuperAdmin && (
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={labelStyle}>Assign to Center *</label>
                  <select
                    value={clinicId}
                    onChange={(e) => setClinicId(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="">Select center...</option>
                    {clinics.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.city ? `${c.city} — ` : ''}{c.name} ({c.clinic_code})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div
                style={{
                  gridColumn: '1 / -1',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                  gap: '6px 12px',
                  paddingTop: '4px',
                }}
              >
                <div style={{ gridColumn: '1 / -1', fontSize: '11.5px', fontWeight: 700, color: '#475569' }}>
                  Visible Sections (all hidden by default):
                </div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '12px', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
                  <input type="checkbox" checked={allowKpiCards} onChange={(e) => setAllowKpiCards(e.target.checked)} />
                  <span>KPI Summary Cards</span>
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '12px', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
                  <input type="checkbox" checked={allowDailyCollection} onChange={(e) => setAllowDailyCollection(e.target.checked)} />
                  <span>Daily Collection</span>
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '12px', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
                  <input type="checkbox" checked={allowSettledDue} onChange={(e) => setAllowSettledDue(e.target.checked)} />
                  <span>Due / Settled Status</span>
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '12px', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
                  <input type="checkbox" checked={allowPrescriptions} onChange={(e) => setAllowPrescriptions(e.target.checked)} />
                  <span>Prescriptions Tab</span>
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '12px', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
                  <input type="checkbox" checked={allowViewBills} onChange={(e) => setAllowViewBills(e.target.checked)} />
                  <span>View Bills Button</span>
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '12px', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
                  <input type="checkbox" checked={allowSearchAllCenters} onChange={(e) => setAllowSearchAllCenters(e.target.checked)} />
                  <span>Search All Centers</span>
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '12px', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
                  <input type="checkbox" checked={allowReportBilling} onChange={(e) => setAllowReportBilling(e.target.checked)} />
                  <span>Report: Billing</span>
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '12px', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
                  <input type="checkbox" checked={allowReportRx} onChange={(e) => setAllowReportRx(e.target.checked)} />
                  <span>Report: Prescriptions</span>
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '12px', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
                  <input type="checkbox" checked={allowReportTests} onChange={(e) => setAllowReportTests(e.target.checked)} />
                  <span>Report: Test Results</span>
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '12px', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
                  <input type="checkbox" checked={allowReportAttachments} onChange={(e) => setAllowReportAttachments(e.target.checked)} />
                  <span>Report: Attachments &amp; Scans</span>
                </label>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                style={{
                  height: '34px',
                  padding: '0 12px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                style={{
                  height: '34px',
                  padding: '0 16px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#1f2d52',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: creating ? 'wait' : 'pointer',
                }}
              >
                {creating ? 'Assigning...' : 'Create & Assign'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Cards Grid */}
      {loading ? (
        <div style={{ padding: '28px', textAlign: 'center', color: '#64748b', fontSize: '13px', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          Loading receptionists...
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ padding: '32px', textAlign: 'center', color: '#64748b', fontSize: '13px', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          No receptionists assigned yet. Click <strong>Assign Receptionist</strong> to add one.
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 310px), 1fr))',
            gap: '12px',
            minWidth: 0,
          }}
        >
          {filtered.map((rec) => (
            <div
              key={rec.id}
              style={{
                background: '#ffffff',
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                padding: '14px',
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr)',
                gap: '10px',
                minWidth: 0,
                boxSizing: 'border-box',
                overflow: 'hidden',
                boxShadow: '0 4px 12px rgba(15, 23, 42, 0.03)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px', minWidth: 0 }}>
                <div style={{ minWidth: 0, flex: '1 1 auto' }}>
                  <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', wordBreak: 'break-word' }}>
                    {rec.full_name}
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#0f4c5c', fontWeight: 700, marginTop: '2px' }}>
                    {rec.doctor_code} • Receptionist
                  </div>
                </div>
                <span
                  style={{
                    padding: '2px 8px',
                    borderRadius: '999px',
                    fontSize: '10.5px',
                    fontWeight: 700,
                    background: rec.is_active ? '#dcfce7' : '#fee2e2',
                    color: rec.is_active ? '#15803d' : '#b91c1c',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  {rec.is_active ? 'Active' : 'Disabled'}
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '6px', fontSize: '12px', color: '#475569', minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, wordBreak: 'break-all' }}>
                  <Mail size={13} color="#64748b" style={{ flexShrink: 0 }} />
                  <span style={{ minWidth: 0 }}>{rec.username}</span>
                </div>
                {rec.phone && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                    <Phone size={13} color="#64748b" style={{ flexShrink: 0 }} />
                    <span>{rec.phone}</span>
                  </div>
                )}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                  <Building2 size={13} color="#0f4c5c" style={{ flexShrink: 0 }} />
                  {isSuperAdmin && clinics.length > 0 ? (
                    <select
                      value={rec.clinic?.id || ''}
                      disabled={busyId === rec.id}
                      onChange={(e) => handleReassignCenter(rec, e.target.value)}
                      style={{
                        flex: 1,
                        width: '100%',
                        maxWidth: '100%',
                        minWidth: 0,
                        height: '30px',
                        padding: '0 6px',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        color: '#0f172a',
                        background: '#f8fafc',
                        boxSizing: 'border-box',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {clinics.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.city ? `${c.city} — ` : ''}{c.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span style={{ fontWeight: 600, color: '#0f172a', minWidth: 0, wordBreak: 'break-word' }}>
                      {rec.clinic?.city ? `${rec.clinic.city} — ` : ''}{rec.clinic?.name || 'Unassigned'}
                    </span>
                  )}
                </div>

                <div style={{ display: 'grid', gap: '5px' }}>
                  {[
                    { key: 'show_kpi_cards', label: 'KPI Summary Cards' },
                    { key: 'show_daily_collection', label: 'Daily Collection' },
                    { key: 'show_settled_due', label: 'Due / Settled Status' },
                    { key: 'show_prescriptions', label: 'Prescriptions Tab' },
                    { key: 'show_view_bills', label: 'View Bills Button' },
                    { key: 'search_all_centers', label: 'Search All Centers' },
                    { key: 'report_show_billing', label: 'Report: Billing' },
                    { key: 'report_show_prescriptions', label: 'Report: Prescriptions' },
                    { key: 'report_show_test_results', label: 'Report: Test Results' },
                    { key: 'report_show_attachments', label: 'Report: Attachments & Scans' },
                  ].map((perm) => {
                    const enabled = Boolean(rec.permissions?.[perm.key]);
                    return (
                      <div
                        key={perm.key}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          padding: '5px 9px',
                          borderRadius: '8px',
                          background: enabled ? '#ecfdf5' : '#f8fafc',
                          border: `1px solid ${enabled ? '#a7f3d0' : '#e2e8f0'}`,
                        }}
                      >
                        <span style={{ fontSize: '11.5px', fontWeight: 600, color: enabled ? '#047857' : '#475569' }}>
                          {perm.label}
                        </span>
                        <button
                          type="button"
                          disabled={busyId === rec.id}
                          onClick={() => handleTogglePermission(rec, perm.key, perm.label)}
                          style={{
                            height: '22px',
                            padding: '0 8px',
                            borderRadius: '999px',
                            border: 'none',
                            background: enabled ? '#059669' : '#94a3b8',
                            color: '#ffffff',
                            fontSize: '10.5px',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            cursor: busyId === rec.id ? 'wait' : 'pointer',
                          }}
                        >
                          {enabled ? <Eye size={11} /> : <EyeOff size={11} />}
                          {enabled ? 'Shown' : 'Hidden'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {resetId === rec.id ? (
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input
                    type="text"
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                    placeholder="New password"
                    style={{ ...inputStyle, height: '30px', fontSize: '12px', flex: 1 }}
                  />
                  <button
                    type="button"
                    disabled={busyId === rec.id}
                    onClick={() => handleSavePassword(rec)}
                    style={{
                      height: '30px',
                      padding: '0 10px',
                      borderRadius: '7px',
                      border: 'none',
                      background: '#2563eb',
                      color: '#ffffff',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResetId(null);
                      setResetPassword('');
                    }}
                    style={{
                      height: '30px',
                      padding: '0 8px',
                      borderRadius: '7px',
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      color: '#475569',
                      fontSize: '11.5px',
                      cursor: 'pointer',
                    }}
                  >
                    <X size={13} />
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', paddingTop: '2px' }}>
                  <button
                    type="button"
                    disabled={busyId === rec.id}
                    onClick={() => handleToggleActive(rec)}
                    style={{
                      height: '30px',
                      padding: '0 9px',
                      borderRadius: '7px',
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      color: rec.is_active ? '#b45309' : '#059669',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      cursor: 'pointer',
                    }}
                  >
                    {rec.is_active ? <UserX size={13} /> : <UserCheck size={13} />}
                    {rec.is_active ? 'Disable' : 'Activate'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setResetId(rec.id);
                      setResetPassword('');
                    }}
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
                    <KeyRound size={13} />
                    Password
                  </button>

                  <button
                    type="button"
                    disabled={busyId === rec.id}
                    onClick={() => handleDelete(rec)}
                    style={{
                      height: '30px',
                      padding: '0 9px',
                      borderRadius: '7px',
                      border: '1px solid #fecaca',
                      background: '#fef2f2',
                      color: '#b91c1c',
                      fontSize: '11.5px',
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      cursor: 'pointer',
                      marginLeft: 'auto',
                    }}
                  >
                    <Trash2 size={13} />
                    Remove
                  </button>
                </div>
              )}
            </div>
          ))}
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
  height: '34px',
  padding: '0 10px',
  borderRadius: '8px',
  border: '1px solid #cbd5e1',
  background: '#ffffff',
  color: '#0f172a',
  fontSize: '12.5px',
  boxSizing: 'border-box',
};
