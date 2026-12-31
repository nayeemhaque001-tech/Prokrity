import React, { useEffect, useState } from 'react';
import { MapPin, Phone, User, X } from 'lucide-react';
import { Language, OrderRecord, OrderStatus, PaymentStatus } from '../../types';
import { formatNum, formatPrice } from '../../utils/format';

interface OrderDetailModalProps {
  order: OrderRecord | null;
  lang: Language;
  onClose: () => void;
  onUpdate: (
    orderId: string,
    updates: { status?: OrderStatus; paymentStatus?: PaymentStatus; note?: string }
  ) => Promise<void>;
}

const STATUS_OPTIONS: { id: OrderStatus; bn: string; en: string }[] = [
  { id: 'pending', bn: 'অপেক্ষমাণ', en: 'Pending' },
  { id: 'confirmed', bn: 'নিশ্চিত', en: 'Confirmed' },
  { id: 'packing', bn: 'প্যাকিং চলছে', en: 'Packing' },
  { id: 'shipped', bn: 'পাঠানো হয়েছে', en: 'Shipped' },
  { id: 'delivered', bn: 'ডেলিভারড', en: 'Delivered' },
  { id: 'cancelled', bn: 'বাতিল', en: 'Cancelled' },
];

const PAYMENT_OPTIONS: { id: PaymentStatus; bn: string; en: string }[] = [
  { id: 'unpaid', bn: 'অপরিশোধিত', en: 'Unpaid' },
  { id: 'paid', bn: 'পরিশোধিত', en: 'Paid' },
  { id: 'refunded', bn: 'রিফান্ড', en: 'Refunded' },
];

export const OrderDetailModal: React.FC<OrderDetailModalProps> = ({
  order,
  lang,
  onClose,
  onUpdate,
}) => {
  const isBn = lang === 'bn';
  const [note, setNote] = useState(order?.note || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setNote(order?.note || '');
  }, [order?.orderId, order?.note]);

  if (!order) return null;

  const handleSaveNote = async () => {
    setSaving(true);
    try {
      await onUpdate(order.orderId, { note });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/50 p-gutter-md"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-xl bg-light-surface-container-lowest border border-light-outline-variant shadow-xl">
        <div className="sticky top-0 bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-lg py-gutter-md flex items-center justify-between">
          <div>
            <h2 className="font-mono text-title-md text-light-primary tabular-nums">
              #{order.orderId}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {new Date(order.createdAt).toLocaleString(
                isBn ? 'bn-BD' : 'en-US'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order details"
            className="w-9 h-9 rounded-full bg-light-surface-container-low border border-light-outline-variant inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-gutter-lg flex flex-col gap-gutter-md">
          {/* Customer Info */}
          <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-2">
            <div className="flex items-center gap-2 font-body text-body-md text-light-on-surface">
              <User className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
              <span>{order.customerName}</span>
            </div>
            <div className="flex items-center gap-2 font-mono text-body-sm text-light-on-surface tabular-nums">
              <Phone className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
              <span>{order.phone}</span>
            </div>
            <div className="flex items-start gap-2 font-body text-body-sm text-light-on-surface-variant">
              <MapPin className="w-4 h-4 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
              <span>{order.address}</span>
            </div>
          </div>

          {/* Status Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'অর্ডার স্ট্যাটাস' : 'Order Status'}
              </span>
              <select
                value={order.status}
                onChange={(e) =>
                  void onUpdate(order.orderId, {
                    status: e.target.value as OrderStatus,
                  })
                }
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-label text-label-md text-light-on-surface cursor-pointer"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {isBn ? opt.bn : opt.en}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'পেমেন্ট স্ট্যাটাস' : 'Payment Status'}
              </span>
              <select
                value={order.paymentStatus}
                onChange={(e) =>
                  void onUpdate(order.orderId, {
                    paymentStatus: e.target.value as PaymentStatus,
                  })
                }
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-label text-label-md text-light-on-surface cursor-pointer"
              >
                {PAYMENT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {isBn ? opt.bn : opt.en}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Line Items */}
          <div className="flex flex-col gap-2">
            <h3 className="font-label text-label-lg text-light-on-surface">
              {isBn ? 'অর্ডারকৃত পণ্যসমূহ' : 'Order Items'}
            </h3>
            <div className="divide-y divide-light-outline-variant rounded-lg border border-light-outline-variant overflow-hidden">
              {order.items.map((item, idx) => (
                <div
                  key={`${item.productId}-${item.packId}-${idx}`}
                  className="px-gutter-md py-2.5 flex items-center justify-between gap-2 bg-light-surface-container-lowest"
                >
                  <div className="min-w-0">
                    <p className="font-body text-body-md text-light-on-surface truncate">
                      {isBn ? item.nameBn : item.nameEn}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {isBn ? item.packLabelBn : item.packLabelEn} · ×
                      {formatNum(item.qty, lang)}
                    </p>
                  </div>
                  <span className="font-mono text-body-md text-light-primary tabular-nums shrink-0">
                    {formatPrice(item.price * item.qty, lang)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Totals */}
          <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-1">
            <div className="flex justify-between font-body text-body-sm text-light-on-surface-variant">
              <span>{isBn ? 'উপমোট' : 'Subtotal'}</span>
              <span className="font-mono tabular-nums">
                {formatPrice(order.subtotal, lang)}
              </span>
            </div>
            <div className="flex justify-between font-body text-body-sm text-light-on-surface-variant">
              <span>{isBn ? 'ডেলিভারি চার্জ' : 'Delivery Fee'}</span>
              <span className="font-mono tabular-nums">
                {formatPrice(order.deliveryFee, lang)}
              </span>
            </div>
            <div className="flex justify-between font-title text-title-md text-light-on-surface border-t border-light-outline-variant pt-1.5 mt-1">
              <span>{isBn ? 'সর্বমোট' : 'Total'}</span>
              <span className="font-mono text-light-primary tabular-nums">
                {formatPrice(order.total, lang)}
              </span>
            </div>
          </div>

          {/* Admin Note */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="order-admin-note"
              className="font-label text-label-sm text-light-on-surface-variant"
            >
              {isBn ? 'অ্যাডমিন নোট' : 'Admin Note'}
            </label>
            <textarea
              id="order-admin-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                isBn
                  ? 'কুরিয়ার বা ডেলিভারি সংক্রান্ত নোট লিখুন...'
                  : 'Add courier or delivery note...'
              }
              className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm focus:outline-none focus:border-light-primary"
            />
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveNote}
              className="self-end px-gutter-md py-1.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container disabled:opacity-60 cursor-pointer"
            >
              {saving
                ? isBn
                  ? 'সংরক্ষণ হচ্ছে...'
                  : 'Saving...'
                : isBn
                  ? 'নোট সেভ করুন'
                  : 'Save Note'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
