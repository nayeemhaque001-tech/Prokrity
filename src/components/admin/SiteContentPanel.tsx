import React from 'react';
import {
  AlertTriangle,
  Bot,
  Globe,
  Image as ImageIcon,
  Megaphone,
  RotateCcw,
  Save,
  ShieldAlert,
} from 'lucide-react';
import { Language, SiteContent } from '../../types';
import { SafeImage } from '../SafeImage';

interface SiteContentPanelProps {
  lang: Language;
  content: SiteContent;
  canEdit: boolean;
  saving: boolean;
  onChange: React.Dispatch<React.SetStateAction<SiteContent>>;
  onSave: (e: React.FormEvent) => void;
  onResetDefaults: () => void;
}

export const SiteContentPanel: React.FC<SiteContentPanelProps> = ({
  lang,
  content,
  canEdit,
  saving,
  onChange,
  onSave,
  onResetDefaults,
}) => {
  const isBn = lang === 'bn';

  const setField = <K extends keyof SiteContent>(key: K, value: SiteContent[K]) => {
    onChange((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <form onSubmit={onSave} className="flex flex-col gap-gutter-lg">
      {!canEdit && (
        <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex items-center gap-gutter-sm">
          <ShieldAlert className="w-5 h-5 text-light-secondary shrink-0" aria-hidden="true" />
          <p className="font-body text-body-sm text-light-on-surface">
            {isBn
              ? 'আপনার একাউন্ট স্টাফ রোলে আছে। আপনি ওয়েবসাইট কন্টেন্ট দেখতে পারবেন, তবে পরিবর্তন করার অনুমতি নেই।'
              : 'Your account has the Staff role. You can view website content, but editing requires Admin or Super Admin access.'}
          </p>
        </div>
      )}

      {/* Store Status & Chatbot Controls */}
      <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center gap-2 border-b border-light-outline-variant pb-gutter-sm">
          <Globe className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
          <h2 className="font-title text-title-lg text-light-on-surface">
            {isBn ? 'স্টোর স্ট্যাটাস ও চ্যাটবট কন্ট্রোল' : 'Store Status & Chatbot Controls'}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          {/* Chatbot Toggle */}
          <label
            className={`rounded-lg border p-gutter-md flex items-start justify-between gap-gutter-md ${
              content.chatbotEnabled
                ? 'bg-light-primary/5 border-light-primary/40'
                : 'bg-light-surface-container-low border-light-outline-variant'
            } ${canEdit ? 'cursor-pointer' : 'opacity-70'}`}
          >
            <div className="flex items-start gap-gutter-sm">
              <Bot className="w-5 h-5 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
              <div className="flex flex-col gap-0.5">
                <span className="font-title text-label-lg text-light-on-surface">
                  {isBn ? 'অটো-রিপ্লাই সাপোর্ট চ্যাটবট' : 'Auto-Reply Support Chatbot'}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  {isBn
                    ? 'বন্ধ করলে স্টোরফ্রন্ট থেকে ফ্লোটিং চ্যাট বাটন লুকানো থাকবে।'
                    : 'Turn off to hide the floating support chat button on the storefront.'}
                </span>
              </div>
            </div>
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={content.chatbotEnabled}
              onChange={(e) => setField('chatbotEnabled', e.target.checked)}
              className="w-5 h-5 mt-0.5 accent-light-primary shrink-0"
            />
          </label>

          {/* Maintenance Mode Toggle */}
          <label
            className={`rounded-lg border p-gutter-md flex items-start justify-between gap-gutter-md ${
              content.maintenanceMode
                ? 'bg-light-error-container/30 border-light-error/50'
                : 'bg-light-surface-container-low border-light-outline-variant'
            } ${canEdit ? 'cursor-pointer' : 'opacity-70'}`}
          >
            <div className="flex items-start gap-gutter-sm">
              <AlertTriangle
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  content.maintenanceMode ? 'text-light-error' : 'text-light-on-surface-variant'
                }`}
                aria-hidden="true"
              />
              <div className="flex flex-col gap-0.5">
                <span className="font-title text-label-lg text-light-on-surface">
                  {isBn ? 'মেইনটেন্যান্স / স্টোর বন্ধ মোড' : 'Maintenance / Store Closed Mode'}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  {isBn
                    ? 'চালু থাকলে ভিজিটররা বন্ধের বার্তা দেখবে (এডমিন প্যানেল খোলা থাকবে)।'
                    : 'When enabled, shoppers see a maintenance notice while Admin stays accessible.'}
                </span>
              </div>
            </div>
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={content.maintenanceMode}
              onChange={(e) => setField('maintenanceMode', e.target.checked)}
              className="w-5 h-5 mt-0.5 accent-light-error shrink-0"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md pt-1">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              {isBn ? 'মেইনটেন্যান্স বার্তা (বাংলা)' : 'Maintenance Message (Bengali)'}
            </span>
            <textarea
              rows={2}
              disabled={!canEdit}
              value={content.maintenanceMessageBn}
              onChange={(e) => setField('maintenanceMessageBn', e.target.value)}
              className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              {isBn ? 'মেইনটেন্যান্স বার্তা (English)' : 'Maintenance Message (English)'}
            </span>
            <textarea
              rows={2}
              disabled={!canEdit}
              value={content.maintenanceMessageEn}
              onChange={(e) => setField('maintenanceMessageEn', e.target.value)}
              className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
            />
          </label>
        </div>
      </div>

      {/* Brand & Announcement Bar */}
      <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-2 border-b border-light-outline-variant pb-gutter-sm flex-wrap">
          <div className="flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
            <h2 className="font-title text-title-lg text-light-on-surface">
              {isBn ? 'ব্র্যান্ড পরিচিতি ও ঘোষণা বার' : 'Brand Identity & Announcement Bar'}
            </h2>
          </div>
          <label className={`inline-flex items-center gap-2 ${canEdit ? 'cursor-pointer' : 'opacity-70'}`}>
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={content.announcementEnabled}
              onChange={(e) => setField('announcementEnabled', e.target.checked)}
              className="w-4 h-4 accent-light-primary"
            />
            <span className="font-label text-label-md text-light-on-surface">
              {isBn ? 'শীর্ষ ঘোষণা বার চালু' : 'Show Top Banner'}
            </span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              {isBn ? 'ব্র্যান্ডের নাম (বাংলা)' : 'Brand Name (Bengali)'}
            </span>
            <input
              type="text"
              disabled={!canEdit}
              value={content.brandNameBn}
              onChange={(e) => setField('brandNameBn', e.target.value)}
              className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              {isBn ? 'ব্র্যান্ডের নাম (English)' : 'Brand Name (English)'}
            </span>
            <input
              type="text"
              disabled={!canEdit}
              value={content.brandNameEn}
              onChange={(e) => setField('brandNameEn', e.target.value)}
              className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              {isBn ? 'ব্র্যান্ড ট্যাগলাইন (বাংলা)' : 'Brand Tagline (Bengali)'}
            </span>
            <input
              type="text"
              disabled={!canEdit}
              value={content.brandTaglineBn}
              onChange={(e) => setField('brandTaglineBn', e.target.value)}
              className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              {isBn ? 'ব্র্যান্ড ট্যাগলাইন (English)' : 'Brand Tagline (English)'}
            </span>
            <input
              type="text"
              disabled={!canEdit}
              value={content.brandTaglineEn}
              onChange={(e) => setField('brandTaglineEn', e.target.value)}
              className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              {isBn ? 'ঘোষণা বারের লেখা (বাংলা)' : 'Announcement Text (Bengali)'}
            </span>
            <input
              type="text"
              disabled={!canEdit}
              value={content.announcementBn}
              onChange={(e) => setField('announcementBn', e.target.value)}
              className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              {isBn ? 'ঘোষণা বারের লেখা (English)' : 'Announcement Text (English)'}
            </span>
            <input
              type="text"
              disabled={!canEdit}
              value={content.announcementEn}
              onChange={(e) => setField('announcementEn', e.target.value)}
              className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
            />
          </label>
        </div>
      </div>

      {/* Hero Section Editor */}
      <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center gap-2 border-b border-light-outline-variant pb-gutter-sm">
          <ImageIcon className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
          <h2 className="font-title text-title-lg text-light-on-surface">
            {isBn ? 'হোমপেজ হিরো ব্যানার ও ট্রাস্ট ব্যাজ' : 'Homepage Hero Banner & Trust Badges'}
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'হিরো ব্যাজ (বাংলা)' : 'Hero Badge (Bengali)'}
              </span>
              <input
                type="text"
                disabled={!canEdit}
                value={content.heroBadgeBn}
                onChange={(e) => setField('heroBadgeBn', e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'হিরো ব্যাজ (English)' : 'Hero Badge (English)'}
              </span>
              <input
                type="text"
                disabled={!canEdit}
                value={content.heroBadgeEn}
                onChange={(e) => setField('heroBadgeEn', e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'মূল শিরোনাম (বাংলা)' : 'Hero Title (Bengali)'}
              </span>
              <input
                type="text"
                disabled={!canEdit}
                value={content.heroTitleBn}
                onChange={(e) => setField('heroTitleBn', e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'মূল শিরোনাম (English)' : 'Hero Title (English)'}
              </span>
              <input
                type="text"
                disabled={!canEdit}
                value={content.heroTitleEn}
                onChange={(e) => setField('heroTitleEn', e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'সাবটাইটেল (বাংলা)' : 'Hero Subtitle (Bengali)'}
              </span>
              <textarea
                rows={3}
                disabled={!canEdit}
                value={content.heroSubtitleBn}
                onChange={(e) => setField('heroSubtitleBn', e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'সাবটাইটেল (English)' : 'Hero Subtitle (English)'}
              </span>
              <textarea
                rows={3}
                disabled={!canEdit}
                value={content.heroSubtitleEn}
                onChange={(e) => setField('heroSubtitleEn', e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'প্রধান বাটন (বাংলা)' : 'Primary CTA (Bengali)'}
              </span>
              <input
                type="text"
                disabled={!canEdit}
                value={content.heroCtaPrimaryBn}
                onChange={(e) => setField('heroCtaPrimaryBn', e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'প্রধান বাটন (English)' : 'Primary CTA (English)'}
              </span>
              <input
                type="text"
                disabled={!canEdit}
                value={content.heroCtaPrimaryEn}
                onChange={(e) => setField('heroCtaPrimaryEn', e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'দ্বিতীয় বাটন (বাংলা)' : 'Secondary CTA (Bengali)'}
              </span>
              <input
                type="text"
                disabled={!canEdit}
                value={content.heroCtaSecondaryBn}
                onChange={(e) => setField('heroCtaSecondaryBn', e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'দ্বিতীয় বাটন (English)' : 'Secondary CTA (English)'}
              </span>
              <input
                type="text"
                disabled={!canEdit}
                value={content.heroCtaSecondaryEn}
                onChange={(e) => setField('heroCtaSecondaryEn', e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
              />
            </label>
          </div>

          <div className="lg:col-span-4 flex flex-col gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'হিরো ছবির লিংক (HTTPS URL)' : 'Hero Image URL (HTTPS)'}
              </span>
              <input
                type="url"
                disabled={!canEdit}
                value={content.heroImage}
                onChange={(e) => setField('heroImage', e.target.value)}
                placeholder="https://..."
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-body-sm disabled:opacity-70"
              />
            </label>
            <div className="rounded-xl overflow-hidden border border-light-outline-variant bg-light-surface-container-low aspect-[4/3]">
              <SafeImage
                src={content.heroImage}
                alt={isBn ? 'হিরো ব্যানার প্রিভিউ' : 'Hero banner preview'}
                className="w-full h-full object-cover"
              />
            </div>
            <p className="font-body text-[12px] text-light-on-surface-variant">
              {isBn
                ? 'লাইভ প্রিভিউ। কেবল নিরাপদ https:// ছবির লিংক গ্রহণ করা হয়।'
                : 'Live preview. Only secure https:// image URLs are accepted.'}
            </p>
          </div>
        </div>

        {/* Trust Items 1-3 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md pt-gutter-sm border-t border-light-outline-variant">
          <div className="flex flex-col gap-2">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'ট্রাস্ট ব্যাজ ১ (বাংলা)' : 'Trust Badge 1 (BN)'}
              </span>
              <input
                type="text"
                disabled={!canEdit}
                value={content.trust1Bn}
                onChange={(e) => setField('trust1Bn', e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 font-body text-body-sm disabled:opacity-70"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'ট্রাস্ট ব্যাজ ১ (EN)' : 'Trust Badge 1 (EN)'}
              </span>
              <input
                type="text"
                disabled={!canEdit}
                value={content.trust1En}
                onChange={(e) => setField('trust1En', e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 font-body text-body-sm disabled:opacity-70"
              />
            </label>
          </div>
          <div className="flex flex-col gap-2">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'ট্রাস্ট ব্যাজ ২ (বাংলা)' : 'Trust Badge 2 (BN)'}
              </span>
              <input
                type="text"
                disabled={!canEdit}
                value={content.trust2Bn}
                onChange={(e) => setField('trust2Bn', e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 font-body text-body-sm disabled:opacity-70"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'ট্রাস্ট ব্যাজ ২ (EN)' : 'Trust Badge 2 (EN)'}
              </span>
              <input
                type="text"
                disabled={!canEdit}
                value={content.trust2En}
                onChange={(e) => setField('trust2En', e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 font-body text-body-sm disabled:opacity-70"
              />
            </label>
          </div>
          <div className="flex flex-col gap-2">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'ট্রাস্ট ব্যাজ ৩ (বাংলা)' : 'Trust Badge 3 (BN)'}
              </span>
              <input
                type="text"
                disabled={!canEdit}
                value={content.trust3Bn}
                onChange={(e) => setField('trust3Bn', e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 font-body text-body-sm disabled:opacity-70"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'ট্রাস্ট ব্যাজ ৩ (EN)' : 'Trust Badge 3 (EN)'}
              </span>
              <input
                type="text"
                disabled={!canEdit}
                value={content.trust3En}
                onChange={(e) => setField('trust3En', e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-1.5 font-body text-body-sm disabled:opacity-70"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Footer About Text */}
      <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <h2 className="font-title text-title-lg text-light-on-surface border-b border-light-outline-variant pb-gutter-sm">
          {isBn ? 'ফুটার পরিচিতি লেখা' : 'Footer About Description'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              {isBn ? 'ফুটার পরিচিতি (বাংলা)' : 'Footer About (Bengali)'}
            </span>
            <textarea
              rows={3}
              disabled={!canEdit}
              value={content.footerAboutBn}
              onChange={(e) => setField('footerAboutBn', e.target.value)}
              className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              {isBn ? 'ফুটার পরিচিতি (English)' : 'Footer About (English)'}
            </span>
            <textarea
              rows={3}
              disabled={!canEdit}
              value={content.footerAboutEn}
              onChange={(e) => setField('footerAboutEn', e.target.value)}
              className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
            />
          </label>
        </div>
      </div>

      {/* Action Buttons */}
      {canEdit && (
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <button
            type="button"
            disabled={saving}
            onClick={onResetDefaults}
            className="inline-flex items-center gap-1.5 px-gutter-md py-2.5 rounded-full border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface hover:border-light-primary disabled:opacity-60 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>{isBn ? 'ডিফল্ট ফিরিয়ে আনুন' : 'Reset to Defaults'}</span>
          </button>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-gutter-lg py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>
              {saving
                ? isBn
                  ? 'সংরক্ষণ হচ্ছে...'
                  : 'Saving...'
                : isBn
                  ? 'ওয়েবসাইট কন্টেন্ট সংরক্ষণ করুন'
                  : 'Save Website Content'}
            </span>
          </button>
        </div>
      )}
    </form>
  );
};
