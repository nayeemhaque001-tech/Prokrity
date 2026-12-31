export type Language = 'bn' | 'en';

export type CategoryId = 'all' | 'honey' | 'oils' | 'seeds' | 'spices' | 'snacks';

export type DietType = 'organic' | 'sugar-free' | 'raw';

export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'rating';

export type AppView = 'home' | 'search' | 'product' | 'admin' | 'auth';

export type AuthProviderType = 'google' | 'facebook' | 'email' | 'phone';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  address: string;
  provider: AuthProviderType;
  emailVerified: boolean;
  phoneVerified: boolean;
  createdAt: string;
  updatedAt?: string;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'packing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';

export type PaymentMethod = 'cod' | 'bkash' | 'card';

export interface PackOption {
  id: string;
  labelBn: string;
  labelEn: string;
  unitSuffixBn: string;
  unitSuffixEn: string;
  price: number;
}

export interface NutritionFact {
  labelBn: string;
  labelEn: string;
  valueBn: string;
  valueEn: string;
}

export interface UsageGuideItem {
  titleBn: string;
  titleEn: string;
  descBn: string;
  descEn: string;
}

export interface ProductLocale {
  name: string;
  weight: string;
  badge: string;
  desc: string;
  nutrition: string;
  origin: string;
  delivery: string;
  returnPolicy: string;
  detailHeading: string;
  detailP1: string;
  detailP2: string;
  ingredients: string[];
  highlights: [string, string, string];
}

export interface Product {
  id: string;
  category: Exclude<CategoryId, 'all'>;
  diet: DietType;
  price: number;
  stock?: number;
  rating: number;
  reviewsCount: number;
  inStock: boolean;
  img: string;
  gallery: string[];
  defaultPackId: string;
  packs: PackOption[];
  nutritionFacts: NutritionFact[];
  usageGuide: UsageGuideItem[];
  bn: ProductLocale;
  en: ProductLocale;
}

export interface FirestoreProductDoc {
  id: string;
  category: Exclude<CategoryId, 'all'>;
  diet: DietType;
  price: number;
  stock: number;
  rating: number;
  reviewsCount: number;
  inStock: boolean;
  img: string;
  nameBn: string;
  nameEn: string;
  weightBn: string;
  weightEn: string;
  badgeBn: string;
  badgeEn: string;
  descBn: string;
  descEn: string;
  nutritionBn: string;
  nutritionEn: string;
  updatedAt?: unknown;
}

export interface CategoryItem {
  id: CategoryId;
  bn: string;
  en: string;
  filterLabelBn: string;
  filterLabelEn: string;
}

export interface CartItem {
  key: string;
  productId: string;
  packId: string;
  packLabelBn: string;
  packLabelEn: string;
  nameBn: string;
  nameEn: string;
  price: number;
  qty: number;
  img: string;
}

export interface OrderLineItem {
  productId: string;
  packId: string;
  nameBn: string;
  nameEn: string;
  packLabelBn: string;
  packLabelEn: string;
  price: number;
  qty: number;
}

export interface OrderRecord {
  orderId: string;
  userId?: string;
  customerName: string;
  phone: string;
  address: string;
  note: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  subtotal: number;
  deliveryFee: number;
  total: number;
  itemCount: number;
  items: OrderLineItem[];
  createdAt: string;
  updatedAt?: string;
}

export interface StoreSettings {
  deliveryFee: number;
  freeDeliveryThreshold: number;
  contactPhone: string;
  storeHoursBn: string;
  storeHoursEn: string;
  codEnabled: boolean;
  bkashEnabled: boolean;
  cardEnabled: boolean;
}

export type AdminRole = 'super_admin' | 'admin' | 'staff';

export interface AdminUserDoc {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  createdAt: string;
}

export interface SiteContent {
  brandNameBn: string;
  brandNameEn: string;
  brandTaglineBn: string;
  brandTaglineEn: string;
  announcementEnabled: boolean;
  announcementBn: string;
  announcementEn: string;
  heroBadgeBn: string;
  heroBadgeEn: string;
  heroTitleBn: string;
  heroTitleEn: string;
  heroSubtitleBn: string;
  heroSubtitleEn: string;
  heroCtaPrimaryBn: string;
  heroCtaPrimaryEn: string;
  heroCtaSecondaryBn: string;
  heroCtaSecondaryEn: string;
  heroImage: string;
  trust1Bn: string;
  trust1En: string;
  trust2Bn: string;
  trust2En: string;
  trust3Bn: string;
  trust3En: string;
  footerAboutBn: string;
  footerAboutEn: string;
  chatbotEnabled: boolean;
  maintenanceMode: boolean;
  maintenanceMessageBn: string;
  maintenanceMessageEn: string;
}

export interface OrderTrackingRecord {
  orderId: string;
  found: boolean;
  verified?: boolean;
  needsPhoneVerification?: boolean;
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  total?: number;
  itemCount?: number;
  createdAt?: string;
}

export type TicketStatus = 'open' | 'in_progress' | 'resolved';

export interface SupportTicket {
  ticketId: string;
  customerName: string;
  phone: string;
  orderId: string;
  subject: string;
  message: string;
  transcript: string;
  status: TicketStatus;
  adminNote: string;
  lang: Language;
  createdAt: string;
  updatedAt?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  suggestedProductIds?: string[];
  orderTracking?: OrderTrackingRecord | null;
  needsHumanHandoff?: boolean;
  handoffReason?: string;
  quickReplies?: string[];
  isError?: boolean;
}
