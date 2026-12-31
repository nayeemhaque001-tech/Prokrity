import React from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  Cookie,
  Droplet,
  FlaskConical,
  Grid2x2,
  Leaf,
  RefreshCw,
  SearchX,
  ShoppingCart,
  SlidersHorizontal,
  Sprout,
  Truck,
} from 'lucide-react';
import { CategoryId, DietType, Language, Product, SiteContent, SortOption } from '../types';
import { CATEGORIES, HERO_IMAGE, I18N } from '../data/catalog';
import { formatNum, formatPrice } from '../utils/format';
import { SafeImage } from '../components/SafeImage';

interface HomepageViewProps {
  lang: Language;
  products: Product[];
  siteContent?: SiteContent;
  activeCategory: CategoryId;
  dietFilter: 'all' | DietType;
  sortBy: SortOption;
  searchQuery: string;
  onSelectCategory: (cat: CategoryId) => void;
  onDietFilterChange: (diet: 'all' | DietType) => void;
  onSortChange: (sort: SortOption) => void;
  onResetFilters: () => void;
  onOpenSearchView: () => void;
  onOpenQuickView: (product: Product) => void;
  onOpenProductDetail: (productId: string) => void;
  onAddToCart: (product: Product) => void;
}

const CategoryIcon: React.FC<{ id: CategoryId }> = ({ id }) => {
  switch (id) {
    case 'all':
      return <Grid2x2 className="w-4 h-4" aria-hidden="true" />;
    case 'honey':
      return <Droplet className="w-4 h-4" aria-hidden="true" />;
    case 'oils':
      return <FlaskConical className="w-4 h-4" aria-hidden="true" />;
    case 'seeds':
      return <Sprout className="w-4 h-4" aria-hidden="true" />;
    case 'spices':
      return <Leaf className="w-4 h-4" aria-hidden="true" />;
    case 'snacks':
      return <Cookie className="w-4 h-4" aria-hidden="true" />;
  }
};

export const HomepageView: React.FC<HomepageViewProps> = ({
  lang,
  products,
  siteContent,
  activeCategory,
  dietFilter,
  sortBy,
  searchQuery,
  onSelectCategory,
  onDietFilterChange,
  onSortChange,
  onResetFilters,
  onOpenSearchView,
  onOpenQuickView,
  onOpenProductDetail,
  onAddToCart,
}) => {
  const t = I18N[lang];
  const isBn = lang === 'bn';
  const heroBadge = siteContent ? (isBn ? siteContent.heroBadgeBn : siteContent.heroBadgeEn) : t.heroBadge;
  const heroTitle = siteContent ? (isBn ? siteContent.heroTitleBn : siteContent.heroTitleEn) : t.heroTitle;
  const heroSubtitle = siteContent ? (isBn ? siteContent.heroSubtitleBn : siteContent.heroSubtitleEn) : t.heroSubtitle;
  const heroCtaPrimary = siteContent ? (isBn ? siteContent.heroCtaPrimaryBn : siteContent.heroCtaPrimaryEn) : t.heroCtaPrimary;
  const heroCtaSecondary = siteContent ? (isBn ? siteContent.heroCtaSecondaryBn : siteContent.heroCtaSecondaryEn) : t.heroCtaSecondary;
  const heroImgSrc = siteContent?.heroImage || HERO_IMAGE;
  const trust1 = siteContent ? (isBn ? siteContent.trust1Bn : siteContent.trust1En) : t.trust1;
  const trust2 = siteContent ? (isBn ? siteContent.trust2Bn : siteContent.trust2En) : t.trust2;
  const trust3 = siteContent ? (isBn ? siteContent.trust3Bn : siteContent.trust3En) : t.trust3;
  const brandName = siteContent ? (isBn ? siteContent.brandNameBn : siteContent.brandNameEn) : t.brandName;

  const query = searchQuery.trim().toLowerCase();
  const filteredProducts = products.filter((p) => {
    const matchCat = activeCategory === 'all' || p.category === activeCategory;
    const matchDiet = dietFilter === 'all' || p.diet === dietFilter;
    const searchable = `${p.bn.name} ${p.en.name} ${p.bn.desc} ${p.en.desc}`.toLowerCase();
    const matchQuery = !query || searchable.includes(query);
    return matchCat && matchDiet && matchQuery;
  }).sort((a, b) => {
    if (sortBy === 'price-asc') return a.price - b.price;
    if (sortBy === 'price-desc') return b.price - a.price;
    if (sortBy === 'rating') return b.rating - a.rating;
    return 0;
  });

  const isFiltered =
    activeCategory !== 'all' || dietFilter !== 'all' || query.length > 0;

  const scrollToCatalog = () => {
    document
      .getElementById('catalog')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      {/* Editorial Hero Section */}
      <section className="max-w-7xl mx-auto px-gutter-md lg:px-page-margin pt-gutter-xl pb-section">
        <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-gutter-lg lg:p-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
          <div className="lg:col-span-6 flex flex-col items-start gap-gutter-md">
            <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-full bg-light-surface-variant text-light-primary font-label text-label-md">
              {heroBadge}
            </span>
            <h1 className="font-headline text-display-lg-mobile lg:text-display-lg text-light-on-surface text-balance">
              {heroTitle}
            </h1>
            <p className="font-body text-body-lg text-light-on-surface-variant max-w-prose text-pretty">
              {heroSubtitle}
            </p>
            <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
              <button
                type="button"
                onClick={scrollToCatalog}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-150 cursor-pointer"
              >
                <span>{heroCtaPrimary}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectCategory('honey');
                  scrollToCatalog();
                }}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container transition-colors duration-150 cursor-pointer"
              >
                <span>{heroCtaSecondary}</span>
              </button>
            </div>

            {/* Trust Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md pt-gutter-md w-full border-t border-light-outline-variant">
              <div className="flex items-center gap-gutter-xs">
                <BadgeCheck className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
                <span className="font-label text-label-md text-light-on-surface">
                  {trust1}
                </span>
              </div>
              <div className="flex items-center gap-gutter-xs">
                <Truck className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
                <span className="font-label text-label-md text-light-on-surface">
                  {trust2}
                </span>
              </div>
              <div className="flex items-center gap-gutter-xs">
                <Banknote className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
                <span className="font-label text-label-md text-light-on-surface">
                  {trust3}
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <SafeImage
              src={heroImgSrc}
              alt={heroTitle}
              fallbackLabel={brandName}
              className="w-full h-72 lg:h-96 object-cover rounded-xl border border-light-outline-variant"
            />
          </div>
        </div>
      </section>

      {/* Categories & Filterable Product Catalog */}
      <section
        id="catalog"
        className="max-w-7xl mx-auto px-gutter-md lg:px-page-margin pb-section scroll-mt-24"
      >
        {/* Section Header + Sort/Dietary Filter */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-gutter-md mb-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
              {t.catalogHeading}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {t.catalogSubheading}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <label
              htmlFor="home-diet-filter"
              className="font-label text-label-md text-light-on-surface-variant"
            >
              {t.dietFilterLabel}
            </label>
            <select
              id="home-diet-filter"
              value={dietFilter}
              onChange={(e) => onDietFilterChange(e.target.value as 'all' | DietType)}
              className="rounded-full bg-light-surface-container-lowest border border-light-outline-variant px-gutter-md py-2 font-label text-label-md text-light-on-surface focus:outline-none focus:border-light-primary cursor-pointer"
            >
              <option value="all">{t.dietAll}</option>
              <option value="organic">{t.dietOrganic}</option>
              <option value="sugar-free">{t.dietSugarFree}</option>
              <option value="raw">{t.dietRaw}</option>
            </select>

            <select
              aria-label={t.sortLabel}
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as SortOption)}
              className="rounded-full bg-light-surface-container-lowest border border-light-outline-variant px-gutter-md py-2 font-label text-label-md text-light-on-surface focus:outline-none focus:border-light-primary cursor-pointer"
            >
              <option value="featured">{t.sortFeatured}</option>
              <option value="price-asc">{t.sortAsc}</option>
              <option value="price-desc">{t.sortDesc}</option>
            </select>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          className="flex flex-wrap items-center gap-gutter-sm mb-gutter-lg"
          role="tablist"
          aria-label="Product categories"
        >
          {CATEGORIES.map((cat) => {
            const isSelected = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectCategory(cat.id)}
                className={`inline-flex items-center gap-gutter-xs px-gutter-md py-2 rounded-full border font-label text-label-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
                }`}
              >
                <CategoryIcon id={cat.id} />
                <span>{cat[lang]}</span>
              </button>
            );
          })}
        </div>

        {/* Result Count & Actions Bar */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md mb-gutter-md">
          <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            {formatNum(filteredProducts.length, lang)}
            {t.showingSuffix}
          </p>
          <div className="flex items-center gap-gutter-md">
            {isFiltered && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-secondary hover:underline cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.resetFilters}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSearchView}
              className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-primary hover:underline cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.openAdvancedSearch}</span>
            </button>
          </div>
        </div>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
            <SearchX className="w-12 h-12 text-light-on-surface-variant" aria-hidden="true" />
            <h3 className="font-title text-title-lg text-light-on-surface">
              {t.emptyTitle}
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {t.emptyDesc}
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="px-gutter-lg py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors cursor-pointer"
            >
              {t.emptyCta}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch">
            {filteredProducts.map((product) => {
              const info = product[lang];
              return (
                <article
                  key={product.id}
                  className="h-full rounded-lg bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden flex flex-col justify-between hover:border-light-primary transition-colors duration-150"
                >
                  <div>
                    <div className="relative bg-light-surface-container-low overflow-hidden">
                      <SafeImage
                        src={product.img}
                        alt={info.name}
                        fallbackLabel={info.name}
                        onClick={() => onOpenProductDetail(product.id)}
                        className="w-full h-52 object-cover cursor-pointer transition-transform duration-200 hover:scale-[1.03]"
                      />
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-light-surface-container-lowest text-light-primary border border-light-outline-variant font-label text-label-sm">
                        {info.badge}
                      </span>
                    </div>
                    <div className="p-gutter-md flex flex-col gap-gutter-xs">
                      <button
                        type="button"
                        onClick={() => onOpenProductDetail(product.id)}
                        className="text-left font-title text-title-md text-light-on-surface hover:text-light-primary transition-colors cursor-pointer"
                      >
                        {info.name}
                      </button>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {info.weight}
                      </p>
                      <div className="pt-1 flex items-baseline justify-between gap-2">
                        <span className="font-mono text-mono-md text-light-primary tabular-nums">
                          {formatPrice(product.price, lang)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenQuickView(product)}
                          className="font-label text-label-md text-light-secondary hover:underline cursor-pointer"
                        >
                          {t.details}
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="px-gutter-md pb-gutter-md">
                    <button
                      type="button"
                      onClick={() => onAddToCart(product)}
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
        )}
      </section>
    </>
  );
};
