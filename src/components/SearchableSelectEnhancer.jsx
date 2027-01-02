import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Search, X } from 'lucide-react';

function readSelectOptions(selectEl) {
  const items = [];
  if (!selectEl) return items;

  const pushOption = (opt, groupLabel = '') => {
    items.push({
      value: opt.value,
      label: (opt.textContent || opt.label || opt.value || '').trim(),
      disabled: Boolean(opt.disabled),
      groupLabel,
    });
  };

  Array.from(selectEl.children).forEach((child) => {
    if (child.tagName === 'OPTGROUP') {
      const grp = child.label || '';
      Array.from(child.children).forEach((sub) => {
        if (sub.tagName === 'OPTION') pushOption(sub, grp);
      });
    } else if (child.tagName === 'OPTION') {
      pushOption(child);
    }
  });

  return items;
}

function computePopoverRect(selectEl) {
  const rect = selectEl.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const margin = 10;
  const idealWidth = Math.max(rect.width, vw <= 520 ? Math.min(vw - margin * 2, 340) : 260);
  const width = Math.min(idealWidth, vw - margin * 2);

  let left = rect.left;
  if (left + width > vw - margin) {
    left = vw - margin - width;
  }
  if (left < margin) left = margin;

  const spaceBelow = vh - rect.bottom - margin;
  const spaceAbove = rect.top - margin;
  const openAbove = spaceBelow < 220 && spaceAbove > spaceBelow;
  const maxListHeight = Math.max(120, Math.min(280, (openAbove ? spaceAbove : spaceBelow) - 56));

  if (openAbove) {
    return {
      left,
      width,
      bottom: vh - rect.top + 4,
      top: 'auto',
      maxListHeight,
    };
  }
  return {
    left,
    width,
    top: rect.bottom + 4,
    bottom: 'auto',
    maxListHeight,
  };
}

function dispatchNativeSelectChange(selectEl, nextValue) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value')?.set;
  if (setter) {
    setter.call(selectEl, nextValue);
  } else {
    selectEl.value = nextValue;
  }
  selectEl.dispatchEvent(new Event('input', { bubbles: true }));
  selectEl.dispatchEvent(new Event('change', { bubbles: true }));
}

export default function SearchableSelectEnhancer() {
  const [active, setActive] = useState(null); // { el, options, currentValue, rect }
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);

  const popoverRef = useRef(null);
  const searchInputRef = useRef(null);
  const activeElRef = useRef(null);
  const listRef = useRef(null);

  activeElRef.current = active?.el || null;

  const closePopover = (refocusSelect = false) => {
    const prevEl = activeElRef.current;
    setActive(null);
    setQuery('');
    setHighlightIdx(0);
    if (refocusSelect && prevEl && typeof prevEl.focus === 'function') {
      try {
        prevEl.focus({ preventScroll: true });
      } catch {
        // ignore
      }
    }
  };

  const openForSelect = (selectEl) => {
    if (!selectEl || selectEl.disabled || selectEl.multiple) return;
    if (selectEl.getAttribute('data-no-search') === 'true') return;
    if (Number(selectEl.size || 0) > 1) return;

    const options = readSelectOptions(selectEl);
    if (options.length === 0) return;

    if (activeElRef.current === selectEl) {
      closePopover(false);
      return;
    }

    const rect = computePopoverRect(selectEl);
    const currentValue = selectEl.value;
    setQuery('');
    const curIdx = Math.max(0, options.findIndex((o) => o.value === currentValue && !o.disabled));
    setHighlightIdx(curIdx);
    setActive({ el: selectEl, options, currentValue, rect });
  };

  useEffect(() => {
    const handleMouseDown = (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;

      // Ignore clicks inside our own search popover
      if (popoverRef.current && popoverRef.current.contains(target)) {
        return;
      }

      const selectEl = target.closest('select');
      if (selectEl && !selectEl.disabled && !selectEl.multiple && selectEl.getAttribute('data-no-search') !== 'true' && Number(selectEl.size || 0) <= 1) {
        e.preventDefault();
        e.stopPropagation();
        openForSelect(selectEl);
        return;
      }

      // Clicking anywhere else closes the open popover
      if (activeElRef.current) {
        closePopover(false);
      }
    };

    const handleClick = (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      if (popoverRef.current && popoverRef.current.contains(target)) return;
      const selectEl = target.closest('select');
      if (selectEl && !selectEl.disabled && !selectEl.multiple && selectEl.getAttribute('data-no-search') !== 'true' && Number(selectEl.size || 0) <= 1) {
        // Prevent mobile browsers from triggering the native picker after mousedown
        e.preventDefault();
      }
    };

    const handleKeyDown = (e) => {
      const target = e.target;
      if (activeElRef.current) {
        if (e.key === 'Escape') {
          e.preventDefault();
          closePopover(true);
        }
        return;
      }
      if (
        target instanceof HTMLSelectElement &&
        !target.disabled &&
        !target.multiple &&
        target.getAttribute('data-no-search') !== 'true' &&
        Number(target.size || 0) <= 1 &&
        (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown')
      ) {
        e.preventDefault();
        openForSelect(target);
      }
    };

    const handleResize = () => {
      if (activeElRef.current) {
        setActive((prev) =>
          prev ? { ...prev, rect: computePopoverRect(prev.el) } : null
        );
      }
    };

    const handleScroll = (e) => {
      if (!activeElRef.current) return;
      if (popoverRef.current && e.target instanceof Node && popoverRef.current.contains(e.target)) {
        return;
      }
      if (!document.body.contains(activeElRef.current)) {
        closePopover(false);
        return;
      }
      setActive((prev) =>
        prev ? { ...prev, rect: computePopoverRect(prev.el) } : null
      );
    };

    document.addEventListener('mousedown', handleMouseDown, true);
    document.addEventListener('click', handleClick, true);
    document.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown, true);
      document.removeEventListener('click', handleClick, true);
      document.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, []);

  useEffect(() => {
    if (active) {
      const id = setTimeout(() => {
        searchInputRef.current?.focus({ preventScroll: true });
      }, 0);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [active?.el]);

  const filtered = useMemo(() => {
    if (!active) return [];
    const q = query.trim().toLowerCase();
    if (!q) return active.options;
    const tokens = q.split(/\s+/).filter(Boolean);
    return active.options.filter((opt) => {
      const hay = `${opt.label} ${opt.value} ${opt.groupLabel}`.toLowerCase();
      return tokens.every((tk) => hay.includes(tk));
    });
  }, [active, query]);

  useEffect(() => {
    setHighlightIdx((prev) => {
      if (filtered.length === 0) return 0;
      if (prev >= filtered.length) return 0;
      return prev;
    });
  }, [filtered.length]);

  useEffect(() => {
    if (!active || !listRef.current) return;
    const el = listRef.current.querySelector(`[data-opt-idx="${highlightIdx}"]`);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightIdx, active]);

  const handleChoose = (opt) => {
    if (!active?.el || opt.disabled) return;
    const targetEl = active.el;
    closePopover(false);
    dispatchNativeSelectChange(targetEl, opt.value);
  };

  if (!active) return null;

  let lastGroup = '';

  return createPortal(
    <div
      ref={popoverRef}
      role="listbox"
      style={{
        position: 'fixed',
        left: `${active.rect.left}px`,
        width: `${active.rect.width}px`,
        top: active.rect.top === 'auto' ? 'auto' : `${active.rect.top}px`,
        bottom: active.rect.bottom === 'auto' ? 'auto' : `${active.rect.bottom}px`,
        background: '#ffffff',
        border: '1px solid #cbd5e1',
        borderRadius: '10px',
        boxShadow: '0 16px 40px rgba(15, 23, 42, 0.22)',
        zIndex: 100050,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: 'inherit',
      }}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Search Input Header */}
      <div
        style={{
          padding: '7px 8px',
          borderBottom: '1px solid #e2e8f0',
          background: '#f8fafc',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
        }}
      >
        <Search size={14} color="#64748b" style={{ flexShrink: 0 }} />
        <input
          ref={searchInputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setHighlightIdx(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setHighlightIdx((i) => (filtered.length ? (i + 1) % filtered.length : 0));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setHighlightIdx((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              const pick = filtered[highlightIdx];
              if (pick && !pick.disabled) handleChoose(pick);
            } else if (e.key === 'Escape') {
              e.preventDefault();
              closePopover(true);
            }
          }}
          placeholder="Search..."
          style={{
            flex: 1,
            minWidth: 0,
            height: '28px',
            border: 'none',
            background: 'transparent',
            outline: 'none',
            fontSize: '12.5px',
            color: '#0f172a',
            caretColor: 'auto',
          }}
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              searchInputRef.current?.focus();
            }}
            aria-label="Clear search"
            style={{
              border: 'none',
              background: 'transparent',
              color: '#64748b',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
              padding: '2px',
            }}
          >
            <X size={13} />
          </button>
        )}
      </div>

      {/* Options List */}
      <div
        ref={listRef}
        style={{
          maxHeight: `${active.rect.maxListHeight}px`,
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          padding: '4px',
        }}
      >
        {filtered.length === 0 ? (
          <div style={{ padding: '12px 10px', textAlign: 'center', fontSize: '12px', color: '#64748b' }}>
            No matching options
          </div>
        ) : (
          filtered.map((opt, idx) => {
            const showGroup = opt.groupLabel && opt.groupLabel !== lastGroup;
            if (showGroup) lastGroup = opt.groupLabel;
            const isSelected = opt.value === active.currentValue;
            const isHighlighted = idx === highlightIdx;
            return (
              <React.Fragment key={`${opt.value}-${idx}`}>
                {showGroup && (
                  <div
                    style={{
                      padding: '5px 8px 3px',
                      fontSize: '10.5px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      color: '#64748b',
                    }}
                  >
                    {opt.groupLabel}
                  </div>
                )}
                <button
                  type="button"
                  data-opt-idx={idx}
                  disabled={opt.disabled}
                  onMouseEnter={() => setHighlightIdx(idx)}
                  onClick={() => handleChoose(opt)}
                  style={{
                    width: '100%',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '7px 9px',
                    textAlign: 'left',
                    fontSize: '12.5px',
                    lineHeight: 1.35,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    cursor: opt.disabled ? 'not-allowed' : 'pointer',
                    background: isHighlighted
                      ? '#eff6ff'
                      : isSelected
                      ? '#f0fdf4'
                      : 'transparent',
                    color: opt.disabled
                      ? '#94a3b8'
                      : isSelected
                      ? '#047857'
                      : isHighlighted
                      ? '#1d4ed8'
                      : '#0f172a',
                    fontWeight: isSelected ? 700 : 500,
                  }}
                >
                  <span style={{ wordBreak: 'break-word' }}>{opt.label}</span>
                  {isSelected && <Check size={14} color="#059669" style={{ flexShrink: 0 }} />}
                </button>
              </React.Fragment>
            );
          })
        )}
      </div>
    </div>,
    document.body
  );
}
