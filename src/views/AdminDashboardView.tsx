import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  Globe,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  MessageSquareText,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  AdminRole,
  AdminUserDoc,
  CategoryId,
  FirestoreProductDoc,
  Language,
  OrderRecord,
  OrderStatus,
  PaymentStatus,
  Product,
  SiteContent,
  StoreSettings,
  SupportTicket,
  TicketStatus,
} from '../types';
import { CATEGORIES } from '../data/catalog';
import { auth, BOOTSTRAP_ADMIN_EMAIL } from '../lib/firebase';
import {
  addAdminRecord,
  DEFAULT_SITE_CONTENT,
  DEFAULT_STORE_SETTINGS,
  deleteOrderAdmin,
  deleteProductFromFirestore,
  deleteSupportTicket,
  ensureBootstrapAdminRecord,
  fetchAdminsList,
  fetchOrdersForAdmin,
  fetchSiteContent,
  fetchStoreSettings,
  fetchSupportTickets,
  getAdminRole,
  productToFirestoreDoc,
  removeAdminRecord,
  saveProductToFirestore,
  saveSiteContent,
  saveStoreSettings,
  seedDefaultProductsToFirestore,
  updateAdminRole,
  updateOrderAdmin,
  updateSupportTicket,
} from '../services/storeService';
import { formatNum, formatPrice } from '../utils/format';
import { SafeImage } from '../components/SafeImage';
import { AdminLoginCard } from '../components/admin/AdminLoginCard';
import { ProductFormModal } from '../components/admin/ProductFormModal';
import { OrderDetailModal } from '../components/admin/OrderDetailModal';
import { SiteContentPanel } from '../components/admin/SiteContentPanel';

interface AdminDashboardViewProps {
  lang: Language;
  products: Product[];
  onLanguageChange: (lang: Language) => void;
  onGoHome: () => void;
  onProductsChanged: () => Promise<void>;
  onSettingsChanged: (settings: StoreSettings) => void;
  onSiteContentChanged: (content: SiteContent) => void;
  onToast: (msg: string) => void;
}

type AdminTab =
  | 'overview'
  | 'orders'
  | 'products'
  | 'customers'
  | 'support'
  | 'website'
  | 'settings';

const ROLE_LABELS: Record<AdminRole, { bn: string; en: string }> = {
  super_admin: { bn: 'সুপার এডমিন', en: 'Super Admin' },
  admin: { bn: 'এডমিন', en: 'Admin' },
  staff: { bn: 'স্টাফ', en: 'Staff' },
};

const TICKET_STATUS_LABELS: Record<TicketStatus, { bn: string; en: string; cls: string }> = {
  open: { bn: 'নতুন / খোলা', en: 'Open', cls: 'text-light-secondary' },
  in_progress: { bn: 'চলমান', en: 'In Progress', cls: 'text-light-primary' },
  resolved: { bn: 'সমাধান হয়েছে', en: 'Resolved', cls: 'text-success' },
};

const STATUS_LABELS: Record<OrderStatus, { bn: string; en: string; cls: string }> = {
  pending: { bn: 'অপেক্ষমাণ', en: 'Pending', cls: 'text-light-secondary' },
  confirmed: { bn: 'নিশ্চিত', en: 'Confirmed', cls: 'text-light-primary' },
  packing: { bn: 'প্যাকিং চলছে', en: 'Packing', cls: 'text-light-primary' },
  shipped: { bn: 'পাঠানো হয়েছে', en: 'Shipped', cls: 'text-light-primary' },
  delivered: { bn: 'ডেলিভারড', en: 'Delivered', cls: 'text-success' },
  cancelled: { bn: 'বাতিল', en: 'Cancelled', cls: 'text-light-error' },
};

const CHART_COLORS = ['#003820', '#2D6A48', '#5B8E71', '#9A442D', '#E07A5F', '#707971'];

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  lang,
  products,
  onLanguageChange,
  onGoHome,
  onProductsChanged,
  onSettingsChanged,
  onSiteContentChanged,
  onToast,
}) => {
  const isBn = lang === 'bn';

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<AdminRole | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const isAdmin = userRole !== null;
  const isSuperAdmin = userRole === 'super_admin';
  const canManageSite = userRole === 'super_admin' || userRole === 'admin';

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [admins, setAdmins] = useState<AdminUserDoc[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [siteContent, setSiteContent] = useState<SiteContent>(DEFAULT_SITE_CONTENT);
  const [loadingData, setLoadingData] = useState(false);

  // Filters & search
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [productSearch, setProductSearch] = useState('');
  const [productCatFilter, setProductCatFilter] = useState<CategoryId>('all');
  const [customerSearch, setCustomerSearch] = useState('');
  const [ticketSearch, setTicketSearch] = useState('');
  const [ticketStatusFilter, setTicketStatusFilter] = useState<'all' | TicketStatus>('all');
  const [expandedTicketId, setExpandedTicketId] = useState<string | null>(null);
  const [ticketNoteDrafts, setTicketNoteDrafts] = useState<Record<string, string>>({});

  // Modals
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);

  // Settings, Site Content & Add Admin form
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingSiteContent, setSavingSiteContent] = useState(false);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<AdminRole>('staff');
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);
      if (!nextUser) {
        setUserRole(null);
        setAuthReady(true);
        return;
      }
      try {
        const role = await getAdminRole(
          nextUser.uid,
          nextUser.email,
          nextUser.emailVerified
        );
        setUserRole(role);
        if (
          role === 'super_admin' &&
          nextUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL &&
          nextUser.emailVerified
        ) {
          await ensureBootstrapAdminRecord(
            nextUser.uid,
            nextUser.email,
            nextUser.displayName || 'Nayeem Haque'
          );
        }
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : String(err));
        setUserRole(null);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingData(true);
    try {
      const [ordersList, ticketsList, adminsList, storeCfg, contentCfg] =
        await Promise.all([
          fetchOrdersForAdmin(),
          fetchSupportTickets(),
          fetchAdminsList(),
          fetchStoreSettings(),
          fetchSiteContent(),
        ]);
      setOrders(ordersList);
      setTickets(ticketsList);
      setAdmins(adminsList);
      setSettings(storeCfg);
      setSiteContent(contentCfg);
      onSettingsChanged(storeCfg);
      onSiteContentChanged(contentCfg);
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingData(false);
    }
  }, [isAdmin, onSettingsChanged, onSiteContentChanged, onToast]);

  useEffect(() => {
    if (authReady && isAdmin) {
      void loadAdminData();
    }
  }, [authReady, isAdmin, loadAdminData]);

  const handleSignOut = async () => {
    await signOut(auth);
    setOrders([]);
    setTickets([]);
    setAdmins([]);
    setUserRole(null);
    onToast(isBn ? 'সফলভাবে লগআউট হয়েছে' : 'Signed out successfully');
  };

  const handleSeedProducts = async () => {
    setSeeding(true);
    try {
      const count = await seedDefaultProductsToFirestore();
      await onProductsChanged();
      onToast(
        isBn
          ? `${formatNum(count, lang)}টি পণ্য ডাটাবেজে যুক্ত হয়েছে!`
          : `Seeded ${count} default products to database.`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err));
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveProduct = async (
    data: Omit<FirestoreProductDoc, 'updatedAt'>,
    isNew: boolean
  ) => {
    await saveProductToFirestore(data, isNew);
    await onProductsChanged();
    onToast(
      isNew
        ? isBn
          ? 'নতুন পণ্য সফলভাবে যুক্ত হয়েছে'
          : 'New product added'
        : isBn
          ? 'পণ্য আপডেট হয়েছে'
          : 'Product updated'
    );
  };

  const handleQuickStockAdjust = async (product: Product, delta: number) => {
    const nextStock = Math.max(0, (product.stock ?? 40) + delta);
    try {
      await saveProductToFirestore(
        {
          ...productToFirestoreDoc(product),
          stock: nextStock,
          inStock: nextStock > 0,
        },
        false
      );
      await onProductsChanged();
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    try {
      await deleteProductFromFirestore(productId);
      await onProductsChanged();
      onToast(isBn ? 'পণ্য মুছে ফেলা হয়েছে' : 'Product deleted');
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err));
    }
  };

  const handleUpdateOrder = async (
    orderId: string,
    updates: { status?: OrderStatus; paymentStatus?: PaymentStatus; note?: string }
  ) => {
    try {
      await updateOrderAdmin(orderId, updates);
      setOrders((prev) =>
        prev.map((o) => (o.orderId === orderId ? { ...o, ...updates } : o))
      );
      setSelectedOrder((prev) =>
        prev && prev.orderId === orderId ? { ...prev, ...updates } : prev
      );
      onToast(isBn ? 'অর্ডার আপডেট হয়েছে' : 'Order updated');
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    try {
      await deleteOrderAdmin(orderId);
      setOrders((prev) => prev.filter((o) => o.orderId !== orderId));
      if (selectedOrder?.orderId === orderId) setSelectedOrder(null);
      onToast(isBn ? 'অর্ডার মুছে ফেলা হয়েছে' : 'Order deleted');
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err));
    }
  };

  const handleUpdateTicket = async (
    ticketId: string,
    updates: { status?: TicketStatus; adminNote?: string }
  ) => {
    try {
      await updateSupportTicket(ticketId, updates);
      setTickets((prev) =>
        prev.map((t) => (t.ticketId === ticketId ? { ...t, ...updates } : t))
      );
      onToast(isBn ? 'সাপোর্ট টিকিট আপডেট হয়েছে' : 'Support ticket updated');
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDeleteTicket = async (ticketId: string) => {
    try {
      await deleteSupportTicket(ticketId);
      setTickets((prev) => prev.filter((t) => t.ticketId !== ticketId));
      if (expandedTicketId === ticketId) setExpandedTicketId(null);
      onToast(isBn ? 'টিকিট মুছে ফেলা হয়েছে' : 'Ticket deleted');
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err));
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageSite) return;
    setSavingSettings(true);
    try {
      await saveStoreSettings(settings);
      onSettingsChanged(settings);
      onToast(isBn ? 'স্টোর সেটিংস সংরক্ষিত হয়েছে' : 'Store settings saved');
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveSiteContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageSite) return;
    setSavingSiteContent(true);
    try {
      await saveSiteContent(siteContent);
      onSiteContentChanged(siteContent);
      onToast(
        isBn
          ? 'ওয়েবসাইট কন্টেন্ট সফলভাবে আপডেট হয়েছে'
          : 'Website content updated successfully'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingSiteContent(false);
    }
  };

  const handleResetSiteContent = () => {
    if (!canManageSite) return;
    setSiteContent(DEFAULT_SITE_CONTENT);
    onToast(
      isBn
        ? 'ডিফল্ট লেখা লোড হয়েছে — সংরক্ষণ করতে Save বাটনে ক্লিক করুন'
        : 'Defaults loaded — click Save to publish changes'
    );
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !newAdminUid.trim() || !newAdminEmail.trim()) return;
    try {
      await addAdminRecord(
        newAdminUid.trim(),
        newAdminEmail.trim(),
        newAdminName.trim() || newAdminEmail.split('@')[0],
        newAdminRole
      );
      const refreshed = await fetchAdminsList();
      setAdmins(refreshed);
      setNewAdminUid('');
      setNewAdminEmail('');
      setNewAdminName('');
      onToast(isBn ? 'নতুন ব্যবহারকারীর এক্সেস যুক্ত হয়েছে' : 'User access granted');
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err));
    }
  };

  const handleChangeAdminRole = async (uid: string, email: string, nextRole: AdminRole) => {
    if (!isSuperAdmin) return;
    if (email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL) {
      onToast(
        isBn
          ? 'প্রাইমারি সুপার এডমিনের রোল পরিবর্তন করা যাবে না'
          : 'Primary super admin role cannot be changed'
      );
      return;
    }
    try {
      await updateAdminRole(uid, nextRole);
      setAdmins((prev) =>
        prev.map((a) => (a.uid === uid ? { ...a, role: nextRole } : a))
      );
      onToast(isBn ? 'রোল আপডেট হয়েছে' : 'Role updated');
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err));
    }
  };

  const handleRemoveAdmin = async (uid: string, email: string) => {
    if (!isSuperAdmin) return;
    if (email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL) {
      onToast(
        isBn
          ? 'প্রাইমারি সুপার এডমিন সরানো যাবে না'
          : 'Primary super admin cannot be removed'
      );
      return;
    }
    try {
      await removeAdminRecord(uid);
      setAdmins((prev) => prev.filter((a) => a.uid !== uid));
      onToast(isBn ? 'এক্সেস বাতিল করা হয়েছে' : 'Access revoked');
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err));
    }
  };

  const handleExportOrdersCsv = () => {
    const headers = [
      'Order ID',
      'Customer',
      'Phone',
      'Address',
      'Status',
      'Payment Method',
      'Payment Status',
      'Total',
      'Created At',
    ];
    const rows = filteredOrders.map((o) => [
      o.orderId,
      `"${o.customerName.replace(/"/g, '""')}"`,
      `"${o.phone.replace(/"/g, '""')}"`,
      `"${o.address.replace(/"/g, '""')}"`,
      o.status,
      o.paymentMethod,
      o.paymentStatus,
      String(o.total),
      o.createdAt,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prakrity-pantry-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Aggregated metrics
  const totalRevenue = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'cancelled')
        .reduce((sum, o) => sum + o.total, 0),
    [orders]
  );

  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'pending').length,
    [orders]
  );

  const lowStockCount = useMemo(
    () => products.filter((p) => (p.stock ?? 40) <= 10 || !p.inStock).length,
    [products]
  );

  const categoryChartData = useMemo(() => {
    const map = new Map<string, number>();
    products.forEach((p) => {
      const cat = CATEGORIES.find((c) => c.id === p.category);
      const label = cat ? cat[lang] : p.category;
      map.set(label, (map.get(label) || 0) + (p.stock ?? 40));
    });
    return Array.from(map.entries()).map(([name, stock]) => ({ name, stock }));
  }, [products, lang]);

  const statusChartData = useMemo(() => {
    const counts: Record<OrderStatus, number> = {
      pending: 0,
      confirmed: 0,
      packing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    orders.forEach((o) => {
      if (counts[o.status] !== undefined) counts[o.status] += 1;
    });
    return (Object.keys(counts) as OrderStatus[])
      .map((s) => ({ name: isBn ? STATUS_LABELS[s].bn : STATUS_LABELS[s].en, value: counts[s] }))
      .filter((d) => d.value > 0);
  }, [orders, isBn]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      const matchStatus =
        orderStatusFilter === 'all' || o.status === orderStatusFilter;
      const matchQ =
        !q ||
        o.orderId.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat =
        productCatFilter === 'all' || p.category === productCatFilter;
      const matchQ =
        !q ||
        p.bn.name.toLowerCase().includes(q) ||
        p.en.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [products, productSearch, productCatFilter]);

  const customers = useMemo(() => {
    const map = new Map<
      string,
      { name: string; phone: string; address: string; orderCount: number; totalSpent: number; lastOrder: string }
    >();
    orders.forEach((o) => {
      const key = o.phone.trim() || o.customerName.trim();
      const prev = map.get(key);
      if (prev) {
        prev.orderCount += 1;
        if (o.status !== 'cancelled') prev.totalSpent += o.total;
        if (o.createdAt > prev.lastOrder) prev.lastOrder = o.createdAt;
      } else {
        map.set(key, {
          name: o.customerName,
          phone: o.phone,
          address: o.address,
          orderCount: 1,
          totalSpent: o.status !== 'cancelled' ? o.total : 0,
          lastOrder: o.createdAt,
        });
      }
    });
    const q = customerSearch.trim().toLowerCase();
    return Array.from(map.values())
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.address.toLowerCase().includes(q)
      )
      .sort((a, b) => b.totalSpent - a.totalSpent);
  }, [orders, customerSearch]);

  const openTicketsCount = useMemo(
    () => tickets.filter((t) => t.status === 'open').length,
    [tickets]
  );

  const filteredTickets = useMemo(() => {
    const q = ticketSearch.trim().toLowerCase();
    return tickets.filter((t) => {
      const matchStatus =
        ticketStatusFilter === 'all' || t.status === ticketStatusFilter;
      const matchQ =
        !q ||
        t.ticketId.toLowerCase().includes(q) ||
        t.customerName.toLowerCase().includes(q) ||
        t.phone.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.orderId.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [tickets, ticketSearch, ticketStatusFilter]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-surface">
        <p className="font-label text-label-lg text-light-on-surface-variant">
          {isBn ? 'এডমিন প্যানেল লোড হচ্ছে...' : 'Loading Admin Panel...'}
        </p>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface">
        <AdminLoginCard
          lang={lang}
          currentUser={user}
          authError={authError}
          onGoHome={onGoHome}
          onSignOut={handleSignOut}
        />
      </div>
    );
  }

  const navItems: { id: AdminTab; labelBn: string; labelEn: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'overview', labelBn: 'ওভারভিউ', labelEn: 'Overview', icon: <LayoutDashboard className="w-4 h-4" aria-hidden="true" /> },
    { id: 'orders', labelBn: 'অর্ডারসমূহ', labelEn: 'Orders', icon: <ClipboardList className="w-4 h-4" aria-hidden="true" /> },
    { id: 'products', labelBn: 'পণ্য ও ইনভেন্টরি', labelEn: 'Products', icon: <Package className="w-4 h-4" aria-hidden="true" /> },
    { id: 'customers', labelBn: 'কাস্টমার', labelEn: 'Customers', icon: <Users className="w-4 h-4" aria-hidden="true" /> },
    {
      id: 'support',
      labelBn: 'সাপোর্ট টিকিট',
      labelEn: 'Support',
      icon: <MessageSquareText className="w-4 h-4" aria-hidden="true" />,
      count: openTicketsCount,
    },
    { id: 'website', labelBn: 'ওয়েবসাইট কন্টেন্ট', labelEn: 'Site Content', icon: <Globe className="w-4 h-4" aria-hidden="true" /> },
    { id: 'settings', labelBn: 'সেটিংস ও এক্সেস', labelEn: 'Settings & Access', icon: <Settings className="w-4 h-4" aria-hidden="true" /> },
  ];

  const activeNavObj = navItems.find((n) => n.id === activeTab)!;

  return (
    <div className="min-h-screen flex bg-light-surface text-light-on-surface font-body">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-light-on-surface/40 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Left Navigation Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 shrink-0 bg-light-surface-container-lowest border-r border-light-outline-variant flex flex-col justify-between transition-transform duration-200 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col">
          {/* Sidebar Brand Header */}
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
            <button
              type="button"
              onClick={onGoHome}
              className="flex items-center gap-gutter-sm text-left cursor-pointer"
            >
              <span className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary inline-flex items-center justify-center shrink-0">
                <Leaf className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="flex flex-col min-w-0">
                <span className="font-title text-title-md text-light-on-surface leading-tight truncate">
                  {isBn ? 'প্রকৃতি প্যান্ট্রি' : 'Prakrity Pantry'}
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant leading-tight">
                  {isBn ? 'এডমিন কনসোল' : 'Admin Console'}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden w-8 h-8 rounded-full inline-flex items-center justify-center text-light-on-surface-variant cursor-pointer"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Nav Links */}
          <nav className="p-gutter-sm flex flex-col gap-1" aria-label="Admin navigation">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-gutter-sm px-gutter-md py-2.5 rounded-lg font-label text-label-md transition-colors text-left cursor-pointer ${
                    active
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                  }`}
                >
                  {item.icon}
                  <span className="truncate flex-1">{isBn ? item.labelBn : item.labelEn}</span>
                  {item.count !== undefined && item.count > 0 && (
                    <span
                      className={`px-2 py-0.5 rounded-full font-mono text-[11px] tabular-nums ${
                        active
                          ? 'bg-light-on-primary text-light-primary'
                          : 'bg-light-secondary text-light-on-primary'
                      }`}
                    >
                      {formatNum(item.count, lang)}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer: Account & Logout */}
        <div className="p-gutter-md border-t border-light-outline-variant flex flex-col gap-gutter-sm">
          <div className="flex flex-col min-w-0">
            <span className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {userRole
                  ? isBn
                    ? ROLE_LABELS[userRole].bn
                    : ROLE_LABELS[userRole].en
                  : ''}
              </span>
            </span>
            <span className="font-mono text-body-sm text-light-on-surface-variant truncate">
              {user.email}
            </span>
          </div>
          <button
            type="button"
            onClick={onGoHome}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isBn ? 'স্টোরফ্রন্ট দেখুন' : 'View Storefront'}</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-light-error hover:bg-light-error-container/40 font-label text-label-md transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isBn ? 'লগআউট' : 'Sign Out'}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md lg:px-gutter-xl py-gutter-md flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              className="lg:hidden w-9 h-9 rounded-lg border border-light-outline-variant inline-flex items-center justify-center text-light-on-surface cursor-pointer"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>
            <h1 className="font-headline text-title-lg text-light-on-surface truncate">
              {isBn ? activeNavObj.labelBn : activeNavObj.labelEn}
            </h1>
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
            <button
              type="button"
              onClick={() => void loadAdminData()}
              aria-label="Refresh data"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-low font-label text-label-md text-light-on-surface hover:border-light-primary cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">{isBn ? 'রিফ্রেশ' : 'Refresh'}</span>
            </button>
            <div className="inline-flex items-center p-1 rounded-full bg-light-surface-container-low border border-light-outline-variant">
              <button
                type="button"
                onClick={() => onLanguageChange('bn')}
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
                onClick={() => onLanguageChange('en')}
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
              onClick={() => void handleSignOut()}
              aria-label={isBn ? 'লগআউট' : 'Sign Out'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-light-error/40 bg-light-error-container/20 text-light-error font-label text-label-md hover:bg-light-error-container/40 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{isBn ? 'লগআউট' : 'Logout'}</span>
            </button>
          </div>
        </header>

        {/* Tab Content */}
        <main className="flex-1 p-gutter-md lg:p-gutter-xl max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg">
          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <>
              {/* 4 KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
                <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface-variant">
                    {isBn ? 'মোট বিক্রি (বাতিল বাদে)' : 'Total Revenue'}
                  </span>
                  <span className="font-mono text-headline-md text-light-primary tabular-nums">
                    {formatPrice(totalRevenue, lang)}
                  </span>
                </div>
                <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface-variant">
                    {isBn ? 'মোট অর্ডার' : 'Total Orders'}
                  </span>
                  <span className="font-mono text-headline-md text-light-on-surface tabular-nums">
                    {formatNum(orders.length, lang)}
                  </span>
                </div>
                <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface-variant">
                    {isBn ? 'অপেক্ষমাণ অর্ডার' : 'Pending Orders'}
                  </span>
                  <span className="font-mono text-headline-md text-light-secondary tabular-nums">
                    {formatNum(pendingOrdersCount, lang)}
                  </span>
                </div>
                <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface-variant">
                    {isBn ? 'মোট পণ্য · কম স্টক' : 'Products · Low Stock'}
                  </span>
                  <span className="font-mono text-headline-md text-light-on-surface tabular-nums">
                    {formatNum(products.length, lang)}{' '}
                    <span className="text-body-md text-light-secondary">
                      · {formatNum(lowStockCount, lang)}
                    </span>
                  </span>
                </div>
              </div>

              {/* Sync default catalog prompt */}
              {canManageSite && (
                <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm">
                    <Database className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
                    <p className="font-body text-body-md text-light-on-surface">
                      {isBn
                        ? 'প্রাথমিক ৮টি পণ্য Firestore ডাটাবেজে সিঙ্ক করে দাম ও স্টক লাইভ পরিচালনা করুন।'
                        : 'Sync the 8 starter catalog products into Firestore to manage live pricing and stock.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeedProducts}
                    className="px-gutter-md py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {seeding
                      ? isBn
                        ? 'সিঙ্ক হচ্ছে...'
                        : 'Syncing...'
                      : isBn
                        ? 'ডাটাবেজে সিঙ্ক করুন'
                        : 'Sync Starter Products'}
                  </button>
                </div>
              )}

              {/* Analytics Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
                <div className="lg:col-span-7 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
                  <h2 className="font-title text-title-md text-light-on-surface">
                    {isBn ? 'ক্যাটাগরি অনুযায়ী স্টক' : 'Inventory Stock by Category'}
                  </h2>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={categoryChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E1E3DE" />
                        <XAxis dataKey="name" tick={{ fill: '#404942', fontSize: 12 }} />
                        <YAxis tick={{ fill: '#404942', fontSize: 12 }} />
                        <Tooltip />
                        <Bar dataKey="stock" fill="#003820" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
                  <h2 className="font-title text-title-md text-light-on-surface">
                    {isBn ? 'অর্ডার স্ট্যাটাস বিশ্লেষণ' : 'Orders by Status'}
                  </h2>
                  {statusChartData.length === 0 ? (
                    <div className="h-64 flex items-center justify-center text-center font-body text-body-sm text-light-on-surface-variant">
                      {isBn
                        ? 'এখনো কোনো অর্ডার আসেনি। স্টোর থেকে অর্ডার করলে এখানে চার্ট দেখা যাবে।'
                        : 'No orders yet. Once shoppers place orders, status breakdown will appear here.'}
                    </div>
                  ) : (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={statusChartData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            outerRadius={82}
                            label
                          >
                            {statusChartData.map((_, idx) => (
                              <Cell
                                key={idx}
                                fill={CHART_COLORS[idx % CHART_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>

              {/* Recent Orders Table */}
              <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
                <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
                  <h2 className="font-title text-title-md text-light-on-surface">
                    {isBn ? 'সাম্প্রতিক অর্ডারসমূহ' : 'Recent Orders'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className="font-label text-label-md text-light-primary hover:underline cursor-pointer"
                  >
                    {isBn ? 'সব দেখুন' : 'View All'}
                  </button>
                </div>
                {orders.length === 0 ? (
                  <p className="p-gutter-lg text-center font-body text-body-md text-light-on-surface-variant">
                    {isBn
                      ? 'এখনো কোনো অর্ডার জমা পড়েনি।'
                      : 'No orders placed yet.'}
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
                        <tr>
                          <th className="px-gutter-md py-2.5">{isBn ? 'অর্ডার ID' : 'Order ID'}</th>
                          <th className="px-gutter-md py-2.5">{isBn ? 'কাস্টমার' : 'Customer'}</th>
                          <th className="px-gutter-md py-2.5">{isBn ? 'স্ট্যাটাস' : 'Status'}</th>
                          <th className="px-gutter-md py-2.5 text-right">{isBn ? 'মোট' : 'Total'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                        {orders.slice(0, 5).map((o) => (
                          <tr
                            key={o.orderId}
                            onClick={() => setSelectedOrder(o)}
                            className="hover:bg-light-surface-container-low cursor-pointer"
                          >
                            <td className="px-gutter-md py-2.5 font-mono text-light-primary tabular-nums">
                              #{o.orderId}
                            </td>
                            <td className="px-gutter-md py-2.5 text-light-on-surface">
                              {o.customerName}
                            </td>
                            <td className={`px-gutter-md py-2.5 font-label ${STATUS_LABELS[o.status].cls}`}>
                              {isBn ? STATUS_LABELS[o.status].bn : STATUS_LABELS[o.status].en}
                            </td>
                            <td className="px-gutter-md py-2.5 font-mono text-right tabular-nums">
                              {formatPrice(o.total, lang)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {/* ORDERS TAB */}
          {activeTab === 'orders' && (
            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex flex-wrap items-center gap-gutter-sm flex-1 min-w-[240px]">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-4 h-4 text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      type="search"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder={
                        isBn
                          ? 'অর্ডার ID, নাম বা ফোন দিয়ে খুঁজুন...'
                          : 'Search order ID, name, or phone...'
                      }
                      className="w-full rounded-full bg-light-surface-container-lowest border border-light-outline-variant pl-9 pr-4 py-2 font-body text-body-sm focus:outline-none focus:border-light-primary"
                    />
                  </div>
                  <select
                    value={orderStatusFilter}
                    onChange={(e) =>
                      setOrderStatusFilter(e.target.value as 'all' | OrderStatus)
                    }
                    className="rounded-full bg-light-surface-container-lowest border border-light-outline-variant px-gutter-md py-2 font-label text-label-md cursor-pointer"
                  >
                    <option value="all">{isBn ? 'সব স্ট্যাটাস' : 'All Statuses'}</option>
                    {(Object.keys(STATUS_LABELS) as OrderStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {isBn ? STATUS_LABELS[st].bn : STATUS_LABELS[st].en}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  disabled={filteredOrders.length === 0}
                  onClick={handleExportOrdersCsv}
                  className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded-full border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md hover:border-light-primary disabled:opacity-50 cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>{isBn ? 'CSV ডাউনলোড' : 'Export CSV'}</span>
                </button>
              </div>

              <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
                {filteredOrders.length === 0 ? (
                  <p className="p-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
                    {isBn ? 'কোনো অর্ডার পাওয়া যায়নি।' : 'No matching orders found.'}
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
                        <tr>
                          <th className="px-gutter-md py-3">{isBn ? 'অর্ডার ID' : 'Order ID'}</th>
                          <th className="px-gutter-md py-3">{isBn ? 'কাস্টমার' : 'Customer'}</th>
                          <th className="px-gutter-md py-3">{isBn ? 'ফোন' : 'Phone'}</th>
                          <th className="px-gutter-md py-3">{isBn ? 'স্ট্যাটাস' : 'Status'}</th>
                          <th className="px-gutter-md py-3">{isBn ? 'পেমেন্ট' : 'Payment'}</th>
                          <th className="px-gutter-md py-3 text-right">{isBn ? 'মোট' : 'Total'}</th>
                          <th className="px-gutter-md py-3 text-right">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                        {filteredOrders.map((order) => (
                          <tr
                            key={order.orderId}
                            className="hover:bg-light-surface-container-low/60"
                          >
                            <td className="px-gutter-md py-3 font-mono text-light-primary tabular-nums whitespace-nowrap">
                              #{order.orderId}
                            </td>
                            <td className="px-gutter-md py-3 font-title text-light-on-surface whitespace-nowrap">
                              {order.customerName}
                            </td>
                            <td className="px-gutter-md py-3 font-mono text-light-on-surface-variant tabular-nums whitespace-nowrap">
                              {order.phone}
                            </td>
                            <td className="px-gutter-md py-3">
                              <select
                                value={order.status}
                                onChange={(e) =>
                                  void handleUpdateOrder(order.orderId, {
                                    status: e.target.value as OrderStatus,
                                  })
                                }
                                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-2 py-1 font-label text-label-sm cursor-pointer"
                              >
                                {(Object.keys(STATUS_LABELS) as OrderStatus[]).map(
                                  (st) => (
                                    <option key={st} value={st}>
                                      {isBn
                                        ? STATUS_LABELS[st].bn
                                        : STATUS_LABELS[st].en}
                                    </option>
                                  )
                                )}
                              </select>
                            </td>
                            <td className="px-gutter-md py-3">
                              <select
                                value={order.paymentStatus}
                                onChange={(e) =>
                                  void handleUpdateOrder(order.orderId, {
                                    paymentStatus: e.target.value as PaymentStatus,
                                  })
                                }
                                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-2 py-1 font-label text-label-sm cursor-pointer"
                              >
                                <option value="unpaid">{isBn ? 'অপরিশোধিত' : 'Unpaid'}</option>
                                <option value="paid">{isBn ? 'পরিশোধিত' : 'Paid'}</option>
                                <option value="refunded">{isBn ? 'রিফান্ড' : 'Refunded'}</option>
                              </select>
                            </td>
                            <td className="px-gutter-md py-3 font-mono text-right text-light-primary tabular-nums whitespace-nowrap">
                              {formatPrice(order.total, lang)}
                            </td>
                            <td className="px-gutter-md py-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setSelectedOrder(order)}
                                  aria-label="View order"
                                  className="w-8 h-8 rounded-full hover:bg-light-surface-variant inline-flex items-center justify-center text-light-primary cursor-pointer"
                                >
                                  <Eye className="w-4 h-4" aria-hidden="true" />
                                </button>
                                {canManageSite && (
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteOrder(order.orderId)}
                                    aria-label="Delete order"
                                    className="w-8 h-8 rounded-full hover:bg-light-error-container/50 inline-flex items-center justify-center text-light-error cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PRODUCTS TAB */}
          {activeTab === 'products' && (
            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex flex-wrap items-center gap-gutter-sm flex-1 min-w-[240px]">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-4 h-4 text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      type="search"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder={
                        isBn ? 'পণ্য খুঁজুন...' : 'Search products...'
                      }
                      className="w-full rounded-full bg-light-surface-container-lowest border border-light-outline-variant pl-9 pr-4 py-2 font-body text-body-sm focus:outline-none focus:border-light-primary"
                    />
                  </div>
                  <select
                    value={productCatFilter}
                    onChange={(e) =>
                      setProductCatFilter(e.target.value as CategoryId)
                    }
                    className="rounded-full bg-light-surface-container-lowest border border-light-outline-variant px-gutter-md py-2 font-label text-label-md cursor-pointer"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isBn ? c.filterLabelBn : c.filterLabelEn}
                      </option>
                    ))}
                  </select>
                </div>

                {canManageSite ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProduct(null);
                      setProductModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-gutter-md py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>{isBn ? 'নতুন পণ্য যোগ করুন' : 'Add Product'}</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
                    <ShieldAlert className="w-3.5 h-3.5 text-light-secondary" aria-hidden="true" />
                    {isBn ? 'শুধুমাত্র দেখার অনুমতি (স্টাফ)' : 'Read-only (Staff)'}
                  </span>
                )}
              </div>

              <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
                      <tr>
                        <th className="px-gutter-md py-3">{isBn ? 'পণ্য' : 'Product'}</th>
                        <th className="px-gutter-md py-3">{isBn ? 'ক্যাটাগরি' : 'Category'}</th>
                        <th className="px-gutter-md py-3 text-right">{isBn ? 'দাম' : 'Price'}</th>
                        <th className="px-gutter-md py-3 text-center">{isBn ? 'স্টক' : 'Stock'}</th>
                        <th className="px-gutter-md py-3">{isBn ? 'অবস্থা' : 'Status'}</th>
                        <th className="px-gutter-md py-3 text-right">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                      {filteredProducts.map((p) => {
                        const catObj = CATEGORIES.find((c) => c.id === p.category);
                        const stockQty = p.stock ?? 45;
                        return (
                          <tr key={p.id} className="hover:bg-light-surface-container-low/60">
                            <td className="px-gutter-md py-2.5">
                              <div className="flex items-center gap-gutter-sm min-w-[200px]">
                                <SafeImage
                                  src={p.img}
                                  alt={p[lang].name}
                                  className="w-10 h-10 rounded-md object-cover shrink-0 border border-light-outline-variant"
                                />
                                <div className="min-w-0">
                                  <p className="font-title text-label-lg text-light-on-surface truncate">
                                    {p[lang].name}
                                  </p>
                                  <p className="font-mono text-body-sm text-light-on-surface-variant truncate">
                                    {p.id}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-gutter-md py-2.5 whitespace-nowrap">
                              {catObj ? catObj[lang] : p.category}
                            </td>
                            <td className="px-gutter-md py-2.5 font-mono text-right text-light-primary tabular-nums whitespace-nowrap">
                              {formatPrice(p.price, lang)}
                            </td>
                            <td className="px-gutter-md py-2.5 text-center whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={!canManageSite}
                                  onClick={() => void handleQuickStockAdjust(p, -5)}
                                  className="w-6 h-6 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:border-light-primary disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                                >
                                  -
                                </button>
                                <span className="font-mono w-10 text-center tabular-nums">
                                  {formatNum(stockQty, lang)}
                                </span>
                                <button
                                  type="button"
                                  disabled={!canManageSite}
                                  onClick={() => void handleQuickStockAdjust(p, 5)}
                                  className="w-6 h-6 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:border-light-primary disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                                >
                                  +
                                </button>
                              </div>
                            </td>
                            <td className="px-gutter-md py-2.5 whitespace-nowrap font-label text-label-sm">
                              {p.inStock && stockQty > 0 ? (
                                <span className="text-success">
                                  {isBn ? 'স্টকে আছে' : 'In Stock'}
                                </span>
                              ) : (
                                <span className="text-light-error">
                                  {isBn ? 'স্টক শেষ' : 'Out of Stock'}
                                </span>
                              )}
                            </td>
                            <td className="px-gutter-md py-2.5 text-right whitespace-nowrap">
                              {canManageSite ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingProduct(p);
                                      setProductModalOpen(true);
                                    }}
                                    aria-label="Edit product"
                                    className="w-8 h-8 rounded-full hover:bg-light-surface-variant inline-flex items-center justify-center text-light-primary cursor-pointer"
                                  >
                                    <Pencil className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteProduct(p.id)}
                                    aria-label="Delete product"
                                    className="w-8 h-8 rounded-full hover:bg-light-error-container/50 inline-flex items-center justify-center text-light-error cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                </div>
                              ) : (
                                <span className="font-label text-label-sm text-light-on-surface-variant">
                                  —
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* CUSTOMERS TAB */}
          {activeTab === 'customers' && (
            <div className="flex flex-col gap-gutter-md">
              <div className="relative max-w-sm">
                <Search className="w-4 h-4 text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="search"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder={
                    isBn
                      ? 'কাস্টমারের নাম বা ফোন খুঁজুন...'
                      : 'Search customer name or phone...'
                  }
                  className="w-full rounded-full bg-light-surface-container-lowest border border-light-outline-variant pl-9 pr-4 py-2 font-body text-body-sm focus:outline-none focus:border-light-primary"
                />
              </div>

              <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
                {customers.length === 0 ? (
                  <p className="p-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
                    {isBn
                      ? 'অর্ডার জমা হলে কাস্টমারদের তালিকা স্বয়ংক্রিয়ভাবে এখানে তৈরি হবে।'
                      : 'Customer records will appear automatically as orders are placed.'}
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
                        <tr>
                          <th className="px-gutter-md py-3">{isBn ? 'কাস্টমার' : 'Customer'}</th>
                          <th className="px-gutter-md py-3">{isBn ? 'ফোন' : 'Phone'}</th>
                          <th className="px-gutter-md py-3">{isBn ? 'ঠিকানা' : 'Address'}</th>
                          <th className="px-gutter-md py-3 text-right">{isBn ? 'অর্ডার' : 'Orders'}</th>
                          <th className="px-gutter-md py-3 text-right">{isBn ? 'মোট খরচ' : 'Total Spent'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                        {customers.map((c) => (
                          <tr key={c.phone + c.name} className="hover:bg-light-surface-container-low/60">
                            <td className="px-gutter-md py-3 font-title text-light-on-surface whitespace-nowrap">
                              {c.name}
                            </td>
                            <td className="px-gutter-md py-3 font-mono tabular-nums whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  void navigator.clipboard?.writeText(c.phone);
                                  onToast(isBn ? 'ফোন নম্বর কপি হয়েছে' : 'Phone copied');
                                }}
                                className="inline-flex items-center gap-1.5 text-light-primary hover:underline cursor-pointer"
                              >
                                <span>{c.phone}</span>
                                <Copy className="w-3 h-3" aria-hidden="true" />
                              </button>
                            </td>
                            <td className="px-gutter-md py-3 text-light-on-surface-variant max-w-xs truncate">
                              {c.address}
                            </td>
                            <td className="px-gutter-md py-3 font-mono text-right tabular-nums">
                              {formatNum(c.orderCount, lang)}
                            </td>
                            <td className="px-gutter-md py-3 font-mono text-right text-light-primary tabular-nums whitespace-nowrap">
                              {formatPrice(c.totalSpent, lang)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* WEBSITE CONTENT & CONTROL TAB */}
          {activeTab === 'website' && (
            <SiteContentPanel
              lang={lang}
              content={siteContent}
              canEdit={canManageSite}
              saving={savingSiteContent}
              onChange={setSiteContent}
              onSave={handleSaveSiteContent}
              onResetDefaults={handleResetSiteContent}
            />
          )}

          {/* SETTINGS & ACCESS SYSTEM TAB */}
          {activeTab === 'settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
              {/* Store Settings Form */}
              <form
                onSubmit={handleSaveSettings}
                className="lg:col-span-6 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
              >
                <h2 className="font-title text-title-lg text-light-on-surface border-b border-light-outline-variant pb-gutter-sm">
                  {isBn ? 'স্টোর ও ডেলিভারি সেটিংস' : 'Store & Delivery Settings'}
                </h2>
                {!canManageSite && (
                  <p className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm text-light-on-surface-variant">
                    {isBn
                      ? 'স্টাফ রোলে সেটিংস পরিবর্তন করা যাবে না (শুধুমাত্র দেখার অনুমতি)।'
                      : 'Read-only for Staff role.'}
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      {isBn ? 'ডেলিভারি চার্জ (৳)' : 'Delivery Fee (৳)'}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={2000}
                      disabled={!canManageSite}
                      value={settings.deliveryFee}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          deliveryFee: Number(e.target.value) || 0,
                        }))
                      }
                      className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-body-md tabular-nums disabled:opacity-70"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      {isBn ? 'ফ্রি ডেলিভারি সীমা (৳)' : 'Free Delivery Threshold (৳)'}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={50000}
                      disabled={!canManageSite}
                      value={settings.freeDeliveryThreshold}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          freeDeliveryThreshold: Number(e.target.value) || 0,
                        }))
                      }
                      className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-body-md tabular-nums disabled:opacity-70"
                    />
                  </label>
                  <label className="flex flex-col gap-1 sm:col-span-2">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      {isBn ? 'হটলাইন নম্বর' : 'Contact Phone'}
                    </span>
                    <input
                      type="text"
                      disabled={!canManageSite}
                      value={settings.contactPhone}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, contactPhone: e.target.value }))
                      }
                      className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-body-md disabled:opacity-70"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      {isBn ? 'খোলার সময় (বাংলা)' : 'Hours (Bengali)'}
                    </span>
                    <input
                      type="text"
                      disabled={!canManageSite}
                      value={settings.storeHoursBn}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, storeHoursBn: e.target.value }))
                      }
                      className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      {isBn ? 'খোলার সময় (English)' : 'Hours (English)'}
                    </span>
                    <input
                      type="text"
                      disabled={!canManageSite}
                      value={settings.storeHoursEn}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, storeHoursEn: e.target.value }))
                      }
                      className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm disabled:opacity-70"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-gutter-md pt-2 border-t border-light-outline-variant">
                  <label className={`inline-flex items-center gap-2 ${canManageSite ? 'cursor-pointer' : 'opacity-70'}`}>
                    <input
                      type="checkbox"
                      disabled={!canManageSite}
                      checked={settings.codEnabled}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, codEnabled: e.target.checked }))
                      }
                      className="w-4 h-4 accent-light-primary"
                    />
                    <span className="font-label text-label-md">
                      {isBn ? 'ক্যাশ অন ডেলিভারি' : 'Cash on Delivery'}
                    </span>
                  </label>
                  <label className={`inline-flex items-center gap-2 ${canManageSite ? 'cursor-pointer' : 'opacity-70'}`}>
                    <input
                      type="checkbox"
                      disabled={!canManageSite}
                      checked={settings.bkashEnabled}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, bkashEnabled: e.target.checked }))
                      }
                      className="w-4 h-4 accent-light-primary"
                    />
                    <span className="font-label text-label-md">
                      {isBn ? 'বিকাশ (bKash)' : 'bKash'}
                    </span>
                  </label>
                  <label className={`inline-flex items-center gap-2 ${canManageSite ? 'cursor-pointer' : 'opacity-70'}`}>
                    <input
                      type="checkbox"
                      disabled={!canManageSite}
                      checked={settings.cardEnabled}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, cardEnabled: e.target.checked }))
                      }
                      className="w-4 h-4 accent-light-primary"
                    />
                    <span className="font-label text-label-md">
                      {isBn ? 'কার্ড পেমেন্ট' : 'Debit / Credit Card'}
                    </span>
                  </label>
                </div>

                {canManageSite && (
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="self-start px-gutter-lg py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container disabled:opacity-60 cursor-pointer"
                  >
                    {savingSettings
                      ? isBn
                        ? 'সংরক্ষণ হচ্ছে...'
                        : 'Saving...'
                      : isBn
                        ? 'সেটিংস সংরক্ষণ করুন'
                        : 'Save Settings'}
                  </button>
                )}
              </form>

              {/* Access & Role Management Panel */}
              <div className="lg:col-span-6 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
                <h2 className="font-title text-title-lg text-light-on-surface border-b border-light-outline-variant pb-gutter-sm">
                  {isBn ? 'এক্সেস ও রোল ম্যানেজমেন্ট' : 'Access & Role Management'}
                </h2>

                {/* Role Permissions Legend */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[12px]">
                  <div className="rounded-lg bg-light-primary/5 border border-light-primary/25 p-2.5">
                    <p className="font-label text-label-sm text-light-primary">
                      {isBn ? 'সুপার এডমিন' : 'Super Admin'}
                    </p>
                    <p className="text-light-on-surface-variant mt-0.5 leading-snug">
                      {isBn
                        ? 'পূর্ণ নিয়ন্ত্রণ ও ইউজার এক্সেস পরিচালনা।'
                        : 'Full control including user access.'}
                    </p>
                  </div>
                  <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-2.5">
                    <p className="font-label text-label-sm text-light-on-surface">
                      {isBn ? 'এডমিন' : 'Admin'}
                    </p>
                    <p className="text-light-on-surface-variant mt-0.5 leading-snug">
                      {isBn
                        ? 'পণ্য, অর্ডার, সেটিংস ও ওয়েবসাইট এডিট।'
                        : 'Edit products, orders, settings & site.'}
                    </p>
                  </div>
                  <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-2.5">
                    <p className="font-label text-label-sm text-light-on-surface">
                      {isBn ? 'স্টাফ' : 'Staff'}
                    </p>
                    <p className="text-light-on-surface-variant mt-0.5 leading-snug">
                      {isBn
                        ? 'অর্ডার ও সাপোর্ট স্ট্যাটাস আপডেট।'
                        : 'View & update orders and tickets.'}
                    </p>
                  </div>
                </div>

                {/* Current User UID Box */}
                <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-3 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="block font-label text-[11px] text-light-on-surface-variant">
                      {isBn ? 'আপনার Firebase UID' : 'Your Firebase UID'}
                    </span>
                    <span className="block font-mono text-[12px] text-light-on-surface truncate">
                      {user.uid}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(user.uid);
                      onToast(isBn ? 'UID কপি হয়েছে' : 'UID copied');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm hover:border-light-primary shrink-0 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isBn ? 'কপি' : 'Copy'}</span>
                  </button>
                </div>

                {/* Existing Users List */}
                <div className="flex flex-col gap-gutter-xs">
                  {admins.map((adm) => {
                    const isPrimary =
                      adm.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
                    return (
                      <div
                        key={adm.uid}
                        className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-sm flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-title text-label-lg text-light-on-surface truncate">
                            {adm.displayName}
                          </p>
                          <p className="font-mono text-[12px] text-light-on-surface-variant truncate">
                            {adm.email}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isSuperAdmin && !isPrimary ? (
                            <select
                              value={adm.role}
                              onChange={(e) =>
                                void handleChangeAdminRole(
                                  adm.uid,
                                  adm.email,
                                  e.target.value as AdminRole
                                )
                              }
                              aria-label="Change role"
                              className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant px-2 py-1 font-label text-label-sm cursor-pointer"
                            >
                              <option value="staff">
                                {isBn ? 'স্টাফ' : 'Staff'}
                              </option>
                              <option value="admin">
                                {isBn ? 'এডমিন' : 'Admin'}
                              </option>
                              <option value="super_admin">
                                {isBn ? 'সুপার এডমিন' : 'Super Admin'}
                              </option>
                            </select>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-primary">
                              {isBn
                                ? ROLE_LABELS[adm.role].bn
                                : ROLE_LABELS[adm.role].en}
                            </span>
                          )}
                          {isSuperAdmin && !isPrimary && (
                            <button
                              type="button"
                              onClick={() => void handleRemoveAdmin(adm.uid, adm.email)}
                              aria-label="Remove access"
                              className="w-8 h-8 rounded-full hover:bg-light-error-container/50 inline-flex items-center justify-center text-light-error shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Grant New Access Form (Super Admin Only) */}
                {isSuperAdmin ? (
                  <form
                    onSubmit={handleAddAdmin}
                    className="flex flex-col gap-gutter-xs border-t border-light-outline-variant pt-gutter-md"
                  >
                    <h3 className="font-label text-label-md text-light-on-surface">
                      {isBn ? 'নতুন ইউজারকে এক্সেস দিন' : 'Grant Team Access'}
                    </h3>
                    <input
                      type="text"
                      required
                      value={newAdminUid}
                      onChange={(e) => setNewAdminUid(e.target.value)}
                      placeholder="Firebase Auth UID"
                      className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-body-sm"
                    />
                    <input
                      type="email"
                      required
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      placeholder={isBn ? 'ইমেইল ঠিকানা' : 'Email address'}
                      className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm"
                    />
                    <input
                      type="text"
                      value={newAdminName}
                      onChange={(e) => setNewAdminName(e.target.value)}
                      placeholder={isBn ? 'নাম (ঐচ্ছিক)' : 'Display name (optional)'}
                      className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm"
                    />
                    <select
                      value={newAdminRole}
                      onChange={(e) =>
                        setNewAdminRole(e.target.value as AdminRole)
                      }
                      className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-label text-label-md"
                    >
                      <option value="staff">
                        {isBn ? 'স্টাফ (অর্ডার ও সাপোর্ট)' : 'Staff (Orders & Support)'}
                      </option>
                      <option value="admin">
                        {isBn ? 'এডমিন (পণ্য ও ওয়েবসাইট)' : 'Admin (Catalog & Website)'}
                      </option>
                      <option value="super_admin">
                        {isBn ? 'সুপার এডমিন (পূর্ণ এক্সেস)' : 'Super Admin (Full Access)'}
                      </option>
                    </select>
                    <button
                      type="submit"
                      className="mt-1 px-gutter-md py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container cursor-pointer"
                    >
                      {isBn ? 'এক্সেস যুক্ত করুন' : 'Grant Access'}
                    </button>
                  </form>
                ) : (
                  <p className="border-t border-light-outline-variant pt-gutter-sm font-body text-body-sm text-light-on-surface-variant">
                    {isBn
                      ? 'নতুন এডমিন/স্টাফ যুক্ত বা বাতিল করতে কেবল সুপার এডমিন অনুমতি রয়েছে।'
                      : 'Only a Super Admin can add, edit, or revoke team access.'}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* SUPPORT TICKETS TAB */}
          {activeTab === 'support' && (
            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex flex-wrap items-center gap-gutter-sm flex-1 min-w-[240px]">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-4 h-4 text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      type="search"
                      value={ticketSearch}
                      onChange={(e) => setTicketSearch(e.target.value)}
                      placeholder={
                        isBn
                          ? 'টিকিট ID, নাম, ফোন বা অর্ডার ID খুঁজুন...'
                          : 'Search ticket ID, name, phone, or order...'
                      }
                      className="w-full rounded-full bg-light-surface-container-lowest border border-light-outline-variant pl-9 pr-4 py-2 font-body text-body-sm focus:outline-none focus:border-light-primary"
                    />
                  </div>
                  <select
                    value={ticketStatusFilter}
                    onChange={(e) =>
                      setTicketStatusFilter(e.target.value as 'all' | TicketStatus)
                    }
                    className="rounded-full bg-light-surface-container-lowest border border-light-outline-variant px-gutter-md py-2 font-label text-label-md cursor-pointer"
                  >
                    <option value="all">{isBn ? 'সব স্ট্যাটাস' : 'All Statuses'}</option>
                    <option value="open">{isBn ? 'নতুন / খোলা' : 'Open'}</option>
                    <option value="in_progress">{isBn ? 'চলমান' : 'In Progress'}</option>
                    <option value="resolved">{isBn ? 'সমাধান হয়েছে' : 'Resolved'}</option>
                  </select>
                </div>
                <div className="font-label text-label-md text-light-on-surface-variant">
                  {isBn
                    ? `মোট খোলা টিকিট: ${formatNum(openTicketsCount, lang)}`
                    : `Open Tickets: ${openTicketsCount}`}
                </div>
              </div>

              {filteredTickets.length === 0 ? (
                <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
                  {isBn
                    ? 'কোনো সাপোর্ট টিকিট পাওয়া যায়নি। চ্যাটবট থেকে কোনো কাস্টমার প্রতিনিধির সাথে যুক্ত হতে চাইলে এখানে জমা হবে।'
                    : 'No support tickets yet. Escalated chats from the chatbot will appear here.'}
                </div>
              ) : (
                <div className="flex flex-col gap-gutter-sm">
                  {filteredTickets.map((ticket) => {
                    const isExpanded = expandedTicketId === ticket.ticketId;
                    const noteDraft =
                      ticketNoteDrafts[ticket.ticketId] !== undefined
                        ? ticketNoteDrafts[ticket.ticketId]
                        : ticket.adminNote;
                    return (
                      <div
                        key={ticket.ticketId}
                        className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-sm"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
                          <div className="flex flex-col gap-1 min-w-[220px] flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-label-md text-light-primary tabular-nums">
                                #{ticket.ticketId}
                              </span>
                              <span className={`font-label text-label-sm ${TICKET_STATUS_LABELS[ticket.status].cls}`}>
                                • {isBn ? TICKET_STATUS_LABELS[ticket.status].bn : TICKET_STATUS_LABELS[ticket.status].en}
                              </span>
                              {ticket.orderId && (
                                <span className="font-mono text-[12px] px-2 py-0.5 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant">
                                  {ticket.orderId}
                                </span>
                              )}
                            </div>
                            <h3 className="font-title text-title-sm text-light-on-surface">
                              {ticket.subject}
                            </h3>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm text-light-on-surface-variant">
                              <span className="font-medium text-light-on-surface">{ticket.customerName}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  void navigator.clipboard?.writeText(ticket.phone);
                                  onToast(isBn ? 'ফোন নম্বর কপি হয়েছে' : 'Phone copied');
                                }}
                                className="inline-flex items-center gap-1 font-mono text-light-primary hover:underline cursor-pointer"
                              >
                                <span>{ticket.phone}</span>
                                <Copy className="w-3 h-3" aria-hidden="true" />
                              </button>
                              <span className="font-mono text-[12px]">
                                {new Date(ticket.createdAt).toLocaleString(isBn ? 'bn-BD' : 'en-US')}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <select
                              value={ticket.status}
                              onChange={(e) =>
                                void handleUpdateTicket(ticket.ticketId, {
                                  status: e.target.value as TicketStatus,
                                })
                              }
                              className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-2.5 py-1.5 font-label text-label-sm cursor-pointer"
                            >
                              <option value="open">{isBn ? 'নতুন / খোলা' : 'Open'}</option>
                              <option value="in_progress">{isBn ? 'চলমান' : 'In Progress'}</option>
                              <option value="resolved">{isBn ? 'সমাধান হয়েছে' : 'Resolved'}</option>
                            </select>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedTicketId(isExpanded ? null : ticket.ticketId)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-light-outline-variant font-label text-label-sm hover:border-light-primary cursor-pointer"
                            >
                              <span>{isBn ? 'বিস্তারিত' : 'Details'}</span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                            {canManageSite && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteTicket(ticket.ticketId)}
                                aria-label="Delete ticket"
                                className="w-8 h-8 rounded-full hover:bg-light-error-container/50 inline-flex items-center justify-center text-light-error cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>

                        {ticket.message && (
                          <p className="text-body-sm text-light-on-surface bg-light-surface-container-low rounded-lg px-3 py-2 border border-light-outline-variant/60 whitespace-pre-wrap">
                            {ticket.message}
                          </p>
                        )}

                        {isExpanded && (
                          <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-sm">
                            {ticket.transcript && (
                              <div className="flex flex-col gap-1">
                                <span className="font-label text-label-sm text-light-on-surface-variant">
                                  {isBn ? 'চ্যাট ইতিহাস (Transcript)' : 'Chat Transcript'}
                                </span>
                                <pre className="rounded-lg bg-light-surface border border-light-outline-variant p-3 text-[12px] leading-relaxed whitespace-pre-wrap font-body text-light-on-surface max-h-60 overflow-y-auto">
                                  {ticket.transcript}
                                </pre>
                              </div>
                            )}

                            <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-end">
                              <label className="flex-1 flex flex-col gap-1">
                                <span className="font-label text-label-sm text-light-on-surface-variant">
                                  {isBn ? 'এডমিন নোট' : 'Admin Note'}
                                </span>
                                <input
                                  type="text"
                                  value={noteDraft}
                                  onChange={(e) =>
                                    setTicketNoteDrafts((prev) => ({
                                      ...prev,
                                      [ticket.ticketId]: e.target.value,
                                    }))
                                  }
                                  placeholder={
                                    isBn
                                      ? 'যেমন: কল করে নিশ্চিত করা হয়েছে...'
                                      : 'e.g., Called customer and resolved...'
                                  }
                                  className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 text-body-sm focus:outline-none focus:border-light-primary"
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleUpdateTicket(ticket.ticketId, {
                                    adminNote: noteDraft,
                                  })
                                }
                                className="px-gutter-md py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                {isBn ? 'নোট সেভ করুন' : 'Save Note'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      <ProductFormModal
        isOpen={productModalOpen}
        lang={lang}
        editingProduct={editingProduct}
        onClose={() => setProductModalOpen(false)}
        onSave={handleSaveProduct}
      />

      <OrderDetailModal
        order={selectedOrder}
        lang={lang}
        onClose={() => setSelectedOrder(null)}
        onUpdate={handleUpdateOrder}
      />
    </div>
  );
};
