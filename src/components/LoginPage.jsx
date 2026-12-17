import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  User,
  Video,
} from 'lucide-react';
import { loginDoctor } from '../api/client';

export default function LoginPage({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);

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

  const fillDemoCredentials = () => {
    setUsername('dr.utage');
    setPassword('password123');
    setError('');
  };

  const quickLoginDoctor = async (docUser) => {
    setUsername(docUser);
    setPassword('password123');
    setError('');
    setLoading(true);
    try {
      const data = await loginDoctor({ username: docUser, password: 'password123' });
      onLoginSuccess(data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Unable to open Doctor Portal.');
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

      {/* Centered 2-column grid */}
      <div className="login-grid">
      {/* Left clinical brand showcase */}
      <div
        style={{
          padding: '12px 8px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          color: '#ffffff',
          position: 'relative',
          zIndex: 1,
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          style={{ display: 'flex', alignItems: 'center', gap: '12px' }}
        >
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '14px',
              background: 'linear-gradient(135deg, #00c896 0%, #0ea5e9 100%)',
              display: 'grid',
              placeItems: 'center',
              boxShadow: '0 10px 24px rgba(0, 200, 150, 0.35)',
            }}
          >
            <Stethoscope size={24} color="#fff" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '21px', fontWeight: 700, letterSpacing: '-0.02em' }}>
                UtageHealthCare
              </span>
              <span
                style={{
                  background: 'linear-gradient(135deg, #f6c945, #eab308)',
                  color: '#1e293b',
                  fontSize: '11px',
                  fontWeight: 800,
                  padding: '2px 8px',
                  borderRadius: '6px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                }}
              >
                Portal
              </span>
            </div>
            <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.68)' }}>
              Child Development &amp; Multidisciplinary Network
            </div>
          </div>
        </motion.div>

        <div style={{ margin: '44px 0' }}>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 14px',
              borderRadius: '999px',
              background: 'rgba(255,255,255,0.09)',
              border: '1px solid rgba(255,255,255,0.16)',
              fontSize: '12.5px',
              fontWeight: 500,
              color: '#a7f3d0',
              marginBottom: '20px',
            }}
          >
            <Sparkles size={14} />
            Multi-Clinic Practice Workspace
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.16 }}
            style={{
              fontSize: 'clamp(30px, 3.6vw, 44px)',
              lineHeight: 1.15,
              fontWeight: 800,
              margin: '0 0 16px',
              letterSpacing: '-0.03em',
            }}
          >
            Unified care across every{' '}
            <span
              style={{
                background: 'linear-gradient(90deg, #34d399, #f6c945)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Utage &amp; Umang
            </span>{' '}
            centre.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.22 }}
            style={{
              fontSize: '15.5px',
              lineHeight: 1.65,
              color: 'rgba(226, 232, 240, 0.82)',
              maxWidth: '490px',
              margin: '0 0 28px',
            }}
          >
            Sign in once to switch seamlessly between your Latur, Narayanaguda, Nanded, and
            Umang Research branches with real-time appointments, tele-consults, and patient
            analytics.
          </motion.p>

          {/* Animated ECG pulse waveform */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.35 }}
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: '16px',
              padding: '16px 20px',
              maxWidth: '470px',
              marginBottom: '26px',
              backdropFilter: 'blur(10px)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '8px',
                fontSize: '12px',
                color: '#cbd5e1',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Activity size={15} color="#34d399" />
                Live Clinical Sync
              </span>
              <span style={{ color: '#34d399', fontWeight: 600 }}>DRF API Connected</span>
            </div>
            <svg viewBox="0 0 360 54" style={{ width: '100%', height: '42px' }}>
              <motion.path
                d="M0 30 L55 30 L72 30 L82 14 L94 45 L108 6 L122 48 L134 30 L185 30 L205 30 L215 16 L227 42 L239 8 L252 46 L263 30 L360 30"
                fill="none"
                stroke="#34d399"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0, opacity: 0.4 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 0.6, ease: 'easeInOut' }}
              />
            </svg>
          </motion.div>

          {/* Feature pills */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px', maxWidth: '470px' }}
          >
            {[
              { icon: Video, label: 'HD Tele-Consult Rooms' },
              { icon: ShieldCheck, label: 'JWT Secured Records' },
              { icon: CheckCircle2, label: 'Instant Queue Tracking' },
            ].map((item) => (
              <div
                key={item.label}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  fontSize: '13px',
                  color: '#e2e8f0',
                }}
              >
                <item.icon size={16} color="#f6c945" />
                <span>{item.label}</span>
              </div>
            ))}
          </motion.div>
        </div>

        <div style={{ fontSize: '12.5px', color: 'rgba(255,255,255,0.5)' }}>
          © {new Date().getFullYear()} UtageHealthCare Clinical Suite
        </div>
      </div>

      {/* Right login card panel */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '8px 0',
          position: 'relative',
          zIndex: 1,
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
                  placeholder="e.g. dr.utage"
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

          {/* Quick demo credentials */}
          <div
            style={{
              marginTop: '14px',
              padding: '11px 13px',
              borderRadius: '12px',
              background: '#f8fafc',
              border: '1px dashed #cbd5e1',
              display: 'grid',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
              <div style={{ fontSize: '12.5px', color: '#475569' }}>
                <div style={{ fontWeight: 700, color: '#1e293b' }}>Super Admin Access</div>
                <div>
                  User: <code>dr.utage</code> • Pass: <code>password123</code>
                </div>
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={fillDemoCredentials}
                style={{
                  padding: '7px 12px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#1f2f57',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Auto-Fill Super Admin
              </motion.button>
            </div>

            <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '9px' }}>
              <div style={{ marginBottom: '6px' }}>
                <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#475569' }}>
                  Center Admin Portal Quick-Access (Pass: <code>password123</code>)
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'nowrap', gap: '4px' }}>
                {[
                  { label: 'Latur', user: 'admin.latur' },
                  { label: 'Hyderabad', user: 'admin.hyderabad' },
                  { label: 'Nanded', user: 'admin.nanded' },
                  { label: 'Umang Latur', user: 'admin.umang' },
                  { label: 'Pune', user: 'admin.pune' },
                ].map((c) => (
                  <button
                    key={c.user}
                    type="button"
                    onClick={() => quickLoginDoctor(c.user)}
                    style={{
                      padding: '5px 7px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      background: username === c.user ? '#1f2f57' : '#ffffff',
                      color: username === c.user ? '#ffffff' : '#334155',
                      fontSize: '11px',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                    }}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '9px' }}>
              <div style={{ marginBottom: '6px' }}>
                <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#475569' }}>
                  Doctor Portal Quick-Access (Pass: <code>password123</code>)
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'nowrap', gap: '6px' }}>
                {[
                  { label: 'Dr. Sneha', user: 'dr.sneha' },
                  { label: 'Dr. Aditya', user: 'dr.aditya' },
                  { label: 'Dr. Pranoti', user: 'dr.pranoti' },
                  { label: 'Dr. Aparna', user: 'dr.aparna' },
                  { label: 'Dr. Samiksha', user: 'dr.samiksha' },
                ].map((d) => (
                  <button
                    key={d.user}
                    type="button"
                    onClick={() => quickLoginDoctor(d.user)}
                    style={{
                      padding: '5px 7px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      background: username === d.user ? '#059669' : '#ffffff',
                      color: username === d.user ? '#ffffff' : '#334155',
                      fontSize: '11px',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                    }}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
      </div>
    </div>
  );
}
