import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

type ChatMessageInput = {
  role: 'user' | 'assistant';
  text: string;
};

type CatalogSummaryItem = {
  id: string;
  category: string;
  diet: string;
  price: number;
  stock?: number;
  inStock: boolean;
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
  originBn?: string;
  originEn?: string;
  ingredientsBn?: string[];
  ingredientsEn?: string[];
  packs?: Array<{ labelBn: string; labelEn: string; price: number }>;
};

type StoreSettingsInput = {
  deliveryFee?: number;
  freeDeliveryThreshold?: number;
  contactPhone?: string;
  storeHoursBn?: string;
  storeHoursEn?: string;
  codEnabled?: boolean;
  bkashEnabled?: boolean;
  cardEnabled?: boolean;
};

type OrderLookupInput = {
  orderId: string;
  found: boolean;
  verified?: boolean;
  needsPhoneVerification?: boolean;
  status?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  total?: number;
  itemCount?: number;
  createdAt?: string;
};

const STATUS_LABELS_BN: Record<string, string> = {
  pending: 'অপেক্ষমাণ (Pending)',
  confirmed: 'নিশ্চিত হয়েছে (Confirmed)',
  packing: 'প্যাকিং চলছে (Packing)',
  shipped: 'ডেলিভারিতে পাঠানো হয়েছে (Shipped)',
  delivered: 'ডেলিভারড (Delivered)',
  cancelled: 'বাতিল (Cancelled)',
};

const PAYMENT_LABELS_BN: Record<string, string> = {
  unpaid: 'অপরিশোধিত',
  paid: 'পরিশোধিত',
  refunded: 'রিফান্ড করা হয়েছে',
};

function sanitizeStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function detectHandoffIntent(text: string): boolean {
  const lower = text.toLowerCase();
  const keywords = [
    'প্রতিনিধি', 'মানুষ', 'ম্যানেজার', 'কল করুন', 'কথা বলতে চাই', 'রিফান্ড',
    'ফেরত', 'অভিযোগ', 'কমপ্লেইন', 'পাইকারি', 'হোলসেল', 'দেরি', 'পেমেন্ট সমস্যা',
    'representative', 'human', 'live agent', 'manager', 'refund', 'complaint',
    'wholesale', 'bulk order', 'not received', 'wrong item', 'damaged', 'call me',
  ];
  return keywords.some((k) => lower.includes(k));
}

function buildSystemInstruction(
  lang: 'bn' | 'en',
  products: CatalogSummaryItem[],
  settings: StoreSettingsInput,
  orderLookup: OrderLookupInput | null,
  streamMode: boolean
): string {
  const catalogLines = products.slice(0, 30).map((p) => {
    const name = lang === 'bn' ? `${p.nameBn} (${p.nameEn})` : `${p.nameEn} (${p.nameBn})`;
    const packStr =
      Array.isArray(p.packs) && p.packs.length > 0
        ? p.packs.map((pk) => `${lang === 'bn' ? pk.labelBn : pk.labelEn}:৳${pk.price}`).join(', ')
        : `৳${p.price}`;
    const desc = sanitizeStr(lang === 'bn' ? p.descBn : p.descEn, 120);
    const nut = sanitizeStr(lang === 'bn' ? p.nutritionBn : p.nutritionEn, 90);
    return `${p.id}|${name}|${packStr}|${p.inStock ? 'InStock' : 'OutOfStock'}|${desc}|${nut}`;
  });

  const paymentMethods: string[] = [];
  if (settings.codEnabled !== false) paymentMethods.push(lang === 'bn' ? 'ক্যাশ অন ডেলিভারি' : 'COD');
  if (settings.bkashEnabled !== false) paymentMethods.push(lang === 'bn' ? 'বিকাশ' : 'bKash');
  if (settings.cardEnabled !== false) paymentMethods.push(lang === 'bn' ? 'কার্ড' : 'Card');

  let orderContext = '';
  if (orderLookup) {
    if (!orderLookup.found) {
      orderContext = `ORDER: "${orderLookup.orderId}" NOT FOUND. Ask customer to verify ID or contact representative.`;
    } else if (orderLookup.needsPhoneVerification) {
      orderContext = `ORDER: "${orderLookup.orderId}" EXISTS, UNVERIFIED. DO NOT reveal status/total. Ask for last 4 digits of order phone.`;
    } else if (orderLookup.verified) {
      const st = STATUS_LABELS_BN[orderLookup.status || ''] || orderLookup.status || 'unknown';
      const pay = PAYMENT_LABELS_BN[orderLookup.paymentStatus || ''] || orderLookup.paymentStatus || 'unknown';
      orderContext = `ORDER: "${orderLookup.orderId}" Status=${st}, Payment=${pay}, Method=${orderLookup.paymentMethod || 'cod'}, Items=${orderLookup.itemCount ?? 0}, Total=৳${orderLookup.total ?? 0}.`;
    }
  }

  const baseRules = [
    `You are "প্রকৃতি প্যান্ট্রি (Prakrity Pantry)" fast, friendly customer support assistant.`,
    `Reply briefly & naturally in the customer's language (Bengali if Bengali/Banglish, English if English). Max 3–4 crisp sentences or short "•" bullets.`,
    `POLICIES: Delivery ৳${settings.deliveryFee ?? 60} (Free ৳${settings.freeDeliveryThreshold ?? 1500}+). Dhaka 24h, nationwide 48–72h. Pay: ${paymentMethods.join(', ')}. 7-day unopened return. Hotline: ${settings.contactPhone || '+880 1711-004820'}. Hours: ${lang === 'bn' ? settings.storeHoursBn || 'সকাল ৯টা – রাত ১০টা' : settings.storeHoursEn || '9 AM – 10 PM'}.`,
    `CATALOG (id|name|packs|stock|desc|nutrition):\n${catalogLines.join('\n') || '(empty)'}`,
    orderContext,
    `RULES: Only cite real catalog prices/info. Give practical cooking/storage/health tips (advise doctor for medical conditions). Never invent order status or discounts. For human/refund/complaint/unknown/missing order, warmly mention submitting the representative transfer form or calling ${settings.contactPhone || '+880 1711-004820'}.`,
  ].filter(Boolean);

  if (streamMode) {
    baseRules.push(
      `At the VERY END on a new line ONLY if recommending products or needing human handoff, append: [[META:{"ids":["exact_id"],"handoff":false}]] (max 3 ids from catalog). Do not output JSON anywhere else.`
    );
  } else {
    baseRules.push(`Output strictly valid JSON matching the schema.`);
  }

  return baseRules.join('\n');
}

let cachedAiClient: GoogleGenAI | null = null;
let cachedApiKey = '';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY || '';
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (!cachedAiClient || cachedApiKey !== apiKey) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
    cachedApiKey = apiKey;
  }
  return cachedAiClient;
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/chat', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Please configure it in AI Studio Secrets or contact a customer representative.',
      });
      return;
    }

    try {
      const body = req.body as {
        messages?: ChatMessageInput[];
        lang?: string;
        products?: CatalogSummaryItem[];
        storeSettings?: StoreSettingsInput;
        orderLookupResult?: OrderLookupInput | null;
      };

      const lang: 'bn' | 'en' = body?.lang === 'en' ? 'en' : 'bn';
      const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
      const messages = rawMessages
        .slice(-6)
        .map((m) => ({
          role: m?.role === 'assistant' ? ('assistant' as const) : ('user' as const),
          text: sanitizeStr(m?.text, 800),
        }))
        .filter((m) => m.text.length > 0);

      if (messages.length === 0) {
        res.status(400).json({ error: 'Please send a message.' });
        return;
      }

      const rawProducts = Array.isArray(body?.products) ? body.products : [];
      const validIds = new Set(
        rawProducts
          .map((p) => sanitizeStr(p?.id, 64))
          .filter((id) => id.length > 0)
      );

      const safeSettings: StoreSettingsInput =
        body?.storeSettings && typeof body.storeSettings === 'object'
          ? {
              deliveryFee: Number(body.storeSettings.deliveryFee ?? 60),
              freeDeliveryThreshold: Number(body.storeSettings.freeDeliveryThreshold ?? 1500),
              contactPhone: sanitizeStr(body.storeSettings.contactPhone, 40),
              storeHoursBn: sanitizeStr(body.storeSettings.storeHoursBn, 120),
              storeHoursEn: sanitizeStr(body.storeSettings.storeHoursEn, 120),
              codEnabled: Boolean(body.storeSettings.codEnabled ?? true),
              bkashEnabled: Boolean(body.storeSettings.bkashEnabled ?? true),
              cardEnabled: Boolean(body.storeSettings.cardEnabled ?? true),
            }
          : {};

      const safeOrderLookup: OrderLookupInput | null =
        body?.orderLookupResult && typeof body.orderLookupResult === 'object'
          ? {
              orderId: sanitizeStr(body.orderLookupResult.orderId, 64),
              found: Boolean(body.orderLookupResult.found),
              verified: Boolean(body.orderLookupResult.verified),
              needsPhoneVerification: Boolean(body.orderLookupResult.needsPhoneVerification),
              status: sanitizeStr(body.orderLookupResult.status, 32),
              paymentStatus: sanitizeStr(body.orderLookupResult.paymentStatus, 32),
              paymentMethod: sanitizeStr(body.orderLookupResult.paymentMethod, 32),
              total: Number(body.orderLookupResult.total ?? 0),
              itemCount: Number(body.orderLookupResult.itemCount ?? 0),
              createdAt: sanitizeStr(body.orderLookupResult.createdAt, 64),
            }
          : null;

      const systemInstruction = buildSystemInstruction(
        lang,
        rawProducts.slice(0, 30),
        safeSettings,
        safeOrderLookup,
        false
      );

      const conversationInput = messages
        .map((m) => `${m.role === 'user' ? 'Customer' : 'Assistant'}: ${m.text}`)
        .join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        system_instruction: systemInstruction,
        input: conversationInput,
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: { type: 'string' },
              suggestedProductIds: {
                type: 'array',
                items: { type: 'string' },
              },
              needsHumanHandoff: { type: 'boolean' },
              handoffReason: { type: 'string' },
              suggestedQuickReplies: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: [
              'reply',
              'suggestedProductIds',
              'needsHumanHandoff',
              'handoffReason',
              'suggestedQuickReplies',
            ],
          },
        },
        store: false,
      });

      const rawText = interaction.output_text || '';
      if (!rawText) {
        res.status(502).json({ error: 'Empty response received from assistant service.' });
        return;
      }

      let parsed: {
        reply?: string;
        suggestedProductIds?: string[];
        needsHumanHandoff?: boolean;
        handoffReason?: string;
        suggestedQuickReplies?: string[];
      };

      try {
        parsed = JSON.parse(rawText);
      } catch {
        // Fallback only when model returns plain text instead of JSON envelope
        parsed = {
          reply: rawText.trim(),
          suggestedProductIds: [],
          needsHumanHandoff: false,
          handoffReason: '',
          suggestedQuickReplies: [],
        };
      }

      const suggestedProductIds = Array.isArray(parsed.suggestedProductIds)
        ? Array.from(
            new Set(
              parsed.suggestedProductIds
                .map((id) => sanitizeStr(id, 64))
                .filter((id) => validIds.has(id))
            )
          ).slice(0, 3)
        : [];

      const suggestedQuickReplies = Array.isArray(parsed.suggestedQuickReplies)
        ? parsed.suggestedQuickReplies
            .map((q) => sanitizeStr(q, 80))
            .filter((q) => q.length > 0)
            .slice(0, 3)
        : [];

      res.json({
        reply: sanitizeStr(parsed.reply, 2500),
        suggestedProductIds,
        needsHumanHandoff: Boolean(parsed.needsHumanHandoff),
        handoffReason: sanitizeStr(parsed.handoffReason, 200),
        suggestedQuickReplies,
      });
    } catch (error) {
      const errObj = error as { status?: number; message?: string };
      console.error('Error in POST /api/chat:', errObj?.message || error);
      const statusCode =
        typeof errObj?.status === 'number' && errObj.status >= 400 && errObj.status < 600
          ? errObj.status
          : 502;
      res.status(statusCode).json({
        error:
          errObj?.message ||
          'Unable to generate reply right now. Please try again or connect with a customer representative.',
      });
    }
  });

  app.post('/api/chat/stream', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Please configure it in AI Studio Secrets or contact a customer representative.',
      });
      return;
    }

    const body = req.body as {
      messages?: ChatMessageInput[];
      lang?: string;
      products?: CatalogSummaryItem[];
      storeSettings?: StoreSettingsInput;
      orderLookupResult?: OrderLookupInput | null;
    };

    const lang: 'bn' | 'en' = body?.lang === 'en' ? 'en' : 'bn';
    const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
    const messages = rawMessages
      .slice(-6)
      .map((m) => ({
        role: m?.role === 'assistant' ? ('assistant' as const) : ('user' as const),
        text: sanitizeStr(m?.text, 800),
      }))
      .filter((m) => m.text.length > 0);

    if (messages.length === 0) {
      res.status(400).json({ error: 'Please send a message.' });
      return;
    }

    const rawProducts = Array.isArray(body?.products) ? body.products : [];
    const validIds = new Set(
      rawProducts.map((p) => sanitizeStr(p?.id, 64)).filter((id) => id.length > 0)
    );

    const safeSettings: StoreSettingsInput =
      body?.storeSettings && typeof body.storeSettings === 'object'
        ? {
            deliveryFee: Number(body.storeSettings.deliveryFee ?? 60),
            freeDeliveryThreshold: Number(body.storeSettings.freeDeliveryThreshold ?? 1500),
            contactPhone: sanitizeStr(body.storeSettings.contactPhone, 40),
            storeHoursBn: sanitizeStr(body.storeSettings.storeHoursBn, 120),
            storeHoursEn: sanitizeStr(body.storeSettings.storeHoursEn, 120),
            codEnabled: Boolean(body.storeSettings.codEnabled ?? true),
            bkashEnabled: Boolean(body.storeSettings.bkashEnabled ?? true),
            cardEnabled: Boolean(body.storeSettings.cardEnabled ?? true),
          }
        : {};

    const safeOrderLookup: OrderLookupInput | null =
      body?.orderLookupResult && typeof body.orderLookupResult === 'object'
        ? {
            orderId: sanitizeStr(body.orderLookupResult.orderId, 64),
            found: Boolean(body.orderLookupResult.found),
            verified: Boolean(body.orderLookupResult.verified),
            needsPhoneVerification: Boolean(body.orderLookupResult.needsPhoneVerification),
            status: sanitizeStr(body.orderLookupResult.status, 32),
            paymentStatus: sanitizeStr(body.orderLookupResult.paymentStatus, 32),
            paymentMethod: sanitizeStr(body.orderLookupResult.paymentMethod, 32),
            total: Number(body.orderLookupResult.total ?? 0),
            itemCount: Number(body.orderLookupResult.itemCount ?? 0),
            createdAt: sanitizeStr(body.orderLookupResult.createdAt, 64),
          }
        : null;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const systemInstruction = buildSystemInstruction(
        lang,
        rawProducts.slice(0, 30),
        safeSettings,
        safeOrderLookup,
        true
      );
      const conversationInput = messages
        .map((m) => `${m.role === 'user' ? 'Customer' : 'Assistant'}: ${m.text}`)
        .join('\n\n');

      const stream = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        system_instruction: systemInstruction,
        input: conversationInput,
        generation_config: {
          thinking_level: 'minimal',
        },
        stream: true,
        store: false,
      });

      let fullRaw = '';
      let emittedLen = 0;

      for await (const event of stream) {
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          fullRaw += event.delta.text;
          // Hold back potential partial [[META:...]] trailer so raw tag never flashes in UI
          const metaIdx = fullRaw.indexOf('[[META:');
          const bracketIdx = metaIdx >= 0 ? metaIdx : fullRaw.indexOf('[[');
          const safeEnd = bracketIdx >= 0 ? bracketIdx : fullRaw.length;
          if (safeEnd > emittedLen) {
            const chunk = fullRaw.slice(emittedLen, safeEnd);
            emittedLen = safeEnd;
            sendEvent({ type: 'delta', text: chunk });
          }
        }
      }

      const metaMatch = fullRaw.match(/\[\[META:(\{[\s\S]*?\})\]\]/);
      let suggestedProductIds: string[] = [];
      let needsHumanHandoff = false;

      if (metaMatch) {
        try {
          const parsedMeta = JSON.parse(metaMatch[1]) as { ids?: string[]; handoff?: boolean };
          if (Array.isArray(parsedMeta.ids)) {
            suggestedProductIds = Array.from(
              new Set(
                parsedMeta.ids
                  .map((id) => sanitizeStr(id, 64))
                  .filter((id) => validIds.has(id))
              )
            ).slice(0, 3);
          }
          needsHumanHandoff = Boolean(parsedMeta.handoff);
        } catch {
          // ignore malformed trailer
        }
      } else {
        // Flush any remaining text if there was a harmless "[[" that wasn't a META tag
        const tail = fullRaw.slice(emittedLen);
        if (tail) sendEvent({ type: 'delta', text: tail });
      }

      const lastUserText = [...messages].reverse().find((m) => m.role === 'user')?.text || '';
      if (
        detectHandoffIntent(lastUserText) ||
        (safeOrderLookup && !safeOrderLookup.found)
      ) {
        needsHumanHandoff = true;
      }

      sendEvent({
        type: 'done',
        suggestedProductIds,
        needsHumanHandoff,
      });
      res.end();
    } catch (error) {
      const errObj = error as { message?: string };
      console.error('Error in POST /api/chat/stream:', errObj?.message || error);
      sendEvent({
        type: 'error',
        error:
          errObj?.message ||
          'Unable to generate reply right now. Please try again or connect with a customer representative.',
      });
      res.end();
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    // Prevent @vite/client from opening a failing HMR WebSocket to port 24678
    // in environments where HMR is disabled while preserving style injection helpers.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const code = result.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* HMR WebSocket disabled */'
        );
        res.type('application/javascript').send(code);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get(/.*/, (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Prakrity Pantry server listening on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
