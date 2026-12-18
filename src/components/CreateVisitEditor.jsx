import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Calendar,
  Eraser,
  FolderOpen,
  Mail,
  MessageCircle,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';

const EMPTY_ROW = {
  type: 'TAB.',
  medicine: '',
  generic_name: '',
  dosage: '1-0-0',
  unit: 'tab',
  when: 'After Food',
  frequency: 'daily',
  duration: '30 days',
  qty: '',
  notes: '',
};

const PEDIATRIC_TEMPLATE = {
  complaints: ['Speech delay follow-up', 'Hyperactivity'],
  diagnosis: ['MILD TO MODERATE ASD', 'ADHD'],
  prescriptions: [
    {
      type: 'SAC.',
      medicine: 'BRUG BIOME SACHET',
      generic_name: '',
      dosage: '1-0-0',
      unit: 'units',
      when: 'After Food',
      frequency: 'daily',
      duration: '30 days',
      qty: '',
      notes: '',
    },
    {
      type: 'SYP.',
      medicine: 'NEO BRAIN PLUS',
      generic_name: '',
      dosage: '5-0-5',
      unit: 'ml',
      when: 'After Food',
      frequency: 'daily',
      duration: '30 days',
      qty: '',
      notes: '',
    },
  ],
  advice: 'PLAN - CONTINUE REGULAR THERAPY & HOME SENSORY ROUTINE',
  tests: ['OCCUPATIONAL THERAPY', 'SPEECH THERAPY AND BEHAVIOR THERAPY'],
};

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

function addOffsetToToday(count, unit) {
  const num = Number(count);
  if (!num || num <= 0) return '';
  const d = new Date();
  if (unit === 'Days') d.setDate(d.getDate() + num);
  if (unit === 'Weeks') d.setDate(d.getDate() + num * 7);
  if (unit === 'Months') d.setMonth(d.getMonth() + num);
  const yy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export default function CreateVisitEditor({
  visitNumber,
  latestVisit,
  aiSummary = null,
  saving,
  onViewPast,
  onSaveVisit,
  onNotify,
}) {
  const [complaintChips, setComplaintChips] = useState([]);
  const [complaintInput, setComplaintInput] = useState('');

  const [diagnosisChips, setDiagnosisChips] = useState([]);
  const [diagnosisInput, setDiagnosisInput] = useState('');

  const [rxRows, setRxRows] = useState([{ ...EMPTY_ROW }]);
  const [newMedicineText, setNewMedicineText] = useState('');

  const [advice, setAdvice] = useState('');

  const [testChips, setTestChips] = useState([]);
  const [testInput, setTestInput] = useState('');
  const [byWhenCount, setByWhenCount] = useState('');
  const [byWhenUnit, setByWhenUnit] = useState('');

  const [nextOffsetCount, setNextOffsetCount] = useState('');
  const [nextOffsetUnit, setNextOffsetUnit] = useState('Days');
  const [nextVisitDate, setNextVisitDate] = useState('');

  const [refDoctorName, setRefDoctorName] = useState('');
  const [refSpeciality, setRefSpeciality] = useState('');
  const [refPhone, setRefPhone] = useState('');
  const [extraReferrals, setExtraReferrals] = useState([]);

  const [language, setLanguage] = useState('English');

  const applyVisitData = (visit) => {
    if (!visit) return;
    setDiagnosisChips(
      (visit.diagnosis || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
    );
    setRxRows(
      visit.prescriptions?.length
        ? visit.prescriptions.map((m) => ({
            type: m.type || 'TAB.',
            medicine: m.medicine || '',
            generic_name: m.generic_name || '',
            dosage: m.dosage || '1-0-0',
            unit: m.unit || 'tab',
            when: m.when || 'After Food',
            frequency: m.frequency || 'daily',
            duration: m.duration || '30 days',
            qty: m.qty || '',
            notes: m.notes || '',
          }))
        : [{ ...EMPTY_ROW }]
    );
    setAdvice(visit.advice || '');
    setTestChips(
      (visit.tests_requested || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    );
  };

  useEffect(() => {
    if (latestVisit) {
      applyVisitData(latestVisit);
    }
  }, [latestVisit]);

  useEffect(() => {
    if (!aiSummary || typeof aiSummary !== 'object' || Object.keys(aiSummary).length === 0) return;
    if (Array.isArray(aiSummary.chief_complaints) && aiSummary.chief_complaints.length > 0) {
      setComplaintChips((prev) => Array.from(new Set([...prev, ...aiSummary.chief_complaints])));
    }
    if (aiSummary.concise_summary) {
      setDiagnosisChips((prev) => (prev.length > 0 ? prev : [aiSummary.concise_summary]));
    }
    if (aiSummary.follow_up_plan || aiSummary.suggested_clinical_note) {
      setAdvice((prev) => prev || aiSummary.follow_up_plan || aiSummary.suggested_clinical_note || '');
    }
    if (Array.isArray(aiSummary.medications_and_therapy) && aiSummary.medications_and_therapy.length > 0) {
      setTestChips((prev) => Array.from(new Set([...prev, ...aiSummary.medications_and_therapy])));
    }
  }, [aiSummary]);

  const handleChipKeyDown = (e, value, setValue, list, setList) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const cleaned = value.trim().replace(/,$/, '');
      if (cleaned && !list.includes(cleaned)) {
        setList([...list, cleaned]);
      }
      setValue('');
    }
  };

  const handleLoadTemplate = () => {
    const saved = localStorage.getItem('uh_visit_template');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setComplaintChips(parsed.complaints || []);
        setDiagnosisChips(parsed.diagnosis || []);
        setRxRows(parsed.prescriptions?.length ? parsed.prescriptions : [{ ...EMPTY_ROW }]);
        setAdvice(parsed.advice || '');
        setTestChips(parsed.tests || []);
        onNotify?.('Loaded saved visit template.');
        return;
      } catch {
        // Fallback to default template
      }
    }
    setComplaintChips(PEDIATRIC_TEMPLATE.complaints);
    setDiagnosisChips(PEDIATRIC_TEMPLATE.diagnosis);
    setRxRows(PEDIATRIC_TEMPLATE.prescriptions);
    setAdvice(PEDIATRIC_TEMPLATE.advice);
    setTestChips(PEDIATRIC_TEMPLATE.tests);
    onNotify?.('Loaded Pediatric Visit Template.');
  };

  const handleSaveAsTemplate = () => {
    localStorage.setItem(
      'uh_visit_template',
      JSON.stringify({
        complaints: complaintChips,
        diagnosis: diagnosisChips,
        prescriptions: rxRows.filter((r) => r.medicine.trim()),
        advice,
        tests: testChips,
      })
    );
    onNotify?.('Saved current visit setup as template.');
  };

  const handleClearAll = () => {
    setComplaintChips([]);
    setComplaintInput('');
    setDiagnosisChips([]);
    setDiagnosisInput('');
    setRxRows([{ ...EMPTY_ROW }]);
    setAdvice('');
    setTestChips([]);
    setTestInput('');
    setNextOffsetCount('');
    setNextVisitDate('');
    setRefDoctorName('');
    setRefPhone('');
    setExtraReferrals([]);
    onNotify?.('Cleared visit editor fields.');
  };

  const handleAddMedicineInline = (nameValue) => {
    if (!nameValue.trim()) return;
    setRxRows((prev) => [
      ...prev,
      { ...EMPTY_ROW, medicine: nameValue.trim() },
    ]);
    setNewMedicineText('');
  };

  const handleSubmit = (endConsultation) => {
    const allComplaints = [
      ...complaintChips,
      ...(complaintInput.trim() ? [complaintInput.trim()] : []),
    ];
    const allDiagnosis = [
      ...diagnosisChips,
      ...(diagnosisInput.trim() ? [diagnosisInput.trim()] : []),
    ];
    const allTests = [
      ...testChips,
      ...(testInput.trim() ? [testInput.trim()] : []),
    ];

    const referredParts = [
      ...(refDoctorName.trim()
        ? [
            `Dr. ${refDoctorName.trim()}${refSpeciality ? ` (${refSpeciality})` : ''}${
              refPhone ? ` - +91 ${refPhone}` : ''
            }`,
          ]
        : []),
      ...extraReferrals,
    ];

    onSaveVisit(
      {
        chief_complaints: allComplaints.join('\n'),
        diagnosis: allDiagnosis.join('\n'),
        prescriptions: rxRows.filter((r) => r.medicine.trim()),
        advice: advice.trim(),
        referred_to: referredParts.join(', ') || 'PRASHANT UTAGE',
        tests_requested: allTests.join(', '),
        next_visit_date: nextVisitDate || null,
        mark_reviewed: endConsultation,
      },
      endConsultation
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0,
        background: '#eef2f6',
      }}
    >
      {/* Top Sub-bar: 8th Visit | View Past   ----   Load template | Save as template | Clear All */}
      <div
        style={{
          background: '#ffffff',
          borderBottom: '1px solid #d5dde7',
          padding: '10px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '13px' }}>
          <span style={{ fontWeight: 700, color: '#1e293b' }}>{ordinal(visitNumber)} Visit</span>
          <button
            type="button"
            onClick={onViewPast}
            style={{
              background: 'transparent',
              border: 'none',
              padding: 0,
              color: '#2563eb',
              fontWeight: 600,
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            View Past
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <button type="button" onClick={handleLoadTemplate} style={topToolLinkStyle}>
            <FolderOpen size={14} />
            Load template
          </button>
          <button type="button" onClick={handleSaveAsTemplate} style={topToolLinkStyle}>
            <BookOpen size={14} />
            Save as template
          </button>
          <button type="button" onClick={handleClearAll} style={topToolLinkStyle}>
            <Eraser size={14} />
            Clear All
          </button>
        </div>
      </div>

      {/* Main Editor Form Canvas */}
      <div style={{ flex: 1, padding: '18px 20px 28px', display: 'grid', gap: '16px' }}>
        {/* Complaints */}
        <div style={fieldRowGrid}>
          <div style={fieldLabelCol}>
            <span>Complaints</span>
            <div style={miniToolRow}>
              <Pencil size={12} />
              <Trash2 size={12} onClick={() => { setComplaintChips([]); setComplaintInput(''); }} style={{ cursor: 'pointer' }} />
              <RotateCcw size={12} />
            </div>
          </div>

          <div style={chipBoxStyle}>
            {complaintChips.map((chip) => (
              <span key={chip} style={yellowChipStyle}>
                {chip}
                <X
                  size={12}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setComplaintChips((prev) => prev.filter((c) => c !== chip))}
                />
              </span>
            ))}
            <input
              value={complaintInput}
              onChange={(e) => setComplaintInput(e.target.value)}
              onKeyDown={(e) =>
                handleChipKeyDown(e, complaintInput, setComplaintInput, complaintChips, setComplaintChips)
              }
              placeholder="Complaints..."
              style={chipInputStyle}
            />
          </div>
        </div>

        {/* Diagnosis */}
        <div style={fieldRowGrid}>
          <div style={fieldLabelCol}>
            <span>Diagnosis</span>
            <div style={miniToolRow}>
              <Pencil size={12} />
              <Trash2 size={12} onClick={() => { setDiagnosisChips([]); setDiagnosisInput(''); }} style={{ cursor: 'pointer' }} />
              <RotateCcw size={12} onClick={() => latestVisit && applyVisitData(latestVisit)} style={{ cursor: 'pointer' }} />
            </div>
          </div>

          <div style={chipBoxStyle}>
            {diagnosisChips.map((chip) => (
              <span key={chip} style={yellowChipStyle}>
                {chip}
                <X
                  size={12}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setDiagnosisChips((prev) => prev.filter((c) => c !== chip))}
                />
              </span>
            ))}
            <input
              value={diagnosisInput}
              onChange={(e) => setDiagnosisInput(e.target.value)}
              onKeyDown={(e) =>
                handleChipKeyDown(e, diagnosisInput, setDiagnosisInput, diagnosisChips, setDiagnosisChips)
              }
              placeholder="Diagnosis..."
              style={chipInputStyle}
            />
          </div>
        </div>

        {/* Rx Prescription Table */}
        <div>
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #d5dde7',
              borderRadius: '4px',
              overflowX: 'auto',
            }}
          >
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '940px', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: '#e8edf6', borderBottom: '1px solid #d5dde7' }}>
                  {['#', 'Type', 'Medicine *', 'Dosage', 'Unit', 'When', 'Frequency', 'Duration', 'Qty', 'Notes', ''].map(
                    (col) => (
                      <th
                        key={col}
                        style={{
                          padding: '10px 10px',
                          fontSize: '12px',
                          fontWeight: 600,
                          color: '#334155',
                          borderRight: '1px solid #dce3ec',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {col === 'Medicine *' ? (
                          <span>
                            Medicine <span style={{ color: '#dc2626' }}>*</span>
                          </span>
                        ) : (
                          col
                        )}
                      </th>
                    )
                  )}
                </tr>
              </thead>

              <tbody>
                {rxRows.map((row, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ ...rxTdStyle, width: '36px', textAlign: 'center', color: '#475569' }}>
                      {idx + 1}
                    </td>

                    <td style={{ ...rxTdStyle, width: '74px' }}>
                      <select
                        value={row.type}
                        onChange={(e) =>
                          setRxRows((prev) => prev.map((r, i) => (i === idx ? { ...r, type: e.target.value } : r)))
                        }
                        style={tableSelectStyle}
                      >
                        <option value="SAC.">SAC.</option>
                        <option value="TAB.">TAB.</option>
                        <option value="SYP.">SYP.</option>
                        <option value="CAP.">CAP.</option>
                        <option value="DROPS">DROPS</option>
                      </select>
                    </td>

                    <td style={{ ...rxTdStyle, minWidth: '210px' }}>
                      <input
                        value={row.medicine}
                        onChange={(e) =>
                          setRxRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, medicine: e.target.value } : r))
                          )
                        }
                        placeholder="Medicine name"
                        style={{ ...tableInputStyle, fontWeight: 600, color: '#1e293b' }}
                      />
                      <input
                        value={row.generic_name}
                        onChange={(e) =>
                          setRxRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, generic_name: e.target.value } : r))
                          )
                        }
                        placeholder="Generic name"
                        style={{ ...tableInputStyle, fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}
                      />
                    </td>

                    <td style={{ ...rxTdStyle, width: '92px' }}>
                      <input
                        value={row.dosage}
                        onChange={(e) =>
                          setRxRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, dosage: e.target.value } : r))
                          )
                        }
                        style={tableInputStyle}
                      />
                    </td>

                    <td style={{ ...rxTdStyle, width: '74px' }}>
                      <select
                        value={row.unit}
                        onChange={(e) =>
                          setRxRows((prev) => prev.map((r, i) => (i === idx ? { ...r, unit: e.target.value } : r)))
                        }
                        style={tableSelectStyle}
                      >
                        <option value="units">units</option>
                        <option value="mg">mg</option>
                        <option value="tab">tab</option>
                        <option value="ml">ml</option>
                        <option value="drops">drops</option>
                      </select>
                    </td>

                    <td style={{ ...rxTdStyle, width: '104px' }}>
                      <select
                        value={row.when}
                        onChange={(e) =>
                          setRxRows((prev) => prev.map((r, i) => (i === idx ? { ...r, when: e.target.value } : r)))
                        }
                        style={tableSelectStyle}
                      >
                        <option value="After Food">After Food</option>
                        <option value="Before Food">Before Food</option>
                        <option value="Empty Stomach">Empty Stomach</option>
                        <option value="At Bedtime">At Bedtime</option>
                      </select>
                    </td>

                    <td style={{ ...rxTdStyle, width: '92px' }}>
                      <select
                        value={row.frequency}
                        onChange={(e) =>
                          setRxRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, frequency: e.target.value } : r))
                          )
                        }
                        style={tableSelectStyle}
                      >
                        <option value="daily">daily</option>
                        <option value="twice daily">twice daily</option>
                        <option value="SOS">SOS</option>
                        <option value="weekly">weekly</option>
                      </select>
                    </td>

                    <td style={{ ...rxTdStyle, width: '90px' }}>
                      <input
                        value={row.duration}
                        onChange={(e) =>
                          setRxRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, duration: e.target.value } : r))
                          )
                        }
                        style={tableInputStyle}
                      />
                    </td>

                    <td style={{ ...rxTdStyle, width: '66px' }}>
                      <input
                        value={row.qty}
                        onChange={(e) =>
                          setRxRows((prev) => prev.map((r, i) => (i === idx ? { ...r, qty: e.target.value } : r)))
                        }
                        style={tableInputStyle}
                      />
                    </td>

                    <td style={{ ...rxTdStyle, width: '110px' }}>
                      <input
                        value={row.notes}
                        onChange={(e) =>
                          setRxRows((prev) => prev.map((r, i) => (i === idx ? { ...r, notes: e.target.value } : r)))
                        }
                        placeholder="Notes"
                        style={tableInputStyle}
                      />
                    </td>

                    <td style={{ ...rxTdStyle, width: '40px', textAlign: 'center', borderRight: 'none' }}>
                      <button
                        type="button"
                        onClick={() =>
                          setRxRows((prev) =>
                            prev.length > 1 ? prev.filter((_, i) => i !== idx) : [{ ...EMPTY_ROW }]
                          )
                        }
                        style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                        title="Remove row"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}

                {/* Add Medicine Bottom Row */}
                <tr>
                  <td style={{ ...rxTdStyle, textAlign: 'center', color: '#94a3b8' }}>
                    {rxRows.length + 1}
                  </td>
                  <td style={rxTdStyle} />
                  <td colSpan={9} style={{ ...rxTdStyle, borderRight: 'none' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <input
                        value={newMedicineText}
                        onChange={(e) => setNewMedicineText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddMedicineInline(newMedicineText);
                          }
                        }}
                        placeholder="Add Medicine"
                        style={{ ...tableInputStyle, maxWidth: '240px' }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (newMedicineText.trim()) {
                            handleAddMedicineInline(newMedicineText);
                          } else {
                            setRxRows((prev) => [...prev, { ...EMPTY_ROW }]);
                          }
                        }}
                        style={{
                          padding: '3px 9px',
                          borderRadius: '5px',
                          border: '1px solid #cbd5e1',
                          background: '#f8fafc',
                          color: '#2563eb',
                          fontSize: '11.5px',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        + Add Row
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Right-aligned Rx Table Action Strip: Load Prev | Load template | Save as template | Clear All */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              alignItems: 'center',
              gap: '16px',
              marginTop: '8px',
              flexWrap: 'wrap',
            }}
          >
            <button
              type="button"
              onClick={() => {
                if (latestVisit) {
                  applyVisitData(latestVisit);
                  onNotify?.('Loaded previous visit medicines & diagnosis.');
                } else {
                  onNotify?.('No previous visit found for this patient.');
                }
              }}
              style={topToolLinkStyle}
            >
              <RotateCcw size={13} />
              Load Prev
            </button>
            <button type="button" onClick={handleLoadTemplate} style={topToolLinkStyle}>
              <FolderOpen size={13} />
              Load template
            </button>
            <button type="button" onClick={handleSaveAsTemplate} style={topToolLinkStyle}>
              <BookOpen size={13} />
              Save as template
            </button>
            <button
              type="button"
              onClick={() => setRxRows([{ ...EMPTY_ROW }])}
              style={topToolLinkStyle}
            >
              <Eraser size={13} />
              Clear All
            </button>
          </div>
        </div>

        {/* Advice */}
        <div style={fieldRowGrid}>
          <div style={fieldLabelCol}>
            <span>Advice</span>
            <div style={miniToolRow}>
              <Pencil size={12} />
              <Trash2 size={12} onClick={() => setAdvice('')} style={{ cursor: 'pointer' }} />
              <RotateCcw size={12} />
            </div>
          </div>

          <textarea
            rows={2}
            value={advice}
            onChange={(e) => setAdvice(e.target.value)}
            placeholder="Advice / Clinical plan..."
            style={{
              width: '100%',
              padding: '10px 14px',
              borderRadius: '6px',
              border: '1px solid #d5dde7',
              background: '#ffffff',
              fontSize: '13px',
              color: '#1e293b',
              outline: 'none',
              resize: 'vertical',
            }}
          />
        </div>

        {/* Tests Requested * + By When */}
        <div style={fieldRowGrid}>
          <div style={fieldLabelCol}>
            <span>
              Tests Requested <span style={{ color: '#dc2626' }}>*</span>
            </span>
            <div style={miniToolRow}>
              <Pencil size={12} />
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1fr) 230px',
              gap: '14px',
              alignItems: 'center',
            }}
          >
            <div style={chipBoxStyle}>
              {testChips.map((chip) => (
                <span key={chip} style={yellowChipStyle}>
                  {chip}
                  <X
                    size={12}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setTestChips((prev) => prev.filter((c) => c !== chip))}
                  />
                </span>
              ))}
              <input
                value={testInput}
                onChange={(e) => setTestInput(e.target.value)}
                onKeyDown={(e) =>
                  handleChipKeyDown(e, testInput, setTestInput, testChips, setTestChips)
                }
                placeholder="Tests Requested..."
                style={chipInputStyle}
              />
            </div>

            <div>
              <div style={{ fontSize: '11.5px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                By When
              </div>
              <div
                style={{
                  display: 'flex',
                  height: '38px',
                  borderRadius: '6px',
                  border: '1px solid #d5dde7',
                  background: '#ffffff',
                  overflow: 'hidden',
                }}
              >
                <input
                  type="number"
                  min="1"
                  value={byWhenCount}
                  onChange={(e) => setByWhenCount(e.target.value)}
                  style={{ width: '50%', border: 'none', padding: '0 10px', outline: 'none', fontSize: '13px' }}
                />
                <select
                  value={byWhenUnit}
                  onChange={(e) => setByWhenUnit(e.target.value)}
                  style={{
                    width: '50%',
                    border: 'none',
                    borderLeft: '1px solid #e2e8f0',
                    padding: '0 8px',
                    background: '#ffffff',
                    fontSize: '12.5px',
                    color: '#475569',
                    outline: 'none',
                  }}
                >
                  <option value="">Select</option>
                  <option value="Days">Days</option>
                  <option value="Weeks">Weeks</option>
                  <option value="Months">Months</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Next Visit * */}
        <div style={fieldRowGrid}>
          <div style={fieldLabelCol}>
            <span>
              Next Visit <span style={{ color: '#dc2626' }}>*</span>
            </span>
            <div style={miniToolRow}>
              <Pencil size={12} />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <input
              type="number"
              min="1"
              value={nextOffsetCount}
              onChange={(e) => {
                setNextOffsetCount(e.target.value);
                const computed = addOffsetToToday(e.target.value, nextOffsetUnit);
                if (computed) setNextVisitDate(computed);
              }}
              placeholder="No of"
              style={{
                width: '120px',
                height: '38px',
                padding: '0 12px',
                borderRadius: '6px',
                border: '1px solid #d5dde7',
                background: '#ffffff',
                fontSize: '13px',
                outline: 'none',
              }}
            />

            <div
              style={{
                display: 'inline-flex',
                height: '38px',
                borderRadius: '6px',
                border: '1px solid #d5dde7',
                overflow: 'hidden',
                background: '#ffffff',
              }}
            >
              {['Days', 'Weeks', 'Months'].map((unit, idx) => {
                const active = nextOffsetUnit === unit;
                return (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => {
                      setNextOffsetUnit(unit);
                      const computed = addOffsetToToday(nextOffsetCount, unit);
                      if (computed) setNextVisitDate(computed);
                    }}
                    style={{
                      padding: '0 12px',
                      border: 'none',
                      borderLeft: idx > 0 ? '1px solid #e2e8f0' : 'none',
                      background: active ? '#eff6ff' : '#ffffff',
                      color: active ? '#2563eb' : '#475569',
                      fontSize: '12.5px',
                      fontWeight: active ? 700 : 500,
                      cursor: 'pointer',
                    }}
                  >
                    {unit}
                  </button>
                );
              })}
            </div>

            <span style={{ fontSize: '12.5px', color: '#64748b' }}>Or</span>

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
                height: '38px',
                padding: '0 14px',
                borderRadius: '6px',
                border: '1px solid #d5dde7',
                background: '#ffffff',
                fontSize: '13px',
                color: nextVisitDate ? '#1e293b' : '#94a3b8',
                cursor: 'pointer',
              }}
            >
              <Calendar size={14} color="#94a3b8" />
              <span>{nextVisitDate || 'select date'}</span>
              <input
                type="date"
                value={nextVisitDate}
                onChange={(e) => setNextVisitDate(e.target.value)}
                style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
              />
            </div>
          </div>
        </div>

        {/* Referred to * */}
        <div style={fieldRowGrid}>
          <div style={fieldLabelCol}>
            <span>
              Referred to <span style={{ color: '#dc2626' }}>*</span>
            </span>
            <div style={miniToolRow}>
              <Pencil size={12} />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '14px', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: '11.5px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                Doctor Name
              </div>
              <div
                style={{
                  display: 'flex',
                  height: '38px',
                  borderRadius: '6px',
                  border: '1px solid #d5dde7',
                  background: '#ffffff',
                  overflow: 'hidden',
                }}
              >
                <span
                  style={{
                    padding: '0 10px',
                    display: 'grid',
                    placeItems: 'center',
                    background: '#f8fafc',
                    color: '#2563eb',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    borderRight: '1px solid #e2e8f0',
                  }}
                >
                  Dr.
                </span>
                <input
                  value={refDoctorName}
                  onChange={(e) => setRefDoctorName(e.target.value)}
                  placeholder="Doctor Name"
                  style={{ border: 'none', padding: '0 10px', width: '135px', fontSize: '13px', outline: 'none' }}
                />
                <select
                  value={refSpeciality}
                  onChange={(e) => setRefSpeciality(e.target.value)}
                  style={{
                    border: 'none',
                    borderLeft: '1px solid #e2e8f0',
                    padding: '0 10px',
                    background: '#ffffff',
                    fontSize: '12.5px',
                    color: '#475569',
                    outline: 'none',
                  }}
                >
                  <option value="">Speciality</option>
                  <option value="Developmental Pediatrics">Developmental Pediatrics</option>
                  <option value="Speech Therapy">Speech Therapy</option>
                  <option value="Occupational Therapy">Occupational Therapy</option>
                  <option value="Child Psychology">Child Psychology</option>
                </select>
              </div>
            </div>

            <div>
              <div style={{ fontSize: '11.5px', fontWeight: 600, color: '#475569', marginBottom: '4px' }}>
                Phone No
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div
                  style={{
                    display: 'flex',
                    height: '38px',
                    borderRadius: '6px',
                    border: '1px solid #d5dde7',
                    background: '#ffffff',
                    overflow: 'hidden',
                  }}
                >
                  <span
                    style={{
                      padding: '0 10px',
                      display: 'grid',
                      placeItems: 'center',
                      background: '#f8fafc',
                      color: '#2563eb',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      borderRight: '1px solid #e2e8f0',
                    }}
                  >
                    +91
                  </span>
                  <input
                    value={refPhone}
                    onChange={(e) => setRefPhone(e.target.value)}
                    placeholder="Number"
                    style={{ border: 'none', padding: '0 10px', width: '110px', fontSize: '13px', outline: 'none' }}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!refDoctorName.trim()) return;
                    setExtraReferrals((prev) => [
                      ...prev,
                      `Dr. ${refDoctorName.trim()}${refSpeciality ? ` (${refSpeciality})` : ''}`,
                    ]);
                    setRefDoctorName('');
                    setRefPhone('');
                  }}
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#334155',
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer',
                  }}
                  title="Add referral"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            {extraReferrals.length > 0 && (
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {extraReferrals.map((r, i) => (
                  <span key={i} style={yellowChipStyle}>
                    {r}
                    <X
                      size={12}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setExtraReferrals((prev) => prev.filter((_, idx) => idx !== i))}
                    />
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* STICKY BOTTOM ACTION BAR (matching screenshot) */}
      <div
        style={{
          background: '#ffffff',
          borderTop: '1px solid #d5dde7',
          padding: '10px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: '12px',
          flexWrap: 'wrap',
          position: 'sticky',
          bottom: 0,
          zIndex: 25,
        }}
      >
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          aria-label="Prescription Language"
          style={{
            height: '34px',
            padding: '0 10px',
            borderRadius: '6px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            fontSize: '12.5px',
            color: '#334155',
            outline: 'none',
          }}
        >
          <option value="English">English</option>
          <option value="Marathi">Marathi</option>
          <option value="Hindi">Hindi</option>
        </select>

        <button
          type="button"
          onClick={() => onNotify?.('Prescription shared on WhatsApp.')}
          style={footerIconBtnStyle}
          title="Share on WhatsApp"
        >
          <MessageCircle size={17} color="#16a34a" />
        </button>

        <button
          type="button"
          onClick={() => onNotify?.('Prescription emailed to patient.')}
          style={footerIconBtnStyle}
          title="Email Prescription"
        >
          <Mail size={17} color="#2563eb" />
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          style={footerIconBtnStyle}
          title="Print Prescription"
        >
          <Printer size={17} color="#475569" />
        </button>

        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          disabled={saving}
          onClick={() => handleSubmit(false)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            height: '36px',
            padding: '0 16px',
            borderRadius: '6px',
            border: 'none',
            background: '#1d4ed8',
            color: '#ffffff',
            fontSize: '13px',
            fontWeight: 600,
            cursor: saving ? 'wait' : 'pointer',
          }}
        >
          <Save size={14} />
          {saving ? 'Saving...' : 'Save'}
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          disabled={saving}
          onClick={() => handleSubmit(true)}
          style={{
            height: '36px',
            padding: '0 18px',
            borderRadius: '6px',
            border: 'none',
            background: '#ef4444',
            color: '#ffffff',
            fontSize: '13px',
            fontWeight: 600,
            cursor: saving ? 'wait' : 'pointer',
          }}
        >
          End Consultation
        </motion.button>
      </div>
    </motion.div>
  );
}

const topToolLinkStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  background: 'transparent',
  border: 'none',
  color: '#475569',
  fontSize: '12.5px',
  fontWeight: 500,
  cursor: 'pointer',
};

const fieldRowGrid = {
  display: 'grid',
  gridTemplateColumns: '140px minmax(0, 1fr)',
  gap: '14px',
  alignItems: 'center',
};

const fieldLabelCol = {
  textAlign: 'center',
  fontSize: '12.5px',
  fontWeight: 600,
  color: '#334155',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '4px',
};

const miniToolRow = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '8px',
  color: '#64748b',
};

const chipBoxStyle = {
  minHeight: '42px',
  padding: '6px 10px',
  borderRadius: '6px',
  border: '1px solid #d5dde7',
  background: '#ffffff',
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '6px',
};

const yellowChipStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '4px 9px',
  borderRadius: '4px',
  background: '#fef3c7',
  border: '1px solid #fde68a',
  color: '#334155',
  fontSize: '11.5px',
  fontWeight: 600,
};

const chipInputStyle = {
  flex: 1,
  minWidth: '140px',
  border: 'none',
  outline: 'none',
  fontSize: '13px',
  color: '#1e293b',
  background: 'transparent',
};

const rxTdStyle = {
  padding: '7px 8px',
  borderRight: '1px solid #e2e8f0',
  verticalAlign: 'middle',
};

const tableInputStyle = {
  width: '100%',
  border: 'none',
  outline: 'none',
  background: 'transparent',
  fontSize: '12.5px',
  color: '#334155',
};

const tableSelectStyle = {
  width: '100%',
  border: 'none',
  outline: 'none',
  background: 'transparent',
  fontSize: '12.5px',
  color: '#334155',
  cursor: 'pointer',
};

const footerIconBtnStyle = {
  width: '34px',
  height: '34px',
  borderRadius: '6px',
  border: '1px solid #e2e8f0',
  background: '#ffffff',
  display: 'grid',
  placeItems: 'center',
  cursor: 'pointer',
};
