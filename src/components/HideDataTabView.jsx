import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Eye,
  EyeOff,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  createHiddenRange,
  deleteHiddenRange,
  fetchHiddenRanges,
  toggleHiddenRange,
} from '../api/client';
import { CenterNotificationModal, DeleteConfirmModal } from './CenterActionModal';

function formatDashDate(isoDate) {
  if (!isoDate) return '--';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const day = String(d.getDate()).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${day}-${months[d.getMonth()]}-${d.getFullYear()}`;
}

export default function HideDataTabView({ clinic, onRulesChanged }) {
  const todayIso = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  const [fromDate, setFromDate] = useState(todayIso);
  const [toDate, setToDate] = useState(todayIso);
  const [reason, setReason] = useState('');
  const [ranges, setRanges] = useState([]);
  const [activeCount, setActiveCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [rangePreview, setRangePreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const fromDateRef = useRef(null);
  const toDateRef = useRef(null);
  const [toast, setToast] = useState('');
  const [pendingDeleteRule, setPendingDeleteRule] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const loadRanges = useCallback(async () => {
    if (!clinic?.id) return;
    setLoading(true);
    setLoadingPreview(true);
    try {
      const validRange = fromDate && toDate && fromDate <= toDate;
      const res = await fetchHiddenRanges(
        clinic.id,
        validRange ? fromDate : null,
        validRange ? toDate : null
      );
      setRanges(res.ranges || []);
      setActiveCount(res.active_count || 0);
      setRangePreview(res.range_preview || null);
    } finally {
      setLoading(false);
      setLoadingPreview(false);
    }
  }, [clinic?.id, fromDate, toDate]);

  useEffect(() => {
    loadRanges();
  }, [loadRanges]);

  const handleHideSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!fromDate || !toDate) {
      setError('Please select both From Date and To Date.');
      return;
    }
    if (fromDate > toDate) {
      setError('From Date cannot be later than To Date.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await createHiddenRange(clinic.id, {
        from_date: fromDate,
        to_date: toDate,
        reason: reason.trim() || 'Center Data Hidden',
      });
      setRanges(res.ranges || []);
      setActiveCount(res.active_count || 0);
      setReason('');
      showToast(`Data hidden for ${formatDashDate(fromDate)} to ${formatDashDate(toDate)}.`);
      onRulesChanged?.(res.active_count || 0);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to save hidden date range.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (rng) => {
    const res = await toggleHiddenRange(clinic.id, rng.id, !rng.is_active);
    setRanges(res.ranges || []);
    setActiveCount(res.active_count || 0);
    showToast(
      rng.is_active
        ? `Restored visibility for ${formatDashDate(rng.from_date)} to ${formatDashDate(rng.to_date)}.`
        : `Hidden data for ${formatDashDate(rng.from_date)} to ${formatDashDate(rng.to_date)}.`
    );
    onRulesChanged?.(res.active_count || 0);
  };

  const handleDelete = (rng) => {
    setPendingDeleteRule(rng);
  };

  const confirmDeleteRule = async () => {
    if (!pendingDeleteRule) return;
    try {
      const res = await deleteHiddenRange(clinic.id, pendingDeleteRule.id);
      setRanges(res.ranges || []);
      setActiveCount(res.active_count || 0);
      showToast('Hidden date rule removed.');
      onRulesChanged?.(res.active_count || 0);
    } catch {
      showToast('Failed to remove hidden date rule.');
    } finally {
      setPendingDeleteRule(null);
    }
  };

  return (
    <div style={{ width: '100%', padding: '18px 20px 36px', display: 'grid', gap: '18px' }}>
      {/* Top Info Banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        style={{
          background: 'linear-gradient(120deg, #1f2d52 0%, #312e81 100%)',
          borderRadius: '12px',
          padding: '18px 22px',
          color: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '14px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              background: 'rgba(248, 113, 113, 0.2)',
              border: '1px solid rgba(248, 113, 113, 0.45)',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}
          >
            <EyeOff size={22} color="#fca5a5" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700 }}>
                Hide Center Data (From Date → To Date)
              </h2>
              <span
                style={{
                  padding: '2px 9px',
                  borderRadius: '999px',
                  background: activeCount > 0 ? '#ef4444' : '#059669',
                  color: '#ffffff',
                  fontSize: '11px',
                  fontWeight: 700,
                }}
              >
                {activeCount} Active {activeCount === 1 ? 'Rule' : 'Rules'}
              </span>
            </div>
            <div style={{ fontSize: '12.5px', color: 'rgba(226, 232, 240, 0.85)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Building2 size={13} color="#34d399" />
              <span>
                <strong>{clinic?.name}</strong> ({clinic?.clinic_code}) | Records within active hidden dates are hidden across Dashboard, Appointments, Consults, Charts, and Reports.
              </span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Hide Data Form Card */}
      <motion.form
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        onSubmit={handleHideSubmit}
        style={{
          background: '#ffffff',
          border: '1px solid #dce3ec',
          borderRadius: '10px',
          padding: '18px 20px',
          display: 'grid',
          gap: '14px',
          boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)',
        }}
      >
        <div style={{ fontSize: '14px', fontWeight: 700, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '7px' }}>
          <ShieldAlert size={16} color="#dc2626" />
          Select Date Range to Hide for This Center
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))',
            gap: '14px',
            alignItems: 'end',
          }}
        >
          <div>
            <label style={labelStyle}>From Date *</label>
            <div
              onClick={() => {
                fromDateRef.current?.focus();
                fromDateRef.current?.showPicker?.();
              }}
              style={{ ...dateBoxStyle, cursor: 'pointer' }}
            >
              <Calendar size={14} color="#64748b" />
              <span>{formatDashDate(fromDate)}</span>
              <input
                ref={fromDateRef}
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                aria-label="Hide From Date"
                style={hiddenInputStyle}
              />
            </div>
          </div>

          <div>
            <label style={labelStyle}>To Date *</label>
            <div
              onClick={() => {
                toDateRef.current?.focus();
                toDateRef.current?.showPicker?.();
              }}
              style={{ ...dateBoxStyle, cursor: 'pointer' }}
            >
              <Calendar size={14} color="#64748b" />
              <span>{formatDashDate(toDate)}</span>
              <input
                ref={toDateRef}
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                aria-label="Hide To Date"
                style={hiddenInputStyle}
              />
            </div>
          </div>

          <div>
            <label style={labelStyle}>Reason / Note (Optional)</label>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Holiday, Audit, Center Closed"
              style={{
                width: '100%',
                height: '38px',
                padding: '0 12px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '13px',
                outline: 'none',
              }}
            />
          </div>

          <div>
            <motion.button
              type="submit"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              disabled={submitting}
              style={{
                width: '100%',
                height: '38px',
                padding: '0 16px',
                borderRadius: '6px',
                border: 'none',
                background: 'linear-gradient(135deg, #dc2626, #ef4444)',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: 600,
                cursor: submitting ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '7px',
                boxShadow: '0 4px 12px rgba(220, 38, 38, 0.25)',
              }}
            >
              <EyeOff size={15} />
              {submitting ? 'Hiding...' : 'Hide Center Data'}
            </motion.button>
          </div>
        </div>

        {error && (
          <div
            style={{
              padding: '9px 12px',
              borderRadius: '8px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#b91c1c',
              fontSize: '12.5px',
              fontWeight: 500,
            }}
          >
            {error}
          </div>
        )}

        {/* Live Data Preview for Selected Date Range */}
        {fromDate && toDate && fromDate <= toDate && (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: '10px',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              display: 'grid',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#1e293b' }}>
                Fetched Records ({formatDashDate(fromDate)} → {formatDashDate(toDate)})
              </span>
              {loadingPreview ? (
                <span style={{ fontSize: '12px', color: '#64748b' }}>Fetching records...</span>
              ) : rangePreview ? (
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', fontSize: '12px', fontWeight: 700 }}>
                  <span style={{ padding: '3px 9px', borderRadius: '999px', background: '#dbeafe', color: '#1d4ed8' }}>
                    {rangePreview.appointments} Appointments
                  </span>
                  <span style={{ padding: '3px 9px', borderRadius: '999px', background: '#dcfce7', color: '#166534' }}>
                    {rangePreview.bills} Bills
                  </span>
                  <span style={{ padding: '3px 9px', borderRadius: '999px', background: '#fef3c7', color: '#92400e' }}>
                    {rangePreview.visits} Visits
                  </span>
                </div>
              ) : null}
            </div>

            {rangePreview?.sample_appointments?.length > 0 && (
              <div style={{ width: '100%', overflowX: 'auto', maxHeight: '260px', overflowY: 'auto', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#ffffff' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12.5px' }}>
                  <thead>
                    <tr style={{ background: '#f1f5f9', borderBottom: '1px solid #e2e8f0', position: 'sticky', top: 0 }}>
                      <th style={{ ...thStyle, padding: '8px 12px' }}>ID</th>
                      <th style={{ ...thStyle, padding: '8px 12px' }}>Patient Name</th>
                      <th style={{ ...thStyle, padding: '8px 12px' }}>Date</th>
                      <th style={{ ...thStyle, padding: '8px 12px' }}>Time</th>
                      <th style={{ ...thStyle, padding: '8px 12px' }}>Category</th>
                      <th style={{ ...thStyle, padding: '8px 12px' }}>Purpose</th>
                      <th style={{ ...thStyle, padding: '8px 12px' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rangePreview.sample_appointments.map((a) => (
                      <tr key={a.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '8px 12px', color: '#64748b', fontWeight: 600 }}>{a.patient_code}</td>
                        <td style={{ padding: '8px 12px', color: '#0f172a', fontWeight: 600 }}>
                          {a.patient_name}
                          {a.patient_phone && <span style={{ fontSize: '11px', color: '#64748b', marginLeft: '6px' }}>({a.patient_phone})</span>}
                        </td>
                        <td style={{ padding: '8px 12px', color: '#334155', whiteSpace: 'nowrap' }}>{formatDashDate(a.scheduled_date)}</td>
                        <td style={{ padding: '8px 12px', color: '#334155' }}>{a.scheduled_time || '--'}</td>
                        <td style={{ padding: '8px 12px', color: '#1d4ed8', fontWeight: 600 }}>{a.category}</td>
                        <td style={{ padding: '8px 12px', color: '#475569' }}>{a.purpose || '--'}</td>
                        <td style={{ padding: '8px 12px' }}>
                          <span style={{ padding: '2px 8px', borderRadius: '999px', background: '#e0f2fe', color: '#0369a1', fontSize: '11px', fontWeight: 700 }}>
                            {a.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </motion.form>

      {/* Saved Hidden Date Ranges Table */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #dce3ec',
          borderRadius: '10px',
          overflow: 'hidden',
          boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)',
        }}
      >
        <div
          style={{
            padding: '13px 18px',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ fontSize: '14.5px', fontWeight: 700, color: '#1e293b' }}>
            Hidden Date Rules for {clinic?.name}
          </span>
          <span style={{ fontSize: '12px', color: '#64748b' }}>
            {ranges.length} total rules
          </span>
        </div>

        <div style={{ width: '100%', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '720px', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                {['From Date', 'To Date', 'Reason', 'Records in Range', 'Status', 'Actions'].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: '11px 16px',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      color: '#3b5bdb',
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
                    Loading rules...
                  </td>
                </tr>
              ) : ranges.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: '32px 16px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                    No hidden date ranges configured for this center. All dates are currently visible.
                  </td>
                </tr>
              ) : (
                ranges.map((rng) => (
                  <tr key={rng.id} style={{ borderBottom: '1px solid #eef2f7' }}>
                    <td style={tdStyle}>{formatDashDate(rng.from_date)}</td>
                    <td style={tdStyle}>{formatDashDate(rng.to_date)}</td>
                    <td style={{ ...tdStyle, fontWeight: 600, color: '#1e293b' }}>
                      {rng.reason || '--'}
                    </td>
                    <td style={{ ...tdStyle, fontSize: '12px', color: '#64748b' }}>
                      {rng.affected?.appointments ?? 0} appts • {rng.affected?.bills ?? 0} bills •{' '}
                      {rng.affected?.visits ?? 0} visits
                    </td>
                    <td style={tdStyle}>
                      <span
                        style={{
                          padding: '3px 9px',
                          borderRadius: '999px',
                          background: rng.is_active ? '#fef2f2' : '#dcfce7',
                          color: rng.is_active ? '#dc2626' : '#15803d',
                          fontSize: '11px',
                          fontWeight: 700,
                        }}
                      >
                        {rng.is_active ? 'HIDDEN' : 'VISIBLE'}
                      </span>
                    </td>
                    <td style={tdStyle}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => handleToggle(rng)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '5px 11px',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            background: '#ffffff',
                            color: rng.is_active ? '#059669' : '#dc2626',
                            fontSize: '12px',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          {rng.is_active ? <Eye size={13} /> : <EyeOff size={13} />}
                          {rng.is_active ? 'Unhide' : 'Hide'}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(rng)}
                          style={{
                            padding: '5px 8px',
                            borderRadius: '6px',
                            border: '1px solid #fecaca',
                            background: '#fef2f2',
                            color: '#dc2626',
                            cursor: 'pointer',
                            display: 'grid',
                            placeItems: 'center',
                          }}
                          title="Delete Rule"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CenterNotificationModal
        message={toast}
        onClose={() => setToast('')}
      />
      <DeleteConfirmModal
        isOpen={Boolean(pendingDeleteRule)}
        title="Delete Hidden Date Rule"
        message={
          pendingDeleteRule
            ? `Do you really want to delete the hidden rule for ${formatDashDate(pendingDeleteRule.from_date)} to ${formatDashDate(pendingDeleteRule.to_date)}?`
            : 'Do you really want to delete this rule?'
        }
        onCancel={() => setPendingDeleteRule(null)}
        onConfirm={confirmDeleteRule}
      />
    </div>
  );
}

const labelStyle = {
  display: 'block',
  fontSize: '12px',
  fontWeight: 600,
  color: '#475569',
  marginBottom: '5px',
};

const dateBoxStyle = {
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  height: '38px',
  padding: '0 12px',
  borderRadius: '6px',
  border: '1px solid #cbd5e1',
  background: '#ffffff',
  fontSize: '13px',
  color: '#1e293b',
};

const hiddenInputStyle = {
  position: 'absolute',
  inset: 0,
  opacity: 0,
  cursor: 'pointer',
};

const thStyle = {
  padding: '8px 12px',
  fontSize: '11.5px',
  fontWeight: 700,
  color: '#3b5bdb',
  whiteSpace: 'nowrap',
};

const tdStyle = {
  padding: '12px 16px',
  fontSize: '13px',
  color: '#334155',
};
