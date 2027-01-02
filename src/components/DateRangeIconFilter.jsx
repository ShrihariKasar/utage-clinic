import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, CalendarCheck, ChevronLeft, ChevronRight, X } from 'lucide-react';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export function isDateInRange(rawDate, startDate = '', endDate = '') {
  const iso = String(rawDate || '').slice(0, 10);
  if (!startDate && !endDate) return true;
  if (!iso) return false;
  if (startDate && iso < startDate) return false;
  if (endDate && iso > endDate) return false;
  return true;
}

const getTodayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const toIso = (y, m, d) =>
  `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

const shiftDaysIso = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return toIso(d.getFullYear(), d.getMonth(), d.getDate());
};

const formatShortLabel = (iso) => {
  if (!iso) return 'Any';
  const [y, m, d] = String(iso).split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${String(d).padStart(2, '0')} ${MONTHS[m - 1].slice(0, 3)} ${y}`;
};

const parseYearMonth = (iso) => {
  if (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m] = iso.split('-').map(Number);
    return { year: y, month: m - 1 };
  }
  const d = new Date();
  return { year: d.getFullYear(), month: d.getMonth() };
};

export default function DateRangeIconFilter({
  startDate = '',
  endDate = '',
  onStartChange,
  onEndChange,
  height = 34,
}) {
  const [openField, setOpenField] = useState(null); // 'start' | 'end' | null
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const wrapRef = useRef(null);
  const popRef = useRef(null);

  const todayIso = getTodayIso();
  const isTodayActive = startDate === todayIso && endDate === todayIso;
  const hasRange = Boolean(startDate || endDate);

  const openPopover = (field, e) => {
    e.stopPropagation();
    if (openField === field) {
      setOpenField(null);
      return;
    }
    const seed = parseYearMonth(field === 'end' ? (endDate || startDate) : (startDate || endDate));
    setViewYear(seed.year);
    setViewMonth(seed.month);

    const rect = wrapRef.current?.getBoundingClientRect();
    if (rect) {
      const popW = 286;
      const popH = 376;
      let left = rect.left;
      if (left + popW > window.innerWidth - 10) left = window.innerWidth - popW - 10;
      if (left < 10) left = 10;
      let top = rect.bottom + 6;
      if (top + popH > window.innerHeight - 10) {
        top = Math.max(10, rect.top - popH - 6);
      }
      setCoords({ top, left });
    }
    setOpenField(field);
  };

  useEffect(() => {
    if (!openField) return;
    const onDocClick = (ev) => {
      if (wrapRef.current?.contains(ev.target)) return;
      if (popRef.current?.contains(ev.target)) return;
      setOpenField(null);
    };
    const onKey = (ev) => {
      if (ev.key === 'Escape') setOpenField(null);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [openField]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrev = new Date(viewYear, viewMonth, 0).getDate();
    const cells = [];

    for (let i = firstDay - 1; i >= 0; i--) {
      const day = daysInPrev - i;
      const pm = viewMonth === 0 ? 11 : viewMonth - 1;
      const py = viewMonth === 0 ? viewYear - 1 : viewYear;
      cells.push({ iso: toIso(py, pm, day), day, currentMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ iso: toIso(viewYear, viewMonth, d), day: d, currentMonth: true });
    }
    while (cells.length % 7 !== 0 || cells.length < 42) {
      const day = cells.length - (firstDay + daysInMonth) + 1;
      const nm = viewMonth === 11 ? 0 : viewMonth + 1;
      const ny = viewMonth === 11 ? viewYear + 1 : viewYear;
      cells.push({ iso: toIso(ny, nm, day), day, currentMonth: false });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const handleDayClick = (iso) => {
    if (openField === 'start') {
      onStartChange?.(iso);
      if (endDate && iso > endDate) {
        onEndChange?.(iso);
      }
      setOpenField('end');
      return;
    }
    if (openField === 'end') {
      if (startDate && iso < startDate) {
        onStartChange?.(iso);
        onEndChange?.(startDate);
      } else {
        onEndChange?.(iso);
      }
      setOpenField(null);
    }
  };

  const applyPreset = (s, e) => {
    onStartChange?.(s);
    onEndChange?.(e);
    setOpenField(null);
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const yearOptions = useMemo(() => {
    const cur = new Date().getFullYear();
    const list = [];
    for (let y = cur - 5; y <= cur + 5; y++) list.push(y);
    return list;
  }, []);

  const iconBtnStyle = (active, isOpen) => ({
    position: 'relative',
    height: `${height}px`,
    width: `${height}px`,
    borderRadius: '8px',
    border: `1px solid ${isOpen ? '#1f2d52' : active ? '#0f4c5c' : '#cbd5e1'}`,
    background: isOpen ? '#1f2d52' : active ? '#e6f4f6' : '#ffffff',
    color: isOpen ? '#ffffff' : active ? '#0f4c5c' : '#475569',
    display: 'inline-grid',
    placeItems: 'center',
    cursor: 'pointer',
    flexShrink: 0,
    padding: 0,
  });

  return (
    <div ref={wrapRef} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
      <button
        type="button"
        onClick={(e) => openPopover('start', e)}
        title={startDate ? `Start Date: ${formatShortLabel(startDate)}` : 'Pick Start Date'}
        aria-label="Start date filter"
        style={iconBtnStyle(Boolean(startDate), openField === 'start')}
      >
        <Calendar size={15} />
        {startDate && openField !== 'start' && (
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
        onClick={(e) => openPopover('end', e)}
        title={endDate ? `End Date: ${formatShortLabel(endDate)}` : 'Pick End Date'}
        aria-label="End date filter"
        style={iconBtnStyle(Boolean(endDate), openField === 'end')}
      >
        <CalendarCheck size={15} />
        {endDate && openField !== 'end' && (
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

      <button
        type="button"
        onClick={() => applyPreset(todayIso, todayIso)}
        title="Filter Today"
        style={{
          height: `${height}px`,
          padding: '0 9px',
          borderRadius: '8px',
          border: `1px solid ${isTodayActive ? '#0f4c5c' : '#cbd5e1'}`,
          background: isTodayActive ? '#0f4c5c' : '#ffffff',
          color: isTodayActive ? '#ffffff' : '#334155',
          fontSize: '11.5px',
          fontWeight: 700,
          cursor: 'pointer',
          whiteSpace: 'nowrap',
          flexShrink: 0,
        }}
      >
        Today
      </button>

      {hasRange && (
        <button
          type="button"
          onClick={() => applyPreset('', '')}
          title="Clear date filter (All Dates)"
          aria-label="Clear date filter"
          style={{
            height: `${height}px`,
            width: '24px',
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

      {openField && (
        <div
          ref={popRef}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: `${coords.top}px`,
            left: `${coords.left}px`,
            width: '286px',
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '12px',
            boxShadow: '0 18px 44px rgba(15, 23, 42, 0.24)',
            padding: '10px',
            zIndex: 1300,
            display: 'grid',
            gap: '8px',
          }}
        >
          {/* Start / End Switcher */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
            <button
              type="button"
              onClick={() => setOpenField('start')}
              style={{
                padding: '5px 7px',
                borderRadius: '8px',
                border: `1px solid ${openField === 'start' ? '#0f4c5c' : '#e2e8f0'}`,
                background: openField === 'start' ? '#e6f4f6' : '#f8fafc',
                color: openField === 'start' ? '#0f4c5c' : '#475569',
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              <div style={{ fontSize: '9.5px', fontWeight: 700, textTransform: 'uppercase', opacity: 0.8 }}>Start Date</div>
              <div style={{ fontSize: '11.5px', fontWeight: 800, marginTop: '1px' }}>{formatShortLabel(startDate)}</div>
            </button>
            <button
              type="button"
              onClick={() => setOpenField('end')}
              style={{
                padding: '5px 7px',
                borderRadius: '8px',
                border: `1px solid ${openField === 'end' ? '#0284c7' : '#e2e8f0'}`,
                background: openField === 'end' ? '#e0f2fe' : '#f8fafc',
                color: openField === 'end' ? '#0369a1' : '#475569',
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              <div style={{ fontSize: '9.5px', fontWeight: 700, textTransform: 'uppercase', opacity: 0.8 }}>End Date</div>
              <div style={{ fontSize: '11.5px', fontWeight: 800, marginTop: '1px' }}>{formatShortLabel(endDate)}</div>
            </button>
          </div>

          {/* Quick Presets */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
            {[
              { label: 'Today', s: todayIso, e: todayIso },
              { label: 'Yesterday', s: shiftDaysIso(-1), e: shiftDaysIso(-1) },
              { label: 'Last 7d', s: shiftDaysIso(-6), e: todayIso },
              {
                label: 'This Month',
                s: toIso(new Date().getFullYear(), new Date().getMonth(), 1),
                e: todayIso,
              },
              { label: 'All', s: '', e: '' },
            ].map((p) => {
              const active = startDate === p.s && endDate === p.e;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p.s, p.e)}
                  style={{
                    padding: '3px 7px',
                    borderRadius: '999px',
                    border: `1px solid ${active ? '#0f4c5c' : '#e2e8f0'}`,
                    background: active ? '#0f4c5c' : '#f8fafc',
                    color: active ? '#ffffff' : '#334155',
                    fontSize: '10.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* Month / Year Navigation */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
            <button
              type="button"
              onClick={prevMonth}
              style={{ width: '28px', height: '28px', borderRadius: '7px', border: '1px solid #e2e8f0', background: '#fff', color: '#334155', display: 'grid', placeItems: 'center', cursor: 'pointer', padding: 0 }}
            >
              <ChevronLeft size={15} />
            </button>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <select
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                style={{ height: '28px', borderRadius: '7px', border: '1px solid #e2e8f0', fontSize: '12px', fontWeight: 700, color: '#0f172a', padding: '0 4px', background: '#fff' }}
              >
                {MONTHS.map((m, i) => (
                  <option key={m} value={i}>{m.slice(0, 3)}</option>
                ))}
              </select>
              <select
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                style={{ height: '28px', borderRadius: '7px', border: '1px solid #e2e8f0', fontSize: '12px', fontWeight: 700, color: '#0f172a', padding: '0 4px', background: '#fff' }}
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={nextMonth}
              style={{ width: '28px', height: '28px', borderRadius: '7px', border: '1px solid #e2e8f0', background: '#fff', color: '#334155', display: 'grid', placeItems: 'center', cursor: 'pointer', padding: 0 }}
            >
              <ChevronRight size={15} />
            </button>
          </div>

          {/* Weekday Headers */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '2px', textAlign: 'center' }}>
            {WEEKDAYS.map((wd) => (
              <div key={wd} style={{ fontSize: '10.5px', fontWeight: 700, color: '#64748b', padding: '2px 0' }}>
                {wd}
              </div>
            ))}
          </div>

          {/* Day Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '2px' }}>
            {calendarCells.map((cell) => {
              const isStart = startDate && cell.iso === startDate;
              const isEnd = endDate && cell.iso === endDate;
              const inRange =
                startDate && endDate && cell.iso > startDate && cell.iso < endDate;
              const isToday = cell.iso === todayIso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => handleDayClick(cell.iso)}
                  style={{
                    height: '30px',
                    borderRadius: isStart || isEnd ? '8px' : inRange ? '4px' : '7px',
                    border: isToday && !isStart && !isEnd ? '1.5px solid #0f4c5c' : 'none',
                    background: isStart
                      ? '#0f4c5c'
                      : isEnd
                      ? '#0284c7'
                      : inRange
                      ? '#e0f2fe'
                      : 'transparent',
                    color:
                      isStart || isEnd
                        ? '#ffffff'
                        : cell.currentMonth
                        ? '#0f172a'
                        : '#94a3b8',
                    fontSize: '12px',
                    fontWeight: isStart || isEnd || isToday ? 800 : 500,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          {/* Footer Actions */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '6px', borderTop: '1px solid #f1f5f9' }}>
            <button
              type="button"
              onClick={() => applyPreset('', '')}
              style={{ border: 'none', background: 'transparent', color: '#64748b', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', padding: '2px 4px' }}
            >
              Clear
            </button>
            <div style={{ display: 'inline-flex', gap: '6px' }}>
              <button
                type="button"
                onClick={() => applyPreset(todayIso, todayIso)}
                style={{ border: '1px solid #0f4c5c', background: '#e6f4f6', color: '#0f4c5c', borderRadius: '7px', padding: '4px 10px', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setOpenField(null)}
                style={{ border: 'none', background: '#1f2d52', color: '#ffffff', borderRadius: '7px', padding: '4px 10px', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
