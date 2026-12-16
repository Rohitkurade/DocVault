import React from 'react';
import { CirclePlus, Folder, Home, Inbox, User } from 'lucide-react';

export default function BottomNav({ activeTab, onSelectTab, onOpenUpload }) {
  return (
    <nav className="dv-bottom-nav" aria-label="Bottom Navigation">
      <button
        type="button"
        className={`dv-nav-btn ${activeTab === 'home' ? 'is-active' : ''}`}
        aria-label="Home"
        onClick={() => onSelectTab('home')}
      >
        <Home size={20} strokeWidth={1.9} />
      </button>

      <button
        type="button"
        className={`dv-nav-btn ${activeTab === 'folders' ? 'is-active' : ''}`}
        aria-label="Folders"
        onClick={() => onSelectTab('folders')}
      >
        <Folder size={20} strokeWidth={1.9} />
      </button>

      <button
        type="button"
        className="dv-nav-btn is-upload"
        aria-label="Upload Document"
        onClick={onOpenUpload}
      >
        <CirclePlus size={22} strokeWidth={2} />
      </button>

      <button
        type="button"
        className={`dv-nav-btn ${activeTab === 'vault' ? 'is-active' : ''}`}
        aria-label="Expiring & Inbox"
        onClick={() => onSelectTab('vault')}
      >
        <Inbox size={20} strokeWidth={1.9} />
      </button>

      <button
        type="button"
        className={`dv-nav-btn ${activeTab === 'profile' ? 'is-active' : ''}`}
        aria-label="Profile"
        onClick={() => onSelectTab('profile')}
      >
        <User size={20} strokeWidth={1.9} />
      </button>
    </nav>
  );
}
