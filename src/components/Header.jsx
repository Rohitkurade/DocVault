import React, { useState, useRef, useEffect } from 'react';
import {
  Bell,
  CircleUserRound,
  FolderLock,
  Mic,
  Search,
  Sparkles,
  X,
} from 'lucide-react';

export default function Header({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  isListening,
  onMicClick,
  notifications,
  onMarkNotificationsRead,
  onLogoClick,
  onProfileClick,
}) {
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef(null);

  const unreadCount = notifications.filter((n) => n.unread).length;

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleToggleNotifications = () => {
    const nextOpen = !notifOpen;
    setNotifOpen(nextOpen);
    if (nextOpen && unreadCount > 0) {
      onMarkNotificationsRead();
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    onSearchSubmit();
  };

  return (
    <header className="dv-header">
      <div className="dv-topbar">
        <button
          type="button"
          className="dv-brand"
          onClick={onLogoClick}
          aria-label="DocVault Home"
        >
          <span className="dv-logo-badge">
            <FolderLock size={17} strokeWidth={2} />
          </span>
          <span className="dv-brand-name">DocVault</span>
        </button>

        <div className="dv-topbar-actions" ref={notifRef}>
          <button
            type="button"
            className="dv-header-icon-btn"
            aria-label="Notifications"
            onClick={handleToggleNotifications}
          >
            <Bell size={18} strokeWidth={1.75} />
            {unreadCount > 0 && <span className="dv-notif-dot" />}
          </button>

          <button
            type="button"
            className="dv-header-icon-btn"
            aria-label="Account profile"
            onClick={onProfileClick}
          >
            <CircleUserRound size={19} strokeWidth={1.75} />
          </button>

          {notifOpen && (
            <div className="dv-notif-popover" role="dialog" aria-label="Notifications">
              <div className="dv-notif-header">
                <span>Notifications</span>
                <button
                  type="button"
                  className="dv-filter-reset"
                  onClick={() => setNotifOpen(false)}
                >
                  Close
                </button>
              </div>
              {notifications.map((item) => (
                <div key={item.id} className="dv-notif-item">
                  <div className="dv-notif-title">{item.title}</div>
                  <div className="dv-notif-detail">
                    {item.detail} · {item.time}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="dv-greeting-block">
        <h1 className="dv-greeting-title">Good morning!</h1>
        <p className="dv-greeting-subtitle">
          Your documents, organized and secure.
        </p>
      </div>

      <form className="dv-search-card" onSubmit={handleFormSubmit}>
        <div className="dv-search-row">
          <Search size={16} strokeWidth={1.9} className="dv-search-icon" />
          <input
            type="text"
            className="dv-search-input"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search documents or ask DocVault AI..."
            aria-label="Search documents or ask DocVault AI"
          />
          {searchQuery && (
            <button
              type="button"
              className="dv-clear-btn"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="dv-search-footer">
          {isListening ? (
            <span className="dv-ai-hint">
              <Sparkles size={13} />
              Listening for voice query...
            </span>
          ) : searchQuery.trim().length > 0 ? (
            <span className="dv-ai-hint">
              <Sparkles size={13} />
              Press Enter to ask DocVault AI
            </span>
          ) : (
            <span />
          )}

          <button
            type="button"
            className={`dv-mic-btn ${isListening ? 'is-listening' : ''}`}
            onClick={onMicClick}
            aria-label="Voice search placeholder"
            title="Voice input (placeholder)"
          >
            <Mic size={16} strokeWidth={2} />
          </button>
        </div>
      </form>
    </header>
  );
}
