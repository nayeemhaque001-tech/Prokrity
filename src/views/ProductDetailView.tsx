import React, { useEffect, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  ChevronRight,
  FlaskConical,
  Leaf,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  ShoppingCart,
  Star,
  Truck,
} from 'lucide-react';
import { CategoryId, Language, Product } from '../types';
import { CATEGORIES, I18N } from '../data/catalog';
import { formatNum, formatPrice } from '../utils/format';
import { SafeImage } from '../components/SafeImage';

interface ProductDetailViewProps {
  product: Product;
  allProducts: Product[];
  lang: Language;
  onGoHome: () => void;
  onSelectCategory: (cat: CategoryId) => void;
  onSelectProduct: (productId: string) => void;
  onAddPackToCart: (
    product: Product,
    packId: string,
    qty: number,
    openDrawer: boolean
  ) => void;
}

type DetailTab = 'desc' | 'nutrition' | 'usage';

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  allProducts,
  lang,
  onGoHome,
  onSelectCategory,
  onSelectProduct,
  onAddPackToCart,
}) => {
  const t = I18N[lang];
  const info = product[lang];

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedPackId, setSelectedPackId] = useState(product.defaultPackId);
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<DetailTab>('desc');

  // Reset local selectors when switching between products
  useEffect(() => {
    setSelectedImageIdx(0);
    setSelectedPackId(product.defaultPackId);
    setQuantity(1);
    setActiveTab('desc');
  }, [product.id, product.defaultPackId]);

  const activePack =
    product.packs.find((p) => p.id === selectedPackId) || product.packs[0];
  const categoryObj = CATEGORIES.find((c) => c.id === product.category);
  const categoryLabel = categoryObj
    ? lang === 'bn'
      ? categoryObj.filterLabelBn
      : categoryObj.filterLabelEn
    : product.category;

  const relatedProducts = allProducts.filter((p) => p.id !== product.id).slice(
    0,
    4
  );

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md lg:px-page-margin py-gutter-lg lg:py-gutter-xl flex flex-col gap-section">
      {/* Breadcrumb Navigation */}
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-gutter-xs font-label text-label-md text-light-on-surface-variant"
      >
        <button
          type="button"
          onClick={onGoHome}
          className="hover:text-light-primary transition-colors cursor-pointer"
        >
          {t.bcHome}
        </button>
        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        <button
          type="button"
          onClick={() => onSelectCategory(product.category)}
          className="hover:text-light-primary transition-colors cursor-pointer"
        >
          {categoryLabel}
        </button>
        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="text-light-on-surface">{info.name}</span>
      </nav>

      {/* Two-Column Product Showcase */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Left: Gallery & Purity Badges */}
        <div className="lg:col-span-6 flex flex-col gap-gutter-md">
          <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant overflow-hidden">
            <SafeImage
              src={product.gallery[selectedImageIdx] || product.img}
              alt={info.name}
              fallbackLabel={info.name}
              className="w-full h-80 lg:h-[460px] object-cover"
            />
          </div>

          {/* Thumbnail Gallery */}
          <div className="grid grid-cols-3 gap-gutter-md">
            {product.gallery.map((imgUrl, idx) => (
              <button
                key={`${product.id}-thumb-${idx}`}
                type="button"
                onClick={() => setSelectedImageIdx(idx)}
                className={`rounded-lg overflow-hidden bg-light-surface-container-low transition-colors cursor-pointer ${
                  selectedImageIdx === idx
                    ? 'border-2 border-light-primary'
                    : 'border border-light-outline-variant hover:border-light-primary'
                }`}
              >
                <SafeImage
                  src={imgUrl}
                  alt={`${info.name} view ${idx + 1}`}
                  className="w-full h-24 object-cover"
                />
              </button>
            ))}
          </div>

          {/* Purity Highlights Strip */}
          <div className="grid grid-cols-3 gap-gutter-sm pt-gutter-xs">
            <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-sm flex flex-col items-center text-center gap-1">
              <Leaf className="w-5 h-5 text-light-primary" aria-hidden="true" />
              <span className="font-label text-label-md text-light-on-surface">
                {info.highlights[0]}
              </span>
            </div>
            <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-sm flex flex-col items-center text-center gap-1">
              <FlaskConical
                className="w-5 h-5 text-light-primary"
                aria-hidden="true"
              />
              <span className="font-label text-label-md text-light-on-surface">
                {info.highlights[1]}
              </span>
            </div>
            <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-sm flex flex-col items-center text-center gap-1">
              <BadgeCheck
                className="w-5 h-5 text-light-primary"
                aria-hidden="true"
              />
              <span className="font-label text-label-md text-light-on-surface">
                {info.highlights[2]}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Product Info, Pack Size, Quantity & Actions */}
        <div className="lg:col-span-6 flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="inline-flex items-center px-gutter-md py-1 rounded-full bg-light-surface-variant text-light-primary font-label text-label-md">
                {categoryLabel}
              </span>
              <span className="inline-flex items-center gap-1 px-gutter-md py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-success font-label text-label-md">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.inStock}</span>
              </span>
            </div>

            <h1 className="font-headline text-display-lg-mobile lg:text-display-lg text-light-on-surface text-balance">
              {info.name}
            </h1>

            <div className="flex items-center gap-gutter-sm">
              <div className="inline-flex items-center gap-1 text-light-secondary">
                <Star className="w-4 h-4 fill-current" aria-hidden="true" />
                <span className="font-mono text-label-lg tabular-nums">
                  {formatNum(product.rating, lang)}
                </span>
              </div>
              <span className="text-light-outline-variant">•</span>
              <span className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                {formatNum(product.reviewsCount, lang)}
                {t.reviewsSuffix}
              </span>
            </div>

            <div className="flex items-baseline gap-gutter-md pt-gutter-xs">
              <span className="font-mono text-headline-lg-mobile lg:text-headline-lg text-light-primary tabular-nums">
                {formatPrice(activePack.price, lang)}
              </span>
              <span className="font-body text-body-md text-light-on-surface-variant">
                {lang === 'bn'
                  ? `${activePack.labelBn}${activePack.unitSuffixBn}`
                  : `${activePack.labelEn}${activePack.unitSuffixEn}`}
              </span>
            </div>

            <p className="font-body text-body-lg text-light-on-surface-variant max-w-prose text-pretty">
              {info.desc}
            </p>
          </div>

          {/* Pack Size Selector */}
          <div className="flex flex-col gap-gutter-sm">
            <span className="font-label text-label-lg text-light-on-surface">
              {t.packLabel}
            </span>
            <div
              className="grid grid-cols-3 gap-gutter-sm"
              role="radiogroup"
              aria-label={t.packLabel}
            >
              {product.packs.map((pack) => {
                const isSelected = pack.id === activePack.id;
                return (
                  <button
                    key={pack.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setSelectedPackId(pack.id)}
                    className={`rounded-lg p-gutter-sm flex flex-col items-center gap-0.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-2 border-light-primary bg-light-surface-variant'
                        : 'border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary'
                    }`}
                  >
                    <span
                      className={`font-title text-title-md ${
                        isSelected
                          ? 'text-light-primary'
                          : 'text-light-on-surface'
                      }`}
                    >
                      {lang === 'bn' ? pack.labelBn : pack.labelEn}
                    </span>
                    <span
                      className={`font-mono text-label-md tabular-nums ${
                        isSelected
                          ? 'text-light-primary'
                          : 'text-light-on-surface-variant'
                      }`}
                    >
                      {formatPrice(pack.price, lang)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity + Add to Cart + Buy Now */}
          <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
            <div className="inline-flex items-center rounded-full bg-light-surface-container-low border border-light-outline-variant p-1">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="w-10 h-10 rounded-full hover:bg-light-surface-container inline-flex items-center justify-center text-light-on-surface cursor-pointer"
              >
                <Minus className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="w-10 text-center font-mono text-title-md tabular-nums">
                {formatNum(quantity, lang)}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => q + 1)}
                aria-label="Increase quantity"
                className="w-10 h-10 rounded-full hover:bg-light-surface-container inline-flex items-center justify-center text-light-on-surface cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                onAddPackToCart(product, activePack.id, quantity, false)
              }
              className="flex-1 min-w-44 inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-150 cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4" aria-hidden="true" />
              <span>{t.addToCart}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onAddPackToCart(product, activePack.id, quantity, true)
              }
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded-full bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container transition-colors duration-150 cursor-pointer"
            >
              <span>{t.buyNow}</span>
            </button>
          </div>

          {/* Origin & Delivery Info Card */}
          <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <MapPin
                className="w-5 h-5 text-light-primary shrink-0"
                aria-hidden="true"
              />
              <span className="font-body text-body-md text-light-on-surface">
                {info.origin}
              </span>
            </div>
            <div className="flex items-center gap-gutter-sm">
              <Truck
                className="w-5 h-5 text-light-primary shrink-0"
                aria-hidden="true"
              />
              <span className="font-body text-body-md text-light-on-surface">
                {info.delivery}
              </span>
            </div>
            <div className="flex items-center gap-gutter-sm">
              <RotateCcw
                className="w-5 h-5 text-light-primary shrink-0"
                aria-hidden="true"
              />
              <span className="font-body text-body-md text-light-on-surface">
                {info.returnPolicy}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Detailed Info Tabs */}
      <section className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg">
        <div
          className="flex flex-wrap items-center gap-gutter-sm border-b border-light-outline-variant pb-gutter-md"
          role="tablist"
        >
          {(
            [
              { id: 'desc', label: t.tabDesc },
              { id: 'nutrition', label: t.tabNut },
              { id: 'usage', label: t.tabUse },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`px-gutter-md py-2 rounded-full font-label text-label-lg transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'desc' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
            <div className="lg:col-span-7 flex flex-col gap-gutter-sm">
              <h2 className="font-title text-title-lg text-light-on-surface">
                {info.detailHeading}
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-prose text-pretty">
                {info.detailP1}
              </p>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-prose text-pretty">
                {info.detailP2}
              </p>
            </div>
            <div className="lg:col-span-5 rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
              <h3 className="font-title text-title-md text-light-on-surface">
                {t.ingHeading}
              </h3>
              {info.ingredients.map((line, i) => (
                <p
                  key={i}
                  className="font-body text-body-sm text-light-on-surface-variant"
                >
                  • {line}
                </p>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'nutrition' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
            {product.nutritionFacts.map((fact, idx) => (
              <div
                key={idx}
                className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-1"
              >
                <span className="font-label text-label-md text-light-on-surface-variant">
                  {lang === 'bn' ? fact.labelBn : fact.labelEn}
                </span>
                <span className="font-mono text-headline-md text-light-primary tabular-nums">
                  {lang === 'bn' ? fact.valueBn : fact.valueEn}
                </span>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'usage' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
            {product.usageGuide.map((item, idx) => (
              <div
                key={idx}
                className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-1"
              >
                <h3 className="font-title text-title-md text-light-on-surface">
                  {lang === 'bn' ? item.titleBn : item.titleEn}
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {lang === 'bn' ? item.descBn : item.descEn}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Related Healthy Ingredients */}
      <section className="flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between gap-gutter-md">
          <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
            {t.relatedHeading}
          </h2>
          <button
            type="button"
            onClick={onGoHome}
            className="font-label text-label-lg text-light-primary hover:underline cursor-pointer"
          >
            {t.relatedViewAll}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch">
          {relatedProducts.map((rel) => {
            const relInfo = rel[lang];
            return (
              <article
                key={rel.id}
                className="h-full rounded-lg bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden flex flex-col justify-between hover:border-light-primary transition-colors duration-150"
              >
                <div>
                  <div className="relative bg-light-surface-container-low overflow-hidden">
                    <SafeImage
                      src={rel.img}
                      alt={relInfo.name}
                      fallbackLabel={relInfo.name}
                      onClick={() => onSelectProduct(rel.id)}
                      className="w-full h-48 object-cover cursor-pointer transition-transform duration-200 hover:scale-[1.03]"
                    />
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-label-sm">
                      {relInfo.badge}
                    </span>
                  </div>
                  <div className="p-gutter-md flex flex-col gap-gutter-xs">
                    <button
                      type="button"
                      onClick={() => onSelectProduct(rel.id)}
                      className="text-left font-title text-title-md text-light-on-surface hover:text-light-primary transition-colors cursor-pointer"
                    >
                      {relInfo.name}
                    </button>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {relInfo.weight}
                    </p>
                    <span className="font-mono text-mono-md text-light-primary tabular-nums pt-1">
                      {formatPrice(rel.price, lang)}
                    </span>
                  </div>
                </div>
                <div className="px-gutter-md pb-gutter-md">
                  <button
                    type="button"
                    onClick={() =>
                      onAddPackToCart(rel, rel.defaultPackId, 1, false)
                    }
                    className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-150 cursor-pointer"
                  >
                    <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                    <span>{t.addToCart}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
};
