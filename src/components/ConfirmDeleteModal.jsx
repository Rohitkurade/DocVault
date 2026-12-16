import React from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

export default function ConfirmDeleteModal({
  doc,
  isDeleting,
  onCancel,
  onConfirm,
}) {
  if (!doc) return null;

  return (
    <div
      className="dv-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-confirm-title"
      onClick={() => !isDeleting && onCancel()}
    >
      <div className="dv-modal" onClick={(e) => e.stopPropagation()}>
        <div className="dv-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="dv-confirm-icon">
              <AlertTriangle size={17} />
            </span>
            <h3 id="delete-confirm-title" className="dv-modal-title">
              Delete Document?
            </h3>
          </div>
          <button
            type="button"
            className="dv-close-btn"
            onClick={onCancel}
            disabled={isDeleting}
            aria-label="Cancel delete"
          >
            <X size={16} />
          </button>
        </div>

        <p className="dv-confirm-text">
          Are you sure you want to permanently remove{' '}
          <strong>{doc.name}</strong> from local IndexedDB prototype storage?
        </p>

        <div className="dv-modal-actions">
          <button
            type="button"
            className="dv-btn-secondary"
            onClick={onCancel}
            disabled={isDeleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="dv-btn-danger"
            onClick={onConfirm}
            disabled={isDeleting}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Trash2 size={14} />
              {isDeleting ? 'Deleting...' : 'Delete'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
