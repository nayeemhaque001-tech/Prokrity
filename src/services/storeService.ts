import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AdminRole,
  AdminUserDoc,
  AuthProviderType,
  FirestoreProductDoc,
  Language,
  OrderRecord,
  OrderStatus,
  OrderTrackingRecord,
  PaymentMethod,
  PaymentStatus,
  Product,
  SiteContent,
  StoreSettings,
  SupportTicket,
  TicketStatus,
  UserProfile,
} from '../types';
import { HERO_IMAGE, I18N, PRODUCTS as DEFAULT_PRODUCTS } from '../data/catalog';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

export const DEFAULT_SITE_CONTENT: SiteContent = {
  brandNameBn: I18N.bn.brandName,
  brandNameEn: I18N.en.brandName,
  brandTaglineBn: I18N.bn.brandTagline,
  brandTaglineEn: I18N.en.brandTagline,
  announcementEnabled: true,
  announcementBn: '১,৫০০৳+ অর্ডারে সারাদেশে ফ্রি হোম ডেলিভারি · ঢাকায় ২৪ ঘণ্টায় পৌঁছে যাচ্ছে',
  announcementEn: 'Free nationwide delivery on orders ৳1,500+ · 24-hour delivery in Dhaka',
  heroBadgeBn: I18N.bn.heroBadge,
  heroBadgeEn: I18N.en.heroBadge,
  heroTitleBn: I18N.bn.heroTitle,
  heroTitleEn: I18N.en.heroTitle,
  heroSubtitleBn: I18N.bn.heroSubtitle,
  heroSubtitleEn: I18N.en.heroSubtitle,
  heroCtaPrimaryBn: I18N.bn.heroCtaPrimary,
  heroCtaPrimaryEn: I18N.en.heroCtaPrimary,
  heroCtaSecondaryBn: I18N.bn.heroCtaSecondary,
  heroCtaSecondaryEn: I18N.en.heroCtaSecondary,
  heroImage: HERO_IMAGE,
  trust1Bn: I18N.bn.trust1,
  trust1En: I18N.en.trust1,
  trust2Bn: I18N.bn.trust2,
  trust2En: I18N.en.trust2,
  trust3Bn: I18N.bn.trust3,
  trust3En: I18N.en.trust3,
  footerAboutBn: I18N.bn.footerAbout,
  footerAboutEn: I18N.en.footerAbout,
  chatbotEnabled: true,
  maintenanceMode: false,
  maintenanceMessageBn:
    'আমরা আমাদের স্টোর আরও উন্নত করতে সাময়িক রক্ষণাবেক্ষণ করছি। খুব শিগগিরই ফিরে আসছি। জরুরি অর্ডারের জন্য হটলাইনে কল করুন।',
  maintenanceMessageEn:
    'We are performing brief maintenance to improve your shopping experience. We will be back shortly. Call our hotline for urgent orders.',
};

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  deliveryFee: 60,
  freeDeliveryThreshold: 1500,
  contactPhone: '+880 1711-004820',
  storeHoursBn: 'সকাল ৯টা – রাত ১০টা (প্রতিদিন)',
  storeHoursEn: '9:00 AM – 10:00 PM (Daily)',
  codEnabled: true,
  bkashEnabled: true,
  cardEnabled: true,
};

function sanitizeImageUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://') || trimmed.startsWith('/')) {
    return trimmed.slice(0, 1000);
  }
  return '';
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function extractPhoneLast4(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length <= 4) return digits;
  return digits.slice(-4);
}

export function productToFirestoreDoc(p: Product): Omit<FirestoreProductDoc, 'updatedAt'> {
  return {
    id: p.id.slice(0, 64),
    category: p.category,
    diet: p.diet,
    price: Math.max(0, Math.min(100000, Number(p.price) || 0)),
    stock: Math.max(0, Math.min(100000, Number(p.stock ?? 40) || 0)),
    rating: Math.max(0, Math.min(5, Number(p.rating) || 4.8)),
    reviewsCount: Math.max(0, Math.min(100000, Number(p.reviewsCount) || 0)),
    inStock: Boolean(p.inStock),
    img: sanitizeImageUrl(p.img),
    nameBn: p.bn.name.slice(0, 160),
    nameEn: p.en.name.slice(0, 160),
    weightBn: p.bn.weight.slice(0, 120),
    weightEn: p.en.weight.slice(0, 120),
    badgeBn: p.bn.badge.slice(0, 60),
    badgeEn: p.en.badge.slice(0, 60),
    descBn: p.bn.desc.slice(0, 1000),
    descEn: p.en.desc.slice(0, 1000),
    nutritionBn: p.bn.nutrition.slice(0, 300),
    nutritionEn: p.en.nutrition.slice(0, 300),
  };
}

export function mergeFirestoreProduct(fsDoc: FirestoreProductDoc): Product {
  const base = DEFAULT_PRODUCTS.find((p) => p.id === fsDoc.id);
  const safeImg = sanitizeImageUrl(fsDoc.img) || base?.img || '';
  if (base) {
    // Keep rich pack options, gallery, nutrition table, and usage guide from base,
    // while honoring admin-edited price, stock, names, badges, and descriptions.
    const priceDiffRatio = base.price > 0 ? fsDoc.price / base.price : 1;
    const adjustedPacks = base.packs.map((pack) =>
      pack.id === base.defaultPackId
        ? { ...pack, price: fsDoc.price }
        : { ...pack, price: Math.max(10, Math.round((pack.price * priceDiffRatio) / 10) * 10) }
    );
    return {
      ...base,
      category: fsDoc.category,
      diet: fsDoc.diet,
      price: fsDoc.price,
      stock: fsDoc.stock,
      rating: fsDoc.rating,
      reviewsCount: fsDoc.reviewsCount,
      inStock: fsDoc.inStock && fsDoc.stock > 0,
      img: safeImg,
      gallery: safeImg !== base.img ? [safeImg, ...base.gallery.slice(1)] : base.gallery,
      packs: adjustedPacks,
      bn: {
        ...base.bn,
        name: fsDoc.nameBn || base.bn.name,
        weight: fsDoc.weightBn || base.bn.weight,
        badge: fsDoc.badgeBn || base.bn.badge,
        desc: fsDoc.descBn || base.bn.desc,
        nutrition: fsDoc.nutritionBn || base.bn.nutrition,
      },
      en: {
        ...base.en,
        name: fsDoc.nameEn || base.en.name,
        weight: fsDoc.weightEn || base.en.weight,
        badge: fsDoc.badgeEn || base.en.badge,
        desc: fsDoc.descEn || base.en.desc,
        nutrition: fsDoc.nutritionEn || base.en.nutrition,
      },
    };
  }

  return {
    id: fsDoc.id,
    category: fsDoc.category,
    diet: fsDoc.diet,
    price: fsDoc.price,
    stock: fsDoc.stock,
    rating: fsDoc.rating,
    reviewsCount: fsDoc.reviewsCount,
    inStock: fsDoc.inStock && fsDoc.stock > 0,
    img: safeImg,
    gallery: safeImg ? [safeImg] : [],
    defaultPackId: 'standard',
    packs: [
      {
        id: 'standard',
        labelBn: fsDoc.weightBn || 'স্ট্যান্ডার্ড প্যাক',
        labelEn: fsDoc.weightEn || 'Standard Pack',
        unitSuffixBn: '',
        unitSuffixEn: '',
        price: fsDoc.price,
      },
    ],
    nutritionFacts: [
      { labelBn: 'পুষ্টিগুণ', labelEn: 'Nutrition', valueBn: fsDoc.nutritionBn || 'প্রাকৃতিক', valueEn: fsDoc.nutritionEn || 'Natural' },
    ],
    usageGuide: [
      {
        titleBn: 'সংরক্ষণ পদ্ধতি',
        titleEn: 'Storage Guide',
        descBn: 'ঠান্ডা ও শুকনো স্থানে এয়ারটাইট পাত্রে সংরক্ষণ করুন।',
        descEn: 'Store in a cool, dry place inside an airtight container.',
      },
    ],
    bn: {
      name: fsDoc.nameBn,
      weight: fsDoc.weightBn,
      badge: fsDoc.badgeBn,
      desc: fsDoc.descBn,
      nutrition: fsDoc.nutritionBn,
      origin: 'উৎস: প্রকৃতি প্যান্ট্রি সিলেক্টেড খামার',
      delivery: 'ডেলিভারি: ঢাকায় ২৪ ঘণ্টায়, সারাদেশে ৪৮–৭২ ঘণ্টায়',
      returnPolicy: 'রিটার্ন: সিল অক্ষুণ্ণ থাকলে ৭ দিনের সহজ রিটার্ন সুবিধা',
      detailHeading: fsDoc.nameBn,
      detailP1: fsDoc.descBn,
      detailP2: 'প্রতিটি ব্যাচ খাদ্য নিরাপত্তা ও বিশুদ্ধতা পরীক্ষায় উত্তীর্ণ।',
      ingredients: [fsDoc.nutritionBn || '১০০% প্রাকৃতিক ও খাঁটি উপাদান'],
      highlights: [fsDoc.badgeBn || 'অর্গানিক', 'ল্যাব পরীক্ষিত', 'খাঁটি উপাদান'],
    },
    en: {
      name: fsDoc.nameEn,
      weight: fsDoc.weightEn,
      badge: fsDoc.badgeEn,
      desc: fsDoc.descEn,
      nutrition: fsDoc.nutritionEn,
      origin: 'Origin: Prakrity Pantry Partner Farms',
      delivery: 'Delivery: 24h in Dhaka, 48–72h nationwide',
      returnPolicy: 'Returns: 7-day easy return on unopened packs',
      detailHeading: fsDoc.nameEn,
      detailP1: fsDoc.descEn,
      detailP2: 'Every batch is independently tested for purity and freshness.',
      ingredients: [fsDoc.nutritionEn || '100% pure natural ingredient'],
      highlights: [fsDoc.badgeEn || 'Organic', 'Lab Tested', 'Pure Quality'],
    },
  };
}

export async function fetchPublicProducts(): Promise<Product[]> {
  try {
    const snap = await getDocs(collection(db, 'products'));
    if (snap.empty) return DEFAULT_PRODUCTS;
    const docs = snap.docs.map((d) => d.data() as FirestoreProductDoc);
    return docs.map(mergeFirestoreProduct);
  } catch (error) {
    console.warn('Falling back to bundled catalog:', error);
    return DEFAULT_PRODUCTS;
  }
}

export async function seedDefaultProductsToFirestore(): Promise<number> {
  const path = 'products';
  try {
    const batch = writeBatch(db);
    for (const p of DEFAULT_PRODUCTS) {
      const ref = doc(db, path, p.id);
      batch.set(ref, {
        ...productToFirestoreDoc(p),
        stock: p.stock ?? 45,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return DEFAULT_PRODUCTS.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveProductToFirestore(
  data: Omit<FirestoreProductDoc, 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `products/${data.id}`;
  const cleanId = data.id
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
  if (!cleanId) throw new Error('Invalid product ID.');
  try {
    const payload: FirestoreProductDoc = {
      id: cleanId,
      category: data.category,
      diet: data.diet,
      price: Math.max(0, Math.min(100000, Number(data.price) || 0)),
      stock: Math.max(0, Math.min(100000, Math.floor(Number(data.stock) || 0))),
      rating: Math.max(0, Math.min(5, Number(data.rating) || 4.8)),
      reviewsCount: Math.max(0, Math.min(100000, Math.floor(Number(data.reviewsCount) || 0))),
      inStock: Boolean(data.inStock) && Number(data.stock) > 0,
      img: sanitizeImageUrl(data.img),
      nameBn: data.nameBn.trim().slice(0, 160),
      nameEn: data.nameEn.trim().slice(0, 160),
      weightBn: data.weightBn.trim().slice(0, 120),
      weightEn: data.weightEn.trim().slice(0, 120),
      badgeBn: data.badgeBn.trim().slice(0, 60),
      badgeEn: data.badgeEn.trim().slice(0, 60),
      descBn: data.descBn.trim().slice(0, 1000),
      descEn: data.descEn.trim().slice(0, 1000),
      nutritionBn: data.nutritionBn.trim().slice(0, 300),
      nutritionEn: data.nutritionEn.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    };
    const ref = doc(db, 'products', cleanId);
    if (isNew) {
      await setDoc(ref, payload);
    } else {
      const { id: _ignored, ...updateFields } = payload;
      await updateDoc(ref, updateFields);
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function deleteProductFromFirestore(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createOrderInFirestore(
  order: Omit<OrderRecord, 'createdAt' | 'updatedAt'>
): Promise<OrderRecord> {
  const path = `orders/${order.orderId}`;
  try {
    const safeItems = order.items.slice(0, 25).map((item) => ({
      productId: String(item.productId).slice(0, 64),
      packId: String(item.packId).slice(0, 64),
      nameBn: String(item.nameBn).slice(0, 160),
      nameEn: String(item.nameEn).slice(0, 160),
      packLabelBn: String(item.packLabelBn).slice(0, 80),
      packLabelEn: String(item.packLabelEn).slice(0, 80),
      price: Math.max(0, Number(item.price) || 0),
      qty: Math.max(1, Math.min(200, Math.floor(Number(item.qty) || 1))),
    }));

    const safeTotal = Math.max(0, Math.min(505000, Number(order.total) || 0));
    const safeItemCount = Math.max(1, Math.min(200, Math.floor(Number(order.itemCount) || 1)));
    const safeOrderId = order.orderId.slice(0, 64);

    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', safeOrderId), {
      orderId: safeOrderId,
      userId: order.userId ? String(order.userId).slice(0, 128) : '',
      customerName: order.customerName.trim().slice(0, 120),
      phone: order.phone.trim().slice(0, 32),
      address: order.address.trim().slice(0, 400),
      note: order.note.trim().slice(0, 300),
      paymentMethod: order.paymentMethod,
      paymentStatus: 'unpaid',
      status: 'pending',
      subtotal: Math.max(0, Math.min(500000, Number(order.subtotal) || 0)),
      deliveryFee: Math.max(0, Math.min(5000, Number(order.deliveryFee) || 0)),
      total: safeTotal,
      itemCount: safeItemCount,
      items: safeItems,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'orderTracking', safeOrderId), {
      orderId: safeOrderId,
      status: 'pending',
      paymentStatus: 'unpaid',
      paymentMethod: order.paymentMethod,
      total: safeTotal,
      itemCount: safeItemCount,
      phoneLast4: extractPhoneLast4(order.phone),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const nowIso = new Date().toISOString();
    return {
      ...order,
      status: 'pending',
      paymentStatus: 'unpaid',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchOrdersForAdmin(): Promise<OrderRecord[]> {
  const path = 'orders';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        orderId: String(data.orderId || d.id),
        customerName: String(data.customerName || ''),
        phone: String(data.phone || ''),
        address: String(data.address || ''),
        note: String(data.note || ''),
        paymentMethod: data.paymentMethod || 'cod',
        paymentStatus: data.paymentStatus || 'unpaid',
        status: data.status || 'pending',
        subtotal: Number(data.subtotal) || 0,
        deliveryFee: Number(data.deliveryFee) || 0,
        total: Number(data.total) || 0,
        itemCount: Number(data.itemCount) || 0,
        items: Array.isArray(data.items) ? data.items : [],
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateOrderAdmin(
  orderId: string,
  updates: { status?: OrderStatus; paymentStatus?: PaymentStatus; note?: string }
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      ...(updates.status ? { status: updates.status } : {}),
      ...(updates.paymentStatus ? { paymentStatus: updates.paymentStatus } : {}),
      ...(updates.note !== undefined ? { note: updates.note.slice(0, 300) } : {}),
      updatedAt: serverTimestamp(),
    });
    if (updates.status || updates.paymentStatus) {
      try {
        const trackingRef = doc(db, 'orderTracking', orderId);
        const snap = await getDoc(trackingRef);
        if (snap.exists()) {
          await updateDoc(trackingRef, {
            ...(updates.status ? { status: updates.status } : {}),
            ...(updates.paymentStatus ? { paymentStatus: updates.paymentStatus } : {}),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (syncErr) {
        console.warn('Could not sync orderTracking doc:', syncErr);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrderAdmin(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await deleteDoc(doc(db, 'orders', orderId));
    try {
      await deleteDoc(doc(db, 'orderTracking', orderId));
    } catch {
      // ignore missing legacy tracking doc
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function lookupOrderTracking(
  rawOrderId: string,
  providedPhoneLast4?: string
): Promise<OrderTrackingRecord> {
  const cleanId = rawOrderId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!cleanId) {
    return { orderId: rawOrderId, found: false };
  }
  try {
    const snap = await getDoc(doc(db, 'orderTracking', cleanId));
    if (!snap.exists()) {
      return { orderId: cleanId, found: false };
    }
    const data = snap.data();
    const storedLast4 = String(data.phoneLast4 || '').replace(/\D/g, '');
    const suppliedDigits = (providedPhoneLast4 || '').replace(/\D/g, '');
    if (storedLast4.length === 4) {
      if (suppliedDigits.length < 4 || suppliedDigits.slice(-4) !== storedLast4) {
        return {
          orderId: cleanId,
          found: true,
          verified: false,
          needsPhoneVerification: true,
        };
      }
    }
    return {
      orderId: cleanId,
      found: true,
      verified: true,
      needsPhoneVerification: false,
      status: (data.status || 'pending') as OrderStatus,
      paymentStatus: (data.paymentStatus || 'unpaid') as PaymentStatus,
      paymentMethod: (data.paymentMethod || 'cod') as PaymentMethod,
      total: Number(data.total) || 0,
      itemCount: Number(data.itemCount) || 0,
      createdAt: toIsoString(data.createdAt),
    };
  } catch (error) {
    console.warn('Order tracking lookup failed:', error);
    return { orderId: cleanId, found: false };
  }
}

export async function createSupportTicket(payload: {
  customerName: string;
  phone: string;
  orderId: string;
  subject: string;
  message: string;
  transcript: string;
  lang: Language;
}): Promise<SupportTicket> {
  const randomNum = Math.floor(100000 + Math.random() * 900000);
  const ticketId = `TK-${randomNum}`;
  const path = `supportTickets/${ticketId}`;
  try {
    const safeDoc = {
      ticketId,
      customerName: payload.customerName.trim().slice(0, 120),
      phone: payload.phone.trim().slice(0, 32),
      orderId: payload.orderId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 64),
      subject: payload.subject.trim().slice(0, 180) || 'Customer Support Request',
      message: payload.message.trim().slice(0, 1000),
      transcript: payload.transcript.trim().slice(0, 4000),
      status: 'open' as TicketStatus,
      adminNote: '',
      lang: payload.lang,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'supportTickets', ticketId), safeDoc);
    const nowIso = new Date().toISOString();
    return {
      ...safeDoc,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchSupportTickets(): Promise<SupportTicket[]> {
  const path = 'supportTickets';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ticketId: String(data.ticketId || d.id),
        customerName: String(data.customerName || ''),
        phone: String(data.phone || ''),
        orderId: String(data.orderId || ''),
        subject: String(data.subject || ''),
        message: String(data.message || ''),
        transcript: String(data.transcript || ''),
        status: (data.status === 'in_progress' || data.status === 'resolved'
          ? data.status
          : 'open') as TicketStatus,
        adminNote: String(data.adminNote || ''),
        lang: data.lang === 'en' ? 'en' : 'bn',
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateSupportTicket(
  ticketId: string,
  updates: { status?: TicketStatus; adminNote?: string }
): Promise<void> {
  const path = `supportTickets/${ticketId}`;
  try {
    await updateDoc(doc(db, 'supportTickets', ticketId), {
      ...(updates.status ? { status: updates.status } : {}),
      ...(updates.adminNote !== undefined ? { adminNote: updates.adminNote.slice(0, 500) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSupportTicket(ticketId: string): Promise<void> {
  const path = `supportTickets/${ticketId}`;
  try {
    await deleteDoc(doc(db, 'supportTickets', ticketId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchStoreSettings(): Promise<StoreSettings> {
  try {
    const snap = await getDoc(doc(db, 'storeSettings', 'general'));
    if (!snap.exists()) return DEFAULT_STORE_SETTINGS;
    const data = snap.data();
    return {
      deliveryFee: Number(data.deliveryFee ?? 60),
      freeDeliveryThreshold: Number(data.freeDeliveryThreshold ?? 1500),
      contactPhone: String(data.contactPhone || DEFAULT_STORE_SETTINGS.contactPhone),
      storeHoursBn: String(data.storeHoursBn || DEFAULT_STORE_SETTINGS.storeHoursBn),
      storeHoursEn: String(data.storeHoursEn || DEFAULT_STORE_SETTINGS.storeHoursEn),
      codEnabled: Boolean(data.codEnabled ?? true),
      bkashEnabled: Boolean(data.bkashEnabled ?? true),
      cardEnabled: Boolean(data.cardEnabled ?? true),
    };
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}

export async function saveStoreSettings(settings: StoreSettings): Promise<void> {
  const path = 'storeSettings/general';
  try {
    await setDoc(doc(db, 'storeSettings', 'general'), {
      deliveryFee: Math.max(0, Math.min(2000, Number(settings.deliveryFee) || 0)),
      freeDeliveryThreshold: Math.max(
        0,
        Math.min(50000, Number(settings.freeDeliveryThreshold) || 0)
      ),
      contactPhone: settings.contactPhone.trim().slice(0, 40),
      storeHoursBn: settings.storeHoursBn.trim().slice(0, 120),
      storeHoursEn: settings.storeHoursEn.trim().slice(0, 120),
      codEnabled: Boolean(settings.codEnabled),
      bkashEnabled: Boolean(settings.bkashEnabled),
      cardEnabled: Boolean(settings.cardEnabled),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchSiteContent(): Promise<SiteContent> {
  try {
    const snap = await getDoc(doc(db, 'siteContent', 'homepage'));
    if (!snap.exists()) return DEFAULT_SITE_CONTENT;
    const d = snap.data();
    const safeHeroImg = sanitizeImageUrl(String(d.heroImage || '')) || DEFAULT_SITE_CONTENT.heroImage;
    return {
      brandNameBn: String(d.brandNameBn || DEFAULT_SITE_CONTENT.brandNameBn),
      brandNameEn: String(d.brandNameEn || DEFAULT_SITE_CONTENT.brandNameEn),
      brandTaglineBn: String(d.brandTaglineBn ?? DEFAULT_SITE_CONTENT.brandTaglineBn),
      brandTaglineEn: String(d.brandTaglineEn ?? DEFAULT_SITE_CONTENT.brandTaglineEn),
      announcementEnabled: Boolean(d.announcementEnabled ?? DEFAULT_SITE_CONTENT.announcementEnabled),
      announcementBn: String(d.announcementBn ?? DEFAULT_SITE_CONTENT.announcementBn),
      announcementEn: String(d.announcementEn ?? DEFAULT_SITE_CONTENT.announcementEn),
      heroBadgeBn: String(d.heroBadgeBn ?? DEFAULT_SITE_CONTENT.heroBadgeBn),
      heroBadgeEn: String(d.heroBadgeEn ?? DEFAULT_SITE_CONTENT.heroBadgeEn),
      heroTitleBn: String(d.heroTitleBn ?? DEFAULT_SITE_CONTENT.heroTitleBn),
      heroTitleEn: String(d.heroTitleEn ?? DEFAULT_SITE_CONTENT.heroTitleEn),
      heroSubtitleBn: String(d.heroSubtitleBn ?? DEFAULT_SITE_CONTENT.heroSubtitleBn),
      heroSubtitleEn: String(d.heroSubtitleEn ?? DEFAULT_SITE_CONTENT.heroSubtitleEn),
      heroCtaPrimaryBn: String(d.heroCtaPrimaryBn ?? DEFAULT_SITE_CONTENT.heroCtaPrimaryBn),
      heroCtaPrimaryEn: String(d.heroCtaPrimaryEn ?? DEFAULT_SITE_CONTENT.heroCtaPrimaryEn),
      heroCtaSecondaryBn: String(d.heroCtaSecondaryBn ?? DEFAULT_SITE_CONTENT.heroCtaSecondaryBn),
      heroCtaSecondaryEn: String(d.heroCtaSecondaryEn ?? DEFAULT_SITE_CONTENT.heroCtaSecondaryEn),
      heroImage: safeHeroImg,
      trust1Bn: String(d.trust1Bn ?? DEFAULT_SITE_CONTENT.trust1Bn),
      trust1En: String(d.trust1En ?? DEFAULT_SITE_CONTENT.trust1En),
      trust2Bn: String(d.trust2Bn ?? DEFAULT_SITE_CONTENT.trust2Bn),
      trust2En: String(d.trust2En ?? DEFAULT_SITE_CONTENT.trust2En),
      trust3Bn: String(d.trust3Bn ?? DEFAULT_SITE_CONTENT.trust3Bn),
      trust3En: String(d.trust3En ?? DEFAULT_SITE_CONTENT.trust3En),
      footerAboutBn: String(d.footerAboutBn ?? DEFAULT_SITE_CONTENT.footerAboutBn),
      footerAboutEn: String(d.footerAboutEn ?? DEFAULT_SITE_CONTENT.footerAboutEn),
      chatbotEnabled: Boolean(d.chatbotEnabled ?? true),
      maintenanceMode: Boolean(d.maintenanceMode ?? false),
      maintenanceMessageBn: String(
        d.maintenanceMessageBn ?? DEFAULT_SITE_CONTENT.maintenanceMessageBn
      ),
      maintenanceMessageEn: String(
        d.maintenanceMessageEn ?? DEFAULT_SITE_CONTENT.maintenanceMessageEn
      ),
    };
  } catch {
    return DEFAULT_SITE_CONTENT;
  }
}

export async function saveSiteContent(content: SiteContent): Promise<void> {
  const path = 'siteContent/homepage';
  try {
    await setDoc(doc(db, 'siteContent', 'homepage'), {
      brandNameBn: (content.brandNameBn.trim() || DEFAULT_SITE_CONTENT.brandNameBn).slice(0, 80),
      brandNameEn: (content.brandNameEn.trim() || DEFAULT_SITE_CONTENT.brandNameEn).slice(0, 80),
      brandTaglineBn: content.brandTaglineBn.trim().slice(0, 120),
      brandTaglineEn: content.brandTaglineEn.trim().slice(0, 120),
      announcementEnabled: Boolean(content.announcementEnabled),
      announcementBn: content.announcementBn.trim().slice(0, 200),
      announcementEn: content.announcementEn.trim().slice(0, 200),
      heroBadgeBn: content.heroBadgeBn.trim().slice(0, 100),
      heroBadgeEn: content.heroBadgeEn.trim().slice(0, 100),
      heroTitleBn: content.heroTitleBn.trim().slice(0, 180),
      heroTitleEn: content.heroTitleEn.trim().slice(0, 180),
      heroSubtitleBn: content.heroSubtitleBn.trim().slice(0, 400),
      heroSubtitleEn: content.heroSubtitleEn.trim().slice(0, 400),
      heroCtaPrimaryBn: content.heroCtaPrimaryBn.trim().slice(0, 60),
      heroCtaPrimaryEn: content.heroCtaPrimaryEn.trim().slice(0, 60),
      heroCtaSecondaryBn: content.heroCtaSecondaryBn.trim().slice(0, 60),
      heroCtaSecondaryEn: content.heroCtaSecondaryEn.trim().slice(0, 60),
      heroImage: sanitizeImageUrl(content.heroImage),
      trust1Bn: content.trust1Bn.trim().slice(0, 80),
      trust1En: content.trust1En.trim().slice(0, 80),
      trust2Bn: content.trust2Bn.trim().slice(0, 80),
      trust2En: content.trust2En.trim().slice(0, 80),
      trust3Bn: content.trust3Bn.trim().slice(0, 80),
      trust3En: content.trust3En.trim().slice(0, 80),
      footerAboutBn: content.footerAboutBn.trim().slice(0, 350),
      footerAboutEn: content.footerAboutEn.trim().slice(0, 350),
      chatbotEnabled: Boolean(content.chatbotEnabled),
      maintenanceMode: Boolean(content.maintenanceMode),
      maintenanceMessageBn: content.maintenanceMessageBn.trim().slice(0, 350),
      maintenanceMessageEn: content.maintenanceMessageEn.trim().slice(0, 350),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getAdminRole(
  uid: string,
  email: string | null,
  emailVerified: boolean
): Promise<AdminRole | null> {
  if (!emailVerified) return null;
  if (email?.toLowerCase() === 'nayeemhaque001@gmail.com') return 'super_admin';
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    if (!snap.exists()) return null;
    const role = snap.data().role;
    if (role === 'super_admin' || role === 'admin' || role === 'staff') {
      return role;
    }
    return 'staff';
  } catch {
    return null;
  }
}

export async function checkIsAdminUser(
  uid: string,
  email: string | null,
  emailVerified: boolean
): Promise<boolean> {
  const role = await getAdminRole(uid, email, emailVerified);
  return role !== null;
}

export async function ensureBootstrapAdminRecord(
  uid: string,
  email: string,
  displayName: string
): Promise<void> {
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    if (!snap.exists()) {
      await setDoc(doc(db, 'admins', uid), {
        uid,
        email: email.toLowerCase(),
        displayName: (displayName || email.split('@')[0]).slice(0, 120),
        role: 'super_admin',
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAdminsList(): Promise<AdminUserDoc[]> {
  const path = 'admins';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const role: AdminRole =
        data.role === 'super_admin' || data.role === 'admin' || data.role === 'staff'
          ? data.role
          : 'staff';
      return {
        uid: String(data.uid || d.id),
        email: String(data.email || ''),
        displayName: String(data.displayName || ''),
        role,
        createdAt: toIsoString(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addAdminRecord(
  uid: string,
  email: string,
  displayName: string,
  role: AdminRole
): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await setDoc(doc(db, 'admins', uid.trim()), {
      uid: uid.trim(),
      email: email.trim().toLowerCase().slice(0, 160),
      displayName: displayName.trim().slice(0, 120),
      role,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAdminRole(
  uid: string,
  role: AdminRole
): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await updateDoc(doc(db, 'admins', uid), { role });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeAdminRecord(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  if (!uid) return null;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    const provider: AuthProviderType =
      d.provider === 'google' ||
      d.provider === 'facebook' ||
      d.provider === 'email' ||
      d.provider === 'phone'
        ? d.provider
        : 'email';
    return {
      uid: String(d.uid || uid),
      displayName: String(d.displayName || ''),
      email: String(d.email || ''),
      phone: String(d.phone || ''),
      address: String(d.address || ''),
      provider,
      emailVerified: Boolean(d.emailVerified),
      phoneVerified: Boolean(d.phoneVerified),
      createdAt: toIsoString(d.createdAt),
      updatedAt: toIsoString(d.updatedAt),
    };
  } catch (error) {
    console.warn('Could not fetch user profile:', error);
    return null;
  }
}

export async function upsertUserProfile(profile: {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  address?: string;
  provider: AuthProviderType;
  emailVerified: boolean;
  phoneVerified: boolean;
}): Promise<void> {
  const path = `users/${profile.uid}`;
  try {
    const ref = doc(db, 'users', profile.uid);
    const snap = await getDoc(ref);
    const safeName = (profile.displayName.trim() || profile.email.split('@')[0] || profile.phone || 'Customer').slice(0, 120);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: profile.uid,
        displayName: safeName,
        email: profile.email.trim().toLowerCase().slice(0, 160),
        phone: profile.phone.trim().slice(0, 32),
        address: (profile.address || '').trim().slice(0, 400),
        provider: profile.provider,
        emailVerified: Boolean(profile.emailVerified),
        phoneVerified: Boolean(profile.phoneVerified),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = snap.data();
      await updateDoc(ref, {
        displayName: (profile.displayName.trim() || String(existingData.displayName || safeName)).slice(0, 120),
        email: (profile.email.trim().toLowerCase() || String(existingData.email || '')).slice(0, 160),
        phone: (profile.phone.trim() || String(existingData.phone || '')).slice(0, 32),
        address: (profile.address !== undefined ? profile.address.trim() : String(existingData.address || '')).slice(0, 400),
        emailVerified: Boolean(profile.emailVerified || existingData.emailVerified),
        phoneVerified: Boolean(profile.phoneVerified || existingData.phoneVerified),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchOrdersForUser(uid: string): Promise<OrderRecord[]> {
  if (!uid) return [];
  try {
    const q = query(
      collection(db, 'orders'),
      where('userId', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          orderId: String(data.orderId || d.id),
          userId: String(data.userId || uid),
          customerName: String(data.customerName || ''),
          phone: String(data.phone || ''),
          address: String(data.address || ''),
          note: String(data.note || ''),
          paymentMethod: (data.paymentMethod || 'cod') as PaymentMethod,
          paymentStatus: (data.paymentStatus || 'unpaid') as PaymentStatus,
          status: (data.status || 'pending') as OrderStatus,
          subtotal: Number(data.subtotal) || 0,
          deliveryFee: Number(data.deliveryFee) || 0,
          total: Number(data.total) || 0,
          itemCount: Number(data.itemCount) || 0,
          items: Array.isArray(data.items) ? data.items : [],
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  } catch (error) {
    console.warn('Could not fetch user orders:', error);
    return [];
  }
}
