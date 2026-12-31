import React, { useEffect, useState } from 'react';
import { CheckCircle2, Minus, Plus, Trash2, X } from 'lucide-react';
import {
  CartItem,
  Language,
  OrderRecord,
  PaymentMethod,
  StoreSettings,
  UserProfile,
} from '../types';
import { I18N } from '../data/catalog';
import { formatNum, formatPrice } from '../utils/format';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  isOpen: boolean;
  lang: Language;
  items: CartItem[];
  settings: StoreSettings;
  userProfile?: UserProfile | null;
  onClose: () => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onSubmitOrder: (payload: {
    customerName: string;
    phone: string;
    address: string;
    paymentMethod: PaymentMethod;
    subtotal: number;
    deliveryFee: number;
    total: number;
    itemCount: number;
  }) => Promise<OrderRecord>;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  lang,
  items,
  settings,
  userProfile,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onSubmitOrder,
}) => {
  const t = I18N[lang];
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (isOpen) {
      setConfirmedOrder(null);
      setSubmitError(null);
      if (userProfile) {
        setName((prev) => prev || userProfile.displayName || '');
        setPhone((prev) => prev || userProfile.phone || '');
        setAddress((prev) => prev || userProfile.address || '');
      }
    }
  }, [isOpen, userProfile]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const qualifiesFreeDelivery =
    settings.freeDeliveryThreshold > 0 && subtotal >= settings.freeDeliveryThreshold;
  const delivery =
    items.length === 0 ? 0 : qualifiesFreeDelivery ? 0 : settings.deliveryFee;
  const total = subtotal + delivery;
  const totalCount = items.reduce((sum, item) => sum + item.qty, 0);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0 || submitting) return;
    setSubmitError(null);
    setSubmitting(true);
    try {
      const created = await onSubmitOrder({
        customerName: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        paymentMethod,
        subtotal,
        deliveryFee: delivery,
        total,
        itemCount: totalCount,
      });
      setConfirmedOrder(created);
      setName('');
      setPhone('');
      setAddress('');
      setPaymentMethod('cod');
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'অর্ডার জমা দিতে সমস্যা হয়েছে। আবার চেষ্টা করুন।'
            : 'Could not place order. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-light-on-surface/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-light-surface-container-lowest h-full flex flex-col border-l border-light-outline-variant shadow-xl">
        {/* Drawer Header */}
        <div className="p-gutter-md border-b border-light-outline-variant flex items-center justify-between">
          <h2 id="cart-drawer-title" className="font-title text-title-lg text-light-on-surface">
            {t.cartDrawerTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container border border-light-outline-variant transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-gutter-md flex flex-col gap-gutter-md">
          {/* Items List */}
          <div className="flex flex-col gap-gutter-sm">
            {items.length === 0 ? (
              <p className="font-body text-body-md text-light-on-surface-variant py-gutter-md text-center">
                {t.emptyCartMsg}
              </p>
            ) : (
              items.map((item) => {
                const displayName = lang === 'bn' ? item.nameBn : item.nameEn;
                const packLabel = lang === 'bn' ? item.packLabelBn : item.packLabelEn;
                return (
                  <div
                    key={item.key}
                    className="flex items-center gap-gutter-sm p-gutter-sm rounded-lg bg-light-surface-container-low border border-light-outline-variant"
                  >
                    <SafeImage
                      src={item.img}
                      alt={displayName}
                      className="w-14 h-14 rounded-md object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-title text-label-lg text-light-on-surface truncate">
                        {displayName}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                        {packLabel}
                      </p>
                      <p className="font-mono text-label-md text-light-primary tabular-nums">
                        {formatPrice(item.price, lang)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.key, -1)}
                        aria-label="Decrease quantity"
                        className="w-7 h-7 rounded-full bg-light-surface-container-lowest border border-light-outline-variant inline-flex items-center justify-center text-light-on-surface hover:border-light-primary transition-colors cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span className="w-6 text-center font-mono text-label-md tabular-nums">
                        {formatNum(item.qty, lang)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.key, 1)}
                        aria-label="Increase quantity"
                        className="w-7 h-7 rounded-full bg-light-surface-container-lowest border border-light-outline-variant inline-flex items-center justify-center text-light-on-surface hover:border-light-primary transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.key)}
                        aria-label={t.removeItem}
                        className="ml-1 w-7 h-7 rounded-full inline-flex items-center justify-center text-light-on-surface-variant hover:text-light-error transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Summary Box */}
          <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between font-body text-body-md text-light-on-surface-variant">
              <span>{t.subtotal}</span>
              <span className="font-mono tabular-nums">{formatPrice(subtotal, lang)}</span>
            </div>
            <div className="flex items-center justify-between font-body text-body-md text-light-on-surface-variant">
              <span>{t.delivery}</span>
              <span className="font-mono tabular-nums">
                {qualifiesFreeDelivery && items.length > 0
                  ? lang === 'bn'
                    ? 'ফ্রি'
                    : 'Free'
                  : formatPrice(delivery, lang)}
              </span>
            </div>
            <div className="border-t border-light-outline-variant pt-gutter-xs mt-gutter-xs flex items-center justify-between font-title text-title-md text-light-on-surface">
              <span>{t.total}</span>
              <span className="font-mono text-light-primary tabular-nums">
                {formatPrice(total, lang)}
              </span>
            </div>
          </div>

          {/* Order Confirmation Banner */}
          {confirmedOrder && (
            <div className="rounded-lg bg-light-surface-variant border border-light-primary p-gutter-md flex flex-col items-center text-center gap-gutter-sm">
              <CheckCircle2 className="w-9 h-9 text-light-primary" aria-hidden="true" />
              <h4 className="font-title text-title-md text-light-on-surface">
                {t.orderSuccessTitle}
              </h4>
              <p className="font-mono text-label-md text-light-primary tabular-nums">
                {t.orderIdLabel}: #{confirmedOrder.orderId}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {t.orderSuccessDesc}
              </p>
            </div>
          )}

          {submitError && (
            <p className="rounded-md bg-light-error-container/60 border border-light-error/30 p-gutter-sm font-body text-body-sm text-light-on-error-container">
              {submitError}
            </p>
          )}

          {/* Checkout Form */}
          <form
            onSubmit={handleCheckout}
            className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant"
          >
            <h3 className="font-title text-title-md text-light-on-surface">
              {t.checkoutHeading}
            </h3>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.orderNamePh}
              className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary"
            />
            <input
              type="tel"
              required
              minLength={6}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t.orderPhonePh}
              className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary"
            />
            <input
              type="text"
              required
              minLength={4}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={t.orderAddressPh}
              className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary"
            />
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            >
              {settings.codEnabled && <option value="cod">{t.paymentCod}</option>}
              {settings.bkashEnabled && <option value="bkash">{t.paymentBkash}</option>}
              {settings.cardEnabled && <option value="card">{t.paymentCard}</option>}
            </select>
            <button
              type="submit"
              disabled={items.length === 0 || submitting}
              className="w-full mt-gutter-xs inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-150 cursor-pointer"
            >
              <span>
                {submitting
                  ? lang === 'bn'
                    ? 'অর্ডার জমা হচ্ছে...'
                    : 'Placing order...'
                  : t.placeOrder}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
