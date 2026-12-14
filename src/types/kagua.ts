export type CurrencyCode = 'UGX' | 'KES' | 'TZS' | 'NGN' | 'GHS' | 'ZAR' | 'USD';

export type ChannelType = 'whatsapp' | 'telegram' | 'manual';

export type PaymentMethod =
  | 'MTN MoMo'
  | 'Airtel Money'
  | 'Cash'
  | 'Bank Transfer'
  | 'Credit';

export type ReviewStatus = 'approved' | 'pending_review' | 'rejected';

export type TransactionStatus = 'posted' | 'pending_review' | 'rejected';

export type ActionType =
  | 'record_sale'
  | 'record_expense'
  | 'record_purchase'
  | 'adjust_stock'
  | 'create_quotation'
  | 'create_invoice'
  | 'upsert_party'
  | 'upsert_item'
  | 'update_field'
  | 'send_receipt_email'
  | 'summary_query';

export type TimePeriod = 'today' | '7d' | '30d';

export interface CurrencyMeta {
  code: CurrencyCode;
  name: string;
  country: string;
  decimals: number;
  locale: string;
}

export const CURRENCY_OPTIONS: CurrencyMeta[] = [
  { code: 'UGX', name: 'Ugandan Shilling', country: 'Uganda', decimals: 0, locale: 'en-UG' },
  { code: 'KES', name: 'Kenyan Shilling', country: 'Kenya', decimals: 0, locale: 'en-KE' },
  { code: 'TZS', name: 'Tanzanian Shilling', country: 'Tanzania', decimals: 0, locale: 'en-TZ' },
  { code: 'NGN', name: 'Nigerian Naira', country: 'Nigeria', decimals: 0, locale: 'en-NG' },
  { code: 'GHS', name: 'Ghanaian Cedi', country: 'Ghana', decimals: 2, locale: 'en-GH' },
  { code: 'ZAR', name: 'South African Rand', country: 'South Africa', decimals: 2, locale: 'en-ZA' },
  { code: 'USD', name: 'US Dollar', country: 'International', decimals: 2, locale: 'en-US' },
];

export interface BusinessProfile {
  id: string;
  ownerId: string;
  name: string;
  industry?: string;
  country: string;
  city: string;
  defaultCurrency: CurrencyCode;
  highValueThreshold: number;
  whatsappHandle?: string;
  telegramHandle?: string;
  shopSlug?: string;
  shopHeadline?: string;
  shopDescription?: string;
  shopBannerUrl?: string;
  logoUrl?: string;
  shopPublished?: boolean;
  acceptedPayments?: string[];
  paymentInstructions?: string;
  momoPayInfo?: string;
  airtelPayInfo?: string;
  bankTransferInfo?: string;
  deliveryInfo?: string;
  categoryOrder?: string[];
  seeded: boolean;
}

export type PlanTierId = 'free' | 'starter' | 'growth' | 'scale' | 'unlimited';

export type AgentCapabilityId =
  | 'record_sale'
  | 'send_receipt_email'
  | 'create_invoice'
  | 'create_quotation'
  | 'record_expense'
  | 'record_purchase'
  | 'adjust_stock'
  | 'upsert_item'
  | 'upsert_party'
  | 'summary_query';

export interface PlanDefinition {
  id: PlanTierId;
  name: string;
  tagline: string;
  priceMonthlyUsd: number;
  whatsappChatsLimit: number | null; // null = unlimited
  telegramChatsLimit: number | null; // null = unlimited
  maxAgents: number | null;
  maxWorkers: number | null;
  dedicatedNumberIncluded: boolean;
  highlights: string[];
}

export interface BusinessBillingState {
  planTier: PlanTierId;
  whatsappChatsUsed: number;
  telegramChatsUsed: number;
  billingPeriodStartIso: string;
}

export type TelegramBotRoleKey = 'shop' | 'sales' | 'stock' | 'dispatch' | 'owner';

export interface TelegramBotChannelInfo {
  key: TelegramBotRoleKey;
  displayName: string;
  username: string;
  audience: string;
  whenToUse: string;
  liveConfigured: boolean;
  pollingActive: boolean;
  error?: string | null;
}

export interface AgentConfig {
  id: string;
  ownerId: string;
  name: string;
  role: string;
  channel: 'whatsapp' | 'telegram';
  channelHandle: string;
  instructions: string;
  status: 'active' | 'paused';
  allowedCapabilities?: AgentCapabilityId[];
  pairingCode?: string;
  botRole?: TelegramBotRoleKey;
}

export interface WorkerContact {
  id: string;
  ownerId: string;
  name: string;
  role: string;
  phone: string;
  channel: 'whatsapp' | 'telegram';
  channelHandle: string;
  assignedAgentId: string;
  status: 'active' | 'inactive';
  photoUrl?: string;
  pairingCode?: string;
  pairedAtIso?: string;
}

export interface ReceiptEmailLog {
  id: string;
  ownerId: string;
  toEmail: string;
  subject: string;
  bodyText: string;
  amount: number;
  currency: CurrencyCode;
  agentName: string;
  status: 'sent' | 'queued';
  sentAtIso: string;
}

export type ResourceKind =
  | 'product_video'
  | 'store_video'
  | 'payment_qr'
  | 'payment_link'
  | 'document_link';

export interface BusinessResource {
  id: string;
  ownerId: string;
  kind: ResourceKind;
  title: string;
  description?: string;
  url?: string;
  imageUrl?: string;
  paymentDetails?: string;
  linkedItemId?: string;
  linkedItemName?: string;
  shareWithCustomers: boolean;
  createdAtIso: string;
}

export interface AgentResourceCard {
  id: string;
  kind: ResourceKind;
  title: string;
  description?: string;
  url?: string;
  imageUrl?: string;
  paymentDetails?: string;
  linkedItemName?: string;
}

export interface Item {
  id: string;
  ownerId: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  costPrice: number;
  sellingPrice: number;
  stockQty: number;
  reorderLevel: number;
  currency: CurrencyCode;
  description?: string;
  imageUrl?: string;
  publishedToShop?: boolean;
  featuredInShop?: boolean;
}

export interface ShopOrderLineItem {
  itemId: string;
  sku: string;
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface ShopOrder {
  id: string;
  ownerId: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  deliveryNote?: string;
  items: ShopOrderLineItem[];
  totalAmount: number;
  currency: CurrencyCode;
  preferredPayment: PaymentMethod;
  status: 'new' | 'confirmed' | 'fulfilled' | 'cancelled';
  channel: ChannelType;
  createdAtIso: string;
}

export interface Party {
  id: string;
  ownerId: string;
  type: 'customer' | 'supplier';
  name: string;
  phone?: string;
  channelHandle?: string;
  balance: number;
  currency: CurrencyCode;
  notes?: string;
}

export interface LedgerTransaction {
  id: string;
  ownerId: string;
  kind: 'sale' | 'purchase' | 'expense';
  title: string;
  category?: string;
  partyName?: string;
  itemId?: string;
  itemName?: string;
  quantity?: number;
  unitPrice?: number;
  amount: number;
  currency: CurrencyCode;
  paymentMethod: PaymentMethod;
  status: TransactionStatus;
  channel: ChannelType;
  agentName?: string;
  workerName?: string;
  proofId?: string;
  occurredAt: string;
}

export interface Quotation {
  id: string;
  ownerId: string;
  quoteNumber: string;
  customerName: string;
  summary: string;
  totalAmount: number;
  currency: CurrencyCode;
  status: 'draft' | 'sent' | 'accepted' | 'expired';
  validUntil: string;
  channel: ChannelType;
  proofId?: string;
}

export interface DocumentLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export type DocumentStatus = 'paid' | 'partial' | 'unpaid' | 'overdue';

export interface BusinessDocument {
  id: string;
  ownerId: string;
  docType: 'invoice' | 'receipt';
  docNumber: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  summary: string;
  lineItems: DocumentLineItem[];
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  currency: CurrencyCode;
  paymentMethod: PaymentMethod;
  status: DocumentStatus;
  issueDate: string;
  dueDate?: string;
  notes?: string;
  channel: ChannelType;
  agentName?: string;
  linkedTransactionId?: string;
  proofId?: string;
}

export interface ProofLog {
  id: string;
  ownerId: string;
  channel: ChannelType;
  agentName?: string;
  workerName?: string;
  senderName: string;
  senderHandle?: string;
  actionType: ActionType;
  rawText?: string;
  voiceTranscript?: string;
  mediaUrl?: string;
  mediaType?: string;
  extractedSummary?: string;
  confidence: number;
  reviewStatus: ReviewStatus;
  reviewReason?: string;
  agentReply: string;
  linkedRecordId?: string;
  linkedRecordType?: string;
  pendingMutation?: AgentMutationPayload;
  createdAtIso: string;
}

export interface AgentMutationPayload {
  kind:
    | 'sale'
    | 'purchase'
    | 'expense'
    | 'stock_adjustment'
    | 'quotation'
    | 'document'
    | 'party'
    | 'item_upsert'
    | 'field_update'
    | 'receipt_email'
    | 'summary';
  actionType: ActionType;
  title: string;
  amount?: number;
  currency: CurrencyCode;
  paymentMethod?: PaymentMethod;
  category?: string;
  partyName?: string;
  partyType?: 'customer' | 'supplier';
  partyPhone?: string;
  partyNotes?: string;
  balanceDelta?: number;
  itemName?: string;
  itemSku?: string;
  itemCategory?: string;
  itemUnit?: string;
  itemDescription?: string;
  publishedToShop?: boolean;
  costPrice?: number;
  sellingPrice?: number;
  stockQty?: number;
  reorderLevel?: number;
  quantity?: number;
  quantityDelta?: number;
  unitPrice?: number;
  validDays?: number;
  docType?: 'invoice' | 'receipt';
  dueDays?: number;
  taxRate?: number;
  lineItems?: DocumentLineItem[];
  summary?: string;
  targetType?: 'item' | 'party';
  targetName?: string;
  fieldName?: string;
  newValue?: string;
  toEmail?: string;
  emailSubject?: string;
  emailBody?: string;
  confidence: number;
  reviewStatus: ReviewStatus;
  reviewReason?: string;
}

export interface PublicStorefrontData {
  businessId: string;
  shopSlug: string;
  businessName: string;
  industry?: string;
  city: string;
  country: string;
  defaultCurrency: CurrencyCode;
  shopHeadline?: string;
  shopDescription?: string;
  shopBannerUrl?: string;
  logoUrl?: string;
  whatsappHandle?: string;
  telegramHandle?: string;
  acceptedPayments: string[];
  paymentInstructions?: string;
  momoPayInfo?: string;
  airtelPayInfo?: string;
  bankTransferInfo?: string;
  deliveryInfo?: string;
  categoryOrder?: string[];
  shopPublished: boolean;
  products: Array<{
    id: string;
    sku: string;
    name: string;
    category: string;
    unit: string;
    sellingPrice: number;
    stockQty: number;
    currency: CurrencyCode;
    description?: string;
    imageUrl?: string;
    published: boolean;
    featured?: boolean;
  }>;
  resources?: Array<{
    id: string;
    kind: ResourceKind;
    title: string;
    description?: string;
    url?: string;
    imageUrl?: string;
    paymentDetails?: string;
    linkedItemId?: string;
    linkedItemName?: string;
  }>;
}

export interface AgentProductCard {
  name: string;
  sku: string;
  category?: string;
  unit: string;
  sellingPrice: number;
  currency: CurrencyCode;
  stockQty: number;
  imageUrl?: string;
  description?: string;
}

export interface AgentTurnResponse {
  mode: 'action' | 'clarification' | 'summary';
  reply: string;
  transcript?: string;
  extractedSummary?: string;
  confidence: number;
  mutations: AgentMutationPayload[];
  productCards?: AgentProductCard[];
  resourceLinks?: AgentResourceCard[];
}

export interface WebhookEventRecord {
  id: string;
  businessId?: string;
  channel: 'whatsapp' | 'telegram';
  agentId?: string;
  agentName?: string;
  senderName: string;
  senderHandle: string;
  rawText?: string;
  voiceTranscript?: string;
  hasMedia: boolean;
  mediaUrl?: string;
  mediaType?: string;
  receivedAt: string;
  result: AgentTurnResponse;
  imported?: boolean;
}
