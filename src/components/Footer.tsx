import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { CategoryId, Language, SiteContent, StoreSettings } from '../types';
import { CATEGORIES, I18N } from '../data/catalog';

interface FooterProps {
  lang: Language;
  settings: StoreSettings;
  siteContent?: SiteContent;
  onSelectCategory: (catId: CategoryId) => void;
  onOpenAdmin: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  lang,
  settings,
  siteContent,
  onSelectCategory,
  onOpenAdmin,
}) => {
  const t = I18N[lang];
  const isBn = lang === 'bn';
  const brandName = siteContent
    ? isBn
      ? siteContent.brandNameBn
      : siteContent.brandNameEn
    : t.brandName;
  const footerAbout = siteContent
    ? isBn
      ? siteContent.footerAboutBn
      : siteContent.footerAboutEn
    : t.footerAbout;
  const footerCats = CATEGORIES.filter((c) =>
    ['honey', 'oils', 'seeds'].includes(c.id)
  );

  return (
    <footer className="bg-light-surface-container-low border-t border-light-outline-variant mt-auto">
      <div className="max-w-7xl mx-auto px-gutter-md lg:px-page-margin py-gutter-xl grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-start">
        <div className="flex flex-col gap-gutter-sm">
          <span className="font-title text-title-lg text-light-on-surface">
            {brandName}
          </span>
          <p className="font-body text-body-sm text-light-on-surface-variant max-w-xs">
            {footerAbout}
          </p>
        </div>

        <div className="flex flex-col gap-gutter-xs items-start">
          <span className="font-label text-label-lg text-light-on-surface">
            {t.footerCatTitle}
          </span>
          {footerCats.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className="text-left font-body text-body-sm text-light-on-surface-variant hover:text-light-primary transition-colors cursor-pointer"
            >
              {lang === 'bn' ? cat.filterLabelBn : cat.filterLabelEn}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-gutter-xs items-start">
          <span className="font-label text-label-lg text-light-on-surface">
            {t.footerContactTitle}
          </span>
          <span className="font-mono text-body-sm text-light-on-surface-variant tabular-nums">
            {settings.contactPhone}
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {lang === 'bn' ? settings.storeHoursBn : settings.storeHoursEn}
          </span>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="mt-2 inline-flex items-center gap-1.5 font-label text-label-sm text-light-primary hover:underline cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === 'bn' ? 'এডমিন ড্যাশবোর্ড' : 'Admin Dashboard'}</span>
          </button>
        </div>
      </div>
    </footer>
  );
};
