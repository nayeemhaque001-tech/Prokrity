import { Language } from '../types';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function formatNum(num: number | string, lang: Language): string {
  const formatted =
    typeof num === 'number'
      ? Number.isInteger(num)
        ? num.toLocaleString('en-US')
        : String(num)
      : String(num);
  if (lang === 'en') return formatted;
  return formatted.replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function formatPrice(amount: number, lang: Language): string {
  return `৳${formatNum(amount, lang)}`;
}
