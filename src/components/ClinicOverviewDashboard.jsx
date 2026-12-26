import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Banknote,
  BarChart3,
  BellRing,
  Building2,
  CalendarDays,
  Clock,
  IndianRupee,
  MapPin,
  Stethoscope,
  TrendingUp,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import { fetchClinicOverview } from '../api/client';

function formatInr(amount) {
  const num = Number(amount || 0);
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

function formatTime12h(timeStr) {
  if (!timeStr) return '';
  const [hStr, mStr] = timeStr.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${mStr} ${suffix}`;
}

function CenterRevenueLineChart({ series }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  if (!series || series.length === 0) {
    return (
      <div style={{ padding: '42px 16px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
        No monthly revenue data recorded for this center yet.
      </div>
    );
  }

  const width = 540;
  const height = 225;
  const padL = 52;
  const padR = 22;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const maxVal = Math.max(1000, ...series.map((d) => Math.max(d.billed || 0, d.paid || 0)));
  const stepX = series.length > 1 ? plotW / (series.length - 1) : plotW / 2;

  const getX = (i) => (series.length === 1 ? padL + plotW / 2 : padL + i * stepX);
  const getY = (val) => padT + plotH - (val / maxVal) * plotH;

  const billedPath = series.map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(d.billed)}`).join(' ');
  const paidPath = series.map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(d.paid)}`).join(' ');
  const areaPath = `${paidPath} L ${getX(series.length - 1)} ${padT + plotH} L ${getX(0)} ${padT + plotH} Z`;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>
          <TrendingUp size={17} color="#2563eb" />
          Center Revenue &amp; Collection Trend (Line Chart)
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '11.5px', color: '#475569' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '10px', height: '3px', background: '#2563eb', borderRadius: '2px' }} />
            Billed
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '10px', height: '3px', background: '#059669', borderRadius: '2px' }} />
            Collected
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', overflow: 'visible' }}>
        <defs>
          <linearGradient id="centerPaidArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#059669" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#059669" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = padT + plotH - ratio * plotH;
          const tickVal = Math.round(maxVal * ratio);
          return (
            <g key={ratio}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#e2e8f0" strokeDasharray="3 3" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#64748b">
                ₹{tickVal.toLocaleString('en-IN')}
              </text>
            </g>
          );
        })}

        <path d={areaPath} fill="url(#centerPaidArea)" />

        <motion.path
          d={billedPath}
          fill="none"
          stroke="#2563eb"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
        />

        <motion.path
          d={paidPath}
          fill="none"
          stroke="#059669"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.9, delay: 0.15, ease: 'easeOut' }}
        />

        {series.map((d, i) => {
          const cx = getX(i);
          const isHover = hoverIdx === i;
          return (
            <g
              key={d.label}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              style={{ cursor: 'pointer' }}
            >
              <line
                x1={cx}
                y1={padT}
                x2={cx}
                y2={padT + plotH}
                stroke={isHover ? '#cbd5e1' : 'transparent'}
                strokeDasharray="2 2"
              />
              <circle cx={cx} cy={getY(d.billed)} r={isHover ? 5.5 : 3.5} fill="#2563eb" stroke="#fff" strokeWidth="1.5" />
              <circle cx={cx} cy={getY(d.paid)} r={isHover ? 5.5 : 3.5} fill="#059669" stroke="#fff" strokeWidth="1.5" />
              <text
                x={cx}
                y={height - 10}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight={isHover ? 700 : 500}
                fill={isHover ? '#1e293b' : '#64748b'}
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>

      {hoverIdx !== null && series[hoverIdx] && (
        <div
          style={{
            marginTop: '8px',
            padding: '7px 12px',
            borderRadius: '6px',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            fontSize: '12px',
            display: 'flex',
            justifyContent: 'space-between',
            gap: '10px',
          }}
        >
          <strong>{series[hoverIdx].label}</strong>
          <span>Billed: {formatInr(series[hoverIdx].billed)}</span>
          <span style={{ color: '#059669', fontWeight: 600 }}>Collected: {formatInr(series[hoverIdx].paid)}</span>
          <span style={{ color: '#d97706', fontWeight: 600 }}>Due: {formatInr(series[hoverIdx].due)}</span>
        </div>
      )}
    </div>
  );
}

function CenterServiceBarChart({ series }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  if (!series || series.length === 0) {
    return (
      <div style={{ padding: '42px 16px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
        No service revenue breakdown available yet.
      </div>
    );
  }

  const maxVal = Math.max(1000, ...series.map((s) => Math.max(s.billed || 0, s.paid || 0)));

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>
          <BarChart3 size={17} color="#059669" />
          Therapy &amp; Service Revenue (Bar Chart)
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '11.5px', color: '#475569' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '9px', height: '9px', background: '#059669', borderRadius: '2px' }} />
            Paid
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '9px', height: '9px', background: '#f59e0b', borderRadius: '2px' }} />
            Due
          </span>
        </div>
      </div>

      <div
        style={{
          height: '220px',
          display: 'grid',
          gridTemplateColumns: `repeat(${series.length}, minmax(0, 1fr))`,
          gap: '10px',
          alignItems: 'end',
          padding: '16px 8px 8px',
          borderBottom: '1px solid #e2e8f0',
        }}
      >
        {series.map((item, idx) => {
          const paidPx = Math.max(6, Math.round((item.paid / maxVal) * 145));
          const duePx = item.due > 0 ? Math.max(6, Math.round((item.due / maxVal) * 145)) : 0;
          const isHover = hoverIdx === idx;
          return (
            <div
              key={item.service}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
            >
              <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#475569' }}>
                {formatInr(item.billed)}
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: '4px', height: '150px' }}>
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${paidPx}px` }}
                  transition={{ duration: 0.65, delay: idx * 0.06 }}
                  style={{
                    width: '17px',
                    borderRadius: '4px 4px 0 0',
                    background: isHover ? '#047857' : '#059669',
                  }}
                />
                {duePx > 0 && (
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${duePx}px` }}
                    transition={{ duration: 0.65, delay: idx * 0.06 + 0.1 }}
                    style={{
                      width: '17px',
                      borderRadius: '4px 4px 0 0',
                      background: isHover ? '#d97706' : '#f59e0b',
                    }}
                  />
                )}
              </div>
              <div
                style={{
                  fontSize: '10.5px',
                  color: '#475569',
                  textAlign: 'center',
                  maxWidth: '94px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
                title={item.service}
              >
                {item.service}
              </div>
            </div>
          );
        })}
      </div>

      {hoverIdx !== null && series[hoverIdx] && (
        <div
          style={{
            marginTop: '8px',
            padding: '7px 12px',
            borderRadius: '6px',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            fontSize: '12px',
            display: 'flex',
            justifyContent: 'space-between',
            gap: '10px',
          }}
        >
          <strong>{series[hoverIdx].service} ({series[hoverIdx].count} bills)</strong>
          <span style={{ color: '#059669', fontWeight: 600 }}>Paid: {formatInr(series[hoverIdx].paid)}</span>
          <span style={{ color: '#d97706', fontWeight: 600 }}>Due: {formatInr(series[hoverIdx].due)}</span>
        </div>
      )}
    </div>
  );
}

export default function ClinicOverviewDashboard({
  clinic,
  user,
  selectedDate,
  doctorCode,
  onNavigateTab,
  onSwitchClinic,
  onOpenNewPatient,
  onOpenVisitPad,
  onOpenPatientAccount,
}) {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    if (!clinic?.id) return;
    setLoading(true);
    try {
      const data = await fetchClinicOverview(clinic.id, selectedDate);
      setOverview(data);
    } finally {
      setLoading(false);
    }
  }, [clinic?.id, selectedDate]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (loading && !overview) {
    return (
      <div style={{ padding: '24px 20px', display: 'grid', gap: '16px' }}>
        <div style={{ height: '100px', borderRadius: '12px', background: '#e2e8f0' }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px' }}>
          {[1, 2, 3, 4].map((i) => (
            <div key={i} style={{ height: '104px', borderRadius: '12px', background: '#e2e8f0' }} />
          ))}
        </div>
      </div>
    );
  }

  const kpis = overview?.kpis || {};
  const charts = overview?.charts || {};
  const priorityQueue = overview?.priority_queue || [];
  const pendingAccounts = overview?.pending_accounts || [];
  const maxStatusCount = Math.max(1, ...(charts.status_breakdown || []).map((s) => s.count));
  const isDoctorOnly = user?.role === 'doctor' || user?.role === 'therapist';

  return (
    <div className="dash-overview-wrap" style={{ width: '100%', padding: '18px 20px 36px', display: 'grid', gap: '18px', minWidth: 0 }}>
      {/* TOP CENTER HEADER HERO */}
      <motion.div
        className="dash-hero-card"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        style={{
          background: 'linear-gradient(120deg, #1f2d52 0%, #263868 58%, #0f4c5c 100%)',
          borderRadius: '14px',
          padding: '20px 24px',
          color: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          flexWrap: 'wrap',
          boxShadow: '0 10px 28px rgba(31, 45, 82, 0.18)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', minWidth: 0, flex: '1 1 260px' }}>
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '14px',
              background: 'rgba(52, 211, 153, 0.18)',
              border: '1px solid rgba(52, 211, 153, 0.45)',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}
          >
            <Building2 size={24} color="#34d399" />
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            {(() => {
              const hour = new Date().getHours();
              const greeting =
                hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
              const rawName = user?.full_name || user?.username || 'Doctor';
              const displayName = rawName.startsWith('Dr.') ? rawName : `Dr. ${rawName}`;
              return (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '4px' }}>
                  <h1
                    className="dash-hero-title"
                    style={{
                      margin: 0,
                      fontSize: '21px',
                      fontWeight: 800,
                      letterSpacing: '-0.02em',
                      color: '#ffffff',
                      wordBreak: 'break-word',
                    }}
                  >
                    👋 {greeting}, {displayName}
                  </h1>
                  {user?.specialization ? (
                    <span
                      style={{
                        padding: '3px 10px',
                        borderRadius: '999px',
                        background: 'rgba(52, 211, 153, 0.16)',
                        border: '1px solid rgba(52, 211, 153, 0.38)',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        color: '#6ee7b7',
                      }}
                    >
                      {user.specialization}
                    </span>
                  ) : null}
                </div>
              );
            })()}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '13px', fontWeight: 700, color: 'rgba(241, 245, 249, 0.92)' }}>
                {clinic?.name}
              </span>
              <span
                style={{
                  padding: '2px 7px',
                  borderRadius: '999px',
                  background: '#f5c451',
                  color: '#1e293b',
                  fontSize: '10px',
                  fontWeight: 800,
                }}
              >
                {clinic?.clinic_code}
              </span>
            </div>
            <div
              style={{
                fontSize: '11.5px',
                color: 'rgba(226, 232, 240, 0.75)',
                marginTop: '3px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <MapPin size={12} color="#34d399" />
                {clinic?.address}
              </span>
              <span>• Doctor Code: <strong>{doctorCode}</strong></span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={onOpenNewPatient}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 14px',
              borderRadius: '8px',
              border: 'none',
              background: '#00b894',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <UserPlus size={15} />
            + New Patient
          </motion.button>

          <button
            type="button"
            onClick={() => onNavigateTab('appointment')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 14px',
              borderRadius: '8px',
              border: '1px solid rgba(255,255,255,0.25)',
              background: 'rgba(255,255,255,0.1)',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <CalendarDays size={15} />
            Appointments Queue
          </button>

          {onSwitchClinic && user?.role === 'super_admin' && (
            <button
              type="button"
              onClick={onSwitchClinic}
              style={{
                padding: '9px 14px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.25)',
                background: 'transparent',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Switch Center
            </button>
          )}
        </div>
      </motion.div>

      {/* KPI CARDS GRID */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
          gap: '14px',
        }}
      >
        {[
          {
            title: 'Registered Patients',
            value: kpis.registered_patients ?? 0,
            sub: `${kpis.total_visits_recorded ?? 0} total clinical visits`,
            icon: Users,
            accent: '#2563eb',
            bg: '#eff6ff',
          },
          {
            title: "Today's Appointments",
            value: kpis.today_total ?? 0,
            sub: `${kpis.today_pending ?? 0} pending • ${kpis.today_complete ?? 0} reviewed`,
            icon: CalendarDays,
            accent: '#7c3aed',
            bg: '#f5f3ff',
          },
          !isDoctorOnly && {
            title: 'Total Revenue Collected',
            value: formatInr(kpis.total_paid),
            sub: `Today Paid: ${formatInr(kpis.today_paid)}`,
            icon: Banknote,
            accent: '#059669',
            bg: '#ecfdf5',
          },
          !isDoctorOnly && {
            title: 'Pending Balance (Due)',
            value: formatInr(kpis.total_due),
            sub: `Out of ${formatInr(kpis.total_billed)} billed`,
            icon: IndianRupee,
            accent: '#d97706',
            bg: '#fffbeb',
          },
          {
            title: 'Active Reminders',
            value: kpis.active_reminders ?? 0,
            sub: isDoctorOnly ? 'Follow-up alerts' : 'Payment & follow-up alerts',
            icon: BellRing,
            accent: '#0284c7',
            bg: '#e0f2fe',
          },
        ]
          .filter(Boolean)
          .map((card, idx) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: idx * 0.05 }}
              whileHover={{ y: -3 }}
              style={{
                background: '#ffffff',
                border: '1px solid #dce3ec',
                borderRadius: '12px',
                padding: '16px 18px',
                boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: '12px',
              }}
            >
              <div>
                <div style={{ fontSize: '12px', fontWeight: 600, color: '#64748b' }}>{card.title}</div>
                <div style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a', marginTop: '6px' }}>
                  {card.value}
                </div>
                <div style={{ fontSize: '11.5px', color: card.accent, fontWeight: 600, marginTop: '4px' }}>
                  {card.sub}
                </div>
              </div>
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  background: card.bg,
                  display: 'grid',
                  placeItems: 'center',
                  color: card.accent,
                  flexShrink: 0,
                }}
              >
                <Icon size={19} />
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* MAIN CHARTS ROW: Line Chart + Bar Chart (Hidden for Doctors) */}
      {!isDoctorOnly && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
            gap: '18px',
          }}
        >
          <div style={panelCardStyle}>
            <CenterRevenueLineChart series={charts.line_series} />
          </div>

          <div style={panelCardStyle}>
            <CenterServiceBarChart series={charts.bar_series} />
          </div>
        </div>
      )}

      {/* SECOND ROW: Status & Mode Breakdown + Priority Queue + Pending Accounts */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
          gap: '18px',
        }}
      >
        {/* Today's Queue Status & Visit Modes */}
        <div style={panelCardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 700, color: '#1e293b', marginBottom: '14px' }}>
            <Activity size={17} color="#2563eb" />
            Today&apos;s Queue Status &amp; Modes
          </div>

          <div style={{ display: 'grid', gap: '10px', marginBottom: '18px' }}>
            {(charts.status_breakdown || []).map((st) => {
              const pct = Math.round((st.count / maxStatusCount) * 100);
              return (
                <div key={st.key}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '4px' }}>
                    <span style={{ fontWeight: 600, color: '#334155' }}>{st.label}</span>
                    <span style={{ fontWeight: 700, color: st.color }}>{st.count}</span>
                  </div>
                  <div style={{ height: '7px', borderRadius: '999px', background: '#f1f5f9', overflow: 'hidden' }}>
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.6 }}
                      style={{ height: '100%', borderRadius: '999px', background: st.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '12px', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
            {[
              { key: 'appointment', label: 'Appointments', icon: CalendarDays },
              { key: 'consult', label: 'Consultation', icon: Stethoscope },
              { key: 'tele_consult', label: 'Tele Consults', icon: Video },
            ].map((mode) => {
              const found = (charts.category_breakdown || []).find((c) => c.key === mode.key);
              const Icon = mode.icon;
              return (
                <button
                  key={mode.key}
                  type="button"
                  onClick={() => onNavigateTab(mode.key)}
                  style={{
                    padding: '9px 8px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    background: '#f8fafc',
                    cursor: 'pointer',
                    textAlign: 'center',
                  }}
                >
                  <Icon size={15} color="#1f2d52" style={{ marginBottom: '3px' }} />
                  <div style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                    {found?.count ?? 0}
                  </div>
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>{mode.label}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Today's Priority Queue */}
        <div style={panelCardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>
              Today&apos;s Priority Queue
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('appointment')}
              style={linkBtnStyle}
            >
              View All <ArrowRight size={13} />
            </button>
          </div>

          <div style={{ display: 'grid', gap: '9px' }}>
            {priorityQueue.length === 0 ? (
              <div style={{ fontSize: '13px', color: '#94a3b8', padding: '18px 0', textAlign: 'center' }}>
                No appointments scheduled for today.
              </div>
            ) : (
              priorityQueue.map((appt) => (
                <div
                  key={appt.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    background: '#f8fafc',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>
                      #{appt.token_number} • {appt.patient_name}
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                        <Clock size={11} />
                        {formatTime12h(appt.scheduled_time)}
                      </span>
                      <span>• {appt.purpose_display}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenVisitPad(appt)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      color: '#1f2d52',
                      fontSize: '11.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Visit Pad
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Pending Accounts & Reminders (Hidden for Doctors) */}
        {!isDoctorOnly && (
        <div style={panelCardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>
              Pending Balances &amp; Reminders
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('consult')}
              style={linkBtnStyle}
            >
              Consultation <ArrowRight size={13} />
            </button>
          </div>

          <div style={{ display: 'grid', gap: '9px' }}>
            {pendingAccounts.length === 0 ? (
              <div style={{ fontSize: '13px', color: '#94a3b8', padding: '18px 0', textAlign: 'center' }}>
                All patient accounts are settled.
              </div>
            ) : (
              pendingAccounts.map((acc) => (
                <div
                  key={acc.patient_id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #fde68a',
                    background: '#fffbeb',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>
                      {acc.patient_code} • {acc.full_name}
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#92400e', marginTop: '2px' }}>
                      {acc.reminder_title} • Due: <strong>{formatInr(acc.total_due)}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenPatientAccount(acc.patient_id)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '6px',
                      border: 'none',
                      background: '#243462',
                      color: '#ffffff',
                      fontSize: '11.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Account
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
        )}
      </div>
    </div>
  );
}

const panelCardStyle = {
  background: '#ffffff',
  border: '1px solid #dce3ec',
  borderRadius: '12px',
  padding: '18px',
  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)',
};

const linkBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
  background: 'transparent',
  border: 'none',
  color: '#2563eb',
  fontSize: '12.5px',
  fontWeight: 600,
  cursor: 'pointer',
};
