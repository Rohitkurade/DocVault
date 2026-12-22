import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  FolderLock,
  HardDrive,
  Loader2,
  LogOut,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CATEGORIES,
  INITIAL_NOTIFICATIONS,
} from './data/mockData';
import {
  clearAllDocuments,
  deleteDocumentRecord,
  getDocumentFileBlob,
  initAndLoadDocuments,
  saveDocumentRecord,
  updateDocumentRecord,
} from './utils/db';
import {
  fetchCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
} from './utils/authApi';
import { triggerBlobDownload } from './utils/fileHelpers';
import {
  cleanVoiceQuery,
  getSpeechRecognitionConstructor,
  mapVoiceErrorMessage,
} from './utils/voiceSearch';
import AuthPage from './components/AuthPage';
import Header from './components/Header';
import OverviewSection from './components/OverviewSection';
import CategoriesSection from './components/CategoriesSection';
import RecentDocumentsSection from './components/RecentDocumentsSection';
import BottomNav from './components/BottomNav';
import UploadModal from './components/UploadModal';
import DocumentModal from './components/DocumentModal';
import ConfirmDeleteModal from './components/ConfirmDeleteModal';

const TAB_TO_PATH = {
  home: '/dashboard',
  folders: '/documents',
  vault: '/reminders',
  profile: '/profile',
};

function getTabFromPath(pathname) {
  if (pathname === '/documents') return 'folders';
  if (pathname === '/reminders') return 'vault';
  if (pathname === '/profile') return 'profile';
  return 'home';
}

function getAuthModeFromPath(pathname) {
  return pathname === '/register' ? 'register' : 'login';
}

function isProtectedPath(pathname) {
  return (
    pathname === '/dashboard' ||
    pathname === '/documents' ||
    pathname === '/reminders' ||
    pathname === '/profile'
  );
}

function docMatchesSearch(doc, rawQuery) {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  const haystack = `${doc.name} ${doc.category} ${doc.fileType || 'PDF'} ${doc.summary || ''}`.toLowerCase();
  return haystack.includes(q);
}

export default function App() {
  const [authStatus, setAuthStatus] = useState('checking'); // 'checking' | 'authenticated' | 'unauthenticated'
  const [currentUser, setCurrentUser] = useState(null);
  const [authMode, setAuthMode] = useState(() =>
    getAuthModeFromPath(window.location.pathname)
  );
  const [authNotice, setAuthNotice] = useState('');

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

  const [activeTab, setActiveTab] = useState(() =>
    getTabFromPath(window.location.pathname)
  );
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [activeDocument, setActiveDocument] = useState(null);
  const [pendingDeleteDoc, setPendingDeleteDoc] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const toastTimerRef = useRef(null);
  const recognitionRef = useRef(null);
  const documentsRef = useRef(documents);

  useEffect(() => {
    documentsRef.current = documents;
  }, [documents]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      recognitionRef.current?.abort();
    };
  }, []);

  const showToast = (message) => {
    setToastMessage(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(''), 2800);
  };

  const navigatePath = useCallback((path, replace = false) => {
    if (window.location.pathname === path) return;
    if (replace) {
      window.history.replaceState(null, '', path);
    } else {
      window.history.pushState(null, '', path);
    }
  }, []);

  const redirectToLogin = useCallback(
    (notice = '') => {
      setCurrentUser(null);
      setAuthStatus('unauthenticated');
      setAuthMode('login');
      setAuthNotice(notice);
      setUploadModalOpen(false);
      setActiveDocument(null);
      setPendingDeleteDoc(null);
      navigatePath('/login', true);
    },
    [navigatePath]
  );

  // Verify active cookie session on initial load
  useEffect(() => {
    let active = true;
    const initialPath = window.location.pathname;

    async function checkSession() {
      try {
        const data = await fetchCurrentUser();
        if (!active) return;

        if (data?.user) {
          setCurrentUser(data.user);
          setAuthStatus('authenticated');
          setAuthNotice('');

          if (initialPath === '/login' || initialPath === '/register' || initialPath === '/') {
            setActiveTab('home');
            navigatePath('/dashboard', true);
          } else {
            setActiveTab(getTabFromPath(initialPath));
          }
          return;
        }
      } catch {
        // Fall through to unauthenticated redirect
      }

      if (!active) return;
      setCurrentUser(null);
      setAuthStatus('unauthenticated');

      if (initialPath === '/register') {
        setAuthMode('register');
        setAuthNotice('');
      } else {
        setAuthMode('login');
        if (isProtectedPath(initialPath)) {
          setAuthNotice('Please sign in to access your DocVault dashboard.');
        }
        navigatePath('/login', true);
      }
    }

    checkSession();
    return () => {
      active = false;
    };
  }, [navigatePath]);

  // Keep browser Back/Forward navigation aligned with protected routes
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      if (authStatus === 'unauthenticated') {
        if (path === '/register') {
          setAuthMode('register');
        } else {
          if (isProtectedPath(path)) {
            setAuthNotice('Please sign in to access your DocVault dashboard.');
          }
          setAuthMode('login');
          navigatePath('/login', true);
        }
      } else if (authStatus === 'authenticated') {
        if (path === '/login' || path === '/register' || path === '/') {
          setActiveTab('home');
          navigatePath('/dashboard', true);
        } else {
          setActiveTab(getTabFromPath(path));
        }
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [authStatus, navigatePath]);

  const loadVaultDocuments = useCallback(async () => {
    setIsLoadingDocs(true);
    setStorageError('');
    try {
      const loaded = await initAndLoadDocuments();
      setDocuments(loaded);
    } catch (err) {
      setStorageError(
        err?.message ||
          'Unable to access local IndexedDB storage. Falling back to session memory.'
      );
      setDocuments([]);
    } finally {
      setIsLoadingDocs(false);
    }
  }, []);

  useEffect(() => {
    if (authStatus === 'authenticated') {
      loadVaultDocuments();
    }
  }, [authStatus, loadVaultDocuments]);

  const handleSelectTab = (tabId) => {
    setActiveTab(tabId);
    const targetPath = TAB_TO_PATH[tabId] || '/dashboard';
    navigatePath(targetPath);
  };

  const handleSwitchAuthMode = (nextMode) => {
    setAuthMode(nextMode);
    setAuthNotice('');
    navigatePath(nextMode === 'register' ? '/register' : '/login');
  };

  const handleAuthSubmit = async (mode, payload) => {
    const data =
      mode === 'register'
        ? await registerUser(payload)
        : await loginUser(payload);

    setCurrentUser(data.user);
    setAuthStatus('authenticated');
    setAuthNotice('');
    setActiveTab('home');
    navigatePath('/dashboard', true);
    showToast(
      mode === 'register'
        ? `Welcome to DocVault, ${data.user.name}!`
        : `Signed in as ${data.user.name}`
    );
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logoutUser();
    } catch {
      // Clear local session state even if network hiccups
    } finally {
      setIsLoggingOut(false);
      redirectToLogin('You have been signed out.');
    }
  };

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

      return docMatchesSearch(doc, q);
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
    handleSelectTab('home');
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
      handleSelectTab('folders');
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
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const SpeechRecognition = getSpeechRecognitionConstructor();
    if (!SpeechRecognition) {
      showToast(
        'Voice search is not supported in this browser. Try Chrome or Edge.'
      );
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      let transcript = '';
      let isFinal = false;
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
        if (event.results[i].isFinal) isFinal = true;
      }

      const cleaned = cleanVoiceQuery(transcript);
      if (!cleaned) return;

      setSearchQuery(cleaned);

      if (isFinal) {
        const matched = documentsRef.current.filter((doc) =>
          docMatchesSearch(doc, cleaned)
        );
        if (matched.length > 0) {
          setAiResponse(
            `Voice search for "${cleaned}" found ${matched.length} document${matched.length === 1 ? '' : 's'} — top match: ${matched[0].name}.`
          );
        } else {
          setAiResponse(
            `Voice search heard "${cleaned}", but no matching documents were found in your vault.`
          );
        }
      }
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      recognitionRef.current = null;
      const msg = mapVoiceErrorMessage(event.error);
      if (msg) showToast(msg);
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };

    try {
      recognitionRef.current = recognition;
      setAiResponse(null);
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      recognitionRef.current = null;
      showToast('Unable to start microphone voice search.');
    }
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
    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}`,
        title: `${name} uploaded`,
        detail: `Saved locally under ${category}.`,
        time: 'Just now',
        unread: true,
      },
      ...prev,
    ]);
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

  const handleClearAllDocuments = async () => {
    try {
      await clearAllDocuments();
      setDocuments([]);
      setActiveDocument(null);
      handleClearFilters();
      showToast('Removed all documents from local IndexedDB');
    } catch (err) {
      showToast(err?.message || 'Failed to clear vault documents');
    }
  };

  const handleMarkNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  if (authStatus === 'checking') {
    return (
      <div className="app-viewport">
        <div className="app-shell">
          <header className="dv-header">
            <div className="dv-topbar" style={{ marginBottom: 0 }}>
              <div className="dv-brand">
                <span className="dv-logo-badge">
                  <FolderLock size={17} strokeWidth={2} />
                </span>
                <span className="dv-brand-name">DocVault</span>
              </div>
            </div>
          </header>
          <main className="dv-main dv-auth-checking">
            <Loader2 size={24} className="dv-spin" color="#2563eb" />
            <p>Checking your DocVault session...</p>
          </main>
        </div>
      </div>
    );
  }

  if (authStatus === 'unauthenticated') {
    return (
      <AuthPage
        mode={authMode}
        onSwitchMode={handleSwitchAuthMode}
        onSubmitAuth={handleAuthSubmit}
        sessionNotice={authNotice}
      />
    );
  }

  return (
    <div className="app-viewport">
      <div className="app-shell">
        <Header
          currentUser={currentUser}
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
            handleSelectTab('home');
            handleClearFilters();
          }}
          onProfileClick={() => handleSelectTab('profile')}
          onLogout={handleLogout}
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
                onHeaderAction={() => handleSelectTab('home')}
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
                  onClick={() => handleSelectTab('home')}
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
                <h2 className="dv-section-title">Account & Vault Storage</h2>
                <button
                  type="button"
                  className="dv-link-btn"
                  onClick={() => handleSelectTab('home')}
                >
                  Back to Home
                </button>
              </div>

              <div className="dv-subview-card">
                <div style={{ fontWeight: 700, fontSize: '15px', color: '#111827' }}>
                  {currentUser?.name}
                </div>
                <div style={{ marginTop: '2px', fontSize: '12.5px', color: '#6b7280' }}>
                  {currentUser?.email}
                </div>
                <div
                  style={{
                    marginTop: '10px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12px',
                    color: '#16a34a',
                    fontWeight: 600,
                  }}
                >
                  <ShieldCheck size={15} />
                  Signed in with HttpOnly session cookie
                </div>

                <div style={{ marginTop: '14px' }}>
                  <button
                    type="button"
                    className="dv-btn-danger"
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <LogOut size={14} />
                      {isLoggingOut ? 'Signing out...' : 'Log out'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="dv-subview-card">
                <div style={{ fontWeight: 700, fontSize: '15px' }}>
                  Local Prototype Storage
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
                    onClick={handleClearAllDocuments}
                    disabled={documents.length === 0}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <Trash2 size={14} />
                      Clear All Vault Documents
                    </span>
                  </button>
                </div>
              </div>
            </section>
          )}
        </main>

        <BottomNav
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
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
