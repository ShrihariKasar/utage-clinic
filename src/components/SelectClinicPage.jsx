import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Building2, LogOut, MapPin, Stethoscope } from 'lucide-react';
import { fetchClinics, selectClinic } from '../api/client';

export default function SelectClinicPage({ user, onClinicSelected, onLogout }) {
  const [clinics, setClinics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectingId, setSelectingId] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const list = await fetchClinics();
        if (active) setClinics(list);
      } catch (err) {
        if (active) {
          setError(err.response?.data?.detail || 'Failed to load clinics.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleSelect = async (clinic) => {
    setSelectingId(clinic.id);
    setError('');
    try {
      const res = await selectClinic(clinic.id);
      onClinicSelected(res.clinic);
    } catch (err) {
      setError(err.response?.data?.detail || 'Unable to select this clinic.');
      setSelectingId(null);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top teal accent bar matching screenshot 1 */}
      <div
        style={{
          height: '4px',
          width: '100%',
          background: 'linear-gradient(90deg, #00b894 0%, #0d9488 50%, #1f2f57 100%)',
        }}
      />

      {/* Subtle top bar with brand, doctor identity, and sign out */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        style={{
          maxWidth: '1160px',
          width: '100%',
          margin: '0 auto',
          padding: '18px 24px 0',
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
              background: 'linear-gradient(135deg, #1f2f57 0%, #00b894 100%)',
              display: 'grid',
              placeItems: 'center',
              color: '#fff',
            }}
          >
            <Stethoscope size={18} />
          </div>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>
              UtageHealthCare
            </div>
            <div style={{ fontSize: '12px', color: '#64748b' }}>
              {user?.full_name || 'Dr. Rajesh Utage'} • Code:{' '}
              <strong>{user?.doctor_code || 'HPL6338'}</strong>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={onLogout}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 13px',
              borderRadius: '8px',
              border: '1px solid #dce3ec',
              background: '#ffffff',
              color: '#1f2f57',
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            ← Back to Sign In
          </button>
          <button
            type="button"
            onClick={onLogout}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 13px',
              borderRadius: '8px',
              border: '1px solid #dce3ec',
              background: '#ffffff',
              color: '#475569',
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <LogOut size={14} />
            Logout
          </button>
        </div>
      </motion.div>

      {/* Main centered Select your Clinic container */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '28px 24px 56px',
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          style={{ textAlign: 'center', marginBottom: '28px' }}
        >
          <h1
            style={{
              fontSize: '26px',
              fontWeight: 700,
              color: '#1e293b',
              margin: '0 0 6px',
              letterSpacing: '-0.015em',
            }}
          >
            Select your Clinic
          </h1>
          <p style={{ margin: 0, fontSize: '13.5px', color: '#64748b' }}>
            Choose a branch to open appointments, consults, and tele-consult queues
          </p>
        </motion.div>

        {error && (
          <div
            style={{
              maxWidth: '1160px',
              width: '100%',
              marginBottom: '16px',
              padding: '12px 16px',
              borderRadius: '8px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#b91c1c',
              fontSize: '13.5px',
            }}
          >
            {error}
          </div>
        )}

        {loading ? (
          <div className="clinic-grid">
            {[1, 2, 3, 4, 5, 6].map((skeleton) => (
              <motion.div
                key={skeleton}
                animate={{ opacity: [0.45, 0.85, 0.45] }}
                transition={{ duration: 1.4, repeat: Infinity }}
                style={{
                  height: '180px',
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0',
                  background: '#f1f5f9',
                }}
              />
            ))}
          </div>
        ) : (
          <div className="clinic-grid">
            {clinics.map((clinic, index) => {
              const isHovered = hoveredId === clinic.id;
              const isSelecting = selectingId === clinic.id;

              return (
                <motion.button
                  key={clinic.id}
                  type="button"
                  disabled={Boolean(selectingId)}
                  onClick={() => handleSelect(clinic)}
                  onMouseEnter={() => setHoveredId(clinic.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  initial={{ opacity: 0, y: 20, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{
                    duration: 0.42,
                    delay: index * 0.07,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  whileHover={{ y: -4 }}
                  whileTap={{ scale: 0.99 }}
                  style={{
                    width: '100%',
                    height: '100%',
                    background: '#ffffff',
                    border: `1.5px solid ${isHovered || isSelecting ? '#1f2f57' : '#d5dde7'}`,
                    borderRadius: '12px',
                    padding: '22px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '18px',
                    cursor: selectingId ? 'wait' : 'pointer',
                    boxShadow: isHovered
                      ? '0 16px 34px rgba(31, 47, 87, 0.13)'
                      : '0 4px 12px rgba(15, 23, 42, 0.04)',
                    transition: 'border-color 0.2s, box-shadow 0.2s',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '4px 10px',
                        borderRadius: '999px',
                        background: '#f1f5f9',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        color: '#475569',
                        marginBottom: '12px',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <MapPin size={12} color="#00b894" />
                        {clinic.city || 'Maharashtra'}
                      </span>
                      <span style={{ color: '#cbd5e1' }}>•</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Building2 size={12} color="#1f2f57" />
                        {clinic.clinic_code}
                      </span>
                    </div>

                    <div
                      style={{
                        fontSize: '16px',
                        fontWeight: 700,
                        color: '#1e293b',
                        lineHeight: 1.4,
                      }}
                    >
                      {clinic.name}
                    </div>
                    <div
                      style={{
                        fontSize: '13px',
                        color: '#64748b',
                        lineHeight: 1.5,
                        marginTop: '8px',
                      }}
                    >
                      {clinic.address}
                    </div>
                  </div>

                  {/* Card footer with action label and bordered arrow button */}
                  <div
                    style={{
                      width: '100%',
                      paddingTop: '14px',
                      borderTop: '1px solid #eef2f7',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '12px',
                        fontWeight: 600,
                        color: isHovered ? '#1f2f57' : '#64748b',
                        transition: 'color 0.2s',
                      }}
                    >
                      {clinic.patient_count ?? 0} Registered Patients
                    </span>

                    <motion.div
                      animate={{
                        x: isHovered ? 3 : 0,
                        backgroundColor: isHovered || isSelecting ? '#1f2f57' : '#ffffff',
                        borderColor: isHovered || isSelecting ? '#1f2f57' : '#cbd5e1',
                        color: isHovered || isSelecting ? '#ffffff' : '#1e293b',
                      }}
                      transition={{ duration: 0.2 }}
                      style={{
                        width: '50px',
                        height: '34px',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        display: 'grid',
                        placeItems: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {isSelecting ? (
                        <motion.span
                          animate={{ rotate: 360 }}
                          transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
                          style={{
                            width: '15px',
                            height: '15px',
                            border: '2px solid rgba(255,255,255,0.4)',
                            borderTopColor: '#fff',
                            borderRadius: '50%',
                            display: 'inline-block',
                          }}
                        />
                      ) : (
                        <ArrowRight size={17} />
                      )}
                    </motion.div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
