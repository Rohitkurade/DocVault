import React, { useState } from 'react';
import { AlertCircle, FileCheck2, HardDrive, Upload, X } from 'lucide-react';
import {
  normalizeDocumentName,
  validateUploadFile,
} from '../utils/fileHelpers';

export default function UploadModal({ categories, onClose, onUpload }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileMeta, setFileMeta] = useState(null);
  const [fileName, setFileName] = useState('');
  const [category, setCategory] = useState(categories[0]?.id || 'Identity');
  const [organized, setOrganized] = useState(true);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleFileInputChange = (event) => {
    const file = event.target.files?.[0];
    setError('');
    if (!file) {
      setSelectedFile(null);
      setFileMeta(null);
      return;
    }

    const validation = validateUploadFile(file);
    if (!validation.valid) {
      setSelectedFile(null);
      setFileMeta(null);
      setError(validation.error);
      event.target.value = '';
      return;
    }

    setSelectedFile(file);
    setFileMeta(validation);
    setFileName(file.name);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!selectedFile || !fileMeta) {
      setError('Please choose a PDF, JPG, or PNG file to upload.');
      return;
    }

    const normalizedName = normalizeDocumentName(
      fileName,
      fileMeta.defaultExt
    );
    if (!normalizedName) {
      setError('Please enter a document name.');
      return;
    }

    setIsSaving(true);
    try {
      await onUpload({
        file: selectedFile,
        name: normalizedName,
        originalFileName: selectedFile.name,
        category,
        fileType: fileMeta.fileType,
        mimeType: fileMeta.mimeType,
        sizeMB: Math.max(0.1, fileMeta.sizeMB),
        sizeBytes: selectedFile.size,
        organized,
      });
    } catch (err) {
      setError(err?.message || 'Failed to save document to local storage.');
      setIsSaving(false);
    }
  };

  return (
    <div
      className="dv-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
      onClick={() => !isSaving && onClose()}
    >
      <div className="dv-modal" onClick={(e) => e.stopPropagation()}>
        <div className="dv-modal-header">
          <h3 id="upload-modal-title" className="dv-modal-title">
            Upload Document
          </h3>
          <button
            type="button"
            className="dv-close-btn"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close upload dialog"
          >
            <X size={16} />
          </button>
        </div>

        <div className="dv-prototype-notice">
          <HardDrive size={14} />
          <span>
            Local prototype storage (IndexedDB) — saved in this browser only, not
            secure cloud storage.
          </span>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="dv-field">
            <label className="dv-label" htmlFor="sample-file-picker">
              Select PDF, JPG, or PNG file
            </label>
            <input
              id="sample-file-picker"
              type="file"
              className="dv-file-input"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={handleFileInputChange}
              disabled={isSaving}
            />
            {fileMeta && selectedFile && (
              <div className="dv-file-selected-chip">
                <FileCheck2 size={14} />
                <span>
                  {fileMeta.fileType} · {fileMeta.sizeMB} MB ·{' '}
                  {selectedFile.name}
                </span>
              </div>
            )}
          </div>

          <div className="dv-field">
            <label className="dv-label" htmlFor="doc-name-input">
              Document name
            </label>
            <input
              id="doc-name-input"
              type="text"
              className="dv-input"
              placeholder="Auto-filled when you select a file"
              value={fileName}
              onChange={(e) => {
                setFileName(e.target.value);
                if (error) setError('');
              }}
              disabled={isSaving}
              required
            />
          </div>

          <div className="dv-field">
            <label className="dv-label" htmlFor="doc-category-select">
              Category
            </label>
            <select
              id="doc-category-select"
              className="dv-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={isSaving}
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="dv-field">
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '13px',
                color: '#374151',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={organized}
                onChange={(e) => setOrganized(e.target.checked)}
                disabled={isSaving}
              />
              Mark as organized in vault
            </label>
          </div>

          {error && (
            <div className="dv-error-banner" role="alert">
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          )}

          <div className="dv-modal-actions">
            <button
              type="button"
              className="dv-btn-secondary"
              onClick={onClose}
              disabled={isSaving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="dv-btn-primary"
              disabled={isSaving}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <Upload size={14} />
                {isSaving ? 'Saving...' : 'Upload Document'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
