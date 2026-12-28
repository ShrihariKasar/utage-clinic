import React from 'react';
import { X } from 'lucide-react';

export default function LegalComplianceModal({ isOpen, initialTab = 'privacy', onClose }) {
  if (!isOpen) return null;

  const titles = {
    privacy: 'Privacy Policy',
    dpdp: 'DPDP Act 2023 & Age Verification',
    terms: 'Terms of Use & Clinical Notice',
  };
  const modalTitle = titles[initialTab] || 'Legal & Privacy Notice';

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: 'max(8px, env(safe-area-inset-top)) 10px max(8px, env(safe-area-inset-bottom)) 10px',
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          minWidth: 0,
          maxWidth: '720px',
          maxHeight: '100%',
          background: '#ffffff',
          borderRadius: '16px',
          boxShadow: '0 24px 64px rgba(15, 23, 42, 0.35)',
          display: 'flex',
          flexDirection: 'column',
          boxSizing: 'border-box',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            background: 'linear-gradient(135deg, #0f172a, #1e3a5f)',
            color: '#ffffff',
            padding: '16px 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <div>
            <div style={{ fontSize: '16px', fontWeight: 700 }}>
              KindleCare — {modalTitle}
            </div>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>
              Effective Version: v1.0-DPDP-2023 • Multi-Center Clinical Data Governance
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'rgba(255,255,255,0.14)',
              border: 'none',
              color: '#ffffff',
              borderRadius: '8px',
              width: '32px',
              height: '32px',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '20px 24px', overflowY: 'auto', fontSize: '13.5px', lineHeight: 1.65, color: '#334155' }}>
          {initialTab === 'privacy' && (
            <div style={{ display: 'grid', gap: '12px' }}>
              <h4 style={{ margin: 0, color: '#0f172a', fontSize: '15px' }}>Clinical Privacy Policy</h4>
              <p style={{ margin: 0 }}>
                KindleCare (&ldquo;Utage Child Development Centres &amp; UMANG Institute&rdquo;) collects and processes patient demographic, developmental assessment, prescription, and billing records solely for clinical care, therapy continuity, and statutory medical recordkeeping.
              </p>
              <p style={{ margin: 0 }}>
                <strong>Data Isolation &amp; Encryption:</strong> Every patient and appointment identifier is protected with HMAC-signed encrypted IDs (`encrypted_id`), JWT authentication, HTTPS transport security, and strict role-based &amp; center-based data isolation. Doctors can access only patients assigned to their care.
              </p>
              <p style={{ margin: 0 }}>
                <strong>No Unauthorized Third-Party Sharing:</strong> Clinical records, AI Voice Scribe summaries, and uploaded documents are never sold or shared with third-party advertisers. Session summaries are shared with parents/guardians only upon explicit clinician action.
              </p>
            </div>
          )}

          {initialTab === 'dpdp' && (
            <div style={{ display: 'grid', gap: '12px' }}>
              <h4 style={{ margin: 0, color: '#0f172a', fontSize: '15px' }}>
                Digital Personal Data Protection (DPDP) Act, 2023 &amp; Age Verification
              </h4>
              <p style={{ margin: 0 }}>
                In accordance with the <strong>Digital Personal Data Protection Act, 2023 (India)</strong>:
              </p>
              <ul style={{ margin: 0, paddingLeft: '20px', display: 'grid', gap: '6px' }}>
                <li>
                  <strong>Verifiable Parental / Guardian Consent (Section 9):</strong> Because Utage Child Development Centres treat pediatric &amp; minor patients (under 18 years of age), age verification and verifiable Parent/Legal Guardian consent are mandatory prior to clinical data processing.
                </li>
                <li>
                  <strong>Purpose Limitation &amp; Consent Tracking:</strong> Consent timestamps (`dpdp_consent_at`), age verification status (`age_verified`), and guardian verification (`guardian_verified`) are logged per patient record.
                </li>
                <li>
                  <strong>Rights of Data Principals:</strong> Patients and lawful guardians may request access to, correction of, or erasure of personal data (subject to statutory clinical retention mandates) via the Center Admin or Data Protection Grievance Officer.
                </li>
              </ul>
              <div style={{ padding: '10px 14px', borderRadius: '8px', background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534', fontSize: '12.5px' }}>
                <strong>Data Protection Grievance Officer:</strong> KindleCare Compliance Desk • Email: compliance@utagehealthcare.in
              </div>
            </div>
          )}

          {initialTab === 'terms' && (
            <div style={{ display: 'grid', gap: '12px' }}>
              <h4 style={{ margin: 0, color: '#0f172a', fontSize: '15px' }}>Terms of Use &amp; Clinical Disclaimer</h4>
              <p style={{ margin: 0 }}>
                Access to the Super Admin, Center Admin, and Doctor Portals is restricted to authorized KindleCare personnel. All API requests are authenticated via signed JWT tokens and rate-limited against unauthorized access.
              </p>
              <p style={{ margin: 0 }}>
                <strong>AI Voice Scribe Notice:</strong> AI-generated clinical summaries are assistive documentation tools and must be reviewed and verified by the treating clinician before finalizing prescriptions or care plans.
              </p>
              <p style={{ margin: 0 }}>
                <strong>Tele-Consultation Notice:</strong> Tele-consult sessions are conducted in accordance with applicable telemedicine practice guidelines, with patient/guardian consent recorded prior to consultation.
              </p>
            </div>
          )}
        </div>

        <div style={{ padding: '12px 22px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', background: '#f8fafc' }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '8px 18px',
              borderRadius: '8px',
              border: 'none',
              background: '#1e3a8a',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
