import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Download,
  ExternalLink,
  FileText,
  MoreVertical,
  Paperclip,
  Pencil,
  PlusCircle,
  ScanLine,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  deletePatientDocument,
  updatePatientTags,
  uploadPatientDocument,
} from '../api/client';

const WEIGHT_PREFIX = 'weight:';
const HEAD_CIRC_PREFIX = 'head_circumference:';
const VITALS_EXTRA_PREFIX = 'vitals_extra:';

const getTagVal = (tags, prefix) => {
  if (!Array.isArray(tags)) return '';
  const hit = tags.find((t) => String(t || '').startsWith(prefix));
  return hit ? String(hit).slice(prefix.length).trim() : '';
};

const withTagVal = (tags, prefix, value) => {
  const base = (Array.isArray(tags) ? tags : []).filter(
    (t) => !String(t || '').startsWith(prefix)
  );
  const clean = String(value || '').trim();
  if (clean) base.push(`${prefix}${clean}`);
  return base;
};

const parseVitalsFromTags = (tags) => {
  const extraRaw = getTagVal(tags, VITALS_EXTRA_PREFIX);
  const extra = {};
  if (extraRaw) {
    extraRaw.split('|').forEach((pair) => {
      const idx = pair.indexOf('=');
      if (idx > 0) extra[pair.slice(0, idx)] = pair.slice(idx + 1);
    });
  }
  return {
    weight: getTagVal(tags, WEIGHT_PREFIX),
    head_circumference: getTagVal(tags, HEAD_CIRC_PREFIX),
    height: extra.height || '',
    temp: extra.temp || '',
    pulse: extra.pulse || '',
    spo2: extra.spo2 || '',
    bp: extra.bp || '',
  };
};

const serializeVitalsExtra = (v) => {
  const pairs = [
    ['height', v.height],
    ['temp', v.temp],
    ['pulse', v.pulse],
    ['spo2', v.spo2],
    ['bp', v.bp],
  ]
    .filter(([, val]) => String(val || '').trim())
    .map(([k, val]) => `${k}=${String(val).trim().replace(/[|]/g, ' ')}`);
  return pairs.join('|');
};

const inputStyle = {
  width: '100%',
  height: '36px',
  borderRadius: '8px',
  border: '1px solid #cbd5e1',
  padding: '0 10px',
  fontSize: '13px',
  color: '#0f172a',
  background: '#ffffff',
  boxSizing: 'border-box',
};

const labelStyle = {
  display: 'block',
  fontSize: '11.5px',
  fontWeight: 700,
  color: '#334155',
  marginBottom: '4px',
};

const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });

const formatBytes = (bytes) => {
  const b = Number(bytes || 0);
  if (!b) return '';
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
};

const getTodayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function PatientMoreActionsButton({
  patient,
  onSelectVitals,
  onSelectTestResult,
  onSelectPrescription,
  onSelectAttachments,
  onSelectSmartScan,
  onSelectEdit,
  onSelectDelete,
  size = 32,
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const btnRef = useRef(null);
  const menuRef = useRef(null);

  const toggleMenu = (e) => {
    e.stopPropagation();
    if (open) {
      setOpen(false);
      return;
    }
    const rect = btnRef.current?.getBoundingClientRect();
    if (rect) {
      const menuW = 205;
      const menuH = 295;
      let left = rect.right - menuW;
      if (left < 8) left = 8;
      if (left + menuW > window.innerWidth - 8) left = window.innerWidth - menuW - 8;
      let top = rect.bottom + 5;
      if (top + menuH > window.innerHeight - 8) {
        top = Math.max(8, rect.top - menuH - 5);
      }
      setCoords({ top, left });
    }
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const onDocClick = (ev) => {
      if (btnRef.current?.contains(ev.target)) return;
      if (menuRef.current?.contains(ev.target)) return;
      setOpen(false);
    };
    const onKey = (ev) => {
      if (ev.key === 'Escape') setOpen(false);
    };
    const onScroll = () => setOpen(false);
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  const items = [
    { label: 'Vitals', icon: Activity, color: '#0f4c5c', onClick: () => onSelectVitals?.(patient) },
    { label: 'Test result (new)', icon: PlusCircle, color: '#0369a1', onClick: () => onSelectTestResult?.(patient) },
    { label: 'Prescription', icon: FileText, color: '#6d28d9', onClick: () => onSelectPrescription?.(patient) },
    { label: 'Attachments', icon: Paperclip, color: '#334155', onClick: () => onSelectAttachments?.(patient) },
    { label: 'Smart Scan Report', icon: ScanLine, color: '#047857', onClick: () => onSelectSmartScan?.(patient) },
  ];

  const manageItems = [
    ...(onSelectEdit ? [{ label: 'Edit Patient', icon: Pencil, color: '#1e293b', onClick: () => onSelectEdit(patient) }] : []),
    ...(onSelectDelete ? [{ label: 'Delete Patient', icon: Trash2, color: '#dc2626', danger: true, onClick: () => onSelectDelete(patient) }] : []),
  ];

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={toggleMenu}
        title="More options"
        aria-label="More patient options"
        style={{
          height: `${size}px`,
          width: `${size}px`,
          borderRadius: size >= 36 ? '9px' : '8px',
          border: open ? '1px solid #1f2d52' : '1px solid #cbd5e1',
          background: open ? '#1f2d52' : '#ffffff',
          color: open ? '#ffffff' : '#1e293b',
          display: 'grid',
          placeItems: 'center',
          cursor: 'pointer',
          flexShrink: 0,
        }}
      >
        <MoreVertical size={size >= 36 ? 15 : 14} />
      </button>

      {open && (
        <div
          ref={menuRef}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: `${coords.top}px`,
            left: `${coords.left}px`,
            width: '205px',
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '10px',
            boxShadow: '0 14px 36px rgba(15, 23, 42, 0.22)',
            padding: '5px',
            zIndex: 1200,
            display: 'grid',
            gap: '2px',
          }}
        >
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  setOpen(false);
                  item.onClick();
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '8px 10px',
                  border: 'none',
                  borderRadius: '7px',
                  background: 'transparent',
                  color: '#1e293b',
                  fontSize: '13px',
                  fontWeight: 600,
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = '#f1f5f9'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
              >
                <Icon size={15} color={item.color} />
                <span>{item.label}</span>
              </button>
            );
          })}
          {manageItems.length > 0 && (
            <>
              <div style={{ height: '1px', background: '#e2e8f0', margin: '3px 6px' }} />
              {manageItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      item.onClick();
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '8px 10px',
                      border: 'none',
                      borderRadius: '7px',
                      background: 'transparent',
                      color: item.danger ? '#dc2626' : '#1e293b',
                      fontSize: '13px',
                      fontWeight: 600,
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = item.danger ? '#fef2f2' : '#f1f5f9'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                  >
                    <Icon size={15} color={item.color} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </>
          )}
        </div>
      )}
    </>
  );
}

export function PatientVitalsModal({ patient, onClose, onSaved, onToast }) {
  const initial = parseVitalsFromTags(patient?.tags);
  const [weight, setWeight] = useState(initial.weight);
  const [headCirc, setHeadCirc] = useState(initial.head_circumference);
  const [height, setHeight] = useState(initial.height);
  const [temp, setTemp] = useState(initial.temp);
  const [pulse, setPulse] = useState(initial.pulse);
  const [spo2, setSpo2] = useState(initial.spo2);
  const [bp, setBp] = useState(initial.bp);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      let nextTags = withTagVal(patient?.tags, WEIGHT_PREFIX, weight);
      nextTags = withTagVal(nextTags, HEAD_CIRC_PREFIX, headCirc);
      const extraStr = serializeVitalsExtra({ height, temp, pulse, spo2, bp });
      nextTags = withTagVal(nextTags, VITALS_EXTRA_PREFIX, extraStr);
      await updatePatientTags(patient.id, nextTags);
      onSaved?.({ ...patient, tags: nextTags });
      onToast?.(`Saved vitals for ${patient.full_name}.`);
      onClose();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to save vitals.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.56)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '12px',
        zIndex: 95,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '520px',
          background: '#ffffff',
          borderRadius: '14px',
          overflow: 'hidden',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.32)',
        }}
      >
        <div
          style={{
            padding: '13px 16px',
            background: 'linear-gradient(90deg, #1f2d52, #0f4c5c)',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Activity size={17} color="#6ee7b7" />
            <div>
              <div style={{ fontSize: '15px', fontWeight: 800 }}>Vitals — {patient.full_name}</div>
              <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.78)' }}>
                {patient.patient_code} • Weight &amp; Head Circumference sync with prescriptions
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ width: '30px', height: '30px', borderRadius: '8px', border: 'none', background: 'rgba(255,255,255,0.16)', color: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer' }}
          >
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSave} style={{ padding: '16px', display: 'grid', gap: '12px' }}>
          {error && (
            <div style={{ padding: '8px 10px', borderRadius: '8px', background: '#fef2f2', color: '#b91c1c', fontSize: '12px', fontWeight: 600 }}>
              {error}
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
            <div>
              <label style={labelStyle}>Weight (kg)</label>
              <input value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="e.g. 12.5" style={inputStyle} autoFocus />
            </div>
            <div>
              <label style={labelStyle}>Head Circumference (cm)</label>
              <input value={headCirc} onChange={(e) => setHeadCirc(e.target.value)} placeholder="e.g. 48" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Height (cm)</label>
              <input value={height} onChange={(e) => setHeight(e.target.value)} placeholder="e.g. 92" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Temperature (°F)</label>
              <input value={temp} onChange={(e) => setTemp(e.target.value)} placeholder="e.g. 98.6" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Pulse (bpm)</label>
              <input value={pulse} onChange={(e) => setPulse(e.target.value)} placeholder="e.g. 96" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>SpO2 (%)</label>
              <input value={spo2} onChange={(e) => setSpo2(e.target.value)} placeholder="e.g. 98" style={inputStyle} />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={labelStyle}>Blood Pressure (mmHg)</label>
              <input value={bp} onChange={(e) => setBp(e.target.value)} placeholder="e.g. 110/70" style={inputStyle} />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '4px' }}>
            <button type="button" onClick={onClose} style={{ height: '36px', padding: '0 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', color: '#334155', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer' }}>
              Cancel
            </button>
            <button type="submit" disabled={saving} style={{ height: '36px', padding: '0 16px', borderRadius: '8px', border: 'none', background: '#059669', color: '#fff', fontSize: '12.5px', fontWeight: 700, cursor: saving ? 'wait' : 'pointer' }}>
              {saving ? 'Saving...' : 'Save Vitals'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const RECORD_CONFIG = {
  test_result: {
    title: 'Test Results',
    subtitle: 'Add & view lab / investigation results',
    category: 'Test Result',
    gradient: 'linear-gradient(90deg, #1f2d52, #0369a1)',
    icon: PlusCircle,
    emptyText: 'No test results recorded yet.',
  },
  attachments: {
    title: 'Attachments',
    subtitle: 'Upload & manage patient files and documents',
    category: 'Attachment',
    gradient: 'linear-gradient(90deg, #1f2d52, #334155)',
    icon: Paperclip,
    emptyText: 'No attachments uploaded yet.',
  },
  smart_scan: {
    title: 'Smart Scan Report',
    subtitle: 'Upload & view EEG, MRI, CT, BERA & X-Ray reports',
    category: 'Smart Scan Report',
    gradient: 'linear-gradient(90deg, #1f2d52, #047857)',
    icon: ScanLine,
    emptyText: 'No smart scan reports uploaded yet.',
  },
};

export function PatientRecordsModal({ patient, mode = 'attachments', onClose, onSaved, onToast }) {
  const cfg = RECORD_CONFIG[mode] || RECORD_CONFIG.attachments;
  const Icon = cfg.icon;
  const [docs, setDocs] = useState(() => (Array.isArray(patient?.documents) ? patient.documents : []));
  const [testName, setTestName] = useState('');
  const [testValue, setTestValue] = useState('');
  const [testUnit, setTestUnit] = useState('');
  const [testRef, setTestRef] = useState('');
  const [recordDate, setRecordDate] = useState(() => getTodayIso());
  const [notes, setNotes] = useState('');
  const [title, setTitle] = useState('');
  const [pickedFile, setPickedFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const filteredDocs = docs.filter(
    (d) => String(d?.category || '').toLowerCase() === cfg.category.toLowerCase()
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (mode === 'test_result') {
      if (!testName.trim()) {
        setError('Please enter a test name.');
        return;
      }
      setBusy(true);
      try {
        let dataUrl = '';
        let fileName = testName.trim();
        let sizeLabel = '';
        if (pickedFile) {
          dataUrl = await fileToDataUrl(pickedFile);
          fileName = pickedFile.name;
          sizeLabel = formatBytes(pickedFile.size);
        }
        const summary = [
          testValue.trim() ? `Result: ${testValue.trim()}${testUnit.trim() ? ` ${testUnit.trim()}` : ''}` : '',
          testRef.trim() ? `Normal: ${testRef.trim()}` : '',
          notes.trim(),
        ]
          .filter(Boolean)
          .join(' • ');
        const res = await uploadPatientDocument(patient.id, {
          name: testName.trim(),
          file_name: fileName,
          category: cfg.category,
          uploaded_at: recordDate || getTodayIso(),
          size_label: sizeLabel,
          notes: summary,
          data_url: dataUrl,
        });
        const nextDocs = res?.documents || [...docs];
        setDocs(nextDocs);
        onSaved?.({ ...patient, documents: nextDocs });
        setTestName('');
        setTestValue('');
        setTestUnit('');
        setTestRef('');
        setNotes('');
        setPickedFile(null);
        onToast?.('Test result saved.');
      } catch (err) {
        setError(err?.response?.data?.detail || 'Failed to save test result.');
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!pickedFile && !title.trim()) {
      setError('Please select a file or enter a report title.');
      return;
    }
    setBusy(true);
    try {
      let dataUrl = '';
      let fileName = title.trim();
      let sizeLabel = '';
      if (pickedFile) {
        dataUrl = await fileToDataUrl(pickedFile);
        fileName = pickedFile.name;
        sizeLabel = formatBytes(pickedFile.size);
      }
      const res = await uploadPatientDocument(patient.id, {
        name: title.trim() || pickedFile?.name || cfg.title,
        file_name: fileName,
        category: cfg.category,
        uploaded_at: recordDate || getTodayIso(),
        size_label: sizeLabel,
        notes: notes.trim(),
        data_url: dataUrl,
      });
      const nextDocs = res?.documents || [...docs];
      setDocs(nextDocs);
      onSaved?.({ ...patient, documents: nextDocs });
      setTitle('');
      setNotes('');
      setPickedFile(null);
      onToast?.(`${cfg.title} uploaded.`);
    } catch (err) {
      setError(err?.response?.data?.detail || `Failed to upload ${cfg.title.toLowerCase()}.`);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (docId) => {
    setBusy(true);
    try {
      const res = await deletePatientDocument(patient.id, docId);
      const nextDocs = res?.documents || docs.filter((d) => String(d.id) !== String(docId));
      setDocs(nextDocs);
      onSaved?.({ ...patient, documents: nextDocs });
      onToast?.('Deleted entry.');
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to delete entry.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.56)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '12px',
        zIndex: 95,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '680px',
          maxHeight: '88vh',
          background: '#ffffff',
          borderRadius: '14px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.32)',
        }}
      >
        <div
          style={{
            padding: '13px 16px',
            background: cfg.gradient,
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Icon size={17} />
            <div>
              <div style={{ fontSize: '15px', fontWeight: 800 }}>
                {cfg.title} — {patient.full_name}
              </div>
              <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.78)' }}>
                {patient.patient_code} • {cfg.subtitle}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ width: '30px', height: '30px', borderRadius: '8px', border: 'none', background: 'rgba(255,255,255,0.16)', color: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer' }}
          >
            <X size={15} />
          </button>
        </div>

        <div style={{ padding: '14px 16px', overflowY: 'auto', display: 'grid', gap: '14px' }}>
          {error && (
            <div style={{ padding: '8px 10px', borderRadius: '8px', background: '#fef2f2', color: '#b91c1c', fontSize: '12px', fontWeight: 600 }}>
              {error}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '11px',
              padding: '12px',
              display: 'grid',
              gap: '10px',
            }}
          >
            {mode === 'test_result' ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '8px' }}>
                <div>
                  <label style={labelStyle}>Test Name *</label>
                  <input value={testName} onChange={(e) => setTestName(e.target.value)} placeholder="e.g. Vitamin D, CBC, EEG" style={inputStyle} autoFocus />
                </div>
                <div>
                  <label style={labelStyle}>Result / Value</label>
                  <input value={testValue} onChange={(e) => setTestValue(e.target.value)} placeholder="e.g. 28" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Unit</label>
                  <input value={testUnit} onChange={(e) => setTestUnit(e.target.value)} placeholder="e.g. ng/mL" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Normal Range</label>
                  <input value={testRef} onChange={(e) => setTestRef(e.target.value)} placeholder="e.g. 30–100" style={inputStyle} />
                </div>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '8px' }}>
                <div>
                  <label style={labelStyle}>
                    {mode === 'smart_scan' ? 'Scan Report Title' : 'Attachment Title'}
                  </label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={mode === 'smart_scan' ? 'e.g. Brain MRI, EEG, BERA' : 'e.g. Referral Letter, ID'}
                    style={inputStyle}
                    autoFocus
                  />
                </div>
                <div>
                  <label style={labelStyle}>Select File (PDF / Image)</label>
                  <input
                    type="file"
                    accept="image/*,.pdf,.doc,.docx"
                    onChange={(e) => setPickedFile(e.target.files?.[0] || null)}
                    style={{ ...inputStyle, paddingTop: '6px' }}
                  />
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr', gap: '8px' }}>
              <div>
                <label style={labelStyle}>Date</label>
                <input type="date" value={recordDate} onChange={(e) => setRecordDate(e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Notes (Optional)</label>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Additional remarks" style={inputStyle} />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
              {mode === 'test_result' ? (
                <label style={{ fontSize: '12px', fontWeight: 600, color: '#0369a1', display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                  <Upload size={13} />
                  {pickedFile ? pickedFile.name : 'Attach report file (optional)'}
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setPickedFile(e.target.files?.[0] || null)}
                    style={{ display: 'none' }}
                  />
                </label>
              ) : (
                <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                  {pickedFile ? `${pickedFile.name} (${formatBytes(pickedFile.size)})` : 'Supported: PDF, JPG, PNG'}
                </span>
              )}
              <button
                type="submit"
                disabled={busy}
                style={{ height: '34px', padding: '0 14px', borderRadius: '8px', border: 'none', background: '#059669', color: '#fff', fontSize: '12.5px', fontWeight: 700, cursor: busy ? 'wait' : 'pointer' }}
              >
                {busy ? 'Saving...' : mode === 'test_result' ? 'Save Result' : 'Upload'}
              </button>
            </div>
          </form>

          <div style={{ display: 'grid', gap: '8px' }}>
            <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#0f172a' }}>
              Saved {cfg.title} ({filteredDocs.length})
            </div>
            {filteredDocs.length === 0 ? (
              <div style={{ padding: '16px', textAlign: 'center', fontSize: '12.5px', color: '#64748b', background: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                {cfg.emptyText}
              </div>
            ) : (
              filteredDocs.map((d) => (
                <div
                  key={d.id}
                  style={{
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    padding: '9px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                      {d.name || d.file_name}
                      <span style={{ marginLeft: '6px', fontSize: '11px', fontWeight: 600, color: '#64748b' }}>
                        {d.uploaded_at || ''} {d.size_label ? `• ${d.size_label}` : ''}
                      </span>
                    </div>
                    {d.notes && (
                      <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>{d.notes}</div>
                    )}
                  </div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                    {d.data_url && (
                      <>
                        <a
                          href={d.data_url}
                          target="_blank"
                          rel="noreferrer"
                          style={{ height: '28px', padding: '0 8px', borderRadius: '7px', border: '1px solid #cbd5e1', background: '#fff', color: '#0f172a', fontSize: '11px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', textDecoration: 'none' }}
                        >
                          <ExternalLink size={12} />
                          View
                        </a>
                        <a
                          href={d.data_url}
                          download={d.file_name || d.name || 'report'}
                          style={{ height: '28px', padding: '0 8px', borderRadius: '7px', border: '1px solid #cbd5e1', background: '#fff', color: '#0f172a', fontSize: '11px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', textDecoration: 'none' }}
                        >
                          <Download size={12} />
                        </a>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDelete(d.id)}
                      title="Delete"
                      style={{ height: '28px', width: '28px', borderRadius: '7px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', display: 'grid', placeItems: 'center', cursor: 'pointer' }}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
