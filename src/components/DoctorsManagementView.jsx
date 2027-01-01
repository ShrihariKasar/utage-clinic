import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  RefreshCw,
  Search,
  ShieldCheck,
  Stethoscope,
  UserPlus,
  X,
} from 'lucide-react';
import { fetchDoctors, updateDoctor } from '../api/client';
import { CenterNotificationModal } from './CenterActionModal';

const PERMISSION_ITEMS = [
  { key: 'appointments', label: 'Appointments Queue' },
  { key: 'consultations', label: 'Consultations & Visit Pad' },
  { key: 'tele_consult', label: 'Tele-Consult & AI Voice Scribe' },
  { key: 'billing', label: 'Billing & Payments' },
  { key: 'reports', label: 'Reports & Analytics' },
  { key: 'patients_export', label: 'Patient Records & Upload' },
  { key: 'hide_data', label: 'Hide Center Data' },
];

/**
 * Shared Doctors Directory + Edit & Permissions Manager for Super Admin and Center Admin.
 */
export default function DoctorsManagementView({
  clinicId = null,
  clinics = [],
  canChangeCenter = false,
  onAddDoctor,
  refreshTrigger = 0,
}) {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editingDoc, setEditingDoc] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const loadDoctors = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchDoctors(clinicId || undefined);
      setDoctors(list);
    } catch {
      setDoctors([]);
    } finally {
      setLoading(false);
    }
  }, [clinicId]);

  useEffect(() => {
    loadDoctors();
  }, [loadDoctors, refreshTrigger]);

  const openEditModal = (doc) => {
    setError('');
    setEditingDoc({
      id: doc.id,
      username: doc.username,
      doctor_code: doc.doctor_code,
      full_name: doc.full_name || '',
      email: doc.email || '',
      phone: doc.phone || '',
      department: doc.department || 'Child Development',
      specialization: doc.specialization || '',
      notes: doc.notes || '',
      clinic_id: doc.clinic?.id ? String(doc.clinic.id) : '',
      initial_clinic_id: doc.clinic?.id ? String(doc.clinic.id) : '',
      clinic_count: doc.clinic_count || 1,
      role: doc.role || 'doctor',
      is_active: doc.is_active !== false,
      password: '',
      permissions: {
        appointments: doc.permissions?.appointments !== false,
        consultations: doc.permissions?.consultations !== false,
        tele_consult: doc.permissions?.tele_consult !== false,
        billing: doc.permissions?.billing !== false,
        reports: doc.permissions?.reports !== false,
        patients_export: doc.permissions?.patients_export !== false,
        hide_data: Boolean(doc.permissions?.hide_data),
      },
    });
  };

  const handleSaveDoctor = async (e) => {
    e.preventDefault();
    if (!editingDoc) return;
    setSaving(true);
    setError('');
    try {
      const payload = {
        full_name: editingDoc.full_name.trim(),
        email: editingDoc.email.trim(),
        phone: editingDoc.phone.trim(),
        department: editingDoc.department.trim(),
        specialization: editingDoc.specialization.trim(),
        notes: editingDoc.notes.trim(),
        is_active: editingDoc.is_active,
        permissions: editingDoc.permissions,
      };
      if (
        canChangeCenter &&
        editingDoc.clinic_id &&
        editingDoc.clinic_id !== editingDoc.initial_clinic_id &&
        editingDoc.role !== 'super_admin' &&
        (editingDoc.clinic_count || 1) <= 1
      ) {
        payload.clinic_id = Number(editingDoc.clinic_id);
      }
      if (editingDoc.password.trim()) {
        payload.password = editingDoc.password.trim();
      }
      const updated = await updateDoctor(editingDoc.id, payload);
      setDoctors((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      setEditingDoc(null);
      setToast(`Updated ${updated.full_name} & permissions`);
      setTimeout(() => setToast(''), 3000);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update doctor.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = doctors.filter((d) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (d.full_name || '').toLowerCase().includes(q) ||
      (d.username || '').toLowerCase().includes(q) ||
      (d.doctor_code || '').toLowerCase().includes(q) ||
      (d.specialization || '').toLowerCase().includes(q) ||
      (d.department || '').toLowerCase().includes(q) ||
      (d.clinic?.name || '').toLowerCase().includes(q)
    );
  });

  return (
    <div style={{ display: 'grid', gap: '14px' }}>
      {/* Header Bar */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          padding: '14px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: '#ecfdf5',
              border: '1px solid #a7f3d0',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Stethoscope size={18} color="#059669" />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 800, color: '#0f172a' }}>
              Doctors Directory ({filtered.length})
            </h3>
            <div style={{ fontSize: '12px', color: '#64748b' }}>
              View all doctors, update profile details, and customize feature permissions.
            </div>
          </div>
        </div>

        <div className="mob-one-row" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div className="mob-search-flex" style={{ position: 'relative' }}>
            <Search
              size={14}
              color="#94a3b8"
              style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search doctor, code, speciality..."
              style={{
                height: '34px',
                padding: '0 10px 0 30px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '12.5px',
                width: '100%',
                minWidth: 0,
                boxSizing: 'border-box',
              }}
            />
          </div>
          <button
            type="button"
            onClick={loadDoctors}
            title="Refresh"
            className="mob-icon-btn"
            style={{
              height: '34px',
              padding: '0 11px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#334155',
              fontSize: '12px',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={14} />
            <span className="mob-hide-text">Refresh</span>
          </button>
          {onAddDoctor && (
            <button
              type="button"
              onClick={onAddDoctor}
              title="Add Doctor"
              className="mob-icon-btn"
              style={{
                height: '34px',
                padding: '0 13px',
                borderRadius: '8px',
                border: 'none',
                background: '#059669',
                color: '#ffffff',
                fontSize: '12.5px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
            >
              <UserPlus size={14} />
              <span className="mob-hide-text">Add Doctor</span>
            </button>
          )}
        </div>
      </div>

      <CenterNotificationModal
        message={toast}
        onClose={() => setToast('')}
        title="Permissions & Profile Updated"
      />

      {/* Doctors Grid */}
      {loading ? (
        <div style={{ padding: '28px', textAlign: 'center', color: '#64748b', fontSize: '13px', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          Loading doctors...
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ padding: '28px', textAlign: 'center', color: '#64748b', fontSize: '13px', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          No doctors found.
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 270px), 1fr))',
            gap: '12px',
            width: '100%',
            minWidth: 0,
            boxSizing: 'border-box',
          }}
        >
          {filtered.map((doc) => {
            const perms = doc.permissions || {};
            const activePerms = PERMISSION_ITEMS.filter((p) =>
              p.key === 'hide_data' ? Boolean(perms[p.key]) : perms[p.key] !== false
            );
            return (
              <div
                key={doc.id}
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: 'clamp(12px, 3vw, 16px)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '10px',
                  minWidth: 0,
                  maxWidth: '100%',
                  boxSizing: 'border-box',
                  overflow: 'hidden',
                }}
              >
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '6px', minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', minWidth: 0 }}>
                    <div style={{ minWidth: 0, flex: '1 1 0' }}>
                      <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a', wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
                        {doc.full_name}
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#64748b', wordBreak: 'break-word', overflowWrap: 'anywhere', marginTop: '2px' }}>
                        @{doc.username} • Code: <strong>{doc.doctor_code}</strong>
                      </div>
                    </div>
                    <span
                      style={{
                        padding: '2px 8px',
                        borderRadius: '999px',
                        fontSize: '10.5px',
                        fontWeight: 700,
                        background: doc.is_active ? '#dcfce7' : '#fee2e2',
                        color: doc.is_active ? '#166534' : '#991b1b',
                        flexShrink: 0,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {doc.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <div style={{ fontSize: '12px', color: '#334155', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '2px', minWidth: 0, wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
                    <div><strong>Department:</strong> {doc.department || 'Child Development'}</div>
                    <div><strong>Speciality:</strong> {doc.specialization || 'Pediatric Specialist'}</div>
                    <div>
                      <strong>Center:</strong>{' '}
                      {doc.clinic_count > 1
                        ? `All Centers (${doc.clinic_count})`
                        : doc.clinic?.name || 'Unassigned'}
                    </div>
                    {(doc.phone || doc.email) && (
                      <div style={{ color: '#64748b', fontSize: '11.5px', wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
                        {[doc.phone, doc.email].filter(Boolean).join(' • ')}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '2px', minWidth: 0 }}>
                    {activePerms.map((p) => (
                      <span
                        key={p.key}
                        style={{
                          padding: '2px 7px',
                          borderRadius: '999px',
                          background: '#eff6ff',
                          border: '1px solid #bfdbfe',
                          color: '#1d4ed8',
                          fontSize: '10.5px',
                          fontWeight: 600,
                          maxWidth: '100%',
                          boxSizing: 'border-box',
                        }}
                      >
                        {p.label.split(' ')[0]}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openEditModal(doc)}
                  style={{
                    width: '100%',
                    maxWidth: '100%',
                    minHeight: '34px',
                    padding: '6px 10px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    background: '#f8fafc',
                    color: '#1f2d52',
                    fontSize: '12px',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                    boxSizing: 'border-box',
                  }}
                >
                  <Edit3 size={13} style={{ flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    Edit Doctor &amp; Permissions
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Doctor & Permissions Modal */}
      {editingDoc && (
        <div
          onClick={() => setEditingDoc(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.56)',
            backdropFilter: 'blur(3px)',
            zIndex: 1350,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 'max(8px, env(safe-area-inset-top)) 10px max(8px, env(safe-area-inset-bottom)) 10px',
            boxSizing: 'border-box',
            overflow: 'hidden',
          }}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveDoctor}
            style={{
              width: '100%',
              minWidth: 0,
              maxWidth: '660px',
              maxHeight: '100%',
              background: '#ffffff',
              borderRadius: '14px',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.35)',
              display: 'flex',
              flexDirection: 'column',
              boxSizing: 'border-box',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                background: 'linear-gradient(135deg, #0f2544 0%, #164e63 100%)',
                color: '#ffffff',
                padding: '14px 18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexShrink: 0,
              }}
            >
              <div>
                <div style={{ fontSize: '15.5px', fontWeight: 800 }}>
                  Edit Doctor: {editingDoc.full_name}
                </div>
                <div style={{ fontSize: '11.5px', color: 'rgba(226, 232, 240, 0.85)' }}>
                  @{editingDoc.username} • {editingDoc.doctor_code}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingDoc(null)}
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '8px',
                  border: '1px solid rgba(255,255,255,0.25)',
                  background: 'rgba(255,255,255,0.12)',
                  color: '#ffffff',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={15} />
              </button>
            </div>

            <div style={{ padding: '16px 18px', overflowY: 'auto', display: 'grid', gap: '12px' }}>
              {error && (
                <div style={{ padding: '9px 12px', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', fontSize: '12.5px' }}>
                  {error}
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '10px' }}>
                <div>
                  <label style={lblStyle}>Full Name</label>
                  <input
                    value={editingDoc.full_name}
                    onChange={(e) => setEditingDoc({ ...editingDoc, full_name: e.target.value })}
                    required
                    style={inpStyle}
                  />
                </div>
                <div>
                  <label style={lblStyle}>Phone</label>
                  <input
                    value={editingDoc.phone}
                    onChange={(e) => setEditingDoc({ ...editingDoc, phone: e.target.value })}
                    style={inpStyle}
                  />
                </div>
                <div>
                  <label style={lblStyle}>Email</label>
                  <input
                    value={editingDoc.email}
                    onChange={(e) => setEditingDoc({ ...editingDoc, email: e.target.value })}
                    style={inpStyle}
                  />
                </div>
                <div>
                  <label style={lblStyle}>Department</label>
                  <input
                    value={editingDoc.department}
                    onChange={(e) => setEditingDoc({ ...editingDoc, department: e.target.value })}
                    style={inpStyle}
                  />
                </div>
                <div>
                  <label style={lblStyle}>Specialization</label>
                  <input
                    value={editingDoc.specialization}
                    onChange={(e) => setEditingDoc({ ...editingDoc, specialization: e.target.value })}
                    style={inpStyle}
                  />
                </div>
                <div>
                  <label style={lblStyle}>New Password (Optional)</label>
                  <input
                    type="password"
                    value={editingDoc.password}
                    onChange={(e) => setEditingDoc({ ...editingDoc, password: e.target.value })}
                    placeholder="Leave blank to keep current"
                    style={inpStyle}
                  />
                </div>
                {canChangeCenter && clinics.length > 0 && (
                  <div>
                    <label style={lblStyle}>Assigned Center</label>
                    <select
                      value={editingDoc.clinic_id}
                      onChange={(e) => setEditingDoc({ ...editingDoc, clinic_id: e.target.value })}
                      style={inpStyle}
                    >
                      {clinics.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.clinic_code} - {c.city || c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingTop: '18px' }}>
                  <input
                    id="doc-active-toggle"
                    type="checkbox"
                    checked={editingDoc.is_active}
                    onChange={(e) => setEditingDoc({ ...editingDoc, is_active: e.target.checked })}
                  />
                  <label htmlFor="doc-active-toggle" style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', cursor: 'pointer' }}>
                    Account Active
                  </label>
                </div>
              </div>

              <div>
                <label style={lblStyle}>Notes / Qualification</label>
                <input
                  value={editingDoc.notes}
                  onChange={(e) => setEditingDoc({ ...editingDoc, notes: e.target.value })}
                  style={inpStyle}
                />
              </div>

              {/* Permissions Toggles */}
              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                  <ShieldCheck size={16} color="#059669" />
                  <span style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
                    Doctor Feature Permissions
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '8px' }}>
                  {PERMISSION_ITEMS.map((item) => {
                    const checked = Boolean(editingDoc.permissions[item.key]);
                    return (
                      <label
                        key={item.key}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '8px 11px',
                          borderRadius: '8px',
                          border: checked ? '1.5px solid #86efac' : '1px solid #e2e8f0',
                          background: checked ? '#f0fdf4' : '#f8fafc',
                          cursor: 'pointer',
                          fontSize: '12.5px',
                          fontWeight: 600,
                          color: '#1e293b',
                        }}
                      >
                        <span>{item.label}</span>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setEditingDoc({
                              ...editingDoc,
                              permissions: {
                                ...editingDoc.permissions,
                                [item.key]: e.target.checked,
                              },
                            })
                          }
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div
              style={{
                padding: '12px 18px',
                borderTop: '1px solid #e2e8f0',
                background: '#f8fafc',
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '8px',
                flexShrink: 0,
              }}
            >
              <button
                type="button"
                onClick={() => setEditingDoc(null)}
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
                type="submit"
                disabled={saving}
                style={{
                  height: '34px',
                  padding: '0 16px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#059669',
                  color: '#ffffff',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: saving ? 'wait' : 'pointer',
                }}
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

const lblStyle = {
  display: 'block',
  fontSize: '11.5px',
  fontWeight: 700,
  color: '#475569',
  marginBottom: '4px',
};

const inpStyle = {
  width: '100%',
  boxSizing: 'border-box',
  height: '34px',
  padding: '0 10px',
  borderRadius: '8px',
  border: '1px solid #cbd5e1',
  fontSize: '12.5px',
  background: '#ffffff',
};
