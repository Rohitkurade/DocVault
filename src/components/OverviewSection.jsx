import React from 'react';
import { CalendarClock, Files, FolderCheck, HardDrive } from 'lucide-react';

export default function OverviewSection({
  totalCount,
  organizedCount,
  expiringCount,
  storageLabel,
  activeOverviewFilter,
  onSelectOverviewFilter,
}) {
  const cards = [
    {
      id: 'all',
      value: String(totalCount),
      label: 'Total Documents',
      accent: 'blue',
      Icon: Files,
    },
    {
      id: 'organized',
      value: String(organizedCount),
      label: 'Organized',
      accent: 'green',
      Icon: FolderCheck,
    },
    {
      id: 'expiring',
      value: String(expiringCount),
      label: 'Expiring Soon',
      accent: 'amber',
      Icon: CalendarClock,
    },
    {
      id: 'storage',
      value: storageLabel,
      label: 'Storage Used',
      accent: 'purple',
      Icon: HardDrive,
    },
  ];

  return (
    <section className="dv-section" aria-labelledby="overview-heading">
      <div className="dv-section-header">
        <h2 id="overview-heading" className="dv-section-title">
          Document overview
        </h2>
      </div>

      <div className="dv-grid-2x2">
        {cards.map(({ id, value, label, accent, Icon }) => {
          const isActive = activeOverviewFilter === id;
          return (
            <button
              key={id}
              type="button"
              className={`dv-overview-card ${isActive ? 'is-active' : ''}`}
              onClick={() => onSelectOverviewFilter(id)}
            >
              <span className={`dv-card-icon ${accent}`}>
                <Icon size={18} strokeWidth={1.9} />
              </span>
              <div className="dv-overview-value">{value}</div>
              <div className="dv-overview-label">{label}</div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
