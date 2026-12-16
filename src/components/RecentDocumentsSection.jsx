import React, { useState, useEffect, useRef } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileImage,
  FileText,
  Loader2,
  MoreHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  formatDisplayDate,
  getDocumentFileType,
} from '../utils/fileHelpers';

export default function RecentDocumentsSection({
  title = 'Recent Documents',
  documents,
  totalVaultCount,
  isLoading,
  showAllDocuments,
  showDetailedMeta = false,
  actionLabel,
  onHeaderAction,
  onOpenDocument,
  onDownloadDocument,
  onToggleOrganized,
  onRequestDelete,
  onOpenUpload,
  hasActiveFilter,
  filterSummary,
  onClearFilters,
}) {
  const [openMenuId, setOpenMenuId] = useState(null);
  const listRef = useRef(null);

  useEffect(() => {
    const handleOutside = (event) => {
      if (listRef.current && !listRef.current.contains(event.target)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const displayedDocs =
    showAllDocuments || hasActiveFilter ? documents : documents.slice(0, 3);

  return (
    <section
      className="dv-section"
      aria-labelledby="recent-docs-heading"
      ref={listRef}
    >
      <div className="dv-section-header">
        <h2 id="recent-docs-heading" className="dv-section-title">
          {title}
        </h2>
        {onHeaderAction && (
          <button
            type="button"
            className="dv-link-btn"
            onClick={onHeaderAction}
          >
            {actionLabel || (showAllDocuments ? 'Show less' : 'See all →')}
          </button>
        )}
      </div>

      {hasActiveFilter && (
        <div className="dv-filter-bar">
          <span>{filterSummary}</span>
          <button
            type="button"
            className="dv-filter-reset"
            onClick={onClearFilters}
          >
            Clear
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="dv-empty-state">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <Loader2 size={16} className="dv-spin" />
            <span>Loading documents from local IndexedDB...</span>
          </div>
        </div>
      ) : displayedDocs.length === 0 ? (
        <div className="dv-empty-state">
          {totalVaultCount === 0 ? (
            <div>
              <p style={{ margin: '0 0 10px' }}>
                Your local vault is empty. Upload a PDF, JPG, or PNG file to get
                started.
              </p>
              {onOpenUpload && (
                <button
                  type="button"
                  className="dv-btn-primary"
                  onClick={onOpenUpload}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Upload size={14} />
                    Upload Document
                  </span>
                </button>
              )}
            </div>
          ) : (
            <div>
              <p style={{ margin: '0 0 8px' }}>
                No matching documents found.
              </p>
              {hasActiveFilter && (
                <button
                  type="button"
                  className="dv-filter-reset"
                  onClick={onClearFilters}
                >
                  Clear active filters
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="dv-doc-list">
          {displayedDocs.map((doc) => {
            const isMenuOpen = openMenuId === doc.id;
            const fileType = getDocumentFileType(doc);
            const isImage = fileType === 'JPG' || fileType === 'PNG';

            return (
              <div key={doc.id} className="dv-doc-row">
                <button
                  type="button"
                  className="dv-doc-main-trigger"
                  onClick={() => onOpenDocument(doc)}
                >
                  <span className={`dv-pdf-badge ${isImage ? 'is-image' : ''}`}>
                    {isImage ? (
                      <FileImage size={16} strokeWidth={1.9} />
                    ) : (
                      <FileText size={16} strokeWidth={1.9} />
                    )}
                  </span>

                  <div className="dv-doc-info">
                    <div className="dv-doc-name">{doc.name}</div>
                    {showDetailedMeta ? (
                      <div className="dv-doc-meta">
                        {doc.category} · {fileType} ·{' '}
                        {formatDisplayDate(doc.uploadedAt)}
                      </div>
                    ) : (
                      <div className="dv-doc-meta">
                        {doc.category} · {doc.uploadedLabel}
                      </div>
                    )}
                  </div>
                </button>

                <div className="dv-doc-menu-wrap">
                  <button
                    type="button"
                    className="dv-dots-btn"
                    aria-label={`Actions for ${doc.name}`}
                    aria-expanded={isMenuOpen}
                    onClick={() =>
                      setOpenMenuId(isMenuOpen ? null : doc.id)
                    }
                  >
                    <MoreHorizontal size={18} />
                  </button>

                  {isMenuOpen && (
                    <div className="dv-dropdown-menu" role="menu">
                      <button
                        type="button"
                        className="dv-dropdown-item"
                        role="menuitem"
                        onClick={() => {
                          setOpenMenuId(null);
                          onOpenDocument(doc);
                        }}
                      >
                        <Eye size={14} />
                        <span>Preview & details</span>
                      </button>
                      {doc.hasLocalFile && (
                        <button
                          type="button"
                          className="dv-dropdown-item"
                          role="menuitem"
                          onClick={() => {
                            setOpenMenuId(null);
                            onDownloadDocument(doc);
                          }}
                        >
                          <Download size={14} />
                          <span>Download</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="dv-dropdown-item"
                        role="menuitem"
                        onClick={() => {
                          setOpenMenuId(null);
                          onToggleOrganized(doc.id);
                        }}
                      >
                        <CheckCircle2 size={14} />
                        <span>
                          {doc.organized ? 'Mark unorganized' : 'Mark organized'}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="dv-dropdown-item danger"
                        role="menuitem"
                        onClick={() => {
                          setOpenMenuId(null);
                          onRequestDelete(doc);
                        }}
                      >
                        <Trash2 size={14} />
                        <span>Delete</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
