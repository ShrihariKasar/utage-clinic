import React, { useEffect } from 'react';
import { CheckCircle2, Trash2, X } from 'lucide-react';

export function CenterNotificationModal({ message, onClose, title = 'Action Completed' }) {
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => {
      onClose?.();
    }, 3000);
    return () => clearTimeout(timer);
  }, [message, onClose]);

  if (!message) return null;

  const isError = /fail|error|invalid|required|denied/i.test(message);

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.45)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: 'max(8px, env(safe-area-inset-top)) 12px max(8px, env(safe-area-inset-bottom)) 12px',
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '400px',
          maxHeight: '100%',
          overflowY: 'auto',
          boxSizing: 'border-box',
          background: '#ffffff',
          borderRadius: '16px',
          padding: '22px 24px',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.3)',
          border: isError ? '1px solid #fecaca' : '1px solid #bbf7d0',
          display: 'grid',
          justifyItems: 'center',
          textAlign: 'center',
          gap: '12px',
          position: 'relative',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '12px',
            right: '12px',
            background: 'none',
            border: 'none',
            color: '#94a3b8',
            cursor: 'pointer',
            padding: '2px',
          }}
        >
          <X size={16} />
        </button>

        <div
          style={{
            width: '48px',
            height: '48px',
            borderRadius: '999px',
            background: isError ? '#fef2f2' : '#ecfdf5',
            color: isError ? '#dc2626' : '#059669',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <CheckCircle2 size={26} />
        </div>

        <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
          {isError ? 'Notice' : title}
        </div>
        <div style={{ fontSize: '13.5px', color: '#475569', lineHeight: 1.5 }}>{message}</div>

        <button
          type="button"
          onClick={onClose}
          style={{
            marginTop: '4px',
            padding: '8px 24px',
            borderRadius: '8px',
            border: 'none',
            background: isError ? '#dc2626' : '#1f2d52',
            color: '#ffffff',
            fontSize: '13px',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          OK
        </button>
      </div>
    </div>
  );
}

export function DeleteConfirmModal({
  isOpen,
  title = 'Confirm Delete',
  message = 'Do you really want to delete this item? This action cannot be undone.',
  confirmLabel = 'Yes, Delete',
  loading = false,
  onConfirm,
  onCancel,
}) {
  if (!isOpen) return null;

  return (
    <div
      onClick={onCancel}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: 'max(8px, env(safe-area-inset-top)) 12px max(8px, env(safe-area-inset-bottom)) 12px',
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '420px',
          maxHeight: '100%',
          overflowY: 'auto',
          boxSizing: 'border-box',
          background: '#ffffff',
          borderRadius: '16px',
          padding: '24px',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.35)',
          border: '1px solid #fecaca',
          display: 'grid',
          justifyItems: 'center',
          textAlign: 'center',
          gap: '12px',
        }}
      >
        <div
          style={{
            width: '50px',
            height: '50px',
            borderRadius: '999px',
            background: '#fef2f2',
            color: '#dc2626',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <Trash2 size={24} />
        </div>

        <div style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>{title}</div>
        <div style={{ fontSize: '13.5px', color: '#475569', lineHeight: 1.5 }}>{message}</div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '6px' }}>
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            style={{
              padding: '8px 18px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#334155',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            style={{
              padding: '8px 18px',
              borderRadius: '8px',
              border: 'none',
              background: '#dc2626',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: 600,
              cursor: loading ? 'wait' : 'pointer',
            }}
          >
            {loading ? 'Deleting...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
