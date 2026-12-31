import React from 'react';
import { Leaf, Search, ShoppingBag, User } from 'lucide-react';
import { Language, SiteContent } from '../types';
import { I18N } from '../data/catalog';
import { formatNum } from '../utils/format';

interface HeaderProps {
  lang: Language;
  searchQuery: string;
  cartCount: number;
  siteContent?: SiteContent;
  currentUserLabel?: string | null;
  onLanguageChange: (lang: Language) => void;
  onSearchChange: (value: string) => void;
  onSearchSubmit: () => void;
  onGoHome: () => void;
  onOpenCart: () => void;
  onOpenAuth?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  searchQuery,
  cartCount,
  siteContent,
  currentUserLabel,
  onLanguageChange,
  onSearchChange,
  onSearchSubmit,
  onGoHome,
  onOpenCart,
  onOpenAuth,
}) => {
  const t = I18N[lang];
  const isBn = lang === 'bn';
  const brandName = siteContent
    ? isBn
      ? siteContent.brandNameBn
      : siteContent.brandNameEn
    : t.brandName;
  const brandTagline = siteContent
    ? isBn
      ? siteContent.brandTaglineBn
      : siteContent.brandTaglineEn
    : t.brandTagline;
  const announcementText =
    siteContent && siteContent.announcementEnabled
      ? isBn
        ? siteContent.announcementBn
        : siteContent.announcementEn
      : '';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit();
  };

  return (
    <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
      {announcementText && (
        <div className="bg-light-primary text-light-on-primary text-center px-gutter-md py-1.5 font-label text-label-sm">
          {announcementText}
        </div>
      )}
      <div className="max-w-7xl mx-auto px-gutter-md lg:px-page-margin py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
        {/* Brand Mark */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-gutter-sm shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-lg"
        >
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-primary text-light-on-primary">
            <Leaf className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className="flex flex-col">
            <span className="font-title text-title-lg text-light-on-surface leading-tight whitespace-nowrap">
              {brandName}
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant leading-tight whitespace-nowrap">
              {brandTagline}
            </span>
          </span>
        </button>

        {/* Searchbar */}
        <form
          role="search"
          onSubmit={handleSubmit}
          className="order-3 lg:order-2 relative flex items-center w-full lg:max-w-md rounded-full bg-light-surface-container-low border border-light-outline-variant focus-within:border-light-primary focus-within:bg-light-surface-container-lowest transition-colors duration-150 ease-out"
        >
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label={t.searchPlaceholder}
            placeholder={t.searchPlaceholder}
            className="w-full bg-transparent border-none outline-none pl-gutter-lg pr-12 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant"
          />
          <button
            type="submit"
            aria-label="Submit search"
            className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-150 cursor-pointer"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>

        {/* Global Actions: Bilingual Toggle + Cart Trigger */}
        <div className="order-2 lg:order-3 flex items-center gap-gutter-sm shrink-0">
          <div
            className="inline-flex items-center p-1 rounded-full bg-light-surface-container-low border border-light-outline-variant"
            role="group"
            aria-label="Language switcher"
          >
            <button
              type="button"
              onClick={() => onLanguageChange('bn')}
              className={`px-3 py-1.5 rounded-full font-label text-label-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                lang === 'bn'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              className={`px-3 py-1.5 rounded-full font-label text-label-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                lang === 'en'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              EN
            </button>
          </div>

          {onOpenAuth && (
            <button
              type="button"
              onClick={onOpenAuth}
              aria-label={isBn ? 'লগইন বা একাউন্ট' : 'Sign in or account'}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:border-light-primary font-label text-label-md transition-colors duration-150 whitespace-nowrap shrink-0 max-w-[140px] cursor-pointer"
            >
              <User className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
              <span className="truncate hidden sm:inline">
                {currentUserLabel || (isBn ? 'লগইন' : 'Login')}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            <span>{t.cartLabel}</span>
            <span className="inline-flex items-center justify-center min-w-6 h-6 px-1.5 rounded-full bg-light-secondary text-light-on-secondary font-mono text-label-md tabular-nums">
              {formatNum(cartCount, lang)}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
