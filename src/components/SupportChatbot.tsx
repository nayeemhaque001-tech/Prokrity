import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Headphones,
  Leaf,
  Loader2,
  MessageCircle,
  PackageSearch,
  PhoneCall,
  RotateCcw,
  Send,
  ShoppingBag,
  X,
} from 'lucide-react';
import {
  ChatMessage,
  Language,
  OrderStatus,
  OrderTrackingRecord,
  Product,
  StoreSettings,
} from '../types';
import {
  createSupportTicket,
  lookupOrderTracking,
} from '../services/storeService';
import { formatNum, formatPrice } from '../utils/format';
import { SafeImage } from './SafeImage';

interface SupportChatbotProps {
  lang: Language;
  products: Product[];
  storeSettings: StoreSettings;
  onOpenProductDetail: (productId: string) => void;
  onAddToCart: (product: Product) => void;
}

const ORDER_STATUS_TEXT: Record<OrderStatus, { bn: string; en: string; step: number }> = {
  pending: { bn: 'অপেক্ষমাণ', en: 'Pending', step: 1 },
  confirmed: { bn: 'নিশ্চিত হয়েছে', en: 'Confirmed', step: 2 },
  packing: { bn: 'প্যাকিং চলছে', en: 'Packing', step: 3 },
  shipped: { bn: 'ডেলিভারিতে পথে', en: 'Shipped', step: 4 },
  delivered: { bn: 'ডেলিভারি সম্পন্ন', en: 'Delivered', step: 5 },
  cancelled: { bn: 'বাতিল হয়েছে', en: 'Cancelled', step: 0 },
};

const PAYMENT_STATUS_TEXT: Record<string, { bn: string; en: string }> = {
  unpaid: { bn: 'অপরিশোধিত', en: 'Unpaid' },
  paid: { bn: 'পরিশোধিত', en: 'Paid' },
  refunded: { bn: 'রিফান্ড করা হয়েছে', en: 'Refunded' },
};

const PAYMENT_METHOD_TEXT: Record<string, { bn: string; en: string }> = {
  cod: { bn: 'ক্যাশ অন ডেলিভারি', en: 'Cash on Delivery' },
  bkash: { bn: 'বিকাশ', en: 'bKash' },
  card: { bn: 'কার্ড পেমেন্ট', en: 'Card Payment' },
};

const BENGALI_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

function toAsciiDigits(text: string): string {
  return text.replace(/[০-৯]/g, (ch) => BENGALI_DIGITS[ch] || ch);
}

function makeWelcomeMessage(lang: Language): ChatMessage {
  return {
    id: 'welcome',
    role: 'assistant',
    createdAt: new Date().toISOString(),
    text:
      lang === 'bn'
        ? 'আসসালামু আলাইকুম! আমি প্রকৃতি প্যান্ট্রি সহায়তা সহকারী। যেকোনো পণ্যের দাম ও উপকারিতা, অর্ডার স্ট্যাটাস (যেমন: PP-123456), অথবা স্বাস্থ্য ও ব্যবহার পরামর্শ জানতে আমাকে লিখুন। প্রয়োজনে সরাসরি আমাদের কাস্টমার প্রতিনিধির সাথেও যুক্ত হতে পারবেন।'
        : 'Welcome to Prakrity Pantry Support! Ask me about any product details, prices, cooking or storage tips, or share your Order ID (e.g., PP-123456) to check status. You can also connect with a live representative anytime.',
    quickReplies:
      lang === 'bn'
        ? ['মধুর দাম ও গুণাগুণ কী?', 'আমার অর্ডার ট্র্যাক করুন', 'চিয়া সিড কীভাবে খাব?', 'প্রতিনিধির সাথে কথা বলুন']
        : ['Tell me about your honey', 'Track my order', 'How to use chia seeds?', 'Talk to a representative'],
  };
}

function buildCompactCatalog(products: Product[], lang: Language) {
  return products.slice(0, 30).map((p) => ({
    id: p.id,
    category: p.category,
    diet: p.diet,
    price: p.price,
    stock: p.stock ?? (p.inStock ? 25 : 0),
    inStock: p.inStock,
    nameBn: p.bn.name,
    nameEn: p.en.name,
    weightBn: lang === 'bn' ? p.bn.weight : '',
    weightEn: lang === 'en' ? p.en.weight : '',
    badgeBn: '',
    badgeEn: '',
    descBn: lang === 'bn' ? p.bn.desc.slice(0, 120) : '',
    descEn: lang === 'en' ? p.en.desc.slice(0, 120) : '',
    nutritionBn: lang === 'bn' ? p.bn.nutrition.slice(0, 90) : '',
    nutritionEn: lang === 'en' ? p.en.nutrition.slice(0, 90) : '',
    packs: p.packs.map((pk) => ({
      labelBn: pk.labelBn,
      labelEn: pk.labelEn,
      price: pk.price,
    })),
  }));
}

function formatTranscript(messages: ChatMessage[]): string {
  const lines = messages
    .filter((m) => m.id !== 'welcome')
    .slice(-16)
    .map((m) => `${m.role === 'user' ? 'Customer' : 'Bot'}: ${m.text}`);
  return lines.join('\n').slice(0, 3800);
}

export const SupportChatbot: React.FC<SupportChatbotProps> = ({
  lang,
  products,
  storeSettings,
  onOpenProductDetail,
  onAddToCart,
}) => {
  const isBn = lang === 'bn';

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [makeWelcomeMessage(lang)]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [unreadDot, setUnreadDot] = useState(true);

  // Order tracking verification state
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);
  const [verifyDigitsMap, setVerifyDigitsMap] = useState<Record<string, string>>({});
  const [verifyingOrderId, setVerifyingOrderId] = useState<string | null>(null);

  // Human handoff form state
  const [showHandoffForm, setShowHandoffForm] = useState(false);
  const [handoffName, setHandoffName] = useState('');
  const [handoffPhone, setHandoffPhone] = useState('');
  const [handoffOrderId, setHandoffOrderId] = useState('');
  const [handoffSubject, setHandoffSubject] = useState('');
  const [handoffMessage, setHandoffMessage] = useState('');
  const [handoffSubmitting, setHandoffSubmitting] = useState(false);
  const [handoffError, setHandoffError] = useState<string | null>(null);
  const [lastUserText, setLastUserText] = useState('');

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === 'welcome' ? [makeWelcomeMessage(lang)] : prev
    );
  }, [lang]);

  useEffect(() => {
    if (isOpen) {
      setUnreadDot(false);
      setTimeout(() => {
        scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        inputRef.current?.focus();
      }, 60);
    }
  }, [isOpen, messages.length, showHandoffForm]);

  const openHandoffForm = (reason?: string, orderIdHint?: string) => {
    setHandoffError(null);
    if (orderIdHint) {
      setHandoffOrderId(orderIdHint);
    } else if (pendingOrderId && !handoffOrderId) {
      setHandoffOrderId(pendingOrderId);
    }
    if (!handoffSubject) {
      setHandoffSubject(
        reason ||
          (isBn ? 'কাস্টমার প্রতিনিধির সহায়তা প্রয়োজন' : 'Customer Representative Assistance')
      );
    }
    if (!handoffMessage && lastUserText) {
      setHandoffMessage(lastUserText.slice(0, 400));
    }
    setShowHandoffForm(true);
  };

  const resetChat = () => {
    setMessages([makeWelcomeMessage(lang)]);
    setPendingOrderId(null);
    setShowHandoffForm(false);
    setHandoffError(null);
    setHandoffSubject('');
    setHandoffMessage('');
    setHandoffOrderId('');
    setLastUserText('');
  };

  const sendMessage = async (
    rawText: string,
    explicitOrderLookup?: OrderTrackingRecord | null
  ) => {
    const text = rawText.trim();
    if (!text || isSending) return;

    setInput('');
    setLastUserText(text);
    setShowHandoffForm(false);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      createdAt: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setIsSending(true);

    try {
      let orderLookupResult: OrderTrackingRecord | null = explicitOrderLookup ?? null;

      if (!orderLookupResult) {
        const ascii = toAsciiDigits(text);
        const orderMatch = ascii.match(/\b(PP-\d{3,10})\b/i);
        const digitsOnlyMatch = ascii.match(/(?:\+?88)?01\d{9}\b|\b(\d{4})\b/);

        if (orderMatch) {
          const detectedId = orderMatch[1].toUpperCase();
          setHandoffOrderId(detectedId);
          // Check if user also provided phone digits in the same message (ignoring order ID digits)
          const withoutId = ascii.replace(orderMatch[0], '');
          const extraPhoneDigits = withoutId.match(/\d{4,15}/)?.[0];
          orderLookupResult = await lookupOrderTracking(detectedId, extraPhoneDigits);
          if (orderLookupResult.needsPhoneVerification) {
            setPendingOrderId(detectedId);
          } else {
            setPendingOrderId(null);
          }
        } else if (pendingOrderId && digitsOnlyMatch) {
          const digitsCandidate = ascii.replace(/\D/g, '');
          if (digitsCandidate.length >= 4) {
            orderLookupResult = await lookupOrderTracking(pendingOrderId, digitsCandidate);
            if (!orderLookupResult.needsPhoneVerification) {
              setPendingOrderId(null);
            }
          }
        }
      }

      // Instant local reply for exact order tracking lookups (no AI round-trip delay)
      if (orderLookupResult) {
        let instantText = '';
        let needsHandoff = false;
        if (!orderLookupResult.found) {
          instantText = isBn
            ? `দুঃখিত, ${orderLookupResult.orderId} আইডিটি আমাদের সিস্টেমে পাওয়া যায়নি। অনুগ্রহ করে অর্ডার আইডিটি পুনরায় যাচাই করুন অথবা আমাদের কাস্টমার প্রতিনিধির সাথে যোগাযোগ করুন।`
            : `Sorry, we could not find order ${orderLookupResult.orderId}. Please double-check the Order ID or connect with a customer representative.`;
          needsHandoff = true;
        } else if (orderLookupResult.needsPhoneVerification) {
          instantText = isBn
            ? `${orderLookupResult.orderId} অর্ডারটি পাওয়া গেছে। নিরাপত্তার জন্য অর্ডারে ব্যবহৃত মোবাইল নম্বরের শেষ ৪ ডিজিট নিচে দিয়ে যাচাই করুন।`
            : `We found order ${orderLookupResult.orderId}. For privacy, please verify the last 4 digits of the phone number used for this order below.`;
        } else if (orderLookupResult.verified && orderLookupResult.status) {
          const stLabel = ORDER_STATUS_TEXT[orderLookupResult.status]?.[lang] || orderLookupResult.status;
          const payLabel =
            PAYMENT_STATUS_TEXT[orderLookupResult.paymentStatus || 'unpaid']?.[lang] || '';
          instantText = isBn
            ? `আপনার অর্ডার (${orderLookupResult.orderId}) এর বর্তমান অবস্থা:\n• স্ট্যাটাস: ${stLabel}\n• পেমেন্ট: ${payLabel}\n• মোট পণ্য: ${formatNum(orderLookupResult.itemCount || 0, lang)}টি · সর্বমোট: ${formatPrice(orderLookupResult.total || 0, lang)}`
            : `Current status for order ${orderLookupResult.orderId}:\n• Status: ${stLabel}\n• Payment: ${payLabel}\n• Items: ${orderLookupResult.itemCount || 0} · Total: ${formatPrice(orderLookupResult.total || 0, lang)}`;
        }
        if (instantText) {
          setMessages((prev) => [
            ...prev,
            {
              id: `o-${Date.now()}`,
              role: 'assistant',
              text: instantText,
              createdAt: new Date().toISOString(),
              orderTracking: orderLookupResult,
              needsHumanHandoff: needsHandoff,
            },
          ]);
          return;
        }
      }

      const apiMessages = nextMessages
        .filter((m) => m.id !== 'welcome' && !m.isError)
        .slice(-6)
        .map((m) => ({ role: m.role, text: m.text }));

      const response = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: apiMessages,
          lang,
          products: buildCompactCatalog(products, lang),
          storeSettings,
          orderLookupResult,
        }),
      });

      if (!response.ok || !response.body) {
        let errorText = isBn
          ? 'এই মুহূর্তে স্বয়ংক্রিয় উত্তর দেওয়া যাচ্ছে না। অনুগ্রহ করে আবার চেষ্টা করুন অথবা সরাসরি প্রতিনিধির সাথে কথা বলুন।'
          : 'Unable to generate an automated reply right now. Please retry or connect with a customer representative.';
        try {
          const errJson = (await response.json()) as { error?: string };
          if (errJson?.error) errorText = errJson.error;
        } catch {
          // keep default message
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text: errorText,
            createdAt: new Date().toISOString(),
            orderTracking: orderLookupResult,
            needsHumanHandoff: true,
            isError: true,
          },
        ]);
        return;
      }

      const streamMsgId = `a-${Date.now()}`;
      let streamedText = '';
      let addedPlaceholder = false;

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const evt of events) {
          const line = evt.trim();
          if (!line.startsWith('data:')) continue;
          const payloadStr = line.slice(5).trim();
          if (!payloadStr) continue;
          let payload: {
            type?: string;
            text?: string;
            error?: string;
            suggestedProductIds?: string[];
            needsHumanHandoff?: boolean;
          };
          try {
            payload = JSON.parse(payloadStr);
          } catch {
            continue;
          }

          if (payload.type === 'delta' && payload.text) {
            streamedText += payload.text;
            if (!addedPlaceholder) {
              addedPlaceholder = true;
              setIsSending(false);
              setMessages((prev) => [
                ...prev,
                {
                  id: streamMsgId,
                  role: 'assistant',
                  text: streamedText,
                  createdAt: new Date().toISOString(),
                  orderTracking: orderLookupResult,
                },
              ]);
            } else {
              const snapshot = streamedText;
              setMessages((prev) =>
                prev.map((m) => (m.id === streamMsgId ? { ...m, text: snapshot } : m))
              );
            }
          } else if (payload.type === 'done') {
            const finalIds = Array.isArray(payload.suggestedProductIds)
              ? payload.suggestedProductIds
              : [];
            const finalHandoff = Boolean(payload.needsHumanHandoff);
            setMessages((prev) => {
              if (!addedPlaceholder) {
                return [
                  ...prev,
                  {
                    id: streamMsgId,
                    role: 'assistant',
                    text: streamedText.trim(),
                    createdAt: new Date().toISOString(),
                    suggestedProductIds: finalIds,
                    orderTracking: orderLookupResult,
                    needsHumanHandoff: finalHandoff,
                  },
                ];
              }
              return prev.map((m) =>
                m.id === streamMsgId
                  ? {
                      ...m,
                      text: streamedText.trim(),
                      suggestedProductIds: finalIds,
                      needsHumanHandoff: finalHandoff,
                    }
                  : m
              );
            });
          } else if (payload.type === 'error') {
            const errMsg =
              payload.error ||
              (isBn
                ? 'এই মুহূর্তে স্বয়ংক্রিয় উত্তর দেওয়া যাচ্ছে না।'
                : 'Unable to generate reply right now.');
            setMessages((prev) => [
              ...prev,
              {
                id: `e-${Date.now()}`,
                role: 'assistant',
                text: errMsg,
                createdAt: new Date().toISOString(),
                needsHumanHandoff: true,
                isError: true,
              },
            ]);
          }
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : isBn
            ? 'সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি।'
            : 'Could not reach the support server.';
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: msg,
          createdAt: new Date().toISOString(),
          needsHumanHandoff: true,
          isError: true,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleVerifyOrderInline = async (orderId: string) => {
    const raw = verifyDigitsMap[orderId] || '';
    const digits = toAsciiDigits(raw).replace(/\D/g, '').slice(-4);
    if (digits.length !== 4 || verifyingOrderId) return;

    setVerifyingOrderId(orderId);
    try {
      const result = await lookupOrderTracking(orderId, digits);
      if (result.verified) {
        setPendingOrderId(null);
        await sendMessage(
          isBn
            ? `অর্ডার ${orderId} ভেরিফাই হয়েছে (শেষ ৪ ডিজিট: ${digits})। বিস্তারিত অবস্থা জানান।`
            : `Order ${orderId} verified (last 4 digits: ${digits}). Please share the status details.`,
          result
        );
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `v-${Date.now()}`,
            role: 'assistant',
            text: isBn
              ? `দুঃখিত, ${orderId} অর্ডারের সাথে শেষ ৪ ডিজিট (${digits}) মেলেনি। সঠিক ৪ ডিজিট দিয়ে আবার চেষ্টা করুন অথবা আমাদের প্রতিনিধির সাথে কথা বলুন।`
              : `Sorry, the last 4 digits (${digits}) did not match order ${orderId}. Please try again or contact a representative.`,
            createdAt: new Date().toISOString(),
            orderTracking: result,
            needsHumanHandoff: true,
          },
        ]);
      }
    } finally {
      setVerifyingOrderId(null);
    }
  };

  const handleSubmitHandoff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handoffName.trim() || handoffPhone.trim().length < 6) {
      setHandoffError(
        isBn
          ? 'অনুগ্রহ করে আপনার নাম ও সঠিক মোবাইল নম্বর দিন।'
          : 'Please enter your name and a valid phone number.'
      );
      return;
    }

    setHandoffSubmitting(true);
    setHandoffError(null);
    try {
      const ticket = await createSupportTicket({
        customerName: handoffName,
        phone: handoffPhone,
        orderId: handoffOrderId,
        subject:
          handoffSubject.trim() ||
          (isBn ? 'কাস্টমার সাপোর্ট অনুরোধ' : 'Customer Support Request'),
        message: handoffMessage.trim() || lastUserText,
        transcript: formatTranscript(messages),
        lang,
      });

      setShowHandoffForm(false);
      setHandoffName('');
      setHandoffPhone('');
      setHandoffSubject('');
      setHandoffMessage('');

      setMessages((prev) => [
        ...prev,
        {
          id: `t-${Date.now()}`,
          role: 'assistant',
          createdAt: new Date().toISOString(),
          text: isBn
            ? `ধন্যবাদ! আপনার অনুরোধটি আমাদের কাস্টমার প্রতিনিধির কাছে সফলভাবে পাঠানো হয়েছে।\n\n• টিকিট নম্বর: ${ticket.ticketId}\n• হটলাইন: ${storeSettings.contactPhone}\n\nআমাদের প্রতিনিধি দ্রুত আপনার নম্বরে যোগাযোগ করবেন।`
            : `Thank you! Your request has been transferred to our customer representative team.\n\n• Ticket ID: ${ticket.ticketId}\n• Hotline: ${storeSettings.contactPhone}\n\nA representative will reach out to you shortly.`,
        },
      ]);
    } catch (err) {
      setHandoffError(
        err instanceof Error
          ? err.message
          : isBn
            ? 'অনুরোধ পাঠানো যায়নি। অনুগ্রহ করে সরাসরি হটলাইনে কল করুন।'
            : 'Could not submit request. Please call our hotline directly.'
      );
    } finally {
      setHandoffSubmitting(false);
    }
  };

  const handleQuickAction = (text: string) => {
    const lower = text.toLowerCase();
    if (
      lower.includes('প্রতিনিধি') ||
      lower.includes('representative') ||
      lower.includes('human') ||
      lower.includes('agent')
    ) {
      openHandoffForm(
        isBn ? 'সরাসরি কাস্টমার প্রতিনিধির সাথে কথা বলতে চাই' : 'Requesting live representative'
      );
      return;
    }
    void sendMessage(text);
  };

  return (
    <>
      {/* Floating Launcher Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label={isBn ? 'সহায়তা চ্যাট খুলুন' : 'Open support chat'}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-light-primary text-light-on-primary px-4 py-3 shadow-lg hover:bg-light-primary-container transition-all cursor-pointer"
        >
          <span className="relative flex items-center justify-center">
            <MessageCircle className="w-5 h-5" aria-hidden="true" />
            {unreadDot && (
              <span className="w-2.5 h-2.5 rounded-full bg-light-secondary border-2 border-light-primary absolute -top-0.5 -right-0.5" />
            )}
          </span>
          <span className="font-label text-label-md whitespace-nowrap">
            {isBn ? 'সহায়তা চ্যাট' : 'Live Support'}
          </span>
        </button>
      )}

      {/* Chat Drawer Panel */}
      {isOpen && (
        <section
          role="dialog"
          aria-label={isBn ? 'প্রকৃতি প্যান্ট্রি সহায়তা চ্যাট' : 'Prakrity Pantry Support Chat'}
          className="fixed bottom-0 right-0 sm:bottom-5 sm:right-5 z-50 w-full sm:w-[400px] h-[88vh] sm:h-[600px] sm:max-h-[calc(100vh-2.5rem)] bg-light-surface-container-lowest sm:rounded-2xl border border-light-outline-variant shadow-2xl flex flex-col overflow-hidden font-body"
        >
          {/* Header */}
          <header className="bg-light-primary text-light-on-primary px-4 py-3 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-full bg-light-on-primary/15 inline-flex items-center justify-center shrink-0">
                <Leaf className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="font-title text-title-sm leading-tight truncate">
                  {isBn ? 'প্রকৃতি প্যান্ট্রি সহায়তা' : 'Prakrity Pantry Support'}
                </h2>
                <p className="font-label text-[11px] text-light-on-primary/80 truncate">
                  {isBn ? 'অটো রিপ্লাই · কাস্টমার প্রতিনিধি' : 'Auto-Reply · Live Representative'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => openHandoffForm()}
                title={isBn ? 'প্রতিনিধির কাছে ট্রান্সফার' : 'Talk to Representative'}
                aria-label={isBn ? 'প্রতিনিধির কাছে ট্রান্সফার' : 'Talk to Representative'}
                className="w-8 h-8 rounded-full hover:bg-light-on-primary/15 inline-flex items-center justify-center cursor-pointer"
              >
                <Headphones className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={resetChat}
                title={isBn ? 'নতুন চ্যাট' : 'Reset chat'}
                aria-label={isBn ? 'নতুন চ্যাট' : 'Reset chat'}
                className="w-8 h-8 rounded-full hover:bg-light-on-primary/15 inline-flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label={isBn ? 'বন্ধ করুন' : 'Close chat'}
                className="w-8 h-8 rounded-full hover:bg-light-on-primary/15 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </header>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto px-3.5 py-4 flex flex-col gap-3 bg-light-surface">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-1.5 ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-body-sm leading-relaxed whitespace-pre-wrap ${
                      isUser
                        ? 'bg-light-primary text-light-on-primary rounded-br-sm'
                        : msg.isError
                          ? 'bg-light-error-container/50 text-light-on-surface border border-light-error/30 rounded-bl-sm'
                          : 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded-bl-sm'
                    }`}
                  >
                    {msg.text}
                  </div>

                  {/* Inline Order Tracking Status Card */}
                  {msg.orderTracking && (
                    <div className="w-full max-w-[92%] rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-3 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-primary">
                          <PackageSearch className="w-3.5 h-3.5" aria-hidden="true" />
                          <span className="font-mono tabular-nums">{msg.orderTracking.orderId}</span>
                        </span>
                        {msg.orderTracking.found && msg.orderTracking.verified && msg.orderTracking.status && (
                          <span className="font-label text-[11px] px-2 py-0.5 rounded-full bg-light-primary/10 text-light-primary">
                            {isBn
                              ? ORDER_STATUS_TEXT[msg.orderTracking.status].bn
                              : ORDER_STATUS_TEXT[msg.orderTracking.status].en}
                          </span>
                        )}
                      </div>

                      {!msg.orderTracking.found && (
                        <p className="text-body-sm text-light-on-surface-variant">
                          {isBn
                            ? 'এই অর্ডার আইডিটি পাওয়া যায়নি। আইডিটি পুনরায় যাচাই করুন বা প্রতিনিধিকে জানান।'
                            : 'Order ID not found. Please double-check or contact a representative.'}
                        </p>
                      )}

                      {msg.orderTracking.found && msg.orderTracking.needsPhoneVerification && (
                        <div className="flex flex-col gap-1.5">
                          <p className="text-[12px] text-light-on-surface-variant">
                            {isBn
                              ? 'নিরাপত্তার জন্য অর্ডারে ব্যবহৃত মোবাইল নম্বরের শেষ ৪ ডিজিট দিন:'
                              : 'For privacy, enter the last 4 digits of your order phone number:'}
                          </p>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={4}
                              placeholder="4820"
                              value={verifyDigitsMap[msg.orderTracking.orderId] || ''}
                              onChange={(e) =>
                                setVerifyDigitsMap((prev) => ({
                                  ...prev,
                                  [msg.orderTracking!.orderId]: e.target.value,
                                }))
                              }
                              className="w-28 rounded-lg border border-light-outline-variant bg-light-surface-container-low px-2.5 py-1.5 font-mono text-body-sm tabular-nums focus:outline-none focus:border-light-primary"
                            />
                            <button
                              type="button"
                              disabled={verifyingOrderId === msg.orderTracking.orderId}
                              onClick={() =>
                                void handleVerifyOrderInline(msg.orderTracking!.orderId)
                              }
                              className="px-3 py-1.5 rounded-lg bg-light-primary text-light-on-primary font-label text-label-sm disabled:opacity-60 cursor-pointer"
                            >
                              {isBn ? 'যাচাই করুন' : 'Verify'}
                            </button>
                          </div>
                        </div>
                      )}

                      {msg.orderTracking.found &&
                        msg.orderTracking.verified &&
                        msg.orderTracking.status && (
                          <div className="flex flex-col gap-1.5 text-[12px]">
                            <div className="grid grid-cols-5 gap-1 pt-0.5">
                              {[1, 2, 3, 4, 5].map((step) => {
                                const currentStep =
                                  ORDER_STATUS_TEXT[msg.orderTracking!.status!].step;
                                const active = currentStep >= step && currentStep > 0;
                                return (
                                  <span
                                    key={step}
                                    className={`h-1.5 rounded-full ${
                                      msg.orderTracking!.status === 'cancelled'
                                        ? 'bg-light-error/40'
                                        : active
                                          ? 'bg-light-primary'
                                          : 'bg-light-outline-variant'
                                    }`}
                                  />
                                );
                              })}
                            </div>
                            <div className="flex items-center justify-between text-light-on-surface-variant">
                              <span>
                                {isBn ? 'পেমেন্ট:' : 'Payment:'}{' '}
                                {PAYMENT_STATUS_TEXT[msg.orderTracking.paymentStatus || 'unpaid']?.[
                                  lang
                                ]}{' '}
                                (
                                {PAYMENT_METHOD_TEXT[msg.orderTracking.paymentMethod || 'cod']?.[
                                  lang
                                ]}
                                )
                              </span>
                              <span className="font-mono text-light-primary tabular-nums">
                                {formatNum(msg.orderTracking.itemCount || 0, lang)}{' '}
                                {isBn ? 'টি ·' : 'items ·'}{' '}
                                {formatPrice(msg.orderTracking.total || 0, lang)}
                              </span>
                            </div>
                          </div>
                        )}
                    </div>
                  )}

                  {/* Suggested Product Cards */}
                  {msg.suggestedProductIds && msg.suggestedProductIds.length > 0 && (
                    <div className="w-full max-w-[92%] flex flex-col gap-1.5">
                      {msg.suggestedProductIds.map((pid) => {
                        const prod = productMap.get(pid);
                        if (!prod) return null;
                        return (
                          <div
                            key={pid}
                            className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-2 flex items-center gap-2.5"
                          >
                            <SafeImage
                              src={prod.img}
                              alt={prod[lang].name}
                              className="w-12 h-12 rounded-lg object-cover shrink-0 border border-light-outline-variant"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="font-title text-[13px] text-light-on-surface truncate leading-snug">
                                {prod[lang].name}
                              </p>
                              <p className="font-mono text-[12px] text-light-primary tabular-nums">
                                {formatPrice(prod.price, lang)} ·{' '}
                                <span className="font-body text-light-on-surface-variant">
                                  {prod[lang].weight}
                                </span>
                              </p>
                            </div>
                            <div className="flex flex-col gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => onAddToCart(prod)}
                                className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-md bg-light-primary text-light-on-primary font-label text-[11px] hover:bg-light-primary-container cursor-pointer"
                              >
                                <ShoppingBag className="w-3 h-3" aria-hidden="true" />
                                <span>{isBn ? 'কার্ট' : 'Add'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onOpenProductDetail(prod.id);
                                  setIsOpen(false);
                                }}
                                className="inline-flex items-center justify-center gap-1 px-2 py-0.5 rounded-md border border-light-outline-variant text-light-on-surface font-label text-[11px] hover:border-light-primary cursor-pointer"
                              >
                                <ExternalLink className="w-3 h-3" aria-hidden="true" />
                                <span>{isBn ? 'দেখুন' : 'View'}</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Escalation CTA */}
                  {msg.needsHumanHandoff && (
                    <button
                      type="button"
                      onClick={() => openHandoffForm(msg.handoffReason)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-light-secondary text-light-on-primary px-3 py-1.5 font-label text-label-sm hover:opacity-90 cursor-pointer"
                    >
                      <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {isBn
                          ? 'কাস্টমার প্রতিনিধির কাছে ট্রান্সফার করুন'
                          : 'Transfer to Customer Representative'}
                      </span>
                    </button>
                  )}

                  {/* Contextual Quick Replies */}
                  {!isUser &&
                    msg.id === messages[messages.length - 1]?.id &&
                    !showHandoffForm &&
                    msg.quickReplies &&
                    msg.quickReplies.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1 max-w-[95%]">
                        {msg.quickReplies.map((qr) => (
                          <button
                            key={qr}
                            type="button"
                            disabled={isSending}
                            onClick={() => handleQuickAction(qr)}
                            className="rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1 font-label text-[11px] text-light-primary hover:border-light-primary hover:bg-light-surface-container-low disabled:opacity-50 cursor-pointer"
                          >
                            {qr}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              );
            })}

            {isSending && (
              <div className="flex items-start">
                <div className="rounded-2xl rounded-bl-sm bg-light-surface-container-lowest border border-light-outline-variant px-3.5 py-2.5 inline-flex items-center gap-2 text-body-sm text-light-on-surface-variant">
                  <Loader2 className="w-4 h-4 animate-spin text-light-primary" aria-hidden="true" />
                  <span>{isBn ? 'উত্তর তৈরি হচ্ছে...' : 'Typing reply...'}</span>
                </div>
              </div>
            )}

            {/* Inline Human Representative Handoff Form */}
            {showHandoffForm && (
              <form
                onSubmit={handleSubmitHandoff}
                className="rounded-xl bg-light-surface-container-lowest border border-light-primary/40 p-3.5 flex flex-col gap-2.5 shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-light-outline-variant pb-2">
                  <div className="flex items-center gap-1.5 text-light-primary font-title text-[14px]">
                    <Headphones className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {isBn
                        ? 'কাস্টমার প্রতিনিধির সাথে সংযোগ'
                        : 'Connect with Representative'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowHandoffForm(false)}
                    className="w-6 h-6 rounded-full hover:bg-light-surface-container-low inline-flex items-center justify-center text-light-on-surface-variant cursor-pointer"
                    aria-label="Close form"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <p className="text-[12px] text-light-on-surface-variant leading-snug flex items-center gap-1.5">
                  <PhoneCall className="w-3.5 h-3.5 shrink-0 text-light-primary" aria-hidden="true" />
                  <span>
                    {isBn
                      ? `সরাসরি কল করুন: ${storeSettings.contactPhone}`
                      : `Call hotline directly: ${storeSettings.contactPhone}`}
                  </span>
                </p>

                <input
                  type="text"
                  required
                  value={handoffName}
                  onChange={(e) => setHandoffName(e.target.value)}
                  placeholder={isBn ? 'আপনার নাম *' : 'Your Name *'}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm focus:outline-none focus:border-light-primary"
                />
                <input
                  type="tel"
                  required
                  value={handoffPhone}
                  onChange={(e) => setHandoffPhone(e.target.value)}
                  placeholder={isBn ? 'মোবাইল নম্বর (01XXXXXXXXX) *' : 'Phone Number *'}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm focus:outline-none focus:border-light-primary"
                />
                <input
                  type="text"
                  value={handoffOrderId}
                  onChange={(e) => setHandoffOrderId(e.target.value)}
                  placeholder={
                    isBn ? 'অর্ডার আইডি (যদি থাকে, যেমন PP-123456)' : 'Order ID (optional)'
                  }
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm focus:outline-none focus:border-light-primary"
                />
                <input
                  type="text"
                  required
                  value={handoffSubject}
                  onChange={(e) => setHandoffSubject(e.target.value)}
                  placeholder={isBn ? 'বিষয় / সমস্যার সংক্ষেপ *' : 'Subject *'}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm focus:outline-none focus:border-light-primary"
                />
                <textarea
                  rows={2}
                  value={handoffMessage}
                  onChange={(e) => setHandoffMessage(e.target.value)}
                  placeholder={
                    isBn
                      ? 'বিস্তারিত বার্তা (আপনার চ্যাট ইতিহাস স্বয়ংক্রিয়ভাবে যুক্ত হবে)'
                      : 'Additional details (chat transcript attached automatically)'
                  }
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-sm focus:outline-none focus:border-light-primary resize-none"
                />

                {handoffError && (
                  <p className="text-[12px] text-light-error">{handoffError}</p>
                )}

                <button
                  type="submit"
                  disabled={handoffSubmitting}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-light-primary text-light-on-primary py-2 font-label text-label-md hover:bg-light-primary-container disabled:opacity-60 cursor-pointer"
                >
                  {handoffSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {handoffSubmitting
                      ? isBn
                        ? 'পাঠানো হচ্ছে...'
                        : 'Submitting...'
                      : isBn
                        ? 'প্রতিনিধির কাছে পাঠান'
                        : 'Submit to Representative'}
                  </span>
                </button>
              </form>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="p-3 bg-light-surface-container-lowest border-t border-light-outline-variant flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isSending}
              placeholder={
                isBn
                  ? 'পণ্য, অর্ডার ID বা যেকোনো প্রশ্ন লিখুন...'
                  : 'Ask about products, Order ID, or tips...'
              }
              className="flex-1 rounded-full bg-light-surface-container-low border border-light-outline-variant px-4 py-2 text-body-sm focus:outline-none focus:border-light-primary"
            />
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              aria-label={isBn ? 'পাঠান' : 'Send message'}
              className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary inline-flex items-center justify-center hover:bg-light-primary-container disabled:opacity-50 shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}
    </>
  );
};
