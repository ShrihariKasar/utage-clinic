import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, Search } from 'lucide-react';

function formatDashDate(isoDate) {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const day = String(d.getDate()).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${day}-${months[d.getMonth()]}-${d.getFullYear()}`;
}

function formatTimeShort(timeStr) {
  if (!timeStr) return '';
  const [hStr, mStr] = timeStr.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${mStr} ${suffix}`;
}

function shortGender(gender) {
  if (!gender) return 'U';
  return gender[0].toUpperCase();
}

const STATUS_STYLES = {
  booked: { color: '#2563eb', bg: '#eff6ff' },
  arrived: { color: '#7c3aed', bg: '#f5f3ff' },
  on_going: { color: '#0284c7', bg: '#e0f2fe' },
  reviewed: { color: '#059669', bg: '#ecfdf5' },
  cancelled: { color: '#dc2626', bg: '#fef2f2' },
  rescheduled: { color: '#d97706', bg: '#fffbeb' },
  pending: { color: '#2563eb', bg: '#eff6ff' },
  in_progress: { color: '#0284c7', bg: '#e0f2fe' },
  complete: { color: '#059669', bg: '#ecfdf5' },
};

const STATUS_OPTIONS = [
  { value: 'arrived', label: 'ARRIVED' },
  { value: 'booked', label: 'BOOKED' },
  { value: 'complete', label: 'COMPLETED' },
  { value: 'cancelled', label: 'CANCELLED' },
  { value: 'rescheduled', label: 'RESCHEDULED' },
];

export default function AppointmentsTableView({
  appointments,
  doctors = [],
  counts,
  selectedDate,
  todayIso,
  searchQuery,
  statusFilter,
  loading,
  onSearchChange,
  onStatusFilterChange,
  onDateApply,
  onRefresh,
  onOpenDetails,
  onOpenVisitPad,
  onStatusChange,
  onDoctorAssign,
  showAssignedDoctor = false,
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
      style={{
        background: '#ffffff',
        borderRadius: '10px',
        border: '1px solid #dce3ec',
        boxShadow: '0 4px 16px rgba(15, 23, 42, 0.05)',
        overflow: 'hidden',
      }}
    >
      {/* Top Appointments Toolbar (matching uploaded screenshot) */}
      <div
        style={{
          padding: '12px 16px',
          background: '#f8fafc',
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        {/* Left: Search Appointments, Pending, Completed, Details */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', width: '235px' }}>
            <Search
              size={15}
              color="#94a3b8"
              style={{
                position: 'absolute',
                left: '11px',
                top: '50%',
                transform: 'translateY(-50%)',
                pointerEvents: 'none',
              }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search Appointments"
              style={{
                width: '100%',
                height: '36px',
                padding: '0 12px 0 34px',
                borderRadius: '6px',
                border: '1.5px solid #cbd5e1',
                background: '#ffffff',
                fontSize: '13.5px',
                color: '#1e293b',
                outline: 'none',
              }}
              onFocus={(e) => {
                e.target.style.borderColor = '#60a5fa';
                e.target.style.boxShadow = '0 0 0 3px rgba(96, 165, 250, 0.18)';
              }}
              onBlur={(e) => {
                e.target.style.borderColor = '#cbd5e1';
                e.target.style.boxShadow = 'none';
              }}
            />
          </div>

          {/* Pending Counter Pill */}
          <button
            type="button"
            onClick={() => onStatusFilterChange(statusFilter === 'pending' ? '' : 'pending')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              height: '36px',
              padding: 0,
              borderRadius: '6px',
              border: `1px solid ${statusFilter === 'pending' ? '#60a5fa' : '#dce3ec'}`,
              background: '#ffffff',
              overflow: 'hidden',
              cursor: 'pointer',
              fontSize: '13px',
            }}
          >
            <span style={{ padding: '0 10px', color: '#475569' }}>Pending:</span>
            <span
              style={{
                height: '100%',
                padding: '0 11px',
                display: 'grid',
                placeItems: 'center',
                background: '#f1f5f9',
                color: '#0f172a',
                fontWeight: 700,
              }}
            >
              {counts.pending}
            </span>
          </button>

          {/* Completed Counter Pill */}
          <button
            type="button"
            onClick={() => onStatusFilterChange(statusFilter === 'complete' ? '' : 'complete')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              height: '36px',
              padding: 0,
              borderRadius: '6px',
              border: `1px solid ${statusFilter === 'complete' ? '#60a5fa' : '#dce3ec'}`,
              background: '#ffffff',
              overflow: 'hidden',
              cursor: 'pointer',
              fontSize: '13px',
            }}
          >
            <span style={{ padding: '0 10px', color: '#475569' }}>Completed:</span>
            <span
              style={{
                height: '100%',
                padding: '0 11px',
                display: 'grid',
                placeItems: 'center',
                background: '#f1f5f9',
                color: '#0f172a',
                fontWeight: 700,
              }}
            >
              {counts.complete}
            </span>
          </button>

          {/* Details Button */}
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            onClick={onOpenDetails}
            style={outlineBlueBtnStyle}
          >
            Details
          </motion.button>
        </div>

        {/* Right: Date Picker, Set, Today, Refresh */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div
            onClick={(e) => {
              const inp = e.currentTarget.querySelector('input[type="date"]');
              inp?.focus();
              inp?.showPicker?.();
            }}
            style={{
              position: 'relative',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              height: '36px',
              padding: '0 12px',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              fontSize: '13px',
              fontWeight: 500,
              color: '#334155',
              cursor: 'pointer',
            }}
          >
            <Calendar size={14} color="#64748b" />
            <span>{formatDashDate(selectedDate)}</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) {
                  onDateApply(e.target.value);
                }
              }}
              aria-label="Appointment Date"
              style={{
                position: 'absolute',
                inset: 0,
                opacity: 0,
                cursor: 'pointer',
              }}
            />
          </div>

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onDateApply(todayIso)}
            style={outlineBlueBtnStyle}
          >
            Today
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            onClick={onRefresh}
            style={outlineBlueBtnStyle}
          >
            Refresh
          </motion.button>
        </div>
      </div>

      {/* Appointments Table (Desktop) */}
      <div className="rx-table-desktop" style={{ width: '100%', overflowX: 'auto' }}>
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            minWidth: '940px',
            textAlign: 'left',
          }}
        >
          <thead>
            <tr
              style={{
                borderBottom: '1px solid #e2e8f0',
                background: '#ffffff',
              }}
            >
              {[
                'ID',
                'Token',
                'Patient name',
                'Visit',
                'Recent visit',
                '#Visits',
                'Time',
                'Wait',
                'Status',
                ...(showAssignedDoctor ? ['Assigned Doctor'] : []),
                'Purpose',
              ].map((heading) => (
                <th
                  key={heading}
                  style={{
                    padding: '13px 14px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    color: '#3b5bdb',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {loading ? (
              [1, 2, 3, 4].map((sk) => (
                <tr key={sk} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td colSpan={showAssignedDoctor ? 11 : 10} style={{ padding: '14px' }}>
                    <motion.div
                      animate={{ opacity: [0.45, 0.85, 0.45] }}
                      transition={{ duration: 1.2, repeat: Infinity }}
                      style={{ height: '24px', borderRadius: '6px', background: '#f1f5f9' }}
                    />
                  </td>
                </tr>
              ))
            ) : appointments.length === 0 ? (
              <tr>
                <td
                  colSpan={showAssignedDoctor ? 11 : 10}
                  style={{
                    padding: '38px 16px',
                    textAlign: 'center',
                    color: '#64748b',
                    fontSize: '13.5px',
                  }}
                >
                  No appointments found for {formatDashDate(selectedDate)}.
                </td>
              </tr>
            ) : (
              <AnimatePresence initial={false}>
                {appointments.map((appt, index) => {
                  const statusStyle = STATUS_STYLES[appt.status] || STATUS_STYLES.booked;
                  const normalizedStatus =
                    appt.status === 'reviewed' || appt.status === 'complete'
                      ? 'complete'
                      : appt.status === 'in_progress' || appt.status === 'on_going' || appt.status === 'pending'
                      ? 'booked'
                      : appt.status;
                  return (
                    <motion.tr
                      key={appt.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2, delay: index * 0.03 }}
                      style={{
                        borderBottom: '1px solid #eef2f7',
                        background: '#ffffff',
                        transition: 'background-color 0.15s',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = '#f8fafc';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = '#ffffff';
                      }}
                    >
                      {/* ID */}
                      <td style={{ padding: '14px', fontSize: '13px', color: '#64748b' }}>
                        {appt.patient_code}
                      </td>

                      {/* Token Ticket Badge */}
                      <td style={{ padding: '14px' }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            minWidth: '42px',
                            height: '26px',
                            padding: '0 10px',
                            borderRadius: '5px',
                            background: '#eef5ff',
                            border: '1px dashed #93c5fd',
                            color: '#2563eb',
                            fontSize: '12.5px',
                            fontWeight: 600,
                          }}
                        >
                          {appt.token_number}
                        </span>
                      </td>

                      {/* Patient name */}
                      <td
                        style={{
                          padding: '14px',
                          fontSize: '13.5px',
                          fontWeight: 700,
                          color: '#1e293b',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {appt.patient_name}({appt.patient_age}Y, {shortGender(appt.patient_gender)})
                      </td>

                      {/* Visit Pad button */}
                      <td style={{ padding: '14px' }}>
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.03 }}
                          whileTap={{ scale: 0.97 }}
                          onClick={() => onOpenVisitPad(appt)}
                          style={{
                            padding: '6px 14px',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            background: '#ffffff',
                            color: '#334155',
                            fontSize: '12.5px',
                            fontWeight: 500,
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          Visit Pad
                        </motion.button>
                      </td>

                      {/* Recent visit */}
                      <td style={{ padding: '14px', fontSize: '13px', color: '#64748b', whiteSpace: 'nowrap' }}>
                        {appt.recent_visit || '--'}
                      </td>

                      {/* #Visits */}
                      <td style={{ padding: '14px', fontSize: '13px', color: '#334155' }}>
                        {appt.visits_count ?? 0}
                      </td>

                      {/* Time */}
                      <td style={{ padding: '14px', fontSize: '13px', color: '#334155', whiteSpace: 'nowrap' }}>
                        {formatTimeShort(appt.scheduled_time)}
                      </td>

                      {/* Wait */}
                      <td style={{ padding: '14px', fontSize: '13px', color: '#64748b', whiteSpace: 'nowrap' }}>
                        {appt.wait_display || '--'}
                      </td>

                      {/* Status Dropdown */}
                      <td style={{ padding: '14px' }}>
                        <select
                          value={normalizedStatus}
                          onChange={(e) => onStatusChange(appt.id, e.target.value)}
                          aria-label={`Status for ${appt.patient_name}`}
                          style={{
                            border: '1px solid transparent',
                            background: statusStyle.bg,
                            color: statusStyle.color,
                            fontWeight: 700,
                            fontSize: '12px',
                            textTransform: 'uppercase',
                            cursor: 'pointer',
                            outline: 'none',
                            padding: '5px 8px',
                            borderRadius: '6px',
                          }}
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Assigned Doctor */}
                      {showAssignedDoctor && (
                        <td style={{ padding: '14px' }}>
                          <select
                            value={appt.doctor || ''}
                            onChange={(e) => onDoctorAssign && onDoctorAssign(appt.id, Number(e.target.value))}
                            aria-label={`Assign doctor for ${appt.patient_name}`}
                            style={{
                              height: '30px',
                              padding: '0 8px',
                              borderRadius: '6px',
                              border: '1px solid #cbd5e1',
                              background: '#f8fafc',
                              color: '#1e293b',
                              fontSize: '12px',
                              fontWeight: 600,
                              maxWidth: '175px',
                              cursor: 'pointer',
                            }}
                          >
                            {!doctors.some((d) => d.id === appt.doctor) && appt.doctor && (
                              <option value={appt.doctor}>
                                {appt.doctor_name || `Doctor #${appt.doctor}`}
                              </option>
                            )}
                            {doctors.map((doc) => (
                              <option key={doc.id} value={doc.id}>
                                {doc.full_name} ({doc.doctor_code})
                              </option>
                            ))}
                          </select>
                        </td>
                      )}

                      {/* Purpose */}
                      <td
                        style={{
                          padding: '14px',
                          fontSize: '13px',
                          color: '#475569',
                          maxWidth: '200px',
                          lineHeight: 1.35,
                        }}
                      >
                        {appt.purpose_display || appt.chief_complaint}
                      </td>
                    </motion.tr>
                  );
                })}
              </AnimatePresence>
            )}
          </tbody>
        </table>
      </div>

      {/* Appointments Cards (Mobile) */}
      <div className="rx-cards-mobile" style={{ display: 'none', padding: '10px' }}>
        {loading ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
            Loading appointments...
          </div>
        ) : appointments.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
            No appointments found for this filter.
          </div>
        ) : (
          appointments.map((appt) => {
            const statusStyle = STATUS_STYLES[appt.status] || STATUS_STYLES.booked;
            const normalizedStatus =
              appt.status === 'reviewed' || appt.status === 'complete'
                ? 'complete'
                : appt.status === 'in_progress' || appt.status === 'on_going' || appt.status === 'pending'
                ? 'booked'
                : appt.status;
            const ageText = formatAgeUnit(appt.patient_age, appt.patient_age_unit);
            const genderText = shortGender(appt.patient_gender);
            const tokenBoxColor =
              normalizedStatus === 'arrived'
                ? '#0284c7'
                : normalizedStatus === 'on_going'
                ? '#16a34a'
                : '#2563eb';
            return (
              <div
                key={appt.id}
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '12px',
                  display: 'grid',
                  gap: '8px',
                  boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <span
                      style={{
                        minWidth: '28px',
                        height: '28px',
                        borderRadius: '6px',
                        border: `1.5px solid ${tokenBoxColor}`,
                        color: tokenBoxColor,
                        display: 'inline-grid',
                        placeItems: 'center',
                        fontSize: '12.5px',
                        fontWeight: 700,
                        flexShrink: 0,
                      }}
                    >
                      {appt.token_number}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <button
                        type="button"
                        onClick={() => onOpenPatientAccount && onOpenPatientAccount(appt.patient)}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          fontSize: '13.5px',
                          fontWeight: 700,
                          color: '#0f172a',
                          cursor: 'pointer',
                          textAlign: 'left',
                          wordBreak: 'break-word',
                        }}
                      >
                        {appt.patient_name} ({ageText}, {genderText})
                      </button>
                      <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                        {appt.patient_code} • {formatTimeShort(appt.scheduled_time)}
                      </div>
                    </div>
                  </div>
                  <select
                    value={normalizedStatus}
                    onChange={(e) => onStatusChange(appt.id, e.target.value)}
                    aria-label={`Status for ${appt.patient_name}`}
                    style={{
                      height: '28px',
                      padding: '0 6px',
                      borderRadius: '6px',
                      border: 'none',
                      background: statusStyle.bg,
                      color: statusStyle.color,
                      fontSize: '11.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {(appt.purpose_display || appt.chief_complaint) && (
                  <div style={{ fontSize: '12px', color: '#475569' }}>
                    {appt.purpose_display || appt.chief_complaint}
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', paddingTop: '4px', borderTop: '1px solid #f1f5f9' }}>
                  <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                    Visits: {appt.visits_count ?? 0}{appt.recent_visit ? ` • ${appt.recent_visit}` : ''}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {onOpenSession && (
                      <button
                        type="button"
                        onClick={() => onOpenSession(appt)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '6px',
                          border: '1px solid #c7d2fe',
                          background: '#eef2ff',
                          color: '#3730a3',
                          fontSize: '11.5px',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Session
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenVisitPad(appt)}
                      style={{
                        padding: '5px 12px',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        background: '#ffffff',
                        color: '#1e293b',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Visit Pad
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </motion.div>
  );
}

const outlineBlueBtnStyle = {
  height: '36px',
  padding: '0 14px',
  borderRadius: '6px',
  border: '1px solid #93c5fd',
  background: '#eff6ff',
  color: '#2563eb',
  fontSize: '13px',
  fontWeight: 500,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
};
