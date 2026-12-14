import type {
  AgentCapabilityId,
  AgentConfig,
  BusinessBillingState,
  PlanDefinition,
  PlanTierId,
  TelegramBotRoleKey,
} from '../types/kagua.ts';

export const PLANS: Record<PlanTierId, PlanDefinition> = {
  free: {
    id: 'free',
    name: 'Free Trial',
    tagline: 'Try KAGUA DESK with strict starter chat limits',
    priceMonthlyUsd: 0,
    whatsappChatsLimit: 3,
    telegramChatsLimit: 5,
    maxAgents: 2,
    maxWorkers: 2,
    dedicatedNumberIncluded: false,
    highlights: [
      '3 WhatsApp agent chats included',
      '5 Telegram agent chats included',
      'Up to 2 AI agents & 2 connected workers',
      'Live receipt OCR & Online Shop storefront',
    ],
  },
  starter: {
    id: 'starter',
    name: 'Starter Shop',
    tagline: 'For growing counters & small retail teams',
    priceMonthlyUsd: 9,
    whatsappChatsLimit: 100,
    telegramChatsLimit: 250,
    maxAgents: 4,
    maxWorkers: 6,
    dedicatedNumberIncluded: false,
    highlights: [
      '100 WhatsApp agent chats / month',
      '250 Telegram agent chats / month',
      'Up to 4 role-scoped AI agents & 6 workers',
      'Central KAGUA QR pairing + email receipts',
    ],
  },
  growth: {
    id: 'growth',
    name: 'Business Growth',
    tagline: 'Multi-worker routing for busy hardware & wholesale shops',
    priceMonthlyUsd: 25,
    whatsappChatsLimit: 600,
    telegramChatsLimit: 1500,
    maxAgents: 12,
    maxWorkers: 25,
    dedicatedNumberIncluded: false,
    highlights: [
      '600 WhatsApp agent chats / month',
      '1,500 Telegram agent chats / month',
      'Up to 12 AI agents & 25 connected workers',
      'Owner high-value review & full audit trail',
    ],
  },
  scale: {
    id: 'scale',
    name: 'Business Scale',
    tagline: 'High-volume daily counter & warehouse operations',
    priceMonthlyUsd: 59,
    whatsappChatsLimit: 2000,
    telegramChatsLimit: 2000,
    maxAgents: 25,
    maxWorkers: 50,
    dedicatedNumberIncluded: false,
    highlights: [
      '2,000 WhatsApp agent chats / month',
      '2,000 Telegram agent chats / month',
      'Up to 25 AI agents & 50 connected workers',
      'Multi-branch team routing & audit logs',
    ],
  },
  unlimited: {
    id: 'unlimited',
    name: 'Business Pro',
    tagline: 'Highest tier for well-grown African businesses — truly unlimited',
    priceMonthlyUsd: 99,
    whatsappChatsLimit: null,
    telegramChatsLimit: null,
    maxAgents: null,
    maxWorkers: null,
    dedicatedNumberIncluded: true,
    highlights: [
      'Unlimited WhatsApp & Telegram agent chats',
      'Unlimited AI agents & unlimited staff workers',
      'Dedicated business WhatsApp line option',
      'Priority Gemini voice & receipt processing',
    ],
  },
};

export const PLAN_ORDER: PlanTierId[] = ['free', 'starter', 'growth', 'scale', 'unlimited'];

export interface CapabilityMeta {
  id: AgentCapabilityId;
  label: string;
  shortHelp: string;
}

export const AGENT_CAPABILITIES: CapabilityMeta[] = [
  {
    id: 'record_sale',
    label: 'Log counter sales & MoMo receipts',
    shortHelp: 'Record sales from text, voice, or payment screenshots',
  },
  {
    id: 'send_receipt_email',
    label: 'Send email receipts',
    shortHelp: 'Email formatted receipts to customers when asked',
  },
  {
    id: 'create_invoice',
    label: 'Issue invoices & PDF receipts',
    shortHelp: 'Generate numbered invoices and receipts',
  },
  {
    id: 'create_quotation',
    label: 'Create price quotes',
    shortHelp: 'Prepare customer quotations from catalog prices',
  },
  {
    id: 'record_expense',
    label: 'Log boda, transport & shop expenses',
    shortHelp: 'Record operating costs and field rider expenses',
  },
  {
    id: 'record_purchase',
    label: 'Log supplier restocks & invoices',
    shortHelp: 'Record inventory purchases from suppliers',
  },
  {
    id: 'adjust_stock',
    label: 'Adjust damaged / counted stock',
    shortHelp: 'Update stock quantities with owner review for losses',
  },
  {
    id: 'upsert_item',
    label: 'Add or update shop products & prices',
    shortHelp: 'Read product photos and update Online Shop catalog',
  },
  {
    id: 'upsert_party',
    label: 'Update customer & supplier phone numbers',
    shortHelp: 'Save contacts and credit balances',
  },
  {
    id: 'summary_query',
    label: 'Read business sales & profit summaries',
    shortHelp: 'Ask for daily or monthly revenue and stock totals',
  },
];

export interface AgentPresetTemplate {
  id: string;
  label: string;
  role: string;
  defaultChannel: 'whatsapp' | 'telegram';
  instructions: string;
  capabilities: AgentCapabilityId[];
}

export interface TelegramBotRoleMeta {
  key: TelegramBotRoleKey;
  displayName: string;
  defaultUsername: string;
  audience: string;
  whenToUse: string;
  capabilities: AgentCapabilityId[];
}

export const TELEGRAM_BOT_ROLE_META: Record<TelegramBotRoleKey, TelegramBotRoleMeta> = {
  shop: {
    key: 'shop',
    displayName: 'Kagua Shop Orders',
    defaultUsername: '@KaguaShopOrdersBot',
    audience: 'Customers (Online Shop)',
    whenToUse: 'Check shop prices, stock & MoMo payment details, and place orders',
    capabilities: ['create_quotation', 'record_sale'],
  },
  sales: {
    key: 'sales',
    displayName: 'Kagua Sales & Receipts',
    defaultUsername: '@KaguaSalesReceiptsBot',
    audience: 'Counter Cashiers & Sales Staff',
    whenToUse: 'Record sales, create customer quotes & invoices, and email receipts',
    capabilities: ['record_sale', 'send_receipt_email', 'create_invoice', 'create_quotation', 'upsert_party'],
  },
  stock: {
    key: 'stock',
    displayName: 'Kagua Stock & Purchases',
    defaultUsername: '@KaguaStockPurchasesBot',
    audience: 'Storekeepers & Yard Staff',
    whenToUse: 'Log supplier restocks, stock counts/damage & add products from photos',
    capabilities: ['record_purchase', 'adjust_stock', 'upsert_item'],
  },
  dispatch: {
    key: 'dispatch',
    displayName: 'Kagua Delivery & Expenses',
    defaultUsername: '@KaguaDeliveryExpensesBot',
    audience: 'Boda Riders & Field Staff',
    whenToUse: 'Log transport/delivery expenses, COD sales & update phone numbers',
    capabilities: ['record_expense', 'upsert_party', 'record_sale'],
  },
  owner: {
    key: 'owner',
    displayName: 'Kagua Business Owner',
    defaultUsername: '@Kaguadeskbot',
    audience: 'Business Owner Only',
    whenToUse: 'Daily sales, profit & low-stock summaries, approvals & full control',
    capabilities: AGENT_CAPABILITIES.map((c) => c.id),
  },
};

export const TELEGRAM_BOT_ORDER: TelegramBotRoleKey[] = [
  'shop',
  'sales',
  'stock',
  'dispatch',
  'owner',
];

export const AGENT_PRESETS: AgentPresetTemplate[] = [
  {
    id: 'counter_cashier',
    label: 'Counter Sales & Email Receipts',
    role: 'Counter Sales, Quotes, Invoices & Email Receipts',
    defaultChannel: 'telegram',
    instructions:
      'Handle counter sales, customer orders, invoices, quotes, customer phone contacts, and sending email receipts. Do not edit supplier cost prices or disclose full business profit totals.',
    capabilities: ['record_sale', 'send_receipt_email', 'create_invoice', 'create_quotation', 'upsert_party'],
  },
  {
    id: 'stock_keeper',
    label: 'Warehouse & Stock Keeper',
    role: 'Stock Counts, Supplier Restocks & Catalog Photos',
    defaultChannel: 'telegram',
    instructions:
      'Only handle supplier deliveries, stock counts, damaged goods write-offs, and product catalog photo updates. Do not send customer receipts or view financial profit summaries.',
    capabilities: ['record_purchase', 'adjust_stock', 'upsert_item'],
  },
  {
    id: 'field_dispatch',
    label: 'Field Rider & Expenses',
    role: 'Boda Delivery Expenses & Customer Phone Updates',
    defaultChannel: 'telegram',
    instructions:
      'Only log boda/transport expenses, field deliveries, and customer phone number updates.',
    capabilities: ['record_expense', 'upsert_party', 'record_sale'],
  },
  {
    id: 'shop_assistant',
    label: 'Online Shop & Customer Orders',
    role: 'Customer Product Questions & Online Shop Orders',
    defaultChannel: 'telegram',
    instructions:
      'Help customers browse published shop items, check live selling prices and availability, share MTN MoMo / Airtel Money / Bank payment details, and take orders. Never reveal cost prices, expenses, or profit totals.',
    capabilities: ['create_quotation', 'record_sale'],
  },
  {
    id: 'owner_assistant',
    label: 'Owner & Full Operations',
    role: 'Full Business Operations & Executive Summary',
    defaultChannel: 'telegram',
    instructions:
      'Full access across sales, expenses, stock updates, receipts, contacts, and live financial summaries.',
    capabilities: AGENT_CAPABILITIES.map((c) => c.id),
  },
];

export function defaultCapabilitiesForAgent(agent: Pick<AgentConfig, 'name' | 'role' | 'allowedCapabilities'>): AgentCapabilityId[] {
  if (agent.allowedCapabilities && agent.allowedCapabilities.length > 0) {
    return agent.allowedCapabilities;
  }
  const text = `${agent.name} ${agent.role}`.toLowerCase();
  if (text.includes('shop assistant') || text.includes('storefront') || text.includes('customer order')) {
    return ['create_quotation', 'record_sale'];
  }
  if (text.includes('dispatch') || text.includes('rider') || text.includes('boda')) {
    return ['record_expense', 'upsert_party', 'record_sale'];
  }
  if (text.includes('stock') || text.includes('yard') || text.includes('warehouse')) {
    return ['record_purchase', 'adjust_stock', 'upsert_item'];
  }
  if (text.includes('counter') || text.includes('cashier') || text.includes('receipt') || text.includes('order')) {
    return ['record_sale', 'send_receipt_email', 'create_invoice', 'create_quotation', 'upsert_party'];
  }
  return AGENT_CAPABILITIES.map((c) => c.id);
}

export function resolveBotRoleForAgent(
  agent: Pick<AgentConfig, 'name' | 'role' | 'allowedCapabilities' | 'botRole'>,
): TelegramBotRoleKey {
  if (agent.botRole) return agent.botRole;
  const text = `${agent.name} ${agent.role}`.toLowerCase();
  if (text.includes('shop order') || text.includes('storefront') || text.includes('shop assistant')) {
    return 'shop';
  }
  if (text.includes('dispatch') || text.includes('rider') || text.includes('boda') || text.includes('delivery')) {
    return 'dispatch';
  }
  if (text.includes('stock') || text.includes('yard') || text.includes('warehouse') || text.includes('purchase')) {
    return 'stock';
  }
  if (text.includes('counter') || text.includes('cashier') || text.includes('sales') || text.includes('receipt') || text.includes('invoice')) {
    return 'sales';
  }
  if (agent.allowedCapabilities && agent.allowedCapabilities.includes('summary_query')) {
    return 'owner';
  }
  return 'owner';
}

export function makePairingCode(businessName: string, agentName: string, idSuffix: string): string {
  const bizTag = businessName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || 'SHOP';
  const agTag = agentName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || 'AGT';
  const num = idSuffix.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase() || '1001';
  return `LINK-${bizTag}-${agTag}-${num}`;
}

export function makeShopPairingCode(businessName: string, businessId: string): string {
  const bizTag = businessName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || 'SHOP';
  const num = businessId.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase() || '0001';
  return `SHOP-${bizTag}-${num}`;
}

export function makeRoleBotPairingCode(
  businessName: string,
  businessId: string,
  botKey: TelegramBotRoleKey,
): string {
  if (botKey === 'shop') return makeShopPairingCode(businessName, businessId);
  const bizTag = businessName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || 'SHOP';
  const num = businessId.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase() || '0001';
  return `LINK-${bizTag}-${botKey.toUpperCase()}-${num}`;
}

export function buildWhatsAppConnectLink(centralWhatsAppNumber: string, pairingCode: string): string {
  const digits = centralWhatsAppNumber.replace(/[^0-9]/g, '');
  const message = encodeURIComponent(pairingCode);
  return digits ? `https://wa.me/${digits}?text=${message}` : `https://wa.me/?text=${message}`;
}

export function buildTelegramConnectLink(centralTelegramBot: string, pairingCode: string): string {
  const handle = centralTelegramBot.replace(/^@/, '').trim() || 'Kaguadeskbot';
  return `https://t.me/${handle}?start=${encodeURIComponent(pairingCode)}`;
}

const BILLING_STORAGE_PREFIX = 'kagua_billing_v1_';
const AGENT_META_STORAGE_PREFIX = 'kagua_agent_meta_v1_';

export function getBusinessBillingState(businessId: string): BusinessBillingState {
  const fallback: BusinessBillingState = {
    planTier: 'free',
    whatsappChatsUsed: 0,
    telegramChatsUsed: 0,
    billingPeriodStartIso: new Date().toISOString(),
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(`${BILLING_STORAGE_PREFIX}${businessId}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<BusinessBillingState>;
    const tier: PlanTierId =
      parsed.planTier && parsed.planTier in PLANS ? parsed.planTier : 'free';
    return {
      planTier: tier,
      whatsappChatsUsed: Number(parsed.whatsappChatsUsed ?? 0),
      telegramChatsUsed: Number(parsed.telegramChatsUsed ?? 0),
      billingPeriodStartIso: parsed.billingPeriodStartIso || fallback.billingPeriodStartIso,
    };
  } catch {
    return fallback;
  }
}

export function saveBusinessBillingState(
  businessId: string,
  state: BusinessBillingState,
): BusinessBillingState {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(`${BILLING_STORAGE_PREFIX}${businessId}`, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }
  return state;
}

export function canUseChannelChat(
  billing: BusinessBillingState,
  channel: 'whatsapp' | 'telegram',
): { allowed: boolean; used: number; limit: number | null; remaining: number | null } {
  const plan = PLANS[billing.planTier] ?? PLANS.free;
  const limit = channel === 'whatsapp' ? plan.whatsappChatsLimit : plan.telegramChatsLimit;
  const used = channel === 'whatsapp' ? billing.whatsappChatsUsed : billing.telegramChatsUsed;
  if (limit === null) {
    return { allowed: true, used, limit: null, remaining: null };
  }
  return {
    allowed: used < limit,
    used,
    limit,
    remaining: Math.max(0, limit - used),
  };
}

export interface StoredAgentMeta {
  allowedCapabilities?: AgentCapabilityId[];
  pairingCode?: string;
}

export function getAgentMetaMap(businessId: string): Record<string, StoredAgentMeta> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(`${AGENT_META_STORAGE_PREFIX}${businessId}`);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, StoredAgentMeta>;
  } catch {
    return {};
  }
}

export function saveAgentMeta(
  businessId: string,
  agentId: string,
  meta: StoredAgentMeta,
): void {
  if (typeof window === 'undefined') return;
  try {
    const map = getAgentMetaMap(businessId);
    map[agentId] = meta;
    window.localStorage.setItem(`${AGENT_META_STORAGE_PREFIX}${businessId}`, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}
