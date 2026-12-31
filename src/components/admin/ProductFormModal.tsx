import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  CategoryId,
  DietType,
  FirestoreProductDoc,
  Language,
  Product,
} from '../../types';
import { CATEGORIES, DIET_OPTIONS } from '../../data/catalog';

interface ProductFormModalProps {
  isOpen: boolean;
  lang: Language;
  editingProduct: Product | null;
  onClose: () => void;
  onSave: (
    data: Omit<FirestoreProductDoc, 'updatedAt'>,
    isNew: boolean
  ) => Promise<void>;
}

const CAT_OPTIONS = CATEGORIES.filter(
  (c): c is typeof c & { id: Exclude<CategoryId, 'all'> } => c.id !== 'all'
);

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  isOpen,
  lang,
  editingProduct,
  onClose,
  onSave,
}) => {
  const isBn = lang === 'bn';
  const isNew = !editingProduct;

  const [id, setId] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [category, setCategory] = useState<Exclude<CategoryId, 'all'>>('honey');
  const [diet, setDiet] = useState<DietType>('organic');
  const [price, setPrice] = useState('450');
  const [stock, setStock] = useState('50');
  const [inStock, setInStock] = useState(true);
  const [weightBn, setWeightBn] = useState('৫০০ গ্রাম');
  const [weightEn, setWeightEn] = useState('500g');
  const [badgeBn, setBadgeBn] = useState('অর্গানিক');
  const [badgeEn, setBadgeEn] = useState('Organic');
  const [img, setImg] = useState('');
  const [descBn, setDescBn] = useState('');
  const [descEn, setDescEn] = useState('');
  const [nutritionBn, setNutritionBn] = useState('');
  const [nutritionEn, setNutritionEn] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingProduct) {
      setId(editingProduct.id);
      setNameBn(editingProduct.bn.name);
      setNameEn(editingProduct.en.name);
      setCategory(editingProduct.category);
      setDiet(editingProduct.diet);
      setPrice(String(editingProduct.price));
      setStock(String(editingProduct.stock ?? 45));
      setInStock(editingProduct.inStock);
      setWeightBn(editingProduct.bn.weight);
      setWeightEn(editingProduct.en.weight);
      setBadgeBn(editingProduct.bn.badge);
      setBadgeEn(editingProduct.en.badge);
      setImg(editingProduct.img);
      setDescBn(editingProduct.bn.desc);
      setDescEn(editingProduct.en.desc);
      setNutritionBn(editingProduct.bn.nutrition);
      setNutritionEn(editingProduct.en.nutrition);
    } else {
      setId('');
      setNameBn('');
      setNameEn('');
      setCategory('honey');
      setDiet('organic');
      setPrice('450');
      setStock('50');
      setInStock(true);
      setWeightBn('৫০০ গ্রাম');
      setWeightEn('500g');
      setBadgeBn('অর্গানিক');
      setBadgeEn('Organic');
      setImg('');
      setDescBn('');
      setDescEn('');
      setNutritionBn('');
      setNutritionEn('');
    }
  }, [isOpen, editingProduct]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const derivedId = (
      id.trim() ||
      nameEn
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
    )
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');

    if (!derivedId) {
      setError(
        isBn
          ? 'একটি বৈধ পণ্য ID অথবা ইংরেজি নাম লিখুন।'
          : 'Please enter a valid product ID or English name.'
      );
      return;
    }

    if (img.trim() && !img.trim().startsWith('https://') && !img.trim().startsWith('/')) {
      setError(
        isBn
          ? 'ছবির লিংক অবশ্যই https:// অথবা / দিয়ে শুরু হতে হবে।'
          : 'Image URL must start with https:// or /.'
      );
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          id: derivedId,
          category,
          diet,
          price: Number(price) || 0,
          stock: Math.max(0, Math.floor(Number(stock) || 0)),
          rating: editingProduct?.rating ?? 4.8,
          reviewsCount: editingProduct?.reviewsCount ?? 0,
          inStock: inStock && Number(stock) > 0,
          img: img.trim(),
          nameBn: nameBn.trim() || nameEn.trim(),
          nameEn: nameEn.trim() || nameBn.trim(),
          weightBn: weightBn.trim(),
          weightEn: weightEn.trim(),
          badgeBn: badgeBn.trim(),
          badgeEn: badgeEn.trim(),
          descBn: descBn.trim(),
          descEn: descEn.trim(),
          nutritionBn: nutritionBn.trim(),
          nutritionEn: nutritionEn.trim(),
        },
        isNew
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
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
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-light-surface-container-lowest border border-light-outline-variant shadow-xl">
        <div className="sticky top-0 z-10 bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-lg py-gutter-md flex items-center justify-between">
          <h2 className="font-title text-title-lg text-light-on-surface">
            {isNew
              ? isBn
                ? 'নতুন পণ্য যোগ করুন'
                : 'Add New Product'
              : isBn
                ? 'পণ্য সম্পাদনা করুন'
                : 'Edit Product'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full bg-light-surface-container-low border border-light-outline-variant inline-flex items-center justify-center text-light-on-surface hover:bg-light-surface-container cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-gutter-lg flex flex-col gap-gutter-md">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'পণ্যের নাম (বাংলা) *' : 'Product Name (Bengali) *'}
              </span>
              <input
                type="text"
                required
                value={nameBn}
                onChange={(e) => setNameBn(e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-md focus:outline-none focus:border-light-primary"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'পণ্যের নাম (English) *' : 'Product Name (English) *'}
              </span>
              <input
                type="text"
                required
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-md focus:outline-none focus:border-light-primary"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'পণ্য ID (Slug)' : 'Product ID (Slug)'}
              </span>
              <input
                type="text"
                disabled={!isNew}
                value={id}
                onChange={(e) => setId(e.target.value)}
                placeholder="e.g. black-seed-oil"
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-body-sm disabled:opacity-60 focus:outline-none focus:border-light-primary"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'ক্যাটাগরি' : 'Category'}
              </span>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as Exclude<CategoryId, 'all'>)
                }
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-md focus:outline-none focus:border-light-primary"
              >
                {CAT_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isBn ? c.filterLabelBn : c.filterLabelEn}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'ধরন (Diet)' : 'Dietary Type'}
              </span>
              <select
                value={diet}
                onChange={(e) => setDiet(e.target.value as DietType)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-md focus:outline-none focus:border-light-primary"
              >
                {DIET_OPTIONS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d[lang]}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  {isBn ? 'দাম (৳) *' : 'Price (৳) *'}
                </span>
                <input
                  type="number"
                  required
                  min={0}
                  max={100000}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-body-md tabular-nums focus:outline-none focus:border-light-primary"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  {isBn ? 'স্টক পরিমাণ *' : 'Stock Qty *'}
                </span>
                <input
                  type="number"
                  required
                  min={0}
                  max={100000}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-mono text-body-md tabular-nums focus:outline-none focus:border-light-primary"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'ওজন (বাংলা)' : 'Weight Label (Bengali)'}
              </span>
              <input
                type="text"
                value={weightBn}
                onChange={(e) => setWeightBn(e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-md focus:outline-none focus:border-light-primary"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'ওজন (English)' : 'Weight Label (English)'}
              </span>
              <input
                type="text"
                value={weightEn}
                onChange={(e) => setWeightEn(e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-md focus:outline-none focus:border-light-primary"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'ব্যাজ (বাংলা)' : 'Badge (Bengali)'}
              </span>
              <input
                type="text"
                value={badgeBn}
                onChange={(e) => setBadgeBn(e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-md focus:outline-none focus:border-light-primary"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'ব্যাজ (English)' : 'Badge (English)'}
              </span>
              <input
                type="text"
                value={badgeEn}
                onChange={(e) => setBadgeEn(e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-md focus:outline-none focus:border-light-primary"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              {isBn ? 'ছবির URL (https://...)' : 'Image URL (https://...)'}
            </span>
            <input
              type="text"
              value={img}
              onChange={(e) => setImg(e.target.value)}
              placeholder="https://..."
              className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm focus:outline-none focus:border-light-primary"
            />
          </label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'বিবরণ (বাংলা)' : 'Description (Bengali)'}
              </span>
              <textarea
                rows={3}
                value={descBn}
                onChange={(e) => setDescBn(e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm focus:outline-none focus:border-light-primary"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'বিবরণ (English)' : 'Description (English)'}
              </span>
              <textarea
                rows={3}
                value={descEn}
                onChange={(e) => setDescEn(e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm focus:outline-none focus:border-light-primary"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'পুষ্টি তথ্য (বাংলা)' : 'Nutrition Highlight (Bengali)'}
              </span>
              <input
                type="text"
                value={nutritionBn}
                onChange={(e) => setNutritionBn(e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm focus:outline-none focus:border-light-primary"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {isBn ? 'পুষ্টি তথ্য (English)' : 'Nutrition Highlight (English)'}
              </span>
              <input
                type="text"
                value={nutritionEn}
                onChange={(e) => setNutritionEn(e.target.value)}
                className="rounded-md bg-light-surface-container-low border border-light-outline-variant px-3 py-2 font-body text-body-sm focus:outline-none focus:border-light-primary"
              />
            </label>
          </div>

          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={inStock}
              onChange={(e) => setInStock(e.target.checked)}
              className="w-4 h-4 rounded accent-light-primary"
            />
            <span className="font-label text-label-md text-light-on-surface">
              {isBn ? 'স্টকে বিক্রয়ের জন্য উপলব্ধ' : 'Available in stock'}
            </span>
          </label>

          {error && (
            <p className="rounded-md bg-light-error-container/60 border border-light-error/30 p-gutter-sm font-body text-body-sm text-light-on-error-container">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            <button
              type="button"
              onClick={onClose}
              className="px-gutter-lg py-2.5 rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-gutter-lg py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container disabled:opacity-60 cursor-pointer"
            >
              {saving
                ? isBn
                  ? 'সংরক্ষণ হচ্ছে...'
                  : 'Saving...'
                : isBn
                  ? 'সংরক্ষণ করুন'
                  : 'Save Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
