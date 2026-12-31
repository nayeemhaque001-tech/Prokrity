import React, { useState } from 'react';
import {
  ChevronRight,
  SearchX,
  ShoppingCart,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import { CategoryId, DietType, Language, Product, SortOption } from '../types';
import { CATEGORIES, DIET_OPTIONS, I18N } from '../data/catalog';
import { formatNum, formatPrice } from '../utils/format';
import { SafeImage } from '../components/SafeImage';

interface SearchResultsViewProps {
  lang: Language;
  products: Product[];
  searchQuery: string;
  selectedCategories: Set<Exclude<CategoryId, 'all'>>;
  selectedDiets: Set<DietType>;
  maxPrice: number;
  stockOnly: boolean;
  sortBy: SortOption;
  onToggleCategory: (id: Exclude<CategoryId, 'all'>) => void;
  onToggleDiet: (id: DietType) => void;
  onMaxPriceChange: (price: number) => void;
  onStockOnlyChange: (checked: boolean) => void;
  onSortChange: (sort: SortOption) => void;
  onResetFilters: () => void;
  onGoHome: () => void;
  onOpenProductDetail: (productId: string) => void;
  onAddToCart: (product: Product) => void;
}

const CAT_FILTER_OPTIONS = CATEGORIES.filter(
  (c): c is typeof c & { id: Exclude<CategoryId, 'all'> } => c.id !== 'all'
);

export const SearchResultsView: React.FC<SearchResultsViewProps> = ({
  lang,
  products,
  searchQuery,
  selectedCategories,
  selectedDiets,
  maxPrice,
  stockOnly,
  sortBy,
  onToggleCategory,
  onToggleDiet,
  onMaxPriceChange,
  onStockOnlyChange,
  onSortChange,
  onResetFilters,
  onGoHome,
  onOpenProductDetail,
  onAddToCart,
}) => {
  const t = I18N[lang];
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const query = searchQuery.trim().toLowerCase();
  const filtered = products.filter((p) => {
    const matchCat =
      selectedCategories.size === 0 || selectedCategories.has(p.category);
    const matchDiet = selectedDiets.size === 0 || selectedDiets.has(p.diet);
    const matchPrice = p.price <= maxPrice;
    const matchStock = !stockOnly || p.inStock;
    const searchable = `${p.bn.name} ${p.en.name} ${p.bn.desc} ${p.en.desc}`.toLowerCase();
    const matchQuery = !query || searchable.includes(query);
    return matchCat && matchDiet && matchPrice && matchStock && matchQuery;
  }).sort((a, b) => {
    if (sortBy === 'price-asc') return a.price - b.price;
    if (sortBy === 'price-desc') return b.price - a.price;
    if (sortBy === 'rating') return b.rating - a.rating;
    return 0;
  });

  const activeChips: { key: string; label: string; onRemove: () => void }[] = [];
  selectedCategories.forEach((cid) => {
    const cat = CAT_FILTER_OPTIONS.find((c) => c.id === cid);
    if (cat) {
      activeChips.push({
        key: `cat-${cid}`,
        label: lang === 'bn' ? cat.filterLabelBn : cat.filterLabelEn,
        onRemove: () => onToggleCategory(cid),
      });
    }
  });
  selectedDiets.forEach((did) => {
    const diet = DIET_OPTIONS.find((d) => d.id === did);
    if (diet) {
      activeChips.push({
        key: `diet-${did}`,
        label: diet[lang],
        onRemove: () => onToggleDiet(did),
      });
    }
  });
  if (maxPrice < 1200) {
    activeChips.push({
      key: 'price-max',
      label:
        (lang === 'bn' ? 'সর্বোচ্চ ' : 'Max ') + formatPrice(maxPrice, lang),
      onRemove: () => onMaxPriceChange(1200),
    });
  }

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md lg:px-page-margin py-gutter-lg lg:py-gutter-xl flex flex-col gap-gutter-lg">
      {/* Page Header + Breadcrumb */}
      <div className="flex flex-col gap-gutter-xs">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-gutter-xs font-label text-label-md text-light-on-surface-variant"
        >
          <button
            type="button"
            onClick={onGoHome}
            className="hover:text-light-primary transition-colors cursor-pointer"
          >
            {t.bcHome}
          </button>
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="text-light-on-surface">{t.bcSearch}</span>
        </nav>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md pt-gutter-xs">
          <div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
              {t.searchPageTitle}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
              {lang === 'bn'
                ? `${formatNum(products.length, lang)}টি পণ্যের মধ্যে ${formatNum(filtered.length, lang)}টি দেখানো হচ্ছে`
                : `Showing ${filtered.length} of ${products.length} products`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              className="lg:hidden inline-flex items-center gap-gutter-xs px-gutter-md py-2 rounded-full bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-md text-light-on-surface cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              <span>{t.mobileFilterBtn}</span>
            </button>

            <label
              htmlFor="search-sort-select"
              className="font-label text-label-md text-light-on-surface-variant"
            >
              {t.sortLabel}
            </label>
            <select
              id="search-sort-select"
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as SortOption)}
              className="rounded-full bg-light-surface-container-lowest border border-light-outline-variant px-gutter-md py-2 font-label text-label-md text-light-on-surface focus:outline-none focus:border-light-primary cursor-pointer"
            >
              <option value="featured">{t.sortFeatured}</option>
              <option value="price-asc">{t.sortAsc}</option>
              <option value="price-desc">{t.sortDesc}</option>
              <option value="rating">{t.sortRating}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Active Filter Chips Strip */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-gutter-sm py-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            {t.activeFiltersLabel}
          </span>
          <div className="flex flex-wrap items-center gap-gutter-xs">
            {activeChips.map((chip) => (
              <span
                key={chip.key}
                className="inline-flex items-center gap-gutter-xs pl-gutter-md pr-2 py-1 rounded-full bg-light-surface-variant text-light-on-surface font-label text-label-md"
              >
                <span>{chip.label}</span>
                <button
                  type="button"
                  onClick={chip.onRemove}
                  aria-label={`Remove ${chip.label}`}
                  className="inline-flex items-center justify-center w-5 h-5 rounded-full hover:bg-light-surface-container-high text-light-on-surface-variant cursor-pointer"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={onResetFilters}
            className="font-label text-label-md text-light-secondary hover:underline ml-gutter-xs cursor-pointer"
          >
            {t.clearAll}
          </button>
        </div>
      )}

      {/* Two-Column Sidebar + Results Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Left Filter Sidebar */}
        <aside
          className={`${
            mobileFiltersOpen ? 'flex' : 'hidden'
          } lg:flex lg:col-span-3 flex-col gap-gutter-lg rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg`}
        >
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
            <h2 className="font-title text-title-md text-light-on-surface flex items-center gap-gutter-xs">
              <SlidersHorizontal
                className="w-4 h-4 text-light-primary"
                aria-hidden="true"
              />
              <span>{t.sidebarTitle}</span>
            </h2>
            <button
              type="button"
              onClick={onResetFilters}
              className="font-label text-label-sm text-light-secondary hover:underline cursor-pointer"
            >
              {t.sidebarReset}
            </button>
          </div>

          {/* Category Checkboxes */}
          <div className="flex flex-col gap-gutter-sm">
            <h3 className="font-label text-label-lg text-light-on-surface">
              {t.catHeading}
            </h3>
            <div className="flex flex-col gap-gutter-xs">
              {CAT_FILTER_OPTIONS.map((cat) => (
                <label
                  key={cat.id}
                  className="flex items-center gap-gutter-sm cursor-pointer py-0.5"
                >
                  <input
                    type="checkbox"
                    checked={selectedCategories.has(cat.id)}
                    onChange={() => onToggleCategory(cat.id)}
                    className="w-4 h-4 rounded border-light-outline-variant accent-light-primary cursor-pointer"
                  />
                  <span className="font-body text-body-md text-light-on-surface">
                    {lang === 'bn' ? cat.filterLabelBn : cat.filterLabelEn}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Dietary Checkboxes */}
          <div className="flex flex-col gap-gutter-sm border-t border-light-outline-variant pt-gutter-md">
            <h3 className="font-label text-label-lg text-light-on-surface">
              {t.dietHeading}
            </h3>
            <div className="flex flex-col gap-gutter-xs">
              {DIET_OPTIONS.map((diet) => (
                <label
                  key={diet.id}
                  className="flex items-center gap-gutter-sm cursor-pointer py-0.5"
                >
                  <input
                    type="checkbox"
                    checked={selectedDiets.has(diet.id)}
                    onChange={() => onToggleDiet(diet.id)}
                    className="w-4 h-4 rounded border-light-outline-variant accent-light-primary cursor-pointer"
                  />
                  <span className="font-body text-body-md text-light-on-surface">
                    {diet[lang]}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Price Range Slider */}
          <div className="flex flex-col gap-gutter-sm border-t border-light-outline-variant pt-gutter-md">
            <div className="flex items-center justify-between">
              <h3 className="font-label text-label-lg text-light-on-surface">
                {t.priceHeading}
              </h3>
              <span className="font-mono text-label-lg text-light-primary tabular-nums">
                {formatPrice(maxPrice, lang)}
              </span>
            </div>
            <input
              type="range"
              min={200}
              max={1200}
              step={50}
              value={maxPrice}
              onChange={(e) => onMaxPriceChange(Number(e.target.value))}
              aria-label={t.priceHeading}
              className="w-full pantry-range cursor-pointer"
            />
            <div className="flex justify-between font-mono text-label-sm text-light-on-surface-variant tabular-nums">
              <span>{formatPrice(200, lang)}</span>
              <span>{formatPrice(1200, lang)}</span>
            </div>
          </div>

          {/* Availability Toggle */}
          <label className="flex items-center justify-between border-t border-light-outline-variant pt-gutter-md cursor-pointer">
            <span className="font-label text-label-md text-light-on-surface">
              {t.stockLabel}
            </span>
            <input
              type="checkbox"
              checked={stockOnly}
              onChange={(e) => onStockOnlyChange(e.target.checked)}
              className="w-4 h-4 rounded border-light-outline-variant accent-light-primary cursor-pointer"
            />
          </label>
        </aside>

        {/* Right Results Grid */}
        <section className="lg:col-span-9 flex flex-col gap-gutter-lg">
          {filtered.length === 0 ? (
            <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
              <SearchX className="w-12 h-12 text-light-on-surface-variant" aria-hidden="true" />
              <h3 className="font-title text-title-lg text-light-on-surface">
                {t.emptyTitle}
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                {t.searchEmptyDesc}
              </p>
              <button
                type="button"
                onClick={onResetFilters}
                className="px-gutter-lg py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors cursor-pointer"
              >
                {t.searchEmptyCta}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
              {filtered.map((product) => {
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
                          className="w-full h-48 object-cover cursor-pointer transition-transform duration-200 hover:scale-[1.03]"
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
                          <span className="inline-flex items-center gap-0.5 font-mono text-label-md text-light-secondary tabular-nums">
                            <Star
                              className="w-3.5 h-3.5 fill-current"
                              aria-hidden="true"
                            />
                            {formatNum(product.rating, lang)}
                          </span>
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
      </div>
    </main>
  );
};
