import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Download,
  ExternalLink,
  FileImage,
  FileText,
  HardDrive,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { getDocumentFileBlob } from '../utils/db';
import {
  formatDisplayDate,
  getDocumentFileType,
  triggerBlobDownload,
} from '../utils/fileHelpers';

export default function DocumentModal({
  doc,
  onClose,
  onToggleOrganized,
  onRequestDelete,
}) {
  const [blobRecord, setBlobRecord] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState('');

  const fileType = getDocumentFileType(doc);
  const isImage = fileType === 'JPG' || fileType === 'PNG';
  const isPdf = fileType === 'PDF';

  useEffect(() => {
    if (!doc) return undefined;

    let active = true;
    let objectUrl = '';

    async function loadFile() {
      setLoadingPreview(true);
      setPreviewError('');
      setBlobRecord(null);
      setPreviewUrl('');

      try {
        const record = await getDocumentFileBlob(doc.id);
        if (!active) return;

        if (record?.blob) {
          objectUrl = URL.createObjectURL(record.blob);
          setBlobRecord(record);
          setPreviewUrl(objectUrl);
        }
      } catch (err) {
        if (!active) return;
        setPreviewError(
          err?.message || 'Could not load stored file from IndexedDB.'
        );
      } finally {
        if (active) setLoadingPreview(false);
      }
    }

    loadFile();

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [doc]);

  if (!doc) return null;

  const handleDownload = () => {
    if (!blobRecord?.blob) return;
    triggerBlobDownload(
      blobRecord.blob,
      doc.originalFileName || doc.name
    );
  };

  return (
    <div
      className="dv-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="doc-detail-title"
      onClick={onClose}
    >
      <div className="dv-modal dv-modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="dv-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <span className={`dv-pdf-badge ${isImage ? 'is-image' : ''}`}>
              {isImage ? <FileImage size={16} /> : <FileText size={16} />}
            </span>
            <h3
              id="doc-detail-title"
              className="dv-modal-title"
              style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {doc.name}
            </h3>
          </div>
          <button
            type="button"
            className="dv-close-btn"
            onClick={onClose}
            aria-label="Close document details"
          >
            <X size={16} />
          </button>
        </div>

        {/* File Preview Area */}
        <div className="dv-preview-container">
          {loadingPreview ? (
            <div className="dv-preview-state">
              <Loader2 size={20} className="dv-spin" />
              <span>Loading preview from local storage...</span>
            </div>
          ) : previewError ? (
            <div className="dv-preview-state is-error">
              <AlertCircle size={18} />
              <span>{previewError}</span>
            </div>
          ) : previewUrl && isImage ? (
            <img
              src={previewUrl}
              alt={doc.name}
              className="dv-preview-image"
            />
          ) : previewUrl && isPdf ? (
            <div className="dv-preview-pdf-wrap">
              <iframe
                title={`Preview of ${doc.name}`}
                src={previewUrl}
                className="dv-preview-iframe"
              />
              <a
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="dv-preview-external"
              >
                <ExternalLink size={12} />
                Open PDF in new tab
              </a>
            </div>
          ) : (
            <div className="dv-preview-state">
              <HardDrive size={18} />
              <span>
                Sample reference entry — upload a PDF, JPG, or PNG file to
                preview and download the original file.
              </span>
            </div>
          )}
        </div>

        <div className="dv-detail-grid">
          <div>
            <div className="dv-detail-label">Category</div>
            <div className="dv-detail-value">{doc.category}</div>
          </div>
          <div>
            <div className="dv-detail-label">File Type & Size</div>
            <div className="dv-detail-value">
              {fileType} · {doc.sizeMB.toFixed(1)} MB
            </div>
          </div>
          <div>
            <div className="dv-detail-label">Upload Date</div>
            <div className="dv-detail-value">
              {formatDisplayDate(doc.uploadedAt)}
            </div>
          </div>
          <div>
            <div className="dv-detail-label">Status</div>
            <div
              className="dv-detail-value"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            >
              <CheckCircle2
                size={13}
                color={doc.organized ? '#16a34a' : '#9ca3af'}
              />
              {doc.organized ? 'Organized' : 'Needs Review'}
            </div>
          </div>
        </div>

        {doc.expiringSoon && (
          <div className="dv-expiry-pill">
            <CalendarClock size={14} />
            <span>{doc.expiryNote || 'Expiring soon'}</span>
          </div>
        )}

        <div className="dv-modal-actions dv-modal-actions-spread">
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="dv-btn-secondary"
              style={{ color: '#dc2626' }}
              onClick={() => onRequestDelete(doc)}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <Trash2 size={14} />
                Delete
              </span>
            </button>
            <button
              type="button"
              className="dv-btn-secondary"
              onClick={() => onToggleOrganized(doc.id)}
            >
              {doc.organized ? 'Unorganize' : 'Organize'}
            </button>
          </div>

          <button
            type="button"
            className="dv-btn-primary"
            onClick={handleDownload}
            disabled={!blobRecord?.blob}
            title={
              blobRecord?.blob
                ? 'Download original file'
                : 'Sample records have no attached binary file'
            }
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Download size={14} />
              Download
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
