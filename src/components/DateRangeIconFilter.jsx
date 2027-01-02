import React, { useRef } from 'react';
import { Calendar, CalendarCheck, X } from 'lucide-react';

export function isDateInRange(rawDate, startDate = '', endDate = '') {
  const iso = String(rawDate || '').slice(0, 10);
  if (!startDate && !endDate) return true;
  if (!iso) return false;
  if (startDate && iso < startDate) return false;
  if (endDate && iso > endDate) return false;
  return true;
}

export default function DateRangeIconFilter({
  startDate = '',
  endDate = '',
  onStartChange,
  onEndChange,
  height = 34,
}) {
  const startRef = useRef(null);
  const endRef = useRef(null);

  const openPicker = (ref) => {
    const el = ref.current;
    if (!el) return;
    if (typeof el.showPicker === 'function') {
      try {
        el.showPicker();
        return;
      } catch {
        // fallback to focus/click
      }
    }
    el.focus();
    el.click();
  };

  const hasRange = Boolean(startDate || endDate);

  const iconBtnStyle = (active) => ({
    position: 'relative',
    height: `${height}px`,
    width: `${height}px`,
    borderRadius: '8px',
    border: `1px solid ${active ? '#0f4c5c' : '#cbd5e1'}`,
    background: active ? '#e6f4f6' : '#ffffff',
    color: active ? '#0f4c5c' : '#475569',
    display: 'inline-grid',
    placeItems: 'center',
    cursor: 'pointer',
    flexShrink: 0,
    padding: 0,
  });

  const hiddenInputStyle = {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    opacity: 0,
    cursor: 'pointer',
    pointerEvents: 'none',
  };

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
      <button
        type="button"
        onClick={() => openPicker(startRef)}
        title={startDate ? `Start Date: ${startDate}` : 'Start Date'}
        aria-label="Start date filter"
        style={iconBtnStyle(Boolean(startDate))}
      >
        <Calendar size={15} />
        <input
          ref={startRef}
          type="date"
          value={startDate}
          onChange={(e) => onStartChange?.(e.target.value)}
          tabIndex={-1}
          style={hiddenInputStyle}
        />
        {startDate && (
          <span
            style={{
              position: 'absolute',
              top: '3px',
              right: '3px',
              width: '6px',
              height: '6px',
              borderRadius: '999px',
              background: '#059669',
            }}
          />
        )}
      </button>

      <button
        type="button"
        onClick={() => openPicker(endRef)}
        title={endDate ? `End Date: ${endDate}` : 'End Date'}
        aria-label="End date filter"
        style={iconBtnStyle(Boolean(endDate))}
      >
        <CalendarCheck size={15} />
        <input
          ref={endRef}
          type="date"
          value={endDate}
          min={startDate || undefined}
          onChange={(e) => onEndChange?.(e.target.value)}
          tabIndex={-1}
          style={hiddenInputStyle}
        />
        {endDate && (
          <span
            style={{
              position: 'absolute',
              top: '3px',
              right: '3px',
              width: '6px',
              height: '6px',
              borderRadius: '999px',
              background: '#0284c7',
            }}
          />
        )}
      </button>

      {hasRange && (
        <button
          type="button"
          onClick={() => {
            onStartChange?.('');
            onEndChange?.('');
          }}
          title="Clear date filter"
          aria-label="Clear date filter"
          style={{
            height: `${height}px`,
            width: '26px',
            borderRadius: '8px',
            border: '1px solid #e2e8f0',
            background: '#f8fafc',
            color: '#64748b',
            display: 'inline-grid',
            placeItems: 'center',
            cursor: 'pointer',
            flexShrink: 0,
            padding: 0,
          }}
        >
          <X size={13} />
        </button>
      )}
    </div>
  );
}
