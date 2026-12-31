import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { CheckCircle2, Leaf, Lock, Phone } from 'lucide-react';
import {
  AppView,
  CartItem,
  CategoryId,
  DietType,
  Language,
  OrderRecord,
  PaymentMethod,
  Product,
  SiteContent,
  SortOption,
  StoreSettings,
  UserProfile,
} from './types';
import { I18N, PRODUCTS as DEFAULT_PRODUCTS } from './data/catalog';
import { auth } from './lib/firebase';
import {
  createOrderInFirestore,
  DEFAULT_SITE_CONTENT,
  DEFAULT_STORE_SETTINGS,
  fetchPublicProducts,
  fetchSiteContent,
  fetchStoreSettings,
  fetchUserProfile,
} from './services/storeService';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { ProductQuickViewModal } from './components/ProductQuickViewModal';
import { SupportChatbot } from './components/SupportChatbot';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomepageView } from './views/HomepageView';
import { SearchResultsView } from './views/SearchResultsView';
import { ProductDetailView } from './views/ProductDetailView';
import { AdminDashboardView } from './views/AdminDashboardView';
import { CustomerAuthView } from './views/CustomerAuthView';

const STORAGE_CART_KEY = 'prakrity_pantry_cart_v1';
const STORAGE_LANG_KEY = 'prakrity_pantry_lang_v1';

function buildInitialCart(): CartItem[] {
  const honey = DEFAULT_PRODUCTS.find((p) => p.id === 'honey')!;
  const honeyPack = honey.packs.find((pk) => pk.id === honey.defaultPackId)!;
  const chia = DEFAULT_PRODUCTS.find((p) => p.id === 'chia-seeds')!;
  const chiaPack = chia.packs.find((pk) => pk.id === chia.defaultPackId)!;
  return [
    {
      key: `${honey.id}-${honeyPack.id}`,
      productId: honey.id,
      packId: honeyPack.id,
      packLabelBn: honeyPack.labelBn,
      packLabelEn: honeyPack.labelEn,
      nameBn: honey.bn.name,
      nameEn: honey.en.name,
      price: honeyPack.price,
      qty: 1,
      img: honey.img,
    },
    {
      key: `${chia.id}-${chiaPack.id}`,
      productId: chia.id,
      packId: chiaPack.id,
      packLabelBn: chiaPack.labelBn,
      packLabelEn: chiaPack.labelEn,
      nameBn: chia.bn.name,
      nameEn: chia.en.name,
      price: chiaPack.price,
      qty: 1,
      img: chia.img,
    },
  ];
}

function loadCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_CART_KEY);
    if (!raw) return buildInitialCart();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // ignore storage errors
  }
  return buildInitialCart();
}

function loadLang(): Language {
  try {
    const raw = window.localStorage.getItem(STORAGE_LANG_KEY);
    if (raw === 'en' || raw === 'bn') return raw;
  } catch {
    // ignore storage errors
  }
  return 'bn';
}

function getInitialView(): AppView {
  if (window.location.hash === '#admin') return 'admin';
  if (window.location.hash === '#login' || window.location.hash === '#account') return 'auth';
  return 'home';
}

export default function App() {
  const [lang, setLang] = useState<Language>(loadLang);
  const [view, setView] = useState<AppView>(getInitialView);
  const [activeProductId, setActiveProductId] = useState<string>('honey');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  // Live catalog, settings & site content (seeded with bundled defaults for instant first paint)
  const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(
    DEFAULT_STORE_SETTINGS
  );
  const [siteContent, setSiteContent] = useState<SiteContent>(
    DEFAULT_SITE_CONTENT
  );

  // Shared search & homepage filters
  const [searchQuery, setSearchQuery] = useState('');
  const [homeCategory, setHomeCategory] = useState<CategoryId>('all');
  const [homeDietFilter, setHomeDietFilter] = useState<'all' | DietType>('all');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  // Advanced search & filter sidebar state
  const [selectedCategories, setSelectedCategories] = useState<
    Set<Exclude<CategoryId, 'all'>>
  >(() => new Set());
  const [selectedDiets, setSelectedDiets] = useState<Set<DietType>>(
    () => new Set()
  );
  const [maxPrice, setMaxPrice] = useState(1200);
  const [stockOnly, setStockOnly] = useState(true);

  // Cart, modals & feedback toast
  const [cart, setCart] = useState<CartItem[]>(loadCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const refreshProducts = useCallback(async () => {
    const live = await fetchPublicProducts();
    setProducts(live);
  }, []);

  useEffect(() => {
    void refreshProducts();
    void fetchStoreSettings().then(setStoreSettings);
    void fetchSiteContent().then(setSiteContent);
  }, [refreshProducts]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setCurrentUser(nextUser);
      if (!nextUser) {
        setUserProfile(null);
        return;
      }
      const profile = await fetchUserProfile(nextUser.uid);
      setUserProfile(profile);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      if (window.location.hash === '#admin') {
        setView('admin');
      } else if (window.location.hash === '#login' || window.location.hash === '#account') {
        setView('auth');
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(STORAGE_LANG_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  useEffect(() => {
    const activeProd = products.find((p) => p.id === activeProductId);
    const brandBn = siteContent.brandNameBn || 'প্রকৃতি প্যান্ট্রি';
    const brandEn = siteContent.brandNameEn || 'Prakrity Pantry';
    if (view === 'admin') {
      document.title =
        lang === 'bn'
          ? `এডমিন ড্যাশবোর্ড — ${brandBn}`
          : `Admin Dashboard — ${brandEn}`;
    } else if (view === 'auth') {
      document.title =
        lang === 'bn'
          ? `একাউন্ট ও লগইন — ${brandBn}`
          : `Account & Login — ${brandEn}`;
    } else if (view === 'product' && activeProd) {
      document.title = `${activeProd[lang].name} — ${brandBn} | ${brandEn}`;
    } else if (view === 'search') {
      document.title = `${I18N[lang].bcSearch} — ${brandBn} | ${brandEn}`;
    } else {
      document.title = `${brandBn} — ${brandEn}`;
    }
  }, [view, activeProductId, lang, products, siteContent.brandNameBn, siteContent.brandNameEn]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty, 0),
    [cart]
  );

  const activeProduct = useMemo(
    () => products.find((p) => p.id === activeProductId) || products[0] || DEFAULT_PRODUCTS[0],
    [products, activeProductId]
  );

  const addPackToCart = (
    product: Product,
    packId: string,
    qty = 1,
    openDrawer = false
  ) => {
    const pack =
      product.packs.find((p) => p.id === packId) || product.packs[0];
    const key = `${product.id}-${pack.id}`;

    setCart((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) =>
          item.key === key ? { ...item, qty: item.qty + qty } : item
        );
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          packId: pack.id,
          packLabelBn: pack.labelBn,
          packLabelEn: pack.labelEn,
          nameBn: product.bn.name,
          nameEn: product.en.name,
          price: pack.price,
          qty,
          img: product.img,
        },
      ];
    });

    if (openDrawer) {
      setCartOpen(true);
    } else {
      showToast(`${product[lang].name} — ${I18N[lang].addedToast}`);
    }
  };

  const addDefaultProductToCart = (product: Product, openDrawer = false) => {
    addPackToCart(product, product.defaultPackId, 1, openDrawer);
  };

  const updateCartQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.key === key ? { ...item, qty: item.qty + delta } : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  const removeCartItem = (key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  };

  const handleSubmitOrder = async (payload: {
    customerName: string;
    phone: string;
    address: string;
    paymentMethod: PaymentMethod;
    subtotal: number;
    deliveryFee: number;
    total: number;
    itemCount: number;
  }): Promise<OrderRecord> => {
    const randomNum = Math.floor(100000 + Math.random() * 900000);
    const orderId = `PP-${randomNum}`;
    const created = await createOrderInFirestore({
      orderId,
      userId: currentUser?.uid || '',
      customerName: payload.customerName,
      phone: payload.phone,
      address: payload.address,
      note: '',
      paymentMethod: payload.paymentMethod,
      paymentStatus: 'unpaid',
      status: 'pending',
      subtotal: payload.subtotal,
      deliveryFee: payload.deliveryFee,
      total: payload.total,
      itemCount: payload.itemCount,
      items: cart.map((item) => ({
        productId: item.productId,
        packId: item.packId,
        nameBn: item.nameBn,
        nameEn: item.nameEn,
        packLabelBn: item.packLabelBn,
        packLabelEn: item.packLabelEn,
        price: item.price,
        qty: item.qty,
      })),
    });
    setCart([]);
    return created;
  };

  const navigateHome = () => {
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname);
    }
    setView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToSearch = () => {
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname);
    }
    setView('search');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToProduct = (productId: string) => {
    setActiveProductId(productId);
    setView('product');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToAdmin = () => {
    window.history.replaceState(null, '', '#admin');
    setView('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToAuth = () => {
    window.history.replaceState(null, '', currentUser ? '#account' : '#login');
    setView('auth');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentUserShortLabel = useMemo(() => {
    if (!currentUser) return null;
    const raw =
      userProfile?.displayName ||
      currentUser.displayName ||
      currentUser.email?.split('@')[0] ||
      currentUser.phoneNumber ||
      '';
    return raw.trim().split(/\s+/)[0] || null;
  }, [currentUser, userProfile]);

  const handleSelectCategoryFromAnywhere = (catId: CategoryId) => {
    setHomeCategory(catId);
    if (catId === 'all') {
      setSelectedCategories(new Set());
    } else {
      setSelectedCategories(new Set([catId]));
    }
    if (view === 'product' || view === 'admin') {
      setView('search');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (view === 'home') {
      document
        .getElementById('catalog')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleToggleSearchCategory = (catId: Exclude<CategoryId, 'all'>) => {
    setSelectedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  };

  const handleToggleSearchDiet = (dietId: DietType) => {
    setSelectedDiets((prev) => {
      const next = new Set(prev);
      if (next.has(dietId)) next.delete(dietId);
      else next.add(dietId);
      return next;
    });
  };

  const handleResetAllFilters = () => {
    setHomeCategory('all');
    setHomeDietFilter('all');
    setSortBy('featured');
    setSearchQuery('');
    setSelectedCategories(new Set());
    setSelectedDiets(new Set());
    setMaxPrice(1200);
    setStockOnly(true);
  };

  return (
    <ErrorBoundary>
      {view === 'admin' ? (
        <AdminDashboardView
          lang={lang}
          products={products}
          onLanguageChange={setLang}
          onGoHome={navigateHome}
          onProductsChanged={refreshProducts}
          onSettingsChanged={setStoreSettings}
          onSiteContentChanged={setSiteContent}
          onToast={showToast}
        />
      ) : siteContent.maintenanceMode ? (
        <div className="min-h-screen flex flex-col items-center justify-center bg-light-surface text-light-on-surface font-body px-gutter-lg py-gutter-xl text-center">
          <div className="max-w-lg w-full rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl shadow-sm flex flex-col items-center gap-gutter-md">
            <span className="w-14 h-14 rounded-full bg-light-primary text-light-on-primary inline-flex items-center justify-center">
              <Leaf className="w-7 h-7" aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1">
              <h1 className="font-headline text-headline-md text-light-on-surface">
                {lang === 'bn' ? siteContent.brandNameBn : siteContent.brandNameEn}
              </h1>
              <p className="font-label text-label-md text-light-secondary">
                {lang === 'bn'
                  ? 'সাময়িক রক্ষণাবেক্ষণ চলছে'
                  : 'Temporarily Under Maintenance'}
              </p>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant leading-relaxed">
              {lang === 'bn'
                ? siteContent.maintenanceMessageBn
                : siteContent.maintenanceMessageEn}
            </p>
            {storeSettings.contactPhone && (
              <a
                href={`tel:${storeSettings.contactPhone}`}
                className="inline-flex items-center gap-2 px-gutter-md py-2 rounded-full bg-light-primary text-light-on-primary font-mono text-label-md hover:bg-light-primary-container"
              >
                <Phone className="w-4 h-4" aria-hidden="true" />
                <span>{storeSettings.contactPhone}</span>
              </a>
            )}
            <div className="w-full pt-gutter-md mt-1 border-t border-light-outline-variant flex items-center justify-between gap-2">
              <div className="inline-flex items-center p-1 rounded-full bg-light-surface-container-low border border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setLang('bn')}
                  className={`px-2.5 py-1 rounded-full font-label text-label-sm cursor-pointer ${
                    lang === 'bn'
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface-variant'
                  }`}
                >
                  বাংলা
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-2.5 py-1 rounded-full font-label text-label-sm cursor-pointer ${
                    lang === 'en'
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface-variant'
                  }`}
                >
                  EN
                </button>
              </div>
              <button
                type="button"
                onClick={navigateToAdmin}
                className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface-variant hover:text-light-primary cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'bn' ? 'এডমিন লগইন' : 'Admin Login'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface font-body">
          <Header
            lang={lang}
            searchQuery={searchQuery}
            cartCount={cartCount}
            siteContent={siteContent}
            currentUserLabel={currentUserShortLabel}
            onLanguageChange={setLang}
            onSearchChange={setSearchQuery}
            onSearchSubmit={navigateToSearch}
            onGoHome={navigateHome}
            onOpenCart={() => setCartOpen(true)}
            onOpenAuth={navigateToAuth}
          />

          <div className="flex-1 flex flex-col">
            {view === 'auth' && (
              <CustomerAuthView
                lang={lang}
                currentUser={currentUser}
                userProfile={userProfile}
                brandName={lang === 'bn' ? siteContent.brandNameBn : siteContent.brandNameEn}
                onGoHome={navigateHome}
                onProfileUpdated={setUserProfile}
                onToast={showToast}
              />
            )}

            {view === 'home' && (
              <main className="flex-1">
                <HomepageView
                  lang={lang}
                  products={products}
                  activeCategory={homeCategory}
                  dietFilter={homeDietFilter}
                  sortBy={sortBy}
                  searchQuery={searchQuery}
                  siteContent={siteContent}
                  onSelectCategory={setHomeCategory}
                  onDietFilterChange={setHomeDietFilter}
                  onSortChange={setSortBy}
                  onResetFilters={handleResetAllFilters}
                  onOpenSearchView={navigateToSearch}
                  onOpenQuickView={(prod) => setQuickViewProduct(prod)}
                  onOpenProductDetail={navigateToProduct}
                  onAddToCart={(prod) => addDefaultProductToCart(prod, false)}
                />
              </main>
            )}

            {view === 'search' && (
              <SearchResultsView
                lang={lang}
                products={products}
                searchQuery={searchQuery}
                selectedCategories={selectedCategories}
                selectedDiets={selectedDiets}
                maxPrice={maxPrice}
                stockOnly={stockOnly}
                sortBy={sortBy}
                onToggleCategory={handleToggleSearchCategory}
                onToggleDiet={handleToggleSearchDiet}
                onMaxPriceChange={setMaxPrice}
                onStockOnlyChange={setStockOnly}
                onSortChange={setSortBy}
                onResetFilters={handleResetAllFilters}
                onGoHome={navigateHome}
                onOpenProductDetail={navigateToProduct}
                onAddToCart={(prod) => addDefaultProductToCart(prod, false)}
              />
            )}

            {view === 'product' && (
              <ProductDetailView
                product={activeProduct}
                allProducts={products}
                lang={lang}
                onGoHome={navigateHome}
                onSelectCategory={handleSelectCategoryFromAnywhere}
                onSelectProduct={navigateToProduct}
                onAddPackToCart={addPackToCart}
              />
            )}
          </div>

          <Footer
            lang={lang}
            settings={storeSettings}
            siteContent={siteContent}
            onSelectCategory={handleSelectCategoryFromAnywhere}
            onOpenAdmin={navigateToAdmin}
          />

          <ProductQuickViewModal
            product={quickViewProduct}
            lang={lang}
            onClose={() => setQuickViewProduct(null)}
            onAddToCart={addDefaultProductToCart}
            onViewFullProduct={navigateToProduct}
          />

          <CartDrawer
            isOpen={cartOpen}
            lang={lang}
            items={cart}
            settings={storeSettings}
            userProfile={userProfile}
            onClose={() => setCartOpen(false)}
            onUpdateQty={updateCartQty}
            onRemoveItem={removeCartItem}
            onSubmitOrder={handleSubmitOrder}
          />

          {siteContent.chatbotEnabled && (
            <SupportChatbot
              lang={lang}
              products={products}
              storeSettings={storeSettings}
              onOpenProductDetail={navigateToProduct}
              onAddToCart={(prod) => addDefaultProductToCart(prod, false)}
            />
          )}
        </div>
      )}

      {/* Subtle Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-5 z-50 max-w-sm rounded-full bg-light-primary text-light-on-primary px-gutter-md py-2.5 shadow-lg flex items-center gap-gutter-xs font-label text-label-md"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
    </ErrorBoundary>
  );
}
