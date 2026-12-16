import React from 'react';
import {
  FileBadge2,
  FolderOpen,
  GraduationCap,
  ReceiptText,
  ShieldCheck,
  Wallet,
} from 'lucide-react';

const ICON_MAP = {
  id: FileBadge2,
  wallet: Wallet,
  shield: ShieldCheck,
  graduation: GraduationCap,
  receipt: ReceiptText,
  other: FolderOpen,
};

export default function CategoriesSection({
  categories,
  categoryCounts,
  selectedCategory,
  onSelectCategory,
  showAllCategories,
  onToggleViewAll,
}) {
  const visibleCategories = showAllCategories
    ? categories
    : categories.filter((cat) => cat.featured);

  return (
    <section className="dv-section" aria-labelledby="categories-heading">
      <div className="dv-section-header">
        <h2 id="categories-heading" className="dv-section-title">
          Document Categories
        </h2>
        <button
          type="button"
          className="dv-link-btn"
          onClick={onToggleViewAll}
        >
          {showAllCategories ? 'Show less' : 'View all →'}
        </button>
      </div>

      <div className="dv-grid-2x2">
        {visibleCategories.map((category) => {
          const Icon = ICON_MAP[category.icon] || FileBadge2;
          const count = categoryCounts[category.id] || 0;
          const isSelected = selectedCategory === category.id;

          return (
            <button
              key={category.id}
              type="button"
              className={`dv-category-card ${isSelected ? 'is-selected' : ''}`}
              onClick={() => onSelectCategory(category.id)}
            >
              <span className={`dv-card-icon ${category.accent}`}>
                <Icon size={18} strokeWidth={1.9} />
              </span>
              <div className="dv-category-name">{category.name}</div>
              <div className="dv-category-count">
                {count} {count === 1 ? 'document' : 'documents'}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
