import { GoogleGenAI, Type, type FunctionDeclaration } from '@google/genai';
import type {
  AgentCapabilityId,
  AgentMutationPayload,
  AgentProductCard,
  AgentResourceCard,
  AgentTurnResponse,
  ChannelType,
  CurrencyCode,
  PaymentMethod,
  ResourceKind,
} from '../types/kagua.ts';

let cachedAiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  if (!cachedAiClient) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}

async function withGeminiRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429');
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      const delayMs = 600 * attempt + Math.floor(Math.random() * 250);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw lastError;
}

export interface BusinessAgentContext {
  businessName: string;
  city: string;
  country: string;
  defaultCurrency: CurrencyCode;
  highValueThreshold: number;
  shopSlug?: string;
  shopUrl?: string;
  acceptedPayments?: string[];
  paymentInstructions?: string;
  agentProfile?: {
    name: string;
    role: string;
    instructions: string;
    allowedCapabilities?: AgentCapabilityId[];
    shopCustomerOnly?: boolean;
  };
  items: Array<{
    name: string;
    sku: string;
    category?: string;
    unit: string;
    sellingPrice: number;
    costPrice: number;
    stockQty: number;
    currency: CurrencyCode;
    description?: string;
    imageUrl?: string;
    publishedToShop?: boolean;
  }>;
  parties: Array<{
    name: string;
    type: 'customer' | 'supplier';
    phone?: string;
    balance: number;
  }>;
  totals?: {
    salesToday: number;
    expensesToday: number;
    purchasesMonth: number;
    stockValue: number;
    lowStockCount: number;
  };
  resources?: Array<{
    id: string;
    kind: ResourceKind;
    title: string;
    description?: string;
    url?: string;
    imageUrl?: string;
    paymentDetails?: string;
    linkedItemName?: string;
    shareWithCustomers: boolean;
  }>;
}

export interface AgentTurnInput {
  channel: ChannelType;
  senderName: string;
  senderHandle?: string;
  text?: string;
  audioBase64?: string;
  audioMimeType?: string;
  imageBase64?: string;
  imageMimeType?: string;
  conversationHistory?: Array<{ role: 'user' | 'assistant'; text: string }>;
  businessContext: BusinessAgentContext;
}

const VALID_CURRENCIES: CurrencyCode[] = ['UGX', 'KES', 'TZS', 'NGN', 'GHS', 'ZAR', 'USD'];
const VALID_PAYMENT_METHODS: PaymentMethod[] = [
  'MTN MoMo',
  'Airtel Money',
  'Cash',
  'Bank Transfer',
  'Credit',
];

function normalizeCurrency(val: unknown, fallback: CurrencyCode): CurrencyCode {
  if (typeof val === 'string') {
    const upper = val.trim().toUpperCase() as CurrencyCode;
    if (VALID_CURRENCIES.includes(upper)) return upper;
  }
  return fallback;
}

function normalizePaymentMethod(val: unknown): PaymentMethod {
  if (typeof val === 'string') {
    const lower = val.toLowerCase();
    if (lower.includes('mtn') || lower.includes('momo') || lower.includes('mpesa')) return 'MTN MoMo';
    if (lower.includes('airtel')) return 'Airtel Money';
    if (lower.includes('bank') || lower.includes('eft') || lower.includes('transfer')) return 'Bank Transfer';
    if (lower.includes('credit') || lower.includes('debt') || lower.includes('later')) return 'Credit';
    if (lower.includes('cash')) return 'Cash';
    const exact = VALID_PAYMENT_METHODS.find((m) => m.toLowerCase() === lower);
    if (exact) return exact;
  }
  return 'Cash';
}

function formatAmountText(amount: number, currency: CurrencyCode): string {
  const decimals = currency === 'GHS' || currency === 'ZAR' || currency === 'USD' ? 2 : 0;
  return `${currency} ${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

function matchCatalogProducts(
  items: BusinessAgentContext['items'],
  options: {
    query?: string;
    category?: string;
    shopOnly?: boolean;
    maxResults?: number;
  },
): AgentProductCard[] {
  const limit = Math.max(1, Math.min(4, Math.round(options.maxResults ?? 3)));
  const pool = items.filter((it) => (options.shopOnly ? it.publishedToShop !== false : true));
  if (pool.length === 0) return [];

  const q = (options.query ?? '').trim().toLowerCase();
  const cat = (options.category ?? '').trim().toLowerCase();
  const tokens = q
    .split(/[^a-z0-9]+/i)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  const scored = pool.map((it) => {
    const haystack = `${it.name} ${it.sku} ${it.category ?? ''} ${it.description ?? ''}`.toLowerCase();
    let score = 0;
    if (cat && (it.category ?? '').toLowerCase().includes(cat)) score += 6;
    if (q && haystack.includes(q)) score += 10;
    for (const tok of tokens) {
      if (it.name.toLowerCase().includes(tok)) score += 4;
      else if (haystack.includes(tok)) score += 2;
    }
    if (!q && !cat) {
      score += (it.imageUrl ? 3 : 0) + (it.stockQty > 0 ? 2 : 0);
    } else if (score > 0) {
      if (it.imageUrl) score += 1;
      if (it.stockQty > 0) score += 0.5;
    }
    return { it, score };
  });

  const filtered =
    q || cat
      ? scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score)
      : scored.sort((a, b) => b.score - a.score);

  const chosen = (filtered.length > 0 ? filtered : scored.slice(0, limit)).slice(0, limit);
  return chosen.map(({ it }) => ({
    name: it.name,
    sku: it.sku,
    category: it.category,
    unit: it.unit,
    sellingPrice: it.sellingPrice,
    currency: it.currency,
    stockQty: it.stockQty,
    imageUrl: it.imageUrl,
    description: it.description,
  }));
}

function appendUniqueProductCards(
  target: AgentProductCard[],
  candidates: AgentProductCard[],
  maxCards = 4,
): void {
  for (const card of candidates) {
    if (target.length >= maxCards) break;
    const exists = target.some((c) => c.sku === card.sku && c.name === card.name);
    if (!exists) target.push(card);
  }
}

function matchCatalogResources(
  resources: BusinessAgentContext['resources'],
  options: {
    query?: string;
    kind?: string;
    itemNames?: string[];
    shopOnly?: boolean;
    maxResults?: number;
  },
): AgentResourceCard[] {
  if (!resources || resources.length === 0) return [];
  const limit = Math.max(1, Math.min(4, Math.round(options.maxResults ?? 3)));
  const pool = resources.filter((r) => (options.shopOnly ? r.shareWithCustomers !== false : true));
  if (pool.length === 0) return [];

  const q = (options.query ?? '').trim().toLowerCase();
  const kindFilter = (options.kind ?? '').trim().toLowerCase();
  const itemTargets = (options.itemNames ?? []).map((n) => n.trim().toLowerCase()).filter(Boolean);
  const tokens = q
    .split(/[^a-z0-9]+/i)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  const scored = pool.map((r) => {
    const haystack = `${r.title} ${r.description ?? ''} ${r.linkedItemName ?? ''} ${r.paymentDetails ?? ''} ${r.kind}`.toLowerCase();
    let score = 0;
    if (kindFilter) {
      if (r.kind === kindFilter) score += 8;
      else if (kindFilter === 'video' && (r.kind === 'product_video' || r.kind === 'store_video')) score += 7;
      else if (kindFilter === 'payment' && (r.kind === 'payment_qr' || r.kind === 'payment_link')) score += 7;
    }
    for (const target of itemTargets) {
      if (r.linkedItemName && (r.linkedItemName.toLowerCase().includes(target) || target.includes(r.linkedItemName.toLowerCase()))) {
        score += 12;
      } else if (haystack.includes(target)) {
        score += 5;
      }
    }
    if (q && haystack.includes(q)) score += 10;
    for (const tok of tokens) {
      if (r.title.toLowerCase().includes(tok)) score += 4;
      else if (haystack.includes(tok)) score += 2;
    }
    if (!q && !kindFilter && itemTargets.length === 0) {
      score += 1;
    }
    return { r, score };
  });

  const filtered =
    q || kindFilter || itemTargets.length > 0
      ? scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score)
      : scored.sort((a, b) => b.score - a.score);

  return filtered.slice(0, limit).map(({ r }) => ({
    id: r.id,
    kind: r.kind,
    title: r.title,
    description: r.description,
    url: r.url,
    imageUrl: r.imageUrl,
    paymentDetails: r.paymentDetails,
    linkedItemName: r.linkedItemName,
  }));
}

function appendUniqueResourceCards(
  target: AgentResourceCard[],
  candidates: AgentResourceCard[],
  maxCards = 4,
): void {
  for (const card of candidates) {
    if (target.length >= maxCards) break;
    if (!target.some((c) => c.id === card.id)) {
      target.push(card);
    }
  }
}

const AGENT_TOOLS: FunctionDeclaration[] = [
  {
    name: 'record_sale',
    description:
      'Record a customer sale from text, voice transcript, or receipt image.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Short descriptive summary of what was sold' },
        itemName: { type: Type.STRING, description: 'Matching catalog item name if applicable' },
        quantity: { type: Type.NUMBER, description: 'Quantity sold' },
        unitPrice: { type: Type.NUMBER, description: 'Unit selling price if known' },
        totalAmount: { type: Type.NUMBER, description: 'Total sale amount' },
        currency: { type: Type.STRING, description: 'Currency code e.g. UGX, KES, TZS, NGN, GHS, ZAR, USD' },
        paymentMethod: {
          type: Type.STRING,
          description: 'MTN MoMo, Airtel Money, Cash, Bank Transfer, or Credit',
        },
        customerName: { type: Type.STRING, description: 'Customer name or Walk-in Customer' },
        confidence: { type: Type.NUMBER, description: 'Confidence 0.0 to 1.0' },
      },
      required: ['title', 'totalAmount', 'paymentMethod', 'confidence'],
    },
  },
  {
    name: 'record_expense',
    description: 'Record an operating business expense such as transport, boda delivery, utilities, meals, or rent.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Description of the expense' },
        category: {
          type: Type.STRING,
          description: 'Category e.g. Transport & Delivery, Utilities & Rent, Staff & Allowance, Repairs',
        },
        amount: { type: Type.NUMBER, description: 'Total expense amount' },
        currency: { type: Type.STRING, description: 'Currency code' },
        paymentMethod: { type: Type.STRING, description: 'MTN MoMo, Airtel Money, Cash, Bank Transfer, or Credit' },
        vendorName: { type: Type.STRING, description: 'Recipient or vendor name if mentioned' },
        confidence: { type: Type.NUMBER, description: 'Confidence 0.0 to 1.0' },
      },
      required: ['title', 'category', 'amount', 'paymentMethod', 'confidence'],
    },
  },
  {
    name: 'record_purchase',
    description: 'Record an inventory restock purchase from a supplier or supplier invoice.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Short summary of supplier purchase' },
        itemName: { type: Type.STRING, description: 'Catalog item purchased if single primary item' },
        quantity: { type: Type.NUMBER, description: 'Quantity purchased if single item' },
        unitCost: { type: Type.NUMBER, description: 'Unit cost if known' },
        totalAmount: { type: Type.NUMBER, description: 'Total invoice/purchase amount' },
        currency: { type: Type.STRING, description: 'Currency code' },
        paymentMethod: { type: Type.STRING, description: 'MTN MoMo, Airtel Money, Cash, Bank Transfer, or Credit' },
        supplierName: { type: Type.STRING, description: 'Supplier company or person name' },
        confidence: { type: Type.NUMBER, description: 'Confidence 0.0 to 1.0' },
      },
      required: ['title', 'totalAmount', 'supplierName', 'paymentMethod', 'confidence'],
    },
  },
  {
    name: 'adjust_stock',
    description: 'Adjust stock quantity for an item (positive for count gain, negative for damage or write-off).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        itemName: { type: Type.STRING, description: 'Exact or closest catalog item name' },
        quantityDelta: { type: Type.NUMBER, description: 'Signed change e.g. -2 for damaged bags or +10' },
        reason: { type: Type.STRING, description: 'Reason for stock adjustment' },
        confidence: { type: Type.NUMBER, description: 'Confidence 0.0 to 1.0' },
      },
      required: ['itemName', 'quantityDelta', 'reason', 'confidence'],
    },
  },
  {
    name: 'upsert_item_from_input',
    description:
      'Create a new Products & Shop catalog item or update an existing product (name, SKU, description, sellingPrice, costPrice, stockQty, publishedToShop) from a product screenshot/photo or voice/text instruction.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        itemName: { type: Type.STRING, description: 'Product name' },
        sku: { type: Type.STRING, description: 'Product SKU if visible or provided' },
        category: { type: Type.STRING, description: 'Product category' },
        unit: { type: Type.STRING, description: 'Unit e.g. bag, sheet, piece, tin, pack' },
        description: { type: Type.STRING, description: 'Short product description for the online shop' },
        publishedToShop: { type: Type.BOOLEAN, description: 'True to publish on online shop, false to keep internal only' },
        sellingPrice: { type: Type.NUMBER, description: 'Updated or new selling price' },
        costPrice: { type: Type.NUMBER, description: 'Updated or new cost price' },
        stockQty: { type: Type.NUMBER, description: 'New stock quantity on hand if specified' },
        currency: { type: Type.STRING, description: 'Currency code' },
        confidence: { type: Type.NUMBER, description: 'Confidence 0.0 to 1.0' },
      },
      required: ['itemName', 'confidence'],
    },
  },
  {
    name: 'update_record_field',
    description:
      'Update a specific field or number in the business program (for example: updating a customer or supplier phone number, updating an item price, or setting stock quantity).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        targetType: { type: Type.STRING, description: 'party or item' },
        targetName: { type: Type.STRING, description: 'Name of the customer, supplier, or catalog item' },
        fieldName: { type: Type.STRING, description: 'phone, sellingPrice, costPrice, stockQty, or notes' },
        newValue: { type: Type.STRING, description: 'New value as a string (e.g. +256772889104 or 36500)' },
        confidence: { type: Type.NUMBER, description: 'Confidence 0.0 to 1.0' },
      },
      required: ['targetType', 'targetName', 'fieldName', 'newValue', 'confidence'],
    },
  },
  {
    name: 'send_receipt_email',
    description:
      'Send a formatted KAGUA DESK receipt to a customer or partner email address when requested.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        toEmail: { type: Type.STRING, description: 'Destination email address' },
        customerName: { type: Type.STRING, description: 'Recipient name' },
        summary: { type: Type.STRING, description: 'Receipt items or reference summary' },
        amount: { type: Type.NUMBER, description: 'Receipt total amount' },
        currency: { type: Type.STRING, description: 'Currency code' },
        confidence: { type: Type.NUMBER, description: 'Confidence 0.0 to 1.0' },
      },
      required: ['toEmail', 'summary', 'amount', 'confidence'],
    },
  },
  {
    name: 'create_quotation',
    description: 'Create a customer price quotation when staff or customer requests a quote/proforma.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customerName: { type: Type.STRING, description: 'Customer or contractor name' },
        summary: { type: Type.STRING, description: 'Items and quantities quoted' },
        totalAmount: { type: Type.NUMBER, description: 'Quoted total amount' },
        currency: { type: Type.STRING, description: 'Currency code' },
        validDays: { type: Type.NUMBER, description: 'Quote validity in days, default 14' },
        confidence: { type: Type.NUMBER, description: 'Confidence 0.0 to 1.0' },
      },
      required: ['customerName', 'summary', 'totalAmount', 'confidence'],
    },
  },
  {
    name: 'upsert_party',
    description: 'Add or update a customer or supplier contact and optional balance.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        type: { type: Type.STRING, description: 'customer or supplier' },
        name: { type: Type.STRING, description: 'Full business or person name' },
        phone: { type: Type.STRING, description: 'Phone number if provided' },
        balanceDelta: { type: Type.NUMBER, description: 'Optional balance change' },
        currency: { type: Type.STRING, description: 'Currency code' },
        notes: { type: Type.STRING, description: 'Notes about terms or site' },
        confidence: { type: Type.NUMBER, description: 'Confidence 0.0 to 1.0' },
      },
      required: ['type', 'name', 'confidence'],
    },
  },
  {
    name: 'summary_query',
    description: 'Answer a question about business totals, sales, expenses, purchases, or low stock.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        period: { type: Type.STRING, description: 'today, 7d, or 30d' },
        metric: { type: Type.STRING, description: 'overview, sales, expenses, purchases, or stock' },
      },
      required: ['period', 'metric'],
    },
  },
  {
    name: 'create_invoice_or_receipt',
    description:
      'Generate an official customer Invoice or Payment Receipt from WhatsApp/Telegram chat, including itemized quantities, optional VAT rate, due days, and payment method.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        docType: { type: Type.STRING, description: 'invoice or receipt' },
        customerName: { type: Type.STRING, description: 'Customer or contractor name' },
        customerPhone: { type: Type.STRING, description: 'Customer phone number if known' },
        customerEmail: { type: Type.STRING, description: 'Customer email address if provided' },
        summary: { type: Type.STRING, description: 'Concise summary of items billed or paid' },
        itemName: { type: Type.STRING, description: 'Primary item name if single line item' },
        quantity: { type: Type.NUMBER, description: 'Quantity of primary item' },
        unitPrice: { type: Type.NUMBER, description: 'Unit price of primary item' },
        totalAmount: { type: Type.NUMBER, description: 'Total invoice or receipt amount' },
        taxRate: { type: Type.NUMBER, description: 'Optional VAT percentage e.g. 0 or 18' },
        dueDays: { type: Type.NUMBER, description: 'Days until due for invoices, default 14' },
        paymentMethod: { type: Type.STRING, description: 'MTN MoMo, Airtel Money, Cash, Bank Transfer, or Credit' },
        currency: { type: Type.STRING, description: 'Currency code e.g. UGX, KES, TZS, NGN, GHS, ZAR, USD' },
        notes: { type: Type.STRING, description: 'Payment instructions or delivery notes' },
        confidence: { type: Type.NUMBER, description: 'Confidence 0.0 to 1.0' },
      },
      required: ['docType', 'customerName', 'summary', 'totalAmount', 'confidence'],
    },
  },
  {
    name: 'lookup_shop_products',
    description:
      'Pull matching store products, selling prices, stock availability, and catalog product photos from the Products & Shop catalog when a customer or cashier asks what you sell, asks for prices/stock, or asks for product pictures.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Product name, keyword, or SKU to search for (omit to show top in-stock shop products)',
        },
        category: {
          type: Type.STRING,
          description: 'Optional category filter e.g. Cement & Masonry, Steel & Iron, Paints & Finishes',
        },
        maxResults: {
          type: Type.NUMBER,
          description: 'Maximum matching products to return (1 to 4, default 3)',
        },
      },
      required: [],
    },
  },
  {
    name: 'lookup_business_resources',
    description:
      'Pull company video links (product demos, back-store walkthroughs), payment QR codes / payment machine codes / pay links, or company price lists & brochures from the Resources tab to share with customers or staff.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Topic, product name, or payment method (e.g., cement video, MoMo QR, price list, store video)',
        },
        kind: {
          type: Type.STRING,
          description: 'Optional filter: product_video, store_video, payment_qr, payment_link, document_link, video, or payment',
        },
        itemName: {
          type: Type.STRING,
          description: 'Optional linked product name if asking for a specific product video',
        },
        maxResults: {
          type: Type.NUMBER,
          description: 'Maximum resources to return (1 to 4, default 3)',
        },
      },
      required: [],
    },
  },
  {
    name: 'ask_clarification',
    description:
      'Use when critical details are missing or ambiguous, or when a request is outside this agent role.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        question: { type: Type.STRING, description: 'Single brief, polite clarifying question or scope notice' },
        missingFields: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'List of missing fields or restricted scope',
        },
      },
      required: ['question', 'missingFields'],
    },
  },
];

const CAPABILITY_TO_TOOLS: Record<AgentCapabilityId, string[]> = {
  record_sale: ['record_sale', 'lookup_shop_products', 'lookup_business_resources'],
  send_receipt_email: ['send_receipt_email'],
  create_invoice: ['create_invoice_or_receipt', 'lookup_shop_products', 'lookup_business_resources'],
  create_quotation: ['create_quotation', 'lookup_shop_products', 'lookup_business_resources'],
  record_expense: ['record_expense'],
  record_purchase: ['record_purchase'],
  adjust_stock: ['adjust_stock'],
  upsert_item: ['upsert_item_from_input', 'update_record_field'],
  upsert_party: ['upsert_party', 'update_record_field'],
  summary_query: ['summary_query', 'lookup_shop_products', 'lookup_business_resources'],
};

function filterToolsForAgent(allowedCapabilities?: AgentCapabilityId[]): FunctionDeclaration[] {
  if (!allowedCapabilities || allowedCapabilities.length === 0) {
    return AGENT_TOOLS;
  }
  const allowedToolNames = new Set<string>(['ask_clarification']);
  for (const cap of allowedCapabilities) {
    for (const toolName of CAPABILITY_TO_TOOLS[cap] ?? []) {
      allowedToolNames.add(toolName);
    }
  }
  return AGENT_TOOLS.filter((tool) => tool.name && allowedToolNames.has(tool.name));
}

export async function transcribeVoiceNote(base64Audio: string, mimeType: string): Promise<string> {
  const ai = getAiClient();
  const cleanBase64 = base64Audio.includes(',') ? base64Audio.split(',')[1] : base64Audio;
  const resolvedMime = mimeType || 'audio/ogg';
  const promptText =
    'Transcribe this business operations voice note accurately. Preserve African business terms, product names, phone numbers, email addresses, payment channels (MTN MoMo, Airtel Money, M-Pesa, Cash), and amounts cleanly.';

  try {
    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            { inlineData: { mimeType: resolvedMime, data: cleanBase64 } },
            { text: promptText },
          ],
        },
      }),
    );
    const transcript = (response.text ?? '').trim();
    if (transcript) return transcript;
  } catch (err) {
    console.warn('Primary transcription model failed, trying gemini-4-hydrogen:', err);
  }

  const fallbackResponse = await withGeminiRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          { inlineData: { mimeType: resolvedMime, data: cleanBase64 } },
          { text: `${promptText} Return ONLY the exact spoken transcript text.` },
        ],
      },
    }),
  );

  return (fallbackResponse.text ?? '').trim();
}

export async function runKaguaAgentTurn(input: AgentTurnInput): Promise<AgentTurnResponse> {
  const ai = getAiClient();
  const hasImageAttachment = Boolean(input.imageBase64);
  let voiceTranscript: string | undefined;

  if (input.audioBase64) {
    voiceTranscript = await transcribeVoiceNote(
      input.audioBase64,
      input.audioMimeType || 'audio/webm',
    );
  }

  const combinedText = [input.text?.trim(), voiceTranscript ? `[Voice transcript]: ${voiceTranscript}` : '']
    .filter(Boolean)
    .join('\n');

  const agentName = input.businessContext.agentProfile?.name || 'KAGUA DESK AI Agent';
  const agentRole = input.businessContext.agentProfile?.role || 'Business Operations';
  const agentInstructions = input.businessContext.agentProfile?.instructions || '';
  const allowedCapabilities = input.businessContext.agentProfile?.allowedCapabilities;
  const isShopOnly = Boolean(
    input.businessContext.agentProfile?.shopCustomerOnly ||
      agentRole.toLowerCase().includes('online shop') ||
      agentName.toLowerCase().includes('shop orders'),
  );

  const visibleCatalogItems = isShopOnly
    ? input.businessContext.items.filter((it) => it.publishedToShop !== false)
    : input.businessContext.items;

  const catalogLines = visibleCatalogItems
    .map(
      (it) =>
        `- ${it.name} (SKU ${it.sku}${it.category ? `, cat: ${it.category}` : ''}, unit: ${it.unit}, sell: ${it.sellingPrice} ${it.currency}${isShopOnly ? '' : `, cost: ${it.costPrice} ${it.currency}`}, stock: ${it.stockQty}, photo: ${it.imageUrl ? 'yes' : 'no'}, shop: ${it.publishedToShop === false ? 'hidden' : 'live'}${it.description ? ` — ${it.description}` : ''})`,
    )
    .join('\n');

  const partyLines = isShopOnly
    ? '(Hidden for customer-facing shop bot)'
    : input.businessContext.parties
        .map((p) => `- ${p.name} (${p.type}${p.phone ? `, phone: ${p.phone}` : ''}, balance: ${p.balance})`)
        .join('\n');

  const historyLines = (input.conversationHistory ?? [])
    .slice(-6)
    .map((m) => `${m.role === 'user' ? input.senderName : 'AI Agent'}: ${m.text}`)
    .join('\n');

  const totals = isShopOnly ? undefined : input.businessContext.totals;
  const totalsText = totals
    ? `Live Business Totals (${input.businessContext.defaultCurrency}): Sales Today=${totals.salesToday}, Expenses Today=${totals.expensesToday}, Month Purchases=${totals.purchasesMonth}, Stock Value=${totals.stockValue}, Low-Stock Alerts=${totals.lowStockCount}`
    : '';

  const shopInfoText = input.businessContext.shopUrl
    ? `Online Shop URL: ${input.businessContext.shopUrl} | Accepted Payments: ${(input.businessContext.acceptedPayments ?? ['MTN MoMo', 'Airtel Money', 'Cash']).join(', ')}${input.businessContext.paymentInstructions ? ` | Payment Note: ${input.businessContext.paymentInstructions}` : ''}`
    : '';

  const visibleResources = (input.businessContext.resources ?? []).filter((r) =>
    isShopOnly ? r.shareWithCustomers !== false : true,
  );
  const resourceLines = visibleResources.length
    ? visibleResources
        .map(
          (r) =>
            `- [${r.kind}] ${r.title}${r.linkedItemName ? ` (Product: ${r.linkedItemName})` : ''}${r.paymentDetails ? ` · Pay Info: ${r.paymentDetails}` : ''}${r.url ? ` · Link: ${r.url}` : ''}${r.imageUrl ? ' · Has QR/Photo' : ''}`,
        )
        .join('\n')
    : '(No resources added yet)';

  const scopedTools = filterToolsForAgent(allowedCapabilities);
  const scopeRule =
    allowedCapabilities && allowedCapabilities.length > 0
      ? `Authorized Tasks ONLY: ${allowedCapabilities.join(', ')}. If the worker asks for anything outside these authorized tasks, politely decline and explain that your agent role only permits the authorized tasks above.`
      : '';

  const systemInstruction = `You are "${agentName}", a WhatsApp/Telegram AI Agent on KAGUA DESK serving "${input.businessContext.businessName}" in ${input.businessContext.city}, ${input.businessContext.country}.
Assigned Role: ${agentRole}
${agentInstructions ? `AI Agent Instructions: ${agentInstructions}` : ''}
${scopeRule}
Default currency: ${input.businessContext.defaultCurrency}. High-value review threshold: ${input.businessContext.highValueThreshold} ${input.businessContext.defaultCurrency}.
${shopInfoText}

Products & Shop Catalog:
${catalogLines}

Company Resources (Product Videos, Store Videos, Payment QRs, Payment Machines & Price Lists):
${resourceLines}

Known customers & suppliers:
${partyLines}

${totalsText}

Rules:
1. Extract structured actions using ONLY the provided function tools.
2. Always pick exact product names and selling prices from the Products & Shop Catalog above when quoting, invoicing, or logging sales. Whenever a customer or worker asks about available products, prices, stock, or wants to see product photos, call lookup_shop_products so the system pulls the matching store photos and product cards automatically. Whenever a customer or worker asks for product videos, store tour videos, payment QR codes, MoMo/till/payment machine instructions, or price sheets/brochures, call lookup_business_resources to pull them from Company Resources. If asked for the store link, include the Online Shop URL.
3. If a receipt photo or payment screenshot is sent, inspect it carefully and extract a draft entry (if permitted by your Authorized Tasks) for the business owner to review and accept.
4. If a product photo/screenshot is sent with instructions to add or update product info/price/stock/shop visibility, call upsert_item_from_input (if permitted) to extract the details for owner review. Agent-submitted images are NEVER auto-posted to the Online Shop before the owner reviews and accepts them.
5. If the user/worker asks to update a phone number, price, or stock number in the program, call update_record_field (if permitted).
6. If asked to generate an invoice or official payment receipt, call create_invoice_or_receipt (if permitted).
7. If asked to send a receipt to an email address, call send_receipt_email (if permitted).
8. If critical details are missing or ambiguous, call ask_clarification with ONE short, clear question. Never guess missing amounts or emails.
9. Set confidence accurately (0.0 to 1.0).`;

  const parts: Array<Record<string, unknown>> = [];

  if (input.imageBase64) {
    const cleanImg = input.imageBase64.includes(',')
      ? input.imageBase64.split(',')[1]
      : input.imageBase64;
    parts.push({
      inlineData: {
        mimeType: input.imageMimeType || 'image/jpeg',
        data: cleanImg,
      },
    });
  }

  const latestMessageLine = combinedText
    ? `Latest message:\n${combinedText}`
    : input.imageBase64
      ? 'Latest message: [Image/Document attached without caption — inspect the attached file carefully and extract all details]'
      : input.audioBase64
        ? 'Latest message: [Voice note attached]'
        : 'Latest message: [No readable text or media attached]';

  const promptBody = [
    `Channel: ${input.channel.toUpperCase()} · Agent: ${agentName}`,
    `Worker / Sender: ${input.senderName}${input.senderHandle ? ` (${input.senderHandle})` : ''}`,
    historyLines ? `Recent chat context:\n${historyLines}` : '',
    latestMessageLine,
  ]
    .filter(Boolean)
    .join('\n\n');

  parts.push({ text: promptBody });

  const response = await withGeminiRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        systemInstruction,
        tools: [{ functionDeclarations: scopedTools }],
      },
    }),
  );

  const functionCalls = response.functionCalls ?? [];
  const defaultCurrency = input.businessContext.defaultCurrency;
  const threshold = input.businessContext.highValueThreshold;
  const replyPrefix = `[${agentName} · KAGUA DESK]`;

  const clarifyCall = functionCalls.find((fc) => fc.name === 'ask_clarification');
  if (clarifyCall && functionCalls.length === 1) {
    const args = (clarifyCall.args ?? {}) as Record<string, unknown>;
    const question =
      typeof args.question === 'string' && args.question.trim()
        ? args.question.trim()
        : 'Could you confirm the exact amount, item, or contact details so I can update the system?';
    return {
      mode: 'clarification',
      reply: `${replyPrefix} ${question}`,
      transcript: voiceTranscript,
      confidence: 0.65,
      mutations: [],
    };
  }

  if (functionCalls.length === 0) {
    const fallbackText =
      (response.text ?? '').trim() ||
      'Could you share the exact item, amount, or update you want me to log?';
    const isQuestion = fallbackText.endsWith('?') && fallbackText.length < 180;
    return {
      mode: isQuestion ? 'clarification' : 'summary',
      reply: fallbackText.startsWith('[') ? fallbackText : `${replyPrefix} ${fallbackText}`,
      transcript: voiceTranscript,
      confidence: isQuestion ? 0.7 : 0.92,
      mutations: [],
    };
  }

  const mutations: AgentMutationPayload[] = [];
  const receiptLines: string[] = [];
  const productCards: AgentProductCard[] = [];
  const resourceLinks: AgentResourceCard[] = [];
  let minConfidence = 1.0;

  for (const fc of functionCalls) {
    const args = (fc.args ?? {}) as Record<string, unknown>;
    const conf = typeof args.confidence === 'number' ? Math.max(0, Math.min(1, args.confidence)) : 0.92;
    minConfidence = Math.min(minConfidence, conf);

    if (fc.name === 'lookup_shop_products') {
      const query = typeof args.query === 'string' ? args.query : undefined;
      const category = typeof args.category === 'string' ? args.category : undefined;
      const maxResults = typeof args.maxResults === 'number' ? args.maxResults : 3;
      const matched = matchCatalogProducts(input.businessContext.items, {
        query,
        category,
        shopOnly: isShopOnly,
        maxResults,
      });
      appendUniqueProductCards(productCards, matched);

      for (const card of matched) {
        receiptLines.push(
          `${card.name} — ${formatAmountText(card.sellingPrice, card.currency)} / ${card.unit} (${card.stockQty} in stock)`,
        );
      }
      if (matched.length === 0) {
        receiptLines.push('No matching items are currently published in the store catalog.');
      } else {
        const linkedVideos = matchCatalogResources(input.businessContext.resources, {
          itemNames: matched.map((m) => m.name),
          shopOnly: isShopOnly,
          maxResults: 2,
        });
        appendUniqueResourceCards(resourceLinks, linkedVideos);
      }
    } else if (fc.name === 'lookup_business_resources') {
      const query = typeof args.query === 'string' ? args.query : undefined;
      const kind = typeof args.kind === 'string' ? args.kind : undefined;
      const itemName = typeof args.itemName === 'string' ? args.itemName : undefined;
      const maxResults = typeof args.maxResults === 'number' ? args.maxResults : 3;
      const matchedRes = matchCatalogResources(input.businessContext.resources, {
        query,
        kind,
        itemNames: itemName ? [itemName] : undefined,
        shopOnly: isShopOnly,
        maxResults,
      });
      appendUniqueResourceCards(resourceLinks, matchedRes);

      for (const r of matchedRes) {
        const parts = [
          r.title,
          r.paymentDetails ? `Pay: ${r.paymentDetails}` : '',
          r.url ? `Link: ${r.url}` : '',
        ].filter(Boolean);
        receiptLines.push(parts.join(' — '));
      }
      if (matchedRes.length === 0) {
        receiptLines.push('No matching videos, payment links, or resources are saved yet.');
      }
    } else if (fc.name === 'summary_query') {
      const t = input.businessContext.totals;
      const metric = String(args.metric ?? 'overview');
      const summaryReply = t
        ? `${replyPrefix} Summary (${defaultCurrency}): Sales Today ${formatAmountText(t.salesToday, defaultCurrency)} · Expenses Today ${formatAmountText(t.expensesToday, defaultCurrency)} · Month Purchases ${formatAmountText(t.purchasesMonth, defaultCurrency)} · Stock Value ${formatAmountText(t.stockValue, defaultCurrency)} (${t.lowStockCount} low-stock alerts).`
        : `${replyPrefix} All business figures are live on your Overview dashboard.`;
      return {
        mode: 'summary',
        reply: summaryReply,
        transcript: voiceTranscript,
        extractedSummary: `Summary query: ${metric}`,
        confidence: 0.99,
        mutations: [],
      };
    }

    if (fc.name === 'record_sale') {
      const amount = Number(args.totalAmount ?? 0);
      const currency = normalizeCurrency(args.currency, defaultCurrency);
      const paymentMethod = normalizePaymentMethod(args.paymentMethod);
      const title = String(args.title || args.itemName || 'Counter Sale');
      if (typeof args.itemName === 'string' && args.itemName.trim()) {
        appendUniqueProductCards(
          productCards,
          matchCatalogProducts(input.businessContext.items, {
            query: args.itemName,
            shopOnly: isShopOnly,
            maxResults: 2,
          }),
        );
      }
      const reasons: string[] = [];
      if (hasImageAttachment) reasons.push('Image sent via agent — owner must review photo & details before posting');
      if (amount >= threshold) reasons.push(`High-value transaction (>= ${formatAmountText(threshold, defaultCurrency)})`);
      if (conf < 0.8) reasons.push(`Uncertain extraction (${Math.round(conf * 100)}% confidence)`);
      const reviewStatus = reasons.length > 0 ? 'pending_review' : 'approved';

      mutations.push({
        kind: 'sale',
        actionType: 'record_sale',
        title,
        itemName: typeof args.itemName === 'string' ? args.itemName : undefined,
        quantity: typeof args.quantity === 'number' ? args.quantity : undefined,
        unitPrice: typeof args.unitPrice === 'number' ? args.unitPrice : undefined,
        amount,
        currency,
        paymentMethod,
        partyName: typeof args.customerName === 'string' ? args.customerName : 'Walk-in Customer',
        category: 'Field / Chat Sale',
        confidence: conf,
        reviewStatus,
        reviewReason: reasons.join('; ') || undefined,
      });

      receiptLines.push(
        `Sale: ${title} · ${formatAmountText(amount, currency)} (${paymentMethod})${reviewStatus === 'pending_review' ? ' [Pending Owner Review]' : ' [Posted]'}`,
      );
    } else if (fc.name === 'record_expense') {
      const amount = Number(args.amount ?? 0);
      const currency = normalizeCurrency(args.currency, defaultCurrency);
      const paymentMethod = normalizePaymentMethod(args.paymentMethod);
      const title = String(args.title || 'Operating Expense');
      const category = String(args.category || 'Operations');
      const reasons: string[] = [];
      if (hasImageAttachment) reasons.push('Image sent via agent — owner must review photo & details before posting');
      if (amount >= threshold) reasons.push(`High-value expense (>= ${formatAmountText(threshold, defaultCurrency)})`);
      if (conf < 0.8) reasons.push(`Uncertain extraction (${Math.round(conf * 100)}% confidence)`);
      const reviewStatus = reasons.length > 0 ? 'pending_review' : 'approved';

      mutations.push({
        kind: 'expense',
        actionType: 'record_expense',
        title,
        category,
        amount,
        currency,
        paymentMethod,
        partyName: typeof args.vendorName === 'string' ? args.vendorName : undefined,
        confidence: conf,
        reviewStatus,
        reviewReason: reasons.join('; ') || undefined,
      });

      receiptLines.push(
        `Expense: ${title} · ${formatAmountText(amount, currency)} (${paymentMethod})${reviewStatus === 'pending_review' ? ' [Pending Owner Review]' : ' [Posted]'}`,
      );
    } else if (fc.name === 'record_purchase') {
      const amount = Number(args.totalAmount ?? 0);
      const currency = normalizeCurrency(args.currency, defaultCurrency);
      const paymentMethod = normalizePaymentMethod(args.paymentMethod);
      const title = String(args.title || 'Supplier Restock');
      const supplierName = String(args.supplierName || 'Supplier');
      const reasons: string[] = [];
      if (hasImageAttachment) reasons.push('Image sent via agent — owner must review photo & details before posting');
      if (amount >= threshold) reasons.push(`High-value purchase (>= ${formatAmountText(threshold, defaultCurrency)})`);
      if (conf < 0.8) reasons.push(`Uncertain extraction (${Math.round(conf * 100)}% confidence)`);
      const reviewStatus = reasons.length > 0 ? 'pending_review' : 'approved';

      mutations.push({
        kind: 'purchase',
        actionType: 'record_purchase',
        title,
        itemName: typeof args.itemName === 'string' ? args.itemName : undefined,
        quantity: typeof args.quantity === 'number' ? args.quantity : undefined,
        unitPrice: typeof args.unitCost === 'number' ? args.unitCost : undefined,
        amount,
        currency,
        paymentMethod,
        partyName: supplierName,
        category: 'Inventory Restock',
        confidence: conf,
        reviewStatus,
        reviewReason: reasons.join('; ') || undefined,
      });

      receiptLines.push(
        `Purchase: ${title} from ${supplierName} · ${formatAmountText(amount, currency)}${reviewStatus === 'pending_review' ? ' [Pending Owner Review]' : ' [Posted]'}`,
      );
    } else if (fc.name === 'adjust_stock') {
      const delta = Number(args.quantityDelta ?? 0);
      const itemName = String(args.itemName || 'Stock Item');
      const reason = String(args.reason || 'Stock adjustment');
      const reasons: string[] = [];
      if (hasImageAttachment) reasons.push('Image sent via agent — owner must review photo & details before posting');
      if (delta < 0) reasons.push('Stock reduction requires owner confirmation');
      if (conf < 0.8) reasons.push(`Uncertain extraction (${Math.round(conf * 100)}% confidence)`);
      const reviewStatus = reasons.length > 0 ? 'pending_review' : 'approved';

      mutations.push({
        kind: 'stock_adjustment',
        actionType: 'adjust_stock',
        title: `${itemName} (${delta >= 0 ? `+${delta}` : delta}) — ${reason}`,
        itemName,
        quantityDelta: delta,
        summary: reason,
        currency: defaultCurrency,
        confidence: conf,
        reviewStatus,
        reviewReason: reasons.join('; ') || undefined,
      });

      receiptLines.push(
        `Stock Adjustment: ${itemName} (${delta >= 0 ? `+${delta}` : delta}) · ${reason}${reviewStatus === 'pending_review' ? ' [Pending Owner Review]' : ' [Applied]'}`,
      );
    } else if (fc.name === 'upsert_item_from_input') {
      const itemName = String(args.itemName || 'Catalog Product');
      const currency = normalizeCurrency(args.currency, defaultCurrency);
      const sellingPrice = typeof args.sellingPrice === 'number' ? args.sellingPrice : undefined;
      const costPrice = typeof args.costPrice === 'number' ? args.costPrice : undefined;
      const stockQty = typeof args.stockQty === 'number' ? args.stockQty : undefined;
      const itemDescription = typeof args.description === 'string' ? args.description : undefined;
      const publishedToShop = typeof args.publishedToShop === 'boolean' ? args.publishedToShop : true;
      const reasons: string[] = [];
      if (hasImageAttachment) reasons.push('Image sent via agent — review extracted details before posting to Shop');
      if (conf < 0.8) reasons.push('Low confidence product extraction');
      const reviewStatus = reasons.length > 0 ? 'pending_review' : 'approved';

      mutations.push({
        kind: 'item_upsert',
        actionType: 'upsert_item',
        title: `Products & Shop update: ${itemName}`,
        itemName,
        itemSku: typeof args.sku === 'string' ? args.sku : undefined,
        itemCategory: typeof args.category === 'string' ? args.category : undefined,
        itemUnit: typeof args.unit === 'string' ? args.unit : undefined,
        itemDescription,
        publishedToShop,
        sellingPrice,
        costPrice,
        stockQty,
        currency,
        confidence: conf,
        reviewStatus,
        reviewReason: reasons.join('; ') || undefined,
      });

      const details = [
        sellingPrice !== undefined ? `Price ${formatAmountText(sellingPrice, currency)}` : '',
        stockQty !== undefined ? `Stock ${stockQty}` : '',
        publishedToShop ? 'Shop Listing Draft' : 'Hidden',
      ]
        .filter(Boolean)
        .join(' · ');
      receiptLines.push(
        `${reviewStatus === 'pending_review' ? 'Products & Shop Draft' : 'Products & Shop Updated'}: ${itemName}${details ? ` (${details})` : ''}${reviewStatus === 'pending_review' ? ' [Pending Owner Review]' : ''}`,
      );
    } else if (fc.name === 'update_record_field') {
      const targetType = String(args.targetType) === 'item' ? 'item' : 'party';
      const targetName = String(args.targetName || 'Record');
      const fieldName = String(args.fieldName || 'phone');
      const newValue = String(args.newValue || '');
      const reasons: string[] = [];
      if (hasImageAttachment) reasons.push('Image sent via agent — owner must review photo & details before posting');
      if (conf < 0.8) reasons.push('Uncertain field update');
      const reviewStatus = reasons.length > 0 ? 'pending_review' : 'approved';

      mutations.push({
        kind: 'field_update',
        actionType: 'update_field',
        title: `Update ${targetName} (${fieldName} -> ${newValue})`,
        targetType,
        targetName,
        fieldName,
        newValue,
        currency: defaultCurrency,
        confidence: conf,
        reviewStatus,
        reviewReason: reasons.join('; ') || undefined,
      });

      receiptLines.push(
        `Update ${targetName}: ${fieldName} -> ${newValue}${reviewStatus === 'pending_review' ? ' [Pending Owner Review]' : ''}`,
      );
    } else if (fc.name === 'send_receipt_email') {
      const toEmail = String(args.toEmail || '');
      const customerName = String(args.customerName || 'Valued Customer');
      const summary = String(args.summary || 'Purchase Receipt');
      const amount = Number(args.amount ?? 0);
      const currency = normalizeCurrency(args.currency, defaultCurrency);
      const subject = `${input.businessContext.businessName} — Receipt (${formatAmountText(amount, currency)})`;
      const bodyText = `Dear ${customerName},\n\nThank you for doing business with ${input.businessContext.businessName}.\n\nDetails: ${summary}\nTotal: ${formatAmountText(amount, currency)}\nHandled by: ${agentName} via KAGUA DESK.`;
      const reasons: string[] = [];
      if (hasImageAttachment) reasons.push('Image sent via agent — owner must review photo & details before sending');
      const reviewStatus = reasons.length > 0 ? 'pending_review' : 'approved';

      mutations.push({
        kind: 'receipt_email',
        actionType: 'send_receipt_email',
        title: `Email receipt to ${toEmail}`,
        toEmail,
        partyName: customerName,
        summary,
        amount,
        currency,
        emailSubject: subject,
        emailBody: bodyText,
        confidence: conf,
        reviewStatus,
        reviewReason: reasons.join('; ') || undefined,
      });

      receiptLines.push(
        `Email Receipt for ${toEmail} (${formatAmountText(amount, currency)})${reviewStatus === 'pending_review' ? ' [Pending Owner Review]' : ' [Dispatched]'}`,
      );
    } else if (fc.name === 'create_quotation') {
      const totalAmount = Number(args.totalAmount ?? 0);
      const currency = normalizeCurrency(args.currency, defaultCurrency);
      const customerName = String(args.customerName || 'Customer');
      const summary = String(args.summary || 'Quotation');
      const validDays = typeof args.validDays === 'number' && args.validDays > 0 ? args.validDays : 14;
      appendUniqueProductCards(
        productCards,
        matchCatalogProducts(input.businessContext.items, {
          query: summary,
          shopOnly: isShopOnly,
          maxResults: 3,
        }),
      );
      const reasons: string[] = [];
      if (hasImageAttachment) reasons.push('Image sent via agent — owner must review photo & details before posting');
      if (conf < 0.8) reasons.push('Low extraction confidence');
      const reviewStatus = reasons.length > 0 ? 'pending_review' : 'approved';

      mutations.push({
        kind: 'quotation',
        actionType: 'create_quotation',
        title: `Quote for ${customerName}`,
        partyName: customerName,
        summary,
        amount: totalAmount,
        currency,
        validDays,
        confidence: conf,
        reviewStatus,
        reviewReason: reasons.join('; ') || undefined,
      });

      receiptLines.push(
        `Quotation for ${customerName}: ${formatAmountText(totalAmount, currency)} (valid ${validDays}d)${reviewStatus === 'pending_review' ? ' [Pending Owner Review]' : ' [Saved]'}`,
      );
    } else if (fc.name === 'upsert_party') {
      const partyType = String(args.type).toLowerCase() === 'supplier' ? 'supplier' : 'customer';
      const name = String(args.name || 'Contact');
      const currency = normalizeCurrency(args.currency, defaultCurrency);
      const balanceDelta = typeof args.balanceDelta === 'number' ? args.balanceDelta : 0;
      const reasons: string[] = [];
      if (hasImageAttachment) reasons.push('Image sent via agent — owner must review photo & details before posting');
      if (conf < 0.8) reasons.push('Uncertain contact extraction');
      const reviewStatus = reasons.length > 0 ? 'pending_review' : 'approved';

      mutations.push({
        kind: 'party',
        actionType: 'upsert_party',
        title: `${partyType === 'supplier' ? 'Supplier' : 'Customer'}: ${name}`,
        partyName: name,
        partyType,
        partyPhone: typeof args.phone === 'string' ? args.phone : undefined,
        partyNotes: typeof args.notes === 'string' ? args.notes : undefined,
        balanceDelta,
        currency,
        confidence: conf,
        reviewStatus,
        reviewReason: reasons.join('; ') || undefined,
      });

      receiptLines.push(
        `${reviewStatus === 'pending_review' ? 'Draft ' : 'Saved '}${partyType}: ${name}${reviewStatus === 'pending_review' ? ' [Pending Owner Review]' : ''}`,
      );
    } else if (fc.name === 'create_invoice_or_receipt') {
      const docType = String(args.docType).toLowerCase() === 'receipt' ? 'receipt' : 'invoice';
      const customerName = String(args.customerName || 'Walk-in Customer');
      const summary = String(args.summary || 'Hardware Supplies');
      const totalAmount = Math.max(0, Number(args.totalAmount ?? 0));
      const currency = normalizeCurrency(args.currency, defaultCurrency);
      const paymentMethod = normalizePaymentMethod(args.paymentMethod);
      const taxRate = typeof args.taxRate === 'number' && args.taxRate >= 0 ? args.taxRate : 0;
      const dueDays = typeof args.dueDays === 'number' && args.dueDays > 0 ? args.dueDays : 14;
      const qty = typeof args.quantity === 'number' && args.quantity > 0 ? args.quantity : 1;
      const subtotalApprox = taxRate > 0 ? Math.round(totalAmount / (1 + taxRate / 100)) : totalAmount;
      const unitPrice =
        typeof args.unitPrice === 'number' && args.unitPrice > 0
          ? args.unitPrice
          : Math.round(subtotalApprox / qty);
      const itemLabel = String(args.itemName || summary);

      appendUniqueProductCards(
        productCards,
        matchCatalogProducts(input.businessContext.items, {
          query: typeof args.itemName === 'string' ? args.itemName : summary,
          shopOnly: isShopOnly,
          maxResults: 2,
        }),
      );

      const lineItems = [
        {
          id: `li_${Date.now()}`,
          description: itemLabel,
          quantity: qty,
          unitPrice,
          total: subtotalApprox,
        },
      ];

      const reasons: string[] = [];
      if (hasImageAttachment) reasons.push('Image sent via agent — owner must review photo & details before posting');
      if (conf < 0.8 || (docType === 'receipt' && totalAmount >= threshold)) {
        reasons.push(`High-value or low-confidence ${docType}`);
      }
      const reviewStatus = reasons.length > 0 ? 'pending_review' : 'approved';

      mutations.push({
        kind: 'document',
        actionType: 'create_invoice',
        title: `${docType === 'invoice' ? 'Invoice' : 'Receipt'} for ${customerName}`,
        docType,
        partyName: customerName,
        partyPhone: typeof args.customerPhone === 'string' ? args.customerPhone : undefined,
        toEmail: typeof args.customerEmail === 'string' ? args.customerEmail : undefined,
        summary,
        amount: totalAmount,
        taxRate,
        dueDays,
        paymentMethod,
        currency,
        lineItems,
        partyNotes: typeof args.notes === 'string' ? args.notes : undefined,
        confidence: conf,
        reviewStatus,
        reviewReason: reasons.join('; ') || undefined,
      });

      receiptLines.push(
        `${docType === 'invoice' ? 'Invoice' : 'Official Receipt'} prepared for ${customerName}: ${formatAmountText(totalAmount, currency)}${reviewStatus === 'pending_review' ? ' [Pending Owner Review]' : ' [Saved]'}`,
      );
    }
  }

  if (productCards.length > 0) {
    const linked = matchCatalogResources(input.businessContext.resources, {
      itemNames: productCards.map((p) => p.name),
      shopOnly: isShopOnly,
      maxResults: 2,
    });
    appendUniqueResourceCards(resourceLinks, linked);
  }

  const onlyLookup =
    mutations.length === 0 &&
    functionCalls.every(
      (fc) => fc.name === 'lookup_shop_products' || fc.name === 'lookup_business_resources',
    );
  const extractedSummary = receiptLines.join(' | ');
  const shopFooter =
    onlyLookup && input.businessContext.shopUrl
      ? `\nShop Online: ${input.businessContext.shopUrl}`
      : '';
  const reply =
    receiptLines.length > 0
      ? `${replyPrefix}\n${receiptLines.map((l) => `• ${l}`).join('\n')}${shopFooter}`
      : `${replyPrefix} Logged your update.`;

  return {
    mode: onlyLookup ? 'summary' : 'action',
    reply,
    transcript: voiceTranscript,
    extractedSummary,
    confidence: minConfidence,
    mutations,
    productCards: productCards.length > 0 ? productCards : undefined,
    resourceLinks: resourceLinks.length > 0 ? resourceLinks : undefined,
  };
}
