import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  HardDrive,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  CATEGORIES,
  INITIAL_DOCUMENTS,
  INITIAL_NOTIFICATIONS,
} from './data/mockData';
import {
  deleteDocumentRecord,
  getDocumentFileBlob,
  initAndLoadDocuments,
  resetSeedDocuments,
  saveDocumentRecord,
  updateDocumentRecord,
} from './utils/db';
import { triggerBlobDownload } from './utils/fileHelpers';
import Header from './components/Header';
import OverviewSection from './components/OverviewSection';
import CategoriesSection from './components/CategoriesSection';
import RecentDocumentsSection from './components/RecentDocumentsSection';
import BottomNav from './components/BottomNav';
import UploadModal from './components/UploadModal';
import DocumentModal from './components/DocumentModal';
import ConfirmDeleteModal from './components/ConfirmDeleteModal';

export default function App() {
  const [documents, setDocuments] = useState([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(true);
  const [storageError, setStorageError] = useState('');

  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const [searchQuery, setSearchQuery] = useState('');
  const [aiResponse, setAiResponse] = useState(null);
  const [isListening, setIsListening] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState(null);
  const [overviewFilter, setOverviewFilter] = useState(null);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [showAllDocuments, setShowAllDocuments] = useState(false);

  const [activeTab, setActiveTab] = useState('home');
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [activeDocument, setActiveDocument] = useState(null);
  const [pendingDeleteDoc, setPendingDeleteDoc] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const toastTimerRef = useRef(null);
  const micTimerRef = useRef(null);

  const showToast = (message) => {
    setToastMessage(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(''), 2800);
  };

  const loadVaultDocuments = async () => {
    setIsLoadingDocs(true);
    setStorageError('');
    try {
      const loaded = await initAndLoadDocuments(INITIAL_DOCUMENTS);
      setDocuments(loaded);
    } catch (err) {
      setStorageError(
        err?.message ||
          'Unable to access local IndexedDB storage. Falling back to session memory.'
      );
      setDocuments(INITIAL_DOCUMENTS);
    } finally {
      setIsLoadingDocs(false);
    }
  };

  useEffect(() => {
    loadVaultDocuments();
  }, []);

  const metrics = useMemo(() => {
    const totalCount = documents.length;
    const organizedCount = documents.filter((d) => d.organized).length;
    const expiringCount = documents.filter((d) => d.expiringSoon).length;
    const totalMB = documents.reduce((acc, doc) => acc + (doc.sizeMB || 0), 0);
    const storageLabel =
      totalMB >= 1000
        ? `${(totalMB / 1024).toFixed(1)} GB`
        : totalMB > 0 && totalMB < 1
          ? `${totalMB.toFixed(1)} MB`
          : `${Math.round(totalMB)} MB`;

    const categoryCounts = CATEGORIES.reduce((acc, cat) => {
      acc[cat.id] = documents.filter((d) => d.category === cat.id).length;
      return acc;
    }, {});

    return {
      totalCount,
      organizedCount,
      expiringCount,
      storageLabel,
      categoryCounts,
    };
  }, [documents]);

  const filteredDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((doc) => {
      if (selectedCategory && doc.category !== selectedCategory) return false;
      if (overviewFilter === 'organized' && !doc.organized) return false;
      if (overviewFilter === 'expiring' && !doc.expiringSoon) return false;

      if (q) {
        const haystack = `${doc.name} ${doc.category} ${doc.fileType || 'PDF'} ${doc.summary || ''}`.toLowerCase();
        return haystack.includes(q);
      }
      return true;
    });
  }, [documents, searchQuery, selectedCategory, overviewFilter]);

  const hasActiveFilter = Boolean(
    searchQuery.trim() ||
      selectedCategory ||
      (overviewFilter && overviewFilter !== 'all' && overviewFilter !== 'storage')
  );

  const filterSummary = useMemo(() => {
    const parts = [];
    if (selectedCategory) parts.push(`Category: ${selectedCategory}`);
    if (overviewFilter === 'organized') parts.push('Organized only');
    if (overviewFilter === 'expiring') parts.push('Expiring soon');
    if (searchQuery.trim()) parts.push(`Search: "${searchQuery.trim()}"`);
    return `${filteredDocuments.length} matching · ${parts.join(' · ')}`;
  }, [
    selectedCategory,
    overviewFilter,
    searchQuery,
    filteredDocuments.length,
  ]);

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedCategory(null);
    setOverviewFilter(null);
    setAiResponse(null);
  };

  const handleSelectCategory = (categoryId) => {
    setOverviewFilter(null);
    setSelectedCategory((prev) => (prev === categoryId ? null : categoryId));
  };

  const handleSelectOverviewFilter = (filterId) => {
    setActiveTab('home');
    if (filterId === 'storage') {
      setOverviewFilter(null);
      showToast(
        `Local prototype storage: ${metrics.storageLabel} stored in browser IndexedDB`
      );
      return;
    }
    if (filterId === 'all') {
      setOverviewFilter(null);
      setSelectedCategory(null);
      setActiveTab('folders');
      return;
    }
    setSelectedCategory(null);
    setOverviewFilter((prev) => (prev === filterId ? null : filterId));
  };

  const handleSearchSubmit = () => {
    const q = searchQuery.trim();
    if (!q) return;
    const matches = filteredDocuments.length;
    const expiringNames = documents
      .filter((d) => d.expiringSoon)
      .map((d) => d.name)
      .join(', ');

    if (q.toLowerCase().includes('expir')) {
      setAiResponse(
        metrics.expiringCount > 0
          ? `You have ${metrics.expiringCount} documents expiring soon: ${expiringNames}.`
          : 'No documents are marked as expiring soon.'
      );
    } else if (matches > 0) {
      setAiResponse(
        `Found ${matches} local document${matches === 1 ? '' : 's'} matching "${q}" — top match is ${filteredDocuments[0].name} (${filteredDocuments[0].category}).`
      );
    } else {
      setAiResponse(
        `No documents matched "${q}" in your local IndexedDB vault.`
      );
    }
  };

  const handleMicClick = () => {
    if (isListening) {
      setIsListening(false);
      if (micTimerRef.current) clearTimeout(micTimerRef.current);
      return;
    }
    setIsListening(true);
    showToast('Voice search placeholder active');
    micTimerRef.current = setTimeout(() => {
      setIsListening(false);
      setSearchQuery('Insurance');
      setAiResponse(
        'Voice placeholder applied: filtering documents matching "Insurance".'
      );
    }, 1200);
  };

  const handleUploadDocument = async ({
    file,
    name,
    originalFileName,
    category,
    fileType,
    mimeType,
    sizeMB,
    sizeBytes,
    organized,
  }) => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const newDoc = {
      id: `doc-${Date.now()}`,
      name,
      originalFileName,
      category,
      fileType,
      mimeType,
      uploadedLabel: 'Uploaded today',
      uploadedAt: todayIso,
      sizeMB,
      sizeBytes,
      organized,
      expiringSoon: false,
      isSample: false,
      hasLocalFile: true,
      createdAt: Date.now(),
      summary: `Local ${fileType} file stored in browser IndexedDB under ${category}.`,
      tags: [category, fileType],
    };

    await saveDocumentRecord(newDoc, file);
    setDocuments((prev) => [newDoc, ...prev]);
    setUploadModalOpen(false);
    showToast(`Saved "${name}" to local IndexedDB (${category})`);
  };

  const handleToggleOrganized = async (docId) => {
    const target = documents.find((d) => d.id === docId);
    if (!target) return;
    const updated = { ...target, organized: !target.organized };

    try {
      await updateDocumentRecord(updated);
      setDocuments((prev) =>
        prev.map((doc) => (doc.id === docId ? updated : doc))
      );
      setActiveDocument((prev) =>
        prev && prev.id === docId ? updated : prev
      );
      showToast(
        updated.organized
          ? `Marked "${updated.name}" as organized`
          : `Marked "${updated.name}" as unorganized`
      );
    } catch (err) {
      showToast(err?.message || 'Failed to update document status');
    }
  };

  const handleDownloadDocument = async (doc) => {
    try {
      const record = await getDocumentFileBlob(doc.id);
      if (!record?.blob) {
        showToast('Sample record has no attached file to download');
        return;
      }
      triggerBlobDownload(record.blob, doc.originalFileName || doc.name);
      showToast(`Downloading "${doc.originalFileName || doc.name}"`);
    } catch (err) {
      showToast(err?.message || 'Failed to download file from local storage');
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteDoc) return;
    const target = pendingDeleteDoc;
    setIsDeleting(true);
    try {
      await deleteDocumentRecord(target.id);
      setDocuments((prev) => prev.filter((doc) => doc.id !== target.id));
      if (activeDocument?.id === target.id) {
        setActiveDocument(null);
      }
      setPendingDeleteDoc(null);
      showToast(`Deleted "${target.name}"`);
    } catch (err) {
      showToast(err?.message || 'Could not delete document from IndexedDB');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleResetSampleVault = async () => {
    try {
      const restored = await resetSeedDocuments(INITIAL_DOCUMENTS);
      setDocuments(restored);
      handleClearFilters();
      showToast('Restored 24 sample documents in local IndexedDB');
    } catch (err) {
      showToast(err?.message || 'Failed to reset sample vault');
    }
  };

  const handleMarkNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  return (
    <div className="app-viewport">
      <div className="app-shell">
        <Header
          searchQuery={searchQuery}
          onSearchChange={(val) => {
            setSearchQuery(val);
            if (!val.trim()) setAiResponse(null);
          }}
          onSearchSubmit={handleSearchSubmit}
          isListening={isListening}
          onMicClick={handleMicClick}
          notifications={notifications}
          onMarkNotificationsRead={handleMarkNotificationsRead}
          onLogoClick={() => {
            setActiveTab('home');
            handleClearFilters();
          }}
          onProfileClick={() => setActiveTab('profile')}
        />

        <main className="dv-main">
          {storageError && (
            <div className="dv-error-banner" role="alert" style={{ marginBottom: '14px' }}>
              <AlertCircle size={15} />
              <span style={{ flex: 1 }}>{storageError}</span>
              <button
                type="button"
                className="dv-filter-reset"
                onClick={loadVaultDocuments}
              >
                Retry
              </button>
            </div>
          )}

          {aiResponse && (
            <div className="dv-ai-banner">
              <div className="dv-ai-banner-top">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Sparkles size={13} />
                  Local Search Summary
                </span>
                <button
                  type="button"
                  className="dv-filter-reset"
                  onClick={() => setAiResponse(null)}
                >
                  Dismiss
                </button>
              </div>
              <p className="dv-ai-banner-body">{aiResponse}</p>
            </div>
          )}

          {activeTab === 'home' && (
            <>
              <OverviewSection
                totalCount={metrics.totalCount}
                organizedCount={metrics.organizedCount}
                expiringCount={metrics.expiringCount}
                storageLabel={metrics.storageLabel}
                activeOverviewFilter={overviewFilter}
                onSelectOverviewFilter={handleSelectOverviewFilter}
              />

              <CategoriesSection
                categories={CATEGORIES}
                categoryCounts={metrics.categoryCounts}
                selectedCategory={selectedCategory}
                onSelectCategory={handleSelectCategory}
                showAllCategories={showAllCategories}
                onToggleViewAll={() => setShowAllCategories((prev) => !prev)}
              />

              <RecentDocumentsSection
                title="Recent Documents"
                documents={filteredDocuments}
                totalVaultCount={documents.length}
                isLoading={isLoadingDocs}
                showAllDocuments={showAllDocuments}
                showDetailedMeta={showAllDocuments || hasActiveFilter}
                actionLabel={showAllDocuments ? 'Show less' : 'See all →'}
                onHeaderAction={() => setShowAllDocuments((prev) => !prev)}
                onOpenDocument={setActiveDocument}
                onDownloadDocument={handleDownloadDocument}
                onToggleOrganized={handleToggleOrganized}
                onRequestDelete={setPendingDeleteDoc}
                onOpenUpload={() => setUploadModalOpen(true)}
                hasActiveFilter={hasActiveFilter}
                filterSummary={filterSummary}
                onClearFilters={handleClearFilters}
              />

              <p className="dv-storage-footnote">
                Local prototype storage (IndexedDB) — stored on this device
                only, not secure cloud storage.
              </p>
            </>
          )}

          {activeTab === 'folders' && (
            <>
              <div className="dv-section-header" style={{ marginBottom: '10px' }}>
                <h2 className="dv-section-title">My Documents</h2>
                <button
                  type="button"
                  className="dv-link-btn"
                  onClick={() => setUploadModalOpen(true)}
                >
                  <Upload size={13} />
                  <span>Upload</span>
                </button>
              </div>

              <div className="dv-prototype-notice">
                <HardDrive size={14} />
                <span>
                  Local prototype storage (IndexedDB) — not secure cloud
                  storage.
                </span>
              </div>

              <div className="dv-category-pills" role="tablist" aria-label="Filter by category">
                <button
                  type="button"
                  className={`dv-category-pill ${!selectedCategory ? 'is-active' : ''}`}
                  onClick={() => setSelectedCategory(null)}
                >
                  All ({documents.length})
                </button>
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className={`dv-category-pill ${selectedCategory === cat.id ? 'is-active' : ''}`}
                    onClick={() =>
                      setSelectedCategory((prev) =>
                        prev === cat.id ? null : cat.id
                      )
                    }
                  >
                    {cat.name} ({metrics.categoryCounts[cat.id] || 0})
                  </button>
                ))}
              </div>

              <RecentDocumentsSection
                title={
                  selectedCategory
                    ? `${selectedCategory} (${filteredDocuments.length})`
                    : `All Documents (${filteredDocuments.length})`
                }
                documents={filteredDocuments}
                totalVaultCount={documents.length}
                isLoading={isLoadingDocs}
                showAllDocuments={true}
                showDetailedMeta={true}
                actionLabel="Back to Home"
                onHeaderAction={() => setActiveTab('home')}
                onOpenDocument={setActiveDocument}
                onDownloadDocument={handleDownloadDocument}
                onToggleOrganized={handleToggleOrganized}
                onRequestDelete={setPendingDeleteDoc}
                onOpenUpload={() => setUploadModalOpen(true)}
                hasActiveFilter={hasActiveFilter}
                filterSummary={filterSummary}
                onClearFilters={handleClearFilters}
              />
            </>
          )}

          {activeTab === 'vault' && (
            <section className="dv-section">
              <div className="dv-section-header">
                <h2 className="dv-section-title">Expiring & Reminders</h2>
                <button
                  type="button"
                  className="dv-link-btn"
                  onClick={() => setActiveTab('home')}
                >
                  Back to Home
                </button>
              </div>
              {documents.filter((d) => d.expiringSoon).length === 0 ? (
                <div className="dv-empty-state">
                  No documents currently marked as expiring soon.
                </div>
              ) : (
                documents
                  .filter((d) => d.expiringSoon)
                  .map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      className="dv-subview-card"
                      style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}
                      onClick={() => setActiveDocument(doc)}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <strong style={{ fontSize: '13.5px', color: '#111827' }}>
                          {doc.name}
                        </strong>
                        <span
                          style={{
                            fontSize: '11.5px',
                            color: '#d97706',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontWeight: 600,
                          }}
                        >
                          <CalendarClock size={13} />
                          {doc.expiryNote || 'Expiring soon'}
                        </span>
                      </div>
                      <p
                        style={{
                          margin: '6px 0 0',
                          fontSize: '12px',
                          color: '#6b7280',
                        }}
                      >
                        {doc.category} · {doc.summary}
                      </p>
                    </button>
                  ))
              )}
            </section>
          )}

          {activeTab === 'profile' && (
            <section className="dv-section">
              <div className="dv-section-header">
                <h2 className="dv-section-title">Vault Storage & Profile</h2>
                <button
                  type="button"
                  className="dv-link-btn"
                  onClick={() => setActiveTab('home')}
                >
                  Back to Home
                </button>
              </div>
              <div className="dv-subview-card">
                <div style={{ fontWeight: 700, fontSize: '15px' }}>
                  DocVault Local Prototype
                </div>
                <div
                  style={{
                    marginTop: '4px',
                    fontSize: '12.5px',
                    color: '#6b7280',
                    lineHeight: 1.45,
                  }}
                >
                  Files and metadata are persisted locally in browser IndexedDB.
                  This is prototype storage for frontend testing — not secure or
                  encrypted cloud storage.
                </div>
                <div
                  style={{
                    marginTop: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12.5px',
                    color: '#2563eb',
                    fontWeight: 600,
                  }}
                >
                  <HardDrive size={16} />
                  {metrics.totalCount} documents · {metrics.storageLabel} used
                </div>

                <div style={{ marginTop: '14px' }}>
                  <button
                    type="button"
                    className="dv-btn-secondary"
                    onClick={handleResetSampleVault}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <RotateCcw size={14} />
                      Restore Sample Documents
                    </span>
                  </button>
                </div>
              </div>
            </section>
          )}
        </main>

        <BottomNav
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onOpenUpload={() => setUploadModalOpen(true)}
        />

        {uploadModalOpen && (
          <UploadModal
            categories={CATEGORIES}
            onClose={() => setUploadModalOpen(false)}
            onUpload={handleUploadDocument}
          />
        )}

        {activeDocument && (
          <DocumentModal
            doc={activeDocument}
            onClose={() => setActiveDocument(null)}
            onToggleOrganized={handleToggleOrganized}
            onRequestDelete={setPendingDeleteDoc}
          />
        )}

        {pendingDeleteDoc && (
          <ConfirmDeleteModal
            doc={pendingDeleteDoc}
            isDeleting={isDeleting}
            onCancel={() => setPendingDeleteDoc(null)}
            onConfirm={handleConfirmDelete}
          />
        )}

        {toastMessage && (
          <div className="dv-toast" role="status">
            {toastMessage}
          </div>
        )}
      </div>
    </div>
  );
}
