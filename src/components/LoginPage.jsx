import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  Bell,
  Calendar,
  Eye,
  EyeOff,
  Lock,
  Stethoscope,
  User,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import logoImg from '../logo.png';
import { loginDoctor } from '../api/client';
import LegalComplianceModal from './LegalComplianceModal';

export default function LoginPage({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [legalTab, setLegalTab] = useState(null);
  const [showLogoHint, setShowLogoHint] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setShowLogoHint(true), 5000);
    return () => clearTimeout(timer);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password.trim()) {
      setError('Please enter your doctor username/email and password.');
      setShakeKey((k) => k + 1);
      return;
    }

    setLoading(true);
    try {
      const data = await loginDoctor({ username, password });
      onLoginSuccess(data);
    } catch (err) {
      const msg =
        err.response?.data?.non_field_errors?.[0] ||
        err.response?.data?.detail ||
        'Unable to sign in. Please verify your credentials.';
      setError(msg);
      setShakeKey((k) => k + 1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-shell">
      {/* Animated ambient orbs */}
      <motion.div
        animate={{
          scale: [1, 1.18, 1],
          x: [0, 30, 0],
          y: [0, -25, 0],
        }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
        style={{
          position: 'absolute',
          top: '-120px',
          left: '-100px',
          width: '420px',
          height: '420px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(0,184,148,0.28) 0%, transparent 70%)',
          pointerEvents: 'none',
        }}
      />
      <motion.div
        animate={{
          scale: [1, 1.15, 1],
          x: [0, -35, 0],
          y: [0, 30, 0],
        }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
        style={{
          position: 'absolute',
          bottom: '-140px',
          right: '-80px',
          width: '480px',
          height: '480px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(246,201,69,0.18) 0%, transparent 70%)',
          pointerEvents: 'none',
        }}
      />

      {/* Top-Left Brand Logo */}
      <motion.a
        href="/"
        title="Back to Kindlecare home"
        initial={{ opacity: 0, x: -16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.45 }}
        style={{
          position: 'absolute',
          top: '22px',
          left: '26px',
          zIndex: 2,
          display: 'inline-flex',
          alignItems: 'center',
          cursor: 'pointer',
          textDecoration: 'none',
        }}
      >
        <img
          src={logoImg}
          alt="Kindlecare - Ignite the potential within."
          style={{ height: '42px', width: 'auto', display: 'block', objectFit: 'contain' }}
        />
      </motion.a>

      {/* 5-Second Pop Hint to Return to Landing Page */}
      <AnimatePresence>
        {showLogoHint && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.94 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            style={{
              position: 'absolute',
              top: '68px',
              left: '26px',
              zIndex: 5,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 9px',
              borderRadius: '8px',
              background: 'rgba(15, 29, 54, 0.95)',
              border: '1px solid rgba(45, 212, 191, 0.45)',
              boxShadow: '0 8px 20px rgba(2, 6, 23, 0.45)',
              color: '#f8fafc',
              fontSize: '10.5px',
              fontWeight: 600,
            }}
          >
            <span
              style={{
                position: 'absolute',
                top: '-4px',
                left: '14px',
                width: '7px',
                height: '7px',
                background: 'rgba(15, 29, 54, 0.95)',
                borderTop: '1px solid rgba(45, 212, 191, 0.45)',
                borderLeft: '1px solid rgba(45, 212, 191, 0.45)',
                transform: 'rotate(45deg)',
              }}
            />
            <a
              href="/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                color: '#2dd4bf',
                textDecoration: 'none',
              }}
            >
              <ArrowLeft size={11} />
              Back to landing page
            </a>
            <button
              type="button"
              onClick={() => setShowLogoHint(false)}
              aria-label="Close"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                padding: '1px',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              <X size={11} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 5-Second Pop Hint to Return to Landing Page */}
      <AnimatePresence>
        {showLogoHint && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.94 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            style={{
              position: 'absolute',
              top: '68px',
              left: '26px',
              zIndex: 5,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 9px',
              borderRadius: '8px',
              background: 'rgba(15, 29, 54, 0.95)',
              border: '1px solid rgba(45, 212, 191, 0.45)',
              boxShadow: '0 8px 20px rgba(2, 6, 23, 0.45)',
              color: '#f8fafc',
              fontSize: '10.5px',
              fontWeight: 600,
            }}
          >
            <span
              style={{
                position: 'absolute',
                top: '-4px',
                left: '14px',
                width: '7px',
                height: '7px',
                background: 'rgba(15, 29, 54, 0.95)',
                borderTop: '1px solid rgba(45, 212, 191, 0.45)',
                borderLeft: '1px solid rgba(45, 212, 191, 0.45)',
                transform: 'rotate(45deg)',
              }}
            />
            <a
              href="/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                color: '#2dd4bf',
                textDecoration: 'none',
              }}
            >
              <ArrowLeft size={11} />
              Back to landing page
            </a>
            <button
              type="button"
              onClick={() => setShowLogoHint(false)}
              aria-label="Close"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                padding: '1px',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              <X size={11} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Two-Column Login Layout */}
      <div className="login-grid" style={{ marginTop: '46px' }}>
        {/* Left Panel: One connected system. Clinic Overview Preview */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            color: '#f8fafc',
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <h2
              style={{
                margin: 0,
                fontSize: 'clamp(26px, 3vw, 36px)',
                fontWeight: 800,
                letterSpacing: '-0.03em',
                lineHeight: 1.12,
                color: '#ffffff',
              }}
            >
              One connected{' '}
              <span
                style={{
                  background: 'linear-gradient(90deg, #2dd4bf 0%, #38bdf8 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                system.
              </span>
            </h2>
            <p
              style={{
                margin: '8px auto 0',
                maxWidth: '470px',
                fontSize: '12.5px',
                lineHeight: 1.5,
                color: 'rgba(226, 232, 240, 0.8)',
              }}
            >
              Appointments, sessions, AI notes and reminders stay in one place, so everyone caring for your child works from the same plan.
            </p>
          </div>

          {/* Floating chips + Product Preview Window */}
          <div style={{ position: 'relative', padding: '12px 6px 18px' }}>
            {/* Top floating pills */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-around',
                gap: '8px',
                marginBottom: '-10px',
                position: 'relative',
                zIndex: 2,
              }}
            >
              {[
                { icon: Calendar, label: 'Appointments', delay: 0.08, rot: -16 },
                { icon: Video, label: 'Tele Consults', delay: 0.16, rot: 14 },
                { icon: Stethoscope, label: 'Visit Pad', delay: 0.24, rot: -12 },
              ].map(({ icon: Icon, label, delay, rot }, idx) => (
                <motion.div
                  key={label}
                  initial={{ opacity: 0, y: 34, scale: 0.65, rotate: rot }}
                  animate={{ opacity: 1, y: [0, idx % 2 === 0 ? -5 : 4, 0], scale: 1, rotate: 0 }}
                  transition={{
                    opacity: { duration: 0.45, delay },
                    scale: { duration: 0.55, delay, ease: [0.34, 1.56, 0.64, 1] },
                    rotate: { duration: 0.55, delay, ease: [0.34, 1.56, 0.64, 1] },
                    y: { duration: 3.2 + idx * 0.4, repeat: Infinity, ease: 'easeInOut', delay: delay + 0.5 },
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 11px',
                    borderRadius: '10px',
                    background: 'rgba(15, 29, 54, 0.9)',
                    border: '1px solid rgba(148, 163, 184, 0.22)',
                    boxShadow: '0 10px 24px rgba(2, 6, 23, 0.4)',
                    fontSize: '11px',
                    fontWeight: 600,
                    color: '#e2e8f0',
                  }}
                >
                  <Icon size={12} color="#2dd4bf" />
                  {label}
                </motion.div>
              ))}
            </div>

            {/* Main Mockup Card */}
            <motion.div
              initial={{ opacity: 0, y: 22, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
              style={{
                background: 'linear-gradient(160deg, rgba(16, 33, 62, 0.96) 0%, rgba(11, 24, 46, 0.98) 100%)',
                borderRadius: '18px',
                border: '1px solid rgba(148, 163, 184, 0.22)',
                boxShadow: '0 26px 56px rgba(2, 6, 23, 0.55)',
                overflow: 'hidden',
              }}
            >
              {/* Window Top Bar */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 14px',
                  borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
                  fontSize: '11px',
                  color: '#94a3b8',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#f87171' }} />
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#fbbf24' }} />
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#34d399' }} />
                </div>
                <span>Kindlecare / Product preview</span>
                <motion.span
                  animate={{ opacity: [1, 0.45, 1] }}
                  transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                  style={{
                    padding: '2px 8px',
                    borderRadius: '999px',
                    background: 'rgba(16, 185, 129, 0.15)',
                    color: '#34d399',
                    fontSize: '10px',
                    fontWeight: 700,
                  }}
                >
                  • Sample data
                </motion.span>
              </div>

              {/* Mockup Body */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '126px minmax(0, 1fr)',
                  minHeight: '268px',
                }}
              >
                {/* Mini Sidebar */}
                <div
                  style={{
                    padding: '14px 10px',
                    borderRight: '1px solid rgba(148, 163, 184, 0.14)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  <div style={{ fontSize: '13px', fontWeight: 800, color: '#ffffff', marginBottom: '6px', paddingLeft: '6px' }}>
                    Kindlecare
                  </div>
                  <div style={{ fontSize: '9px', fontWeight: 700, letterSpacing: '0.08em', color: '#64748b', paddingLeft: '6px' }}>
                    WORKSPACE
                  </div>
                  {[
                    { label: 'Overview', active: true },
                    { label: 'Appointments', active: false },
                    { label: 'Consults', active: false },
                    { label: 'Tele Consults', active: false },
                  ].map((item) => (
                    <div
                      key={item.label}
                      style={{
                        padding: '6px 8px',
                        borderRadius: '8px',
                        fontSize: '11px',
                        fontWeight: item.active ? 700 : 500,
                        color: item.active ? '#ffffff' : '#94a3b8',
                        background: item.active ? 'rgba(13, 148, 136, 0.25)' : 'transparent',
                        border: item.active ? '1px solid rgba(45, 212, 191, 0.35)' : '1px solid transparent',
                      }}
                    >
                      {item.label}
                    </div>
                  ))}
                </div>

                {/* Mini Main Content */}
                <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <div>
                      <div style={{ fontSize: '15px', fontWeight: 800, color: '#ffffff' }}>Clinic overview</div>
                      <div style={{ fontSize: '10.5px', color: '#94a3b8' }}>Center A · Today</div>
                    </div>
                    <div
                      style={{
                        padding: '5px 10px',
                        borderRadius: '8px',
                        background: '#059669',
                        color: '#ffffff',
                        fontSize: '10.5px',
                        fontWeight: 700,
                      }}
                    >
                      Explore a visit ↗
                    </div>
                  </div>

                  {/* 3 KPI Cards */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
                    {[
                      { label: 'Appointments', val: '24', color: '#34d399', icon: Calendar },
                      { label: 'Checked in', val: '12', color: '#60a5fa', icon: User },
                      { label: 'Reminders', val: '08', color: '#c084fc', icon: Bell },
                    ].map(({ label, val, color, icon: Icon }) => (
                      <div
                        key={label}
                        style={{
                          padding: '9px 10px',
                          borderRadius: '10px',
                          background: 'rgba(15, 23, 42, 0.55)',
                          border: '1px solid rgba(148, 163, 184, 0.14)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '10px', color: '#94a3b8' }}>
                          <Icon size={11} color={color} />
                          {label}
                        </div>
                        <div style={{ fontSize: '18px', fontWeight: 800, color: '#ffffff', marginTop: '4px' }}>
                          {val}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Today's Appointments Table */}
                  <div
                    style={{
                      borderRadius: '10px',
                      background: 'rgba(15, 23, 42, 0.55)',
                      border: '1px solid rgba(148, 163, 184, 0.14)',
                      padding: '9px 10px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontWeight: 700, color: '#e2e8f0', marginBottom: '6px' }}>
                      <span>Today's appointments</span>
                      <span style={{ color: '#2dd4bf', fontSize: '10px' }}>Queue →</span>
                    </div>
                    {[
                      { token: '#07', time: '10:00 AM', purpose: 'Assessment', status: 'Reviewed', bg: 'rgba(16,185,129,0.2)', fg: '#34d399' },
                      { token: '#08', time: '10:30 AM', purpose: 'Follow-up', status: 'Arrived', bg: 'rgba(56,189,248,0.2)', fg: '#7dd3fc', active: true },
                      { token: '#09', time: '11:00 AM', purpose: 'Consultation', status: 'Booked', bg: 'rgba(251,191,36,0.2)', fg: '#fcd34d' },
                    ].map((row, rIdx) => (
                      <motion.div
                        key={row.token}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.35, delay: 0.25 + rIdx * 0.1 }}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '38px 64px 1fr auto',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '5px 6px',
                          borderRadius: '6px',
                          background: row.active ? 'rgba(13, 148, 136, 0.18)' : 'transparent',
                          fontSize: '10.5px',
                          color: '#cbd5e1',
                        }}
                      >
                        <strong style={{ color: '#ffffff' }}>{row.token}</strong>
                        <span>{row.time}</span>
                        <span>{row.purpose}</span>
                        <span
                          style={{
                            padding: '2px 7px',
                            borderRadius: '999px',
                            background: row.bg,
                            color: row.fg,
                            fontSize: '9.5px',
                            fontWeight: 700,
                          }}
                        >
                          {row.status}
                        </span>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Bottom floating badges */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                marginTop: '-12px',
                padding: '0 8px',
                position: 'relative',
                zIndex: 2,
              }}
            >
              <motion.div
                initial={{ opacity: 0, y: -24, scale: 0.7 }}
                animate={{ opacity: 1, y: [0, -5, 0], scale: 1 }}
                transition={{
                  opacity: { duration: 0.45, delay: 0.3 },
                  scale: { duration: 0.5, delay: 0.3, ease: [0.34, 1.56, 0.64, 1] },
                  y: { duration: 3.6, repeat: Infinity, ease: 'easeInOut', delay: 0.8 },
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 12px',
                  borderRadius: '12px',
                  background: 'rgba(15, 29, 54, 0.94)',
                  border: '1px solid rgba(45, 212, 191, 0.35)',
                  boxShadow: '0 12px 28px rgba(2, 6, 23, 0.45)',
                }}
              >
                <Calendar size={14} color="#2dd4bf" />
                <div>
                  <div style={{ fontSize: '9.5px', color: '#94a3b8' }}>10:30 AM</div>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#ffffff' }}>Patient checked in</div>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: -24, scale: 0.7 }}
                animate={{ opacity: 1, y: [0, 5, 0], scale: 1 }}
                transition={{
                  opacity: { duration: 0.45, delay: 0.38 },
                  scale: { duration: 0.5, delay: 0.38, ease: [0.34, 1.56, 0.64, 1] },
                  y: { duration: 4.1, repeat: Infinity, ease: 'easeInOut', delay: 0.9 },
                }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  padding: '8px 12px',
                  borderRadius: '12px',
                  background: 'rgba(15, 29, 54, 0.94)',
                  border: '1px solid rgba(56, 189, 248, 0.35)',
                  boxShadow: '0 12px 28px rgba(2, 6, 23, 0.45)',
                }}
              >
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                  <AudioLines size={14} color="#38bdf8" />
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#ffffff' }}>AI Voice Scribe</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '2px', height: '14px' }}>
                  {[22, 48, 82, 40, 96, 60, 32, 88, 52, 26, 74, 92, 45, 30, 68, 38].map((h, i) => (
                    <motion.span
                      key={i}
                      animate={{ scaleY: [0.35, 1, 0.45, 0.9, 0.35] }}
                      transition={{
                        duration: 1.4,
                        repeat: Infinity,
                        ease: 'easeInOut',
                        delay: i * 0.07,
                      }}
                      style={{
                        width: '2px',
                        height: `${h}%`,
                        borderRadius: '2px',
                        background: 'linear-gradient(180deg, #2dd4bf, #38bdf8)',
                        transformOrigin: 'center',
                      }}
                    />
                  ))}
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: -24, scale: 0.7 }}
                animate={{ opacity: 1, y: [0, -4, 0], scale: 1 }}
                transition={{
                  opacity: { duration: 0.45, delay: 0.45 },
                  scale: { duration: 0.5, delay: 0.45, ease: [0.34, 1.56, 0.64, 1] },
                  y: { duration: 3.4, repeat: Infinity, ease: 'easeInOut', delay: 1.0 },
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 11px',
                  borderRadius: '10px',
                  background: 'rgba(15, 29, 54, 0.92)',
                  border: '1px solid rgba(148, 163, 184, 0.22)',
                  boxShadow: '0 10px 24px rgba(2, 6, 23, 0.4)',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: '#e2e8f0',
                }}
              >
                <Wallet size={12} color="#2dd4bf" />
                Billing
              </motion.div>
            </div>
          </div>
        </motion.div>

        {/* Right Panel: Sign-in Card */}
        <div
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
        <motion.div
          key={shakeKey}
          initial={{ opacity: 0, y: 26, scale: 0.97 }}
          animate={
            shakeKey > 0
              ? {
                  opacity: 1,
                  y: 0,
                  scale: 1,
                  x: [0, -10, 10, -7, 7, 0],
                }
              : { opacity: 1, y: 0, scale: 1 }
          }
          transition={{ duration: shakeKey > 0 ? 0.42 : 0.5, ease: 'easeOut' }}
          style={{
            width: '100%',
            maxWidth: '560px',
            background: 'rgba(255, 255, 255, 0.98)',
            borderRadius: '22px',
            padding: '32px 34px',
            boxShadow: '0 28px 64px rgba(10, 18, 40, 0.42)',
            border: '1px solid rgba(255,255,255,0.8)',
          }}
        >
          <div style={{ marginBottom: '16px' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 10px',
                borderRadius: '999px',
                background: '#ecfdf5',
                color: '#047857',
                fontSize: '12px',
                fontWeight: 600,
                marginBottom: '12px',
              }}
            >
              Doctor Portal Sign In
            </div>
            <h2
              style={{
                margin: '0 0 6px',
                fontSize: '25px',
                fontWeight: 800,
                color: '#0f172a',
                letterSpacing: '-0.02em',
              }}
            >
              Welcome back, Doctor
            </h2>
            <p style={{ margin: 0, fontSize: '14px', color: '#64748b' }}>
              Sign in to select your clinic and open today&apos;s clinical dashboard.
            </p>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div>
              <label
                htmlFor="login-username"
                style={{
                  display: 'block',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: '#334155',
                  marginBottom: '7px',
                }}
              >
                Username or Email
              </label>
              <div style={{ position: 'relative' }}>
                <User
                  size={17}
                  color="#64748b"
                  style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  id="login-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your username or email"
                  autoComplete="username"
                  style={{
                    width: '100%',
                    padding: '12px 14px 12px 42px',
                    borderRadius: '11px',
                    border: '1.5px solid #dbe2ec',
                    fontSize: '14.5px',
                    outline: 'none',
                    transition: 'border-color 0.2s, box-shadow 0.2s',
                  }}
                  onFocus={(e) => {
                    e.target.style.borderColor = '#1f2f57';
                    e.target.style.boxShadow = '0 0 0 3px rgba(31,47,87,0.12)';
                  }}
                  onBlur={(e) => {
                    e.target.style.borderColor = '#dbe2ec';
                    e.target.style.boxShadow = 'none';
                  }}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                style={{
                  display: 'block',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: '#334155',
                  marginBottom: '7px',
                }}
              >
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <Lock
                  size={17}
                  color="#64748b"
                  style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  style={{
                    width: '100%',
                    padding: '12px 42px 12px 42px',
                    borderRadius: '11px',
                    border: '1.5px solid #dbe2ec',
                    fontSize: '14.5px',
                    outline: 'none',
                    transition: 'border-color 0.2s, box-shadow 0.2s',
                  }}
                  onFocus={(e) => {
                    e.target.style.borderColor = '#1f2f57';
                    e.target.style.boxShadow = '0 0 0 3px rgba(31,47,87,0.12)';
                  }}
                  onBlur={(e) => {
                    e.target.style.borderColor = '#dbe2ec';
                    e.target.style.boxShadow = 'none';
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label="Toggle password visibility"
                  style={{
                    position: 'absolute',
                    right: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#64748b',
                    padding: '4px',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  style={{
                    background: '#fef2f2',
                    border: '1px solid #fecaca',
                    color: '#b91c1c',
                    padding: '10px 13px',
                    borderRadius: '10px',
                    fontSize: '13px',
                    fontWeight: 500,
                  }}
                >
                  {error}
                </motion.div>
              )}
            </AnimatePresence>

            <motion.button
              type="submit"
              disabled={loading}
              whileHover={{ scale: loading ? 1 : 1.015 }}
              whileTap={{ scale: loading ? 1 : 0.985 }}
              style={{
                width: '100%',
                padding: '13px 18px',
                borderRadius: '12px',
                border: 'none',
                background: 'linear-gradient(135deg, #1f2f57 0%, #273c70 100%)',
                color: '#ffffff',
                fontSize: '15px',
                fontWeight: 600,
                cursor: loading ? 'wait' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: '0 10px 24px rgba(31, 47, 87, 0.25)',
                marginTop: '4px',
              }}
            >
              {loading ? (
                <>
                  <motion.span
                    animate={{ rotate: 360 }}
                    transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }}
                    style={{
                      width: '17px',
                      height: '17px',
                      border: '2.5px solid rgba(255,255,255,0.35)',
                      borderTopColor: '#fff',
                      borderRadius: '50%',
                      display: 'inline-block',
                    }}
                  />
                  Signing in...
                </>
              ) : (
                <>
                  Sign In to Select Clinic
                  <ArrowRight size={18} />
                </>
              )}
            </motion.button>
          </form>

          <div
            style={{
              marginTop: '18px',
              paddingTop: '14px',
              borderTop: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              flexWrap: 'nowrap',
              whiteSpace: 'nowrap',
              fontSize: '11.5px',
              color: '#64748b',
            }}
          >
            <button
              type="button"
              onClick={() => setLegalTab('privacy')}
              style={{ background: 'none', border: 'none', color: '#1e40af', fontWeight: 600, cursor: 'pointer', padding: 0, whiteSpace: 'nowrap' }}
            >
              Privacy Policy
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => setLegalTab('dpdp')}
              style={{ background: 'none', border: 'none', color: '#1e40af', fontWeight: 600, cursor: 'pointer', padding: 0, whiteSpace: 'nowrap' }}
            >
              DPDP Act 2023 &amp; Age Policy
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => setLegalTab('terms')}
              style={{ background: 'none', border: 'none', color: '#1e40af', fontWeight: 600, cursor: 'pointer', padding: 0, whiteSpace: 'nowrap' }}
            >
              Terms of Use
            </button>
          </div>
        </motion.div>
      </div>
      </div>

      <LegalComplianceModal
        isOpen={Boolean(legalTab)}
        initialTab={legalTab || 'privacy'}
        onClose={() => setLegalTab(null)}
      />
    </div>
  );
}
