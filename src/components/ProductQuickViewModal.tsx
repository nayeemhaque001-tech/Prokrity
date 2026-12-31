import React, { useEffect } from 'react';
import { ArrowRight, ShoppingBag, X } from 'lucide-react';
import { Language, Product } from '../types';
import { I18N } from '../data/catalog';
import { formatPrice } from '../utils/format';
import { SafeImage } from './SafeImage';

interface ProductQuickViewModalProps {
  product: Product | null;
  lang: Language;
  onClose: () => void;
  onAddToCart: (product: Product, openDrawer: boolean) => void;
  onViewFullProduct: (productId: string) => void;
}

export const ProductQuickViewModal: React.FC<ProductQuickViewModalProps> = ({
  product,
  lang,
  onClose,
  onAddToCart,
  onViewFullProduct,
}) => {
  const t = I18N[lang];

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const info = product[lang];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/50 p-gutter-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-product-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden shadow-lg grid grid-cols-1 md:grid-cols-2">
        <div className="bg-light-surface-container-low">
          <SafeImage
            src={product.img}
            alt={info.name}
            fallbackLabel={info.name}
            className="w-full h-64 md:h-full object-cover"
          />
        </div>
        <div className="p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-start justify-between gap-gutter-sm">
              <span className="inline-flex px-2.5 py-1 rounded-full bg-light-surface-variant text-light-primary font-label text-label-sm">
                {info.badge}
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close product details"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container border border-light-outline-variant transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <h3
              id="modal-product-title"
              className="font-title text-title-lg text-light-on-surface"
            >
              {info.name}
            </h3>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {info.weight}
            </p>
            <p className="font-mono text-headline-md text-light-primary tabular-nums">
              {formatPrice(product.price, lang)}
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              {info.desc}
            </p>
            <div className="rounded-md bg-light-surface-container-low p-gutter-sm border border-light-outline-variant">
              <p className="font-body text-body-sm text-light-on-surface">
                {info.nutrition}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <button
              type="button"
              onClick={() => {
                onAddToCart(product, true);
                onClose();
              }}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-150 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              <span>{t.addToCart}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onViewFullProduct(product.id);
              }}
              className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-2 rounded-full text-light-primary font-label text-label-md hover:bg-light-surface-container-low transition-colors cursor-pointer"
            >
              <span>{t.fullDetails}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
