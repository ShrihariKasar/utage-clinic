import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { fetchConsultations } from '../api/client';

function formatDashDate(isoDate) {
  if (!isoDate) return '--';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const day = String(d.getDate()).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${day}-${months[d.getMonth()]}-${d.getFullYear()}`;
}

function shiftDays(isoDate, delta) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d + delta);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function formatAgeUnit(age, ageUnit) {
  const u = (ageUnit || 'Years').toLowerCase();
  if (u.startsWith('month')) return `${age}M`;
  if (u.startsWith('day')) return `${age}D`;
  return `${age}Y`;
}

function shortGender(gender) {
  if (!gender) return 'U';
  return gender[0].toUpperCase();
}

export default function ConsultationsTableView({ clinicId, searchQuery, onOpenVisitPad }) {
  const todayIso = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  const defaultFromIso = useMemo(() => shiftDays(todayIso, -30), [todayIso]);

  const [draftFrom, setDraftFrom] = useState(defaultFromIso);
  const [draftTo, setDraftTo] = useState(todayIso);
  const [appliedRange, setAppliedRange] = useState({ from: defaultFromIso, to: todayIso });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [payload, setPayload] = useState({
    total: 0,
    page: 1,
    page_size: 50,
    start_index: 0,
    end_index: 0,
    results: [],
  });

  const loadConsultations = useCallback(async () => {
    if (!clinicId) return;
    setLoading(true);
    try {
      const res = await fetchConsultations({
        clinicId,
        fromDate: appliedRange.from,
        toDate: appliedRange.to,
        search: searchQuery,
        page,
        pageSize: 50,
      });
      setPayload(res);
    } finally {
      setLoading(false);
    }
  }, [clinicId, appliedRange.from, appliedRange.to, searchQuery, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadConsultations();
    }, searchQuery ? 200 : 0);
    return () => clearTimeout(timer);
  }, [loadConsultations, searchQuery]);

  const handleGo = () => {
    setPage(1);
    setAppliedRange({ from: draftFrom, to: draftTo });
  };

  const canPrev = page > 1;
  const canNext = payload.end_index < payload.total;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24 }}
      style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%' }}
    >
      {/* Top Date Range Filter Bar: From : [ 12-Nov-2026 ]  To : [ 12-Dec-2026 ]  [ Go ] */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #dce3ec',
          borderRadius: '6px',
          padding: '10px 18px',
          display: 'flex',
          alignItems: 'center',
          gap: '14px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '13px', color: '#334155', fontWeight: 500 }}>From :</span>
          <div
            onClick={(e) => {
              const inp = e.currentTarget.querySelector('input[type="date"]');
              inp?.focus();
              inp?.showPicker?.();
            }}
            style={{ ...dateBoxStyle, cursor: 'pointer' }}
          >
            <Calendar size={14} color="#64748b" />
            <span>{formatDashDate(draftFrom)}</span>
            <input
              type="date"
              value={draftFrom}
              onChange={(e) => e.target.value && setDraftFrom(e.target.value)}
              aria-label="From Date"
              style={hiddenDateInputStyle}
            />
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '13px', color: '#334155', fontWeight: 500 }}>To :</span>
          <div
            onClick={(e) => {
              const inp = e.currentTarget.querySelector('input[type="date"]');
              inp?.focus();
              inp?.showPicker?.();
            }}
            style={{ ...dateBoxStyle, cursor: 'pointer' }}
          >
            <Calendar size={14} color="#64748b" />
            <span>{formatDashDate(draftTo)}</span>
            <input
              type="date"
              value={draftTo}
              onChange={(e) => e.target.value && setDraftTo(e.target.value)}
              aria-label="To Date"
              style={hiddenDateInputStyle}
            />
          </div>
        </div>

        <motion.button
          type="button"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          onClick={handleGo}
          style={{
            height: '36px',
            padding: '0 18px',
            borderRadius: '6px',
            border: 'none',
            background: '#0066ff',
            color: '#ffffff',
            fontSize: '13px',
            fontWeight: 600,
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(0, 102, 255, 0.24)',
          }}
        >
          Go
        </motion.button>
      </div>

      {/* Consultations Table Card */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #dce3ec',
          borderRadius: '6px',
          overflow: 'hidden',
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
        }}
      >
        {/* Card Header: Consultations + Pagination */}
        <div
          style={{
            padding: '12px 18px',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ fontSize: '15px', fontWeight: 600, color: '#1e293b' }}>Consultations</div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12.5px', color: '#475569' }}>
            <span>
              {payload.start_index} - {payload.end_index} of {payload.total}
            </span>
            <div style={{ display: 'inline-flex', gap: '4px' }}>
              <button
                type="button"
                disabled={!canPrev}
                onClick={() => canPrev && setPage((p) => p - 1)}
                style={{
                  ...pageBtnStyle,
                  opacity: canPrev ? 1 : 0.45,
                  cursor: canPrev ? 'pointer' : 'default',
                }}
                aria-label="Previous Page"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                disabled={!canNext}
                onClick={() => canNext && setPage((p) => p + 1)}
                style={{
                  ...pageBtnStyle,
                  opacity: canNext ? 1 : 0.45,
                  cursor: canNext ? 'pointer' : 'default',
                }}
                aria-label="Next Page"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* Table (Desktop) */}
        <div className="rx-table-desktop" style={{ width: '100%', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '720px', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #e2e8f0', background: '#ffffff' }}>
                {['ID', 'Patient name', 'Phone', 'Last visit', 'View'].map((heading) => (
                  <th
                    key={heading}
                    style={{
                      padding: '12px 18px',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      color: '#3b5bdb',
                    }}
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                [1, 2, 3, 4, 5].map((sk) => (
                  <tr key={sk} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td colSpan={5} style={{ padding: '14px 18px' }}>
                      <motion.div
                        animate={{ opacity: [0.45, 0.85, 0.45] }}
                        transition={{ duration: 1.2, repeat: Infinity }}
                        style={{ height: '20px', borderRadius: '6px', background: '#f1f5f9' }}
                      />
                    </td>
                  </tr>
                ))
              ) : payload.results.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    style={{ padding: '36px 18px', textAlign: 'center', color: '#64748b', fontSize: '13.5px' }}
                  >
                    No consultations found in this date range.
                  </td>
                </tr>
              ) : (
                payload.results.map((row, idx) => (
                  <motion.tr
                    key={row.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.18, delay: Math.min(idx * 0.02, 0.3) }}
                    style={{ borderBottom: '1px solid #eef2f7', background: '#ffffff' }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = '#f8fafc';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = '#ffffff';
                    }}
                  >
                    <td style={{ padding: '12px 18px', fontSize: '12.5px', color: '#64748b' }}>
                      {row.patient_code}
                    </td>

                    <td style={{ padding: '12px 18px', fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>
                      {row.full_name}({formatAgeUnit(row.age, row.age_unit)}, {shortGender(row.gender)})
                    </td>

                    <td style={{ padding: '12px 18px', fontSize: '12.5px', color: '#475569' }}>
                      {row.phone}
                    </td>

                    <td style={{ padding: '12px 18px', fontSize: '12.5px', color: '#64748b' }}>
                      {formatDashDate(row.last_visit)}
                    </td>

                    <td style={{ padding: '12px 18px' }}>
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() =>
                          onOpenVisitPad({
                            id: row.appointment_id,
                            patient: row.id,
                            patient_name: row.full_name,
                            patient_code: row.patient_code,
                            patient_age: row.age,
                            patient_gender: row.gender,
                            patient_phone: row.phone,
                          })
                        }
                        disabled={!row.appointment_id}
                        style={{
                          padding: '6px 14px',
                          borderRadius: '6px',
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          color: '#334155',
                          fontSize: '12px',
                          fontWeight: 500,
                          cursor: row.appointment_id ? 'pointer' : 'not-allowed',
                        }}
                      >
                        Visit Pad
                      </motion.button>
                    </td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Cards (Mobile) */}
        <div className="rx-cards-mobile" style={{ display: 'none', padding: '10px' }}>
          {loading ? (
            <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
              Loading consultations...
            </div>
          ) : payload.results.length === 0 ? (
            <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
              No consultations found for this date range.
            </div>
          ) : (
            payload.results.map((row) => (
              <div
                key={row.id}
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '12px',
                  display: 'grid',
                  gap: '6px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div>
                    <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>
                      {row.full_name} ({formatAgeUnit(row.age, row.age_unit)}, {shortGender(row.gender)})
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                      {row.patient_code} • {row.phone}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenVisitPad({
                        id: row.appointment_id,
                        patient: row.id,
                        patient_name: row.full_name,
                        patient_code: row.patient_code,
                        patient_age: row.age,
                        patient_gender: row.gender,
                        patient_phone: row.phone,
                      })
                    }
                    disabled={!row.appointment_id}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      color: '#1e293b',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: row.appointment_id ? 'pointer' : 'not-allowed',
                      flexShrink: 0,
                    }}
                  >
                    Visit Pad
                  </button>
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                  Last visit: {formatDashDate(row.last_visit)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </motion.div>
  );
}

const dateBoxStyle = {
  position: 'relative',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '8px',
  height: '36px',
  padding: '0 14px',
  borderRadius: '6px',
  border: '1px solid #cbd5e1',
  background: '#ffffff',
  fontSize: '13px',
  color: '#334155',
};

const hiddenDateInputStyle = {
  position: 'absolute',
  inset: 0,
  opacity: 0,
  cursor: 'pointer',
};

const pageBtnStyle = {
  width: '28px',
  height: '28px',
  borderRadius: '6px',
  border: '1px solid #cbd5e1',
  background: '#ffffff',
  color: '#334155',
  display: 'grid',
  placeItems: 'center',
};
