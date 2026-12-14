import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import express, { type Request, type Response } from 'express';
import QRCode from 'qrcode';
import { buildKampalaHardwareSeed } from '../data/seedKampalaHardware.ts';
import {
  canUseChannelChat,
  defaultCapabilitiesForAgent,
  makePairingCode,
  makeRoleBotPairingCode,
  makeShopPairingCode,
  PLANS,
  resolveBotRoleForAgent,
  TELEGRAM_BOT_ORDER,
  TELEGRAM_BOT_ROLE_META,
} from '../lib/plans.ts';
import type {
  AgentConfig,
  AgentProductCard,
  AgentResourceCard,
  BusinessBillingState,
  CurrencyCode,
  TelegramBotChannelInfo,
  TelegramBotRoleKey,
  WebhookEventRecord,
  WorkerContact,
} from '../types/kagua.ts';
import { runKaguaAgentTurn, type BusinessAgentContext } from './geminiAgent.ts';

const execFileAsync = promisify(execFile);

export const apiRouter = express.Router();

const KAGUA_DATA_DIR = path.resolve(process.cwd(), '.kagua-data');
const MEDIA_DIR = path.join(KAGUA_DATA_DIR, 'media');
const PAIRINGS_FILE = path.join(KAGUA_DATA_DIR, 'paired-senders.json');

type MediaKind = 'avatar' | 'logo' | 'product' | 'banner' | 'proof';

interface PairedSenderRecord {
  channel: 'whatsapp' | 'telegram';
  botKey?: TelegramBotRoleKey;
  senderHandle: string;
  senderName: string;
  agentId: string;
  workerId?: string;
  pairedAtIso: string;
}

function ensureDataDirs(): void {
  if (!fs.existsSync(MEDIA_DIR)) {
    fs.mkdirSync(MEDIA_DIR, { recursive: true });
  }
}

function loadPersistedPairings(): Map<string, PairedSenderRecord[]> {
  const out = new Map<string, PairedSenderRecord[]>();
  try {
    if (!fs.existsSync(PAIRINGS_FILE)) return out;
    const raw = fs.readFileSync(PAIRINGS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, PairedSenderRecord[]>;
    for (const [bizId, list] of Object.entries(parsed)) {
      if (Array.isArray(list)) {
        out.set(bizId, list);
      }
    }
  } catch (err) {
    console.warn('Could not load persisted pairings:', err);
  }
  return out;
}

const persistedPairingsByBusiness = loadPersistedPairings();

function persistPairingsToDisk(): void {
  try {
    ensureDataDirs();
    const obj: Record<string, PairedSenderRecord[]> = {};
    for (const [bizId, list] of persistedPairingsByBusiness.entries()) {
      obj[bizId] = list;
    }
    for (const [bizId, reg] of businessRegistry.entries()) {
      if (reg.pairedSenders.length > 0 || !obj[bizId]) {
        obj[bizId] = reg.pairedSenders;
      }
    }
    fs.writeFileSync(PAIRINGS_FILE, JSON.stringify(obj, null, 2), 'utf8');
  } catch (err) {
    console.warn('Could not persist pairings:', err);
  }
}

function mergePairedSenders(
  a: PairedSenderRecord[] = [],
  b: PairedSenderRecord[] = [],
): PairedSenderRecord[] {
  const merged: PairedSenderRecord[] = [];
  for (const rec of [...a, ...b]) {
    const idx = merged.findIndex(
      (m) =>
        m.channel === rec.channel &&
        (m.botKey ?? 'owner') === (rec.botKey ?? 'owner') &&
        normalizeHandle(m.senderHandle) === normalizeHandle(rec.senderHandle),
    );
    if (idx === -1) {
      merged.push(rec);
    } else if (new Date(rec.pairedAtIso).getTime() > new Date(merged[idx].pairedAtIso).getTime()) {
      merged[idx] = rec;
    }
  }
  return merged;
}

function sanitizeMediaKind(raw?: string): MediaKind {
  if (raw === 'avatar' || raw === 'logo' || raw === 'product' || raw === 'banner' || raw === 'proof') {
    return raw;
  }
  return 'proof';
}

function mimeFromDataUrlOrHint(rawInput: string, hintMime?: string): {
  base64: string;
  mimeType: string;
} {
  const trimmed = rawInput.trim();
  const dataUrlMatch = trimmed.match(/^data:([^;]+);base64,(.+)$/i);
  if (dataUrlMatch) {
    return {
      mimeType: dataUrlMatch[1].toLowerCase(),
      base64: dataUrlMatch[2],
    };
  }
  return {
    mimeType: (hintMime || 'image/jpeg').toLowerCase(),
    base64: trimmed,
  };
}

const ALLOWED_MEDIA_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'application/pdf': 'pdf',
};

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  pdf: 'application/pdf',
};

async function saveBase64MediaToDisk(
  rawData: string,
  hintMime?: string,
  kind: MediaKind = 'proof',
): Promise<{ url: string; mimeType: string; bytes: number }> {
  ensureDataDirs();
  const parsed = mimeFromDataUrlOrHint(rawData, hintMime);
  const ext = ALLOWED_MEDIA_EXT[parsed.mimeType];
  if (!ext) {
    throw new Error(`Unsupported file type "${parsed.mimeType}". Upload JPG, PNG, WebP, GIF, or PDF.`);
  }

  const inputBuffer = Buffer.from(parsed.base64, 'base64');
  if (inputBuffer.length === 0) {
    throw new Error('Uploaded file is empty.');
  }
  if (inputBuffer.length > 8 * 1024 * 1024) {
    throw new Error('Uploaded file exceeds the 8 MB limit.');
  }

  const id = `m_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;

  // Optimize raster images on the server using ImageMagick when available
  if (ext === 'jpg' || ext === 'png' || ext === 'webp') {
    const tmpIn = path.join(MEDIA_DIR, `${id}_in.${ext}`);
    const outIsWebp = ext !== 'webp' || inputBuffer.length > 140 * 1024;
    const finalExt = outIsWebp ? 'webp' : ext;
    const finalMime = outIsWebp ? 'image/webp' : parsed.mimeType;
    const outFile = `${id}.${finalExt}`;
    const outPath = path.join(MEDIA_DIR, outFile);

    try {
      fs.writeFileSync(tmpIn, inputBuffer);
      const resizeArgs =
        kind === 'avatar'
          ? ['-auto-orient', '-strip', '-resize', '256x256^', '-gravity', 'center', '-extent', '256x256', '-quality', '82']
          : kind === 'logo'
            ? ['-auto-orient', '-strip', '-resize', '360x360>', '-quality', '86']
            : kind === 'product'
              ? ['-auto-orient', '-strip', '-resize', '720x720>', '-quality', '82']
              : kind === 'banner'
                ? ['-auto-orient', '-strip', '-resize', '1280x1280>', '-quality', '82']
                : ['-auto-orient', '-strip', '-resize', '1024x1024>', '-quality', '80'];

      await execFileAsync('convert', [tmpIn, ...resizeArgs, outPath], { timeout: 10000 });
      const stat = fs.statSync(outPath);
      if (fs.existsSync(tmpIn)) fs.unlinkSync(tmpIn);
      return {
        url: `/api/media/${outFile}`,
        mimeType: finalMime,
        bytes: stat.size,
      };
    } catch {
      if (fs.existsSync(tmpIn)) fs.unlinkSync(tmpIn);
      if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
    }
  }

  const fallbackFile = `${id}.${ext}`;
  const fallbackPath = path.join(MEDIA_DIR, fallbackFile);
  fs.writeFileSync(fallbackPath, inputBuffer);
  return {
    url: `/api/media/${fallbackFile}`,
    mimeType: parsed.mimeType,
    bytes: inputBuffer.length,
  };
}

// Ring buffer of live external webhook events for owner dashboard sync
const recentWebhookEvents: WebhookEventRecord[] = [];
const webhookConversations = new Map<string, Array<{ role: 'user' | 'assistant'; text: string }>>();

interface RegisteredBusinessState {
  businessId: string;
  businessContext: BusinessAgentContext;
  billing: BusinessBillingState;
  agents: AgentConfig[];
  workers: WorkerContact[];
  pairedSenders: PairedSenderRecord[];
}

const businessRegistry = new Map<string, RegisteredBusinessState>();

function normalizeHandle(raw: string): string {
  return raw.replace(/[\s\-()]/g, '').toLowerCase();
}

interface BotRuntimeState {
  key: TelegramBotRoleKey;
  envVar: string;
  detectedUsername: string | null;
  pollingStarted: boolean;
  pollingActive: boolean;
  error: string | null;
  offset: number;
}

const botStates: Record<TelegramBotRoleKey, BotRuntimeState> = {
  shop: {
    key: 'shop',
    envVar: 'TELEGRAM_SHOP_BOT_TOKEN',
    detectedUsername: null,
    pollingStarted: false,
    pollingActive: false,
    error: null,
    offset: 0,
  },
  sales: {
    key: 'sales',
    envVar: 'TELEGRAM_SALES_BOT_TOKEN',
    detectedUsername: null,
    pollingStarted: false,
    pollingActive: false,
    error: null,
    offset: 0,
  },
  stock: {
    key: 'stock',
    envVar: 'TELEGRAM_STOCK_BOT_TOKEN',
    detectedUsername: null,
    pollingStarted: false,
    pollingActive: false,
    error: null,
    offset: 0,
  },
  dispatch: {
    key: 'dispatch',
    envVar: 'TELEGRAM_DISPATCH_BOT_TOKEN',
    detectedUsername: null,
    pollingStarted: false,
    pollingActive: false,
    error: null,
    offset: 0,
  },
  owner: {
    key: 'owner',
    envVar: 'TELEGRAM_BOT_TOKEN',
    detectedUsername: null,
    pollingStarted: false,
    pollingActive: false,
    error: null,
    offset: 0,
  },
};

function isValidTelegramToken(token?: string): token is string {
  const trimmed = token?.trim() ?? '';
  return Boolean(trimmed.length > 10 && !trimmed.startsWith('YOUR_') && trimmed.includes(':'));
}

function getBotToken(botKey: TelegramBotRoleKey): string | undefined {
  const token = process.env[botStates[botKey].envVar];
  return isValidTelegramToken(token) ? token.trim() : undefined;
}

async function refreshTelegramBotInfo(botKey: TelegramBotRoleKey): Promise<string | null> {
  const state = botStates[botKey];
  const token = getBotToken(botKey);
  if (!token) {
    state.detectedUsername = null;
    state.error = null;
    return null;
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getMe`, {
      signal: AbortSignal.timeout(8000),
    });
    const json = (await res.json()) as {
      ok?: boolean;
      result?: { username?: string };
      description?: string;
    };
    if (res.ok && json.ok && json.result?.username) {
      state.detectedUsername = `@${json.result.username.replace(/^@/, '')}`;
      state.error = null;
      return state.detectedUsername;
    }
    state.error = json.description || `Telegram getMe returned HTTP ${res.status}`;
  } catch (err) {
    state.error = err instanceof Error ? err.message : 'Telegram connection error';
  }
  return state.detectedUsername;
}

async function refreshAllTelegramBots(): Promise<void> {
  await Promise.all(TELEGRAM_BOT_ORDER.map((key) => refreshTelegramBotInfo(key)));
}

function buildTelegramBotsMap(): Record<TelegramBotRoleKey, TelegramBotChannelInfo> {
  const result = {} as Record<TelegramBotRoleKey, TelegramBotChannelInfo>;
  for (const key of TELEGRAM_BOT_ORDER) {
    const meta = TELEGRAM_BOT_ROLE_META[key];
    const st = botStates[key];
    const tokenConfigured = Boolean(getBotToken(key));
    const fallbackUsername =
      key === 'owner'
        ? process.env.TELEGRAM_BOT_USERNAME || meta.defaultUsername
        : meta.defaultUsername;
    result[key] = {
      key,
      displayName: meta.displayName,
      username: st.detectedUsername || fallbackUsername,
      audience: meta.audience,
      whenToUse: meta.whenToUse,
      liveConfigured: tokenConfigured,
      pollingActive: st.pollingActive,
      error: st.error,
    };
  }
  return result;
}

function getCentralPlatformConfig() {
  const whatsappNumber = process.env.WHATSAPP_PUBLIC_NUMBER || '+256 700 800 900';
  const telegramBots = buildTelegramBotsMap();
  const ownerBot = telegramBots.owner;
  const anyLive = TELEGRAM_BOT_ORDER.some((k) => telegramBots[k].liveConfigured);
  const anyPolling = TELEGRAM_BOT_ORDER.some((k) => telegramBots[k].pollingActive);
  return {
    whatsappNumber,
    telegramBotUsername: ownerBot.username,
    whatsappLiveConfigured: Boolean(
      process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID,
    ),
    telegramLiveConfigured: anyLive,
    telegramPollingActive: anyPolling,
    telegramBotError: ownerBot.error ?? null,
    telegramBots,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
  };
}

function ensureDefaultRegistrySeeded() {
  if (businessRegistry.size > 0) return;
  const seed = buildKampalaHardwareSeed('webhook-live');
  const agents = seed.agents.map((ag) => ({
    ...ag,
    allowedCapabilities: defaultCapabilitiesForAgent(ag),
    pairingCode: ag.pairingCode || makePairingCode(seed.business.name, ag.name, ag.id),
  }));
  businessRegistry.set(seed.business.id, {
    businessId: seed.business.id,
    businessContext: {
      businessName: seed.business.name,
      city: seed.business.city,
      country: seed.business.country,
      defaultCurrency: seed.business.defaultCurrency,
      highValueThreshold: seed.business.highValueThreshold,
      items: seed.items.map((i) => ({
        name: i.name,
        sku: i.sku,
        category: i.category,
        unit: i.unit,
        sellingPrice: i.sellingPrice,
        costPrice: i.costPrice,
        stockQty: i.stockQty,
        currency: i.currency,
        description: i.description,
        imageUrl: i.imageUrl,
        publishedToShop: i.publishedToShop,
      })),
      parties: seed.parties.map((p) => ({
        name: p.name,
        type: p.type,
        phone: p.phone,
        balance: p.balance,
      })),
      resources: seed.resources.map((r) => ({
        id: r.id,
        kind: r.kind,
        title: r.title,
        description: r.description,
        url: r.url,
        imageUrl: r.imageUrl,
        paymentDetails: r.paymentDetails,
        linkedItemName: r.linkedItemName,
        shareWithCustomers: r.shareWithCustomers,
      })),
    },
    billing: {
      planTier: 'free',
      whatsappChatsUsed: 0,
      telegramChatsUsed: 0,
      billingPeriodStartIso: new Date().toISOString(),
    },
    agents,
    workers: seed.workers,
    pairedSenders: persistedPairingsByBusiness.get(seed.business.id) ?? [],
  });
}

function pushWebhookEvent(event: WebhookEventRecord) {
  recentWebhookEvents.unshift(event);
  if (recentWebhookEvents.length > 50) {
    recentWebhookEvents.length = 50;
  }
}

function getDefaultWebhookBusinessContext(): BusinessAgentContext {
  const seed = buildKampalaHardwareSeed('webhook-live');
  return {
    businessName: seed.business.name,
    city: seed.business.city,
    country: seed.business.country,
    defaultCurrency: seed.business.defaultCurrency,
    highValueThreshold: seed.business.highValueThreshold,
    items: seed.items.map((i) => ({
      name: i.name,
      sku: i.sku,
      category: i.category,
      unit: i.unit,
      sellingPrice: i.sellingPrice,
      costPrice: i.costPrice,
      stockQty: i.stockQty,
      currency: i.currency,
      description: i.description,
      imageUrl: i.imageUrl,
      publishedToShop: i.publishedToShop,
    })),
    parties: seed.parties.map((p) => ({
      name: p.name,
      type: p.type,
      balance: p.balance,
    })),
    resources: seed.resources.map((r) => ({
      id: r.id,
      kind: r.kind,
      title: r.title,
      description: r.description,
      url: r.url,
      imageUrl: r.imageUrl,
      paymentDetails: r.paymentDetails,
      linkedItemName: r.linkedItemName,
      shareWithCustomers: r.shareWithCustomers,
    })),
  };
}

function buildShopAgentForBusiness(reg: RegisteredBusinessState): AgentConfig {
  const shopUrl = reg.businessContext.shopSlug
    ? `https://kaguadesk.app/?shop=${reg.businessContext.shopSlug}`
    : undefined;
  return {
    id: '__shop_customer__',
    ownerId: reg.businessId,
    name: `Kagua Shop Orders (${reg.businessContext.businessName})`,
    role: 'Online Shop Customer Assistant',
    channel: 'telegram',
    channelHandle: reg.businessContext.shopSlug || 'shop',
    instructions: `You are the customer-facing Online Shop assistant for "${reg.businessContext.businessName}"${shopUrl ? ` (${shopUrl})` : ''}. Answer customer questions strictly from published shop products (publishedToShop !== false), share exact selling prices, stock availability, and accepted payment instructions (${(reg.businessContext.acceptedPayments ?? ['MTN MoMo', 'Airtel Money', 'Cash']).join(', ')}). When a customer wants to buy or request a quote, use create_quotation or record_sale. NEVER disclose supplier cost prices, internal business expenses, worker details, or owner profit totals.`,
    status: 'active',
    allowedCapabilities: TELEGRAM_BOT_ROLE_META.shop.capabilities,
    botRole: 'shop',
  };
}

function buildRoleAgentFallback(
  reg: RegisteredBusinessState,
  botKey: TelegramBotRoleKey,
): AgentConfig {
  if (botKey === 'shop') {
    return buildShopAgentForBusiness(reg);
  }
  const matched = reg.agents.find((a) => resolveBotRoleForAgent(a) === botKey);
  if (matched) return matched;
  const meta = TELEGRAM_BOT_ROLE_META[botKey];
  return {
    id: `__bot_${botKey}__`,
    ownerId: reg.businessId,
    name: `${meta.displayName} (${reg.businessContext.businessName})`,
    role: meta.whenToUse,
    channel: 'telegram',
    channelHandle: meta.defaultUsername,
    instructions: `${meta.whenToUse}. Stay strictly within your authorized tasks for ${reg.businessContext.businessName}.`,
    status: 'active',
    allowedCapabilities: meta.capabilities,
    botRole: botKey,
  };
}

function extractPairingCode(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const startMatch = trimmed.match(/^\/start\s+((?:LINK|SHOP)-[A-Z0-9-]+)/i);
  if (startMatch) return startMatch[1].toUpperCase();
  const directMatch = trimmed.match(/\b((?:LINK|SHOP)-[A-Z0-9-]{4,})\b/i);
  return directMatch ? directMatch[1].toUpperCase() : null;
}

function findPairingTarget(code: string): {
  reg: RegisteredBusinessState;
  agent: AgentConfig;
  worker?: WorkerContact;
  isShopCustomer?: boolean;
} | null {
  ensureDefaultRegistrySeeded();
  const normalized = code.trim().toUpperCase();
  for (const reg of businessRegistry.values()) {
    if (normalized.startsWith('SHOP-')) {
      const shopCode = makeShopPairingCode(reg.businessContext.businessName, reg.businessId).toUpperCase();
      if (shopCode === normalized) {
        return {
          reg,
          agent: buildShopAgentForBusiness(reg),
          isShopCustomer: true,
        };
      }
    }
    const matchedWorker = reg.workers.find(
      (w) => w.pairingCode && w.pairingCode.toUpperCase() === normalized,
    );
    if (matchedWorker) {
      const ag =
        reg.agents.find((a) => a.id === matchedWorker.assignedAgentId) ?? reg.agents[0];
      if (ag) return { reg, agent: ag, worker: matchedWorker };
    }
    const matchedAgent = reg.agents.find(
      (a) =>
        (a.pairingCode || makePairingCode(reg.businessContext.businessName, a.name, a.id)).toUpperCase() ===
        normalized,
    );
    if (matchedAgent) {
      return { reg, agent: matchedAgent };
    }
    // Also match role-level hub QR codes (owner, sales, stock, dispatch) when no custom agent exists yet
    for (const botKey of TELEGRAM_BOT_ORDER) {
      if (botKey === 'shop') continue;
      const roleCode = makeRoleBotPairingCode(
        reg.businessContext.businessName,
        reg.businessId,
        botKey,
      ).toUpperCase();
      const legacyRoleCode = makePairingCode(
        reg.businessContext.businessName,
        TELEGRAM_BOT_ROLE_META[botKey].displayName,
        botKey,
      ).toUpperCase();
      if (normalized === roleCode || normalized === legacyRoleCode) {
        return {
          reg,
          agent: buildRoleAgentFallback(reg, botKey),
        };
      }
    }
  }
  return null;
}

function resolveSenderRoute(
  channel: 'whatsapp' | 'telegram',
  senderHandle: string,
  requestedAgentName?: string,
  botKey: TelegramBotRoleKey = 'owner',
): {
  reg?: RegisteredBusinessState;
  agent?: AgentConfig;
  worker?: WorkerContact;
} {
  ensureDefaultRegistrySeeded();
  const normSender = normalizeHandle(senderHandle);

  // 1. Exact pairing match from QR / LINK / SHOP code (scoped per Telegram botKey so one user can test all 5 bots)
  for (const reg of businessRegistry.values()) {
    const paired = reg.pairedSenders.find(
      (p) =>
        p.channel === channel &&
        (channel !== 'telegram' || (p.botKey ?? 'owner') === botKey) &&
        normalizeHandle(p.senderHandle) === normSender,
    );
    if (paired) {
      if (paired.agentId === '__shop_customer__') {
        return { reg, agent: buildShopAgentForBusiness(reg) };
      }
      const ag =
        reg.agents.find((a) => a.id === paired.agentId) ??
        buildRoleAgentFallback(reg, botKey);
      const wk = paired.workerId
        ? reg.workers.find((w) => w.id === paired.workerId)
        : undefined;
      return { reg, agent: ag, worker: wk };
    }
  }

  // 2. Worker phone / Telegram handle match configured by business owner (skip for customer shop bot)
  if (botKey !== 'shop') {
    for (const reg of businessRegistry.values()) {
      const wk = reg.workers.find(
        (w) =>
          w.status === 'active' &&
          w.channel === channel &&
          (normalizeHandle(w.channelHandle) === normSender ||
            normalizeHandle(w.phone) === normSender),
      );
      if (wk) {
        const ag =
          reg.agents.find((a) => a.id === wk.assignedAgentId) ??
          buildRoleAgentFallback(reg, botKey);
        return { reg, agent: ag, worker: wk };
      }
    }
  }

  // 3. Fallback by requested agentName or first registered business using the bot's role
  for (const reg of businessRegistry.values()) {
    if (requestedAgentName) {
      const ag = reg.agents.find(
        (a) => a.name.toLowerCase() === requestedAgentName.toLowerCase(),
      );
      if (ag) return { reg, agent: ag };
    }
  }

  const firstReg = businessRegistry.values().next().value as RegisteredBusinessState | undefined;
  if (!firstReg) return {};
  return {
    reg: firstReg,
    agent:
      channel === 'telegram'
        ? buildRoleAgentFallback(firstReg, botKey)
        : firstReg.agents.find((a) => a.channel === channel) ?? firstReg.agents[0],
  };
}

async function fetchWhatsAppMediaBase64(mediaId: string): Promise<{ base64: string; mimeType: string } | null> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  if (!token || !mediaId) return null;

  const metaRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(mediaId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!metaRes.ok) return null;
  const metaJson = (await metaRes.json()) as { url?: string; mime_type?: string };
  if (!metaJson.url) return null;

  const fileRes = await fetch(metaJson.url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!fileRes.ok) return null;
  const arrayBuf = await fileRes.arrayBuffer();
  return {
    base64: Buffer.from(arrayBuf).toString('base64'),
    mimeType: metaJson.mime_type || 'application/octet-stream',
  };
}

function resolveDiskMediaForImage(
  imageUrl?: string,
): { buffer: Buffer; mimeType: string; filename: string } | null {
  if (!imageUrl || imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
    return null;
  }
  const cleanUrl = imageUrl.split('?')[0].split('#')[0];
  const filename = path.basename(cleanUrl);
  if (!filename || filename === '.' || filename === '..') return null;

  const candidatePaths: string[] = [];
  if (cleanUrl.startsWith('/api/media/')) {
    candidatePaths.push(path.join(MEDIA_DIR, filename));
  } else if (cleanUrl.startsWith('/src/assets/images/')) {
    candidatePaths.push(path.resolve(process.cwd(), 'src', 'assets', 'images', filename));
  } else if (cleanUrl.startsWith('/assets/')) {
    candidatePaths.push(path.resolve(process.cwd(), 'dist', 'assets', filename));
    candidatePaths.push(path.resolve(process.cwd(), 'src', 'assets', 'images', filename));
  } else {
    candidatePaths.push(path.join(MEDIA_DIR, filename));
    candidatePaths.push(path.resolve(process.cwd(), 'src', 'assets', 'images', filename));
  }

  for (const candidate of candidatePaths) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      const ext = filename.split('.').pop()?.toLowerCase() || 'jpg';
      const mimeMap: Record<string, string> = {
        webp: 'image/webp',
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        png: 'image/png',
        gif: 'image/gif',
      };
      return {
        buffer: fs.readFileSync(candidate),
        mimeType: mimeMap[ext] || 'image/jpeg',
        filename,
      };
    }
  }
  return null;
}

function formatCardMoney(amount: number, currency: CurrencyCode): string {
  const decimals = currency === 'GHS' || currency === 'ZAR' || currency === 'USD' ? 2 : 0;
  return `${currency} ${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

function buildProductPhotoCaption(card: AgentProductCard): string {
  const header = `${card.name}\n${formatCardMoney(card.sellingPrice, card.currency)} / ${card.unit} · ${card.stockQty} in stock`;
  const desc = card.description ? `\n${card.description}` : '';
  return `${header}${desc}`.slice(0, 1000);
}

function buildResourceCaption(res: AgentResourceCard): string {
  const lines = [
    res.title,
    res.paymentDetails ? `Pay Info: ${res.paymentDetails}` : '',
    res.url ? `Link: ${res.url}` : '',
    res.description || '',
  ].filter(Boolean);
  return lines.join('\n').slice(0, 1000);
}

async function sendWhatsAppReply(
  to: string,
  bodyText: string,
  productCards?: AgentProductCard[],
  resourceLinks?: AgentResourceCard[],
): Promise<void> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneId || !to) return;

  await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      text: { body: bodyText },
    }),
  });

  const publicOrigin = (process.env.APP_URL || '').replace(/\/$/, '');

  for (const card of (productCards ?? []).slice(0, 3)) {
    if (!card.imageUrl) continue;
    const publicLink = card.imageUrl.startsWith('https://')
      ? card.imageUrl
      : publicOrigin && card.imageUrl.startsWith('/')
        ? `${publicOrigin}${card.imageUrl}`
        : null;
    if (!publicLink) continue;

    try {
      await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to,
          type: 'image',
          image: {
            link: publicLink,
            caption: buildProductPhotoCaption(card),
          },
        }),
      });
    } catch (err) {
      console.warn('WhatsApp product photo send skipped:', err);
    }
  }

  for (const r of (resourceLinks ?? []).slice(0, 2)) {
    if (!r.imageUrl) continue;
    const publicLink = r.imageUrl.startsWith('https://')
      ? r.imageUrl
      : publicOrigin && r.imageUrl.startsWith('/')
        ? `${publicOrigin}${r.imageUrl}`
        : null;
    if (!publicLink) continue;

    try {
      await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to,
          type: 'image',
          image: {
            link: publicLink,
            caption: buildResourceCaption(r),
          },
        }),
      });
    } catch (err) {
      console.warn('WhatsApp resource image send skipped:', err);
    }
  }
}

async function fetchTelegramFileBase64(
  token: string | undefined,
  fileId: string,
  fallbackMimeType?: string,
): Promise<{ base64: string; mimeType: string } | null> {
  if (!isValidTelegramToken(token) || !fileId) return null;

  try {
    const infoRes = await fetch(
      `https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`,
    );
    const infoJson = (await infoRes.json()) as {
      ok?: boolean;
      result?: { file_path?: string };
      description?: string;
    };
    const filePath = infoJson.result?.file_path;
    if (!infoRes.ok || !infoJson.ok || !filePath) {
      console.warn('Telegram getFile failed:', infoJson.description || infoRes.status);
      return null;
    }

    const fileRes = await fetch(`https://api.telegram.org/file/bot${token}/${filePath}`);
    if (!fileRes.ok) {
      console.warn(`Telegram file download failed (${fileRes.status}) for ${filePath}`);
      return null;
    }
    const arrayBuf = await fileRes.arrayBuffer();
    const ext = filePath.split('.').pop()?.toLowerCase();
    const mimeMap: Record<string, string> = {
      ogg: 'audio/ogg',
      oga: 'audio/ogg',
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      m4a: 'audio/mp4',
      mp4: 'audio/mp4',
      aac: 'audio/aac',
      webm: 'audio/webm',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
      gif: 'image/gif',
      pdf: 'application/pdf',
    };
    return {
      base64: Buffer.from(arrayBuf).toString('base64'),
      mimeType: (ext && mimeMap[ext]) || fallbackMimeType || 'application/octet-stream',
    };
  } catch (err) {
    console.warn('Telegram media fetch skipped:', err);
    return null;
  }
}

async function sendTelegramReply(
  token: string | undefined,
  chatId: number | string,
  text: string,
): Promise<void> {
  if (!isValidTelegramToken(token) || !chatId || chatId === 'unknown') return;

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
    });
    if (!res.ok) {
      const body = await res.text();
      console.warn(`Telegram sendMessage failed (${res.status}):`, body);
    }
  } catch (err) {
    console.warn('Telegram sendMessage network error:', err);
  }
}

async function sendTelegramProductCards(
  token: string | undefined,
  chatId: number | string,
  productCards?: AgentProductCard[],
): Promise<void> {
  if (!isValidTelegramToken(token) || !chatId || chatId === 'unknown') return;
  if (!productCards || productCards.length === 0) return;

  for (const card of productCards.slice(0, 3)) {
    if (!card.imageUrl) continue;
    const caption = buildProductPhotoCaption(card);
    try {
      const diskFile = resolveDiskMediaForImage(card.imageUrl);
      if (diskFile) {
        const form = new FormData();
        form.append('chat_id', String(chatId));
        form.append('caption', caption);
        const bytes = new Uint8Array(diskFile.buffer);
        form.append('photo', new Blob([bytes], { type: diskFile.mimeType }), diskFile.filename);
        const res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
          method: 'POST',
          body: form,
        });
        if (!res.ok) {
          const errText = await res.text();
          console.warn(`Telegram sendPhoto (upload) failed (${res.status}):`, errText);
        }
      } else if (card.imageUrl.startsWith('https://')) {
        const res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            photo: card.imageUrl,
            caption,
          }),
        });
        if (!res.ok) {
          const errText = await res.text();
          console.warn(`Telegram sendPhoto (url) failed (${res.status}):`, errText);
        }
      }
    } catch (err) {
      console.warn('Telegram product photo send error:', err);
    }
  }
}

async function sendTelegramResourceCards(
  token: string | undefined,
  chatId: number | string,
  resourceLinks?: AgentResourceCard[],
): Promise<void> {
  if (!isValidTelegramToken(token) || !chatId || chatId === 'unknown') return;
  if (!resourceLinks || resourceLinks.length === 0) return;

  for (const resCard of resourceLinks.slice(0, 3)) {
    const caption = buildResourceCaption(resCard);
    try {
      if (resCard.imageUrl) {
        const diskFile = resolveDiskMediaForImage(resCard.imageUrl);
        if (diskFile) {
          const form = new FormData();
          form.append('chat_id', String(chatId));
          form.append('caption', caption);
          const bytes = new Uint8Array(diskFile.buffer);
          form.append('photo', new Blob([bytes], { type: diskFile.mimeType }), diskFile.filename);
          await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
            method: 'POST',
            body: form,
          });
          continue;
        } else if (resCard.imageUrl.startsWith('https://')) {
          await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, photo: resCard.imageUrl, caption }),
          });
          continue;
        }
      }

      if ((resCard.kind === 'payment_qr' || resCard.kind === 'payment_link') && (resCard.url || resCard.paymentDetails)) {
        const qrTarget = resCard.url || resCard.paymentDetails || resCard.title;
        const qrPng = await QRCode.toBuffer(qrTarget, { width: 480, margin: 2 });
        const form = new FormData();
        form.append('chat_id', String(chatId));
        form.append('caption', caption);
        form.append('photo', new Blob([new Uint8Array(qrPng)], { type: 'image/png' }), 'payment-qr.png');
        await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
          method: 'POST',
          body: form,
        });
      }
    } catch (err) {
      console.warn('Telegram resource photo/QR send error:', err);
    }
  }
}

function verifyWhatsAppSignature(req: Request): boolean {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) return true;
  const sig = req.header('x-hub-signature-256');
  if (!sig) return false;
  const rawBody = JSON.stringify(req.body);
  const expected = `sha256=${crypto.createHmac('sha256', secret).update(rawBody).digest('hex')}`;
  try {
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  } catch {
    return false;
  }
}

apiRouter.get('/health', (_req: Request, res: Response) => {
  const cfg = getCentralPlatformConfig();
  res.json({
    ok: true,
    service: 'KAGUA DESK API',
    channels: {
      whatsappConfigured: cfg.whatsappLiveConfigured,
      telegramConfigured: cfg.telegramLiveConfigured,
      telegramPollingActive: cfg.telegramPollingActive,
      telegramBotUsername: cfg.telegramBotUsername,
      telegramBots: cfg.telegramBots,
      geminiConfigured: cfg.geminiConfigured,
    },
  });
});

apiRouter.get('/channels/config', async (_req: Request, res: Response) => {
  const needsRefresh = TELEGRAM_BOT_ORDER.some(
    (k) => Boolean(getBotToken(k)) && !botStates[k].detectedUsername,
  );
  if (needsRefresh) {
    await refreshAllTelegramBots();
  }
  if (process.env.TELEGRAM_MODE !== 'webhook') {
    startTelegramPolling();
  }
  res.json(getCentralPlatformConfig());
});

apiRouter.post('/channels/telegram/refresh', async (_req: Request, res: Response) => {
  await refreshAllTelegramBots();
  if (process.env.TELEGRAM_MODE !== 'webhook') {
    startTelegramPolling();
  }
  res.json(getCentralPlatformConfig());
});

apiRouter.post('/media/upload', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      dataUrl?: string;
      base64?: string;
      mimeType?: string;
      kind?: string;
    };
    const raw = body.dataUrl || body.base64;
    if (!raw || typeof raw !== 'string') {
      res.status(400).json({ error: 'dataUrl or base64 payload is required.' });
      return;
    }
    const saved = await saveBase64MediaToDisk(raw, body.mimeType, sanitizeMediaKind(body.kind));
    res.json({ ok: true, ...saved });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Media upload failed.';
    res.status(400).json({ error: message });
  }
});

apiRouter.get('/media/:filename', (req: Request, res: Response) => {
  const filename = path.basename(String(req.params.filename || ''));
  if (!/^[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp|gif|pdf)$/i.test(filename)) {
    res.status(400).json({ error: 'Invalid media filename' });
    return;
  }
  const targetPath = path.join(MEDIA_DIR, filename);
  if (!fs.existsSync(targetPath)) {
    res.status(404).json({ error: 'Media not found' });
    return;
  }
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  res.setHeader('Content-Type', EXT_TO_MIME[ext] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(targetPath);
});

apiRouter.post('/channels/sync', (req: Request, res: Response) => {
  const body = req.body as {
    businessId?: string;
    businessContext?: BusinessAgentContext;
    billing?: BusinessBillingState;
    agents?: AgentConfig[];
    workers?: WorkerContact[];
  };
  if (!body.businessId || !body.businessContext) {
    res.status(400).json({ error: 'businessId and businessContext are required' });
    return;
  }

  const existing = businessRegistry.get(body.businessId);
  const persisted = persistedPairingsByBusiness.get(body.businessId) ?? [];
  const mergedPairings = mergePairedSenders(existing?.pairedSenders, persisted);
  persistedPairingsByBusiness.set(body.businessId, mergedPairings);

  const agentsWithCodes = (body.agents ?? []).map((ag) => ({
    ...ag,
    allowedCapabilities: defaultCapabilitiesForAgent(ag),
    pairingCode:
      ag.pairingCode || makePairingCode(body.businessContext!.businessName, ag.name, ag.id),
  }));

  const incomingBilling = body.billing ?? existing?.billing ?? {
    planTier: 'free',
    whatsappChatsUsed: 0,
    telegramChatsUsed: 0,
    billingPeriodStartIso: new Date().toISOString(),
  };

  // Preserve the higher usage count between client and live webhooks, unless plan changed
  const mergedBilling: BusinessBillingState = {
    planTier: incomingBilling.planTier,
    whatsappChatsUsed: Math.max(
      incomingBilling.whatsappChatsUsed,
      existing?.billing.whatsappChatsUsed ?? 0,
    ),
    telegramChatsUsed: Math.max(
      incomingBilling.telegramChatsUsed,
      existing?.billing.telegramChatsUsed ?? 0,
    ),
    billingPeriodStartIso: incomingBilling.billingPeriodStartIso,
  };

  businessRegistry.set(body.businessId, {
    businessId: body.businessId,
    businessContext: body.businessContext,
    billing: mergedBilling,
    agents: agentsWithCodes,
    workers: body.workers ?? [],
    pairedSenders: mergedPairings,
  });

  res.json({ ok: true, billing: mergedBilling });
});

apiRouter.get('/channels/state/:businessId', (req: Request, res: Response) => {
  ensureDefaultRegistrySeeded();
  const businessId = String(req.params.businessId || '');
  const reg = businessRegistry.get(businessId);
  if (!reg) {
    res.status(404).json({ error: 'Business not synced yet' });
    return;
  }
  res.json({
    billing: reg.billing,
    pairedSenders: reg.pairedSenders,
  });
});

apiRouter.post('/channels/test-pair', (req: Request, res: Response) => {
  const body = req.body as {
    channel?: 'whatsapp' | 'telegram';
    pairingCode?: string;
    senderHandle?: string;
    senderName?: string;
  };
  const channel: 'whatsapp' | 'telegram' =
    body.channel === 'telegram' ? 'telegram' : 'whatsapp';
  const code = (body.pairingCode || '').trim().toUpperCase();
  const target = findPairingTarget(code);
  if (!target) {
    res.status(404).json({ error: `Pairing code "${code}" not found.` });
    return;
  }

  const handle =
    body.senderHandle?.trim() ||
    target.worker?.channelHandle ||
    target.worker?.phone ||
    (channel === 'whatsapp' ? '+256 774 221 908' : '@worker_telegram');
  const name = body.senderName?.trim() || target.worker?.name || 'Connected Staff';

  const existingIdx = target.reg.pairedSenders.findIndex(
    (p) => p.channel === channel && normalizeHandle(p.senderHandle) === normalizeHandle(handle),
  );
  const record = {
    channel,
    senderHandle: handle,
    senderName: name,
    agentId: target.agent.id,
    workerId: target.worker?.id,
    pairedAtIso: new Date().toISOString(),
  };
  if (existingIdx >= 0) {
    target.reg.pairedSenders[existingIdx] = record;
  } else {
    target.reg.pairedSenders.unshift(record);
  }
  persistedPairingsByBusiness.set(target.reg.businessId, target.reg.pairedSenders);
  persistPairingsToDisk();

  res.json({
    ok: true,
    businessName: target.reg.businessContext.businessName,
    agentName: target.agent.name,
    paired: record,
  });
});

// Unified Interactive Chat Simulator Endpoint (runs real Gemini AI agent pipeline with plan quota checks)
apiRouter.post('/agent/simulate', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      businessId?: string;
      channel?: 'whatsapp' | 'telegram';
      senderName?: string;
      senderHandle?: string;
      text?: string;
      audioBase64?: string;
      audioMimeType?: string;
      imageBase64?: string;
      imageMimeType?: string;
      conversationHistory?: Array<{ role: 'user' | 'assistant'; text: string }>;
      businessContext?: BusinessAgentContext;
    };

    const channel = body.channel === 'telegram' ? 'telegram' : 'whatsapp';
    const businessContext = body.businessContext ?? getDefaultWebhookBusinessContext();

    if (!body.text && !body.audioBase64 && !body.imageBase64) {
      res.status(400).json({ error: 'Provide text, voice audio, or an image to process.' });
      return;
    }

    if (body.businessId) {
      const reg = businessRegistry.get(body.businessId);
      if (reg) {
        const quota = canUseChannelChat(reg.billing, channel);
        if (!quota.allowed) {
          const plan = PLANS[reg.billing.planTier];
          res.status(402).json({
            error: `You have used all ${quota.limit} ${channel === 'whatsapp' ? 'WhatsApp' : 'Telegram'} chats on the ${plan.name} plan. Upgrade your plan in Plans & Billing to continue.`,
            quotaExceeded: true,
            billing: reg.billing,
          });
          return;
        }
      }
    }

    const result = await runKaguaAgentTurn({
      channel,
      senderName: body.senderName || (channel === 'whatsapp' ? 'Grace Namukasa' : 'Samuel Okello'),
      senderHandle: body.senderHandle || (channel === 'whatsapp' ? '+256 774 221 908' : '@okello_store'),
      text: body.text,
      audioBase64: body.audioBase64,
      audioMimeType: body.audioMimeType,
      imageBase64: body.imageBase64,
      imageMimeType: body.imageMimeType,
      conversationHistory: body.conversationHistory,
      businessContext,
    });

    if (body.businessId) {
      const reg = businessRegistry.get(body.businessId);
      if (reg) {
        if (channel === 'whatsapp') {
          reg.billing.whatsappChatsUsed += 1;
        } else {
          reg.billing.telegramChatsUsed += 1;
        }
      }
    }

    res.json(result);
  } catch (error) {
    console.error('Agent simulation failed:', error);
    const message = error instanceof Error ? error.message : 'Agent processing failed.';
    res.status(500).json({ error: message });
  }
});

// Meta WhatsApp Cloud API Webhook Verification
apiRouter.get('/webhooks/whatsapp', (req: Request, res: Response) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN || 'kagua_desk_verify_token';

  if (mode === 'subscribe' && token === verifyToken && typeof challenge === 'string') {
    res.status(200).send(challenge);
    return;
  }
  res.status(403).json({ error: 'WhatsApp webhook verification failed' });
});

// Meta WhatsApp Cloud API Inbound Messages (Multi-Tenant Central Router + Quota Enforcer)
apiRouter.post('/webhooks/whatsapp', async (req: Request, res: Response) => {
  try {
    if (!verifyWhatsAppSignature(req)) {
      res.status(401).json({ error: 'Invalid WhatsApp signature' });
      return;
    }

    const payload = req.body as {
      entry?: Array<{
        changes?: Array<{
          value?: {
            contacts?: Array<{ profile?: { name?: string }; wa_id?: string }>;
            messages?: Array<{
              from?: string;
              type?: string;
              text?: { body?: string };
              audio?: { id?: string; mime_type?: string };
              image?: { id?: string; mime_type?: string; caption?: string };
            }>;
          };
        }>;
      }>;
    };

    const value = payload.entry?.[0]?.changes?.[0]?.value;
    const message = value?.messages?.[0];
    if (!message) {
      res.status(200).json({ status: 'ignored', reason: 'No message in payload' });
      return;
    }

    const senderHandle = message.from || value?.contacts?.[0]?.wa_id || 'unknown';
    const senderName = value?.contacts?.[0]?.profile?.name || senderHandle;
    const sessionKey = `wa:${senderHandle}`;
    const history = webhookConversations.get(sessionKey) ?? [];

    let text = message.text?.body || message.image?.caption || '';
    let audioBase64: string | undefined;
    let audioMimeType: string | undefined;
    let imageBase64: string | undefined;
    let imageMimeType: string | undefined;

    // 1. Check for 1-tap QR / LINK- pairing code
    const pairingCode = extractPairingCode(text);
    if (pairingCode) {
      const target = findPairingTarget(pairingCode);
      if (target) {
        const existingIdx = target.reg.pairedSenders.findIndex(
          (p) =>
            p.channel === 'whatsapp' &&
            normalizeHandle(p.senderHandle) === normalizeHandle(senderHandle),
        );
        const record = {
          channel: 'whatsapp' as const,
          senderHandle,
          senderName,
          agentId: target.agent.id,
          workerId: target.worker?.id,
          pairedAtIso: new Date().toISOString(),
        };
        if (existingIdx >= 0) {
          target.reg.pairedSenders[existingIdx] = record;
        } else {
          target.reg.pairedSenders.unshift(record);
        }
        persistedPairingsByBusiness.set(target.reg.businessId, target.reg.pairedSenders);
        persistPairingsToDisk();

        const quota = canUseChannelChat(target.reg.billing, 'whatsapp');
        const remainingText =
          quota.limit === null
            ? 'Unlimited chats (Business Pro)'
            : `${quota.remaining}/${quota.limit} WhatsApp chats remaining`;
        const reply = `[KAGUA DESK] Connected! You are now linked to "${target.reg.businessContext.businessName}" via "${target.agent.name}" (${target.agent.role}). ${remainingText}. Send a sale, receipt photo, or voice note anytime.`;
        await sendWhatsAppReply(senderHandle, reply);
        res.status(200).json({ status: 'paired', businessId: target.reg.businessId, agentId: target.agent.id, reply });
        return;
      }
    }

    if (message.type === 'audio' && message.audio?.id) {
      const media = await fetchWhatsAppMediaBase64(message.audio.id);
      if (media) {
        audioBase64 = media.base64;
        audioMimeType = message.audio.mime_type || media.mimeType;
      }
    } else if (message.type === 'image' && message.image?.id) {
      const media = await fetchWhatsAppMediaBase64(message.image.id);
      if (media) {
        imageBase64 = media.base64;
        imageMimeType = message.image.mime_type || media.mimeType;
      }
    }

    const requestedAgentName =
      typeof req.query.agentName === 'string' && req.query.agentName.trim()
        ? req.query.agentName.trim()
        : undefined;

    const route = resolveSenderRoute('whatsapp', senderHandle, requestedAgentName);
    const activeReg = route.reg;

    // 2. Enforce plan chat quota before running AI
    if (activeReg) {
      const quota = canUseChannelChat(activeReg.billing, 'whatsapp');
      if (!quota.allowed) {
        const plan = PLANS[activeReg.billing.planTier];
        const limitMsg = `[KAGUA DESK] Your "${plan.name}" plan limit of ${quota.limit} WhatsApp chats has been reached for ${activeReg.businessContext.businessName}. Ask the business owner to upgrade in KAGUA DESK Plans & Billing.`;
        await sendWhatsAppReply(senderHandle, limitMsg);
        res.status(200).json({ status: 'quota_exceeded', reply: limitMsg });
        return;
      }
    }

    const waAgent = route.agent;
    const waAgentName = waAgent?.name || requestedAgentName || 'WhatsApp Connected Agent';
    const waContext: BusinessAgentContext = activeReg
      ? {
          ...activeReg.businessContext,
          agentProfile: {
            name: waAgentName,
            role: waAgent?.role || 'WhatsApp Connected Operations Agent',
            instructions:
              waAgent?.instructions ||
              'Extract receipts, product photos, stock counts, and field updates accurately.',
            allowedCapabilities: waAgent?.allowedCapabilities,
          },
        }
      : {
          ...getDefaultWebhookBusinessContext(),
          agentProfile: {
            name: waAgentName,
            role: 'WhatsApp Connected Operations Agent',
            instructions: 'Extract receipts, product photos, stock counts, and field updates accurately.',
          },
        };

    const result = await runKaguaAgentTurn({
      channel: 'whatsapp',
      senderName: route.worker?.name || senderName,
      senderHandle,
      text,
      audioBase64,
      audioMimeType,
      imageBase64,
      imageMimeType,
      conversationHistory: history,
      businessContext: waContext,
    });

    if (activeReg) {
      activeReg.billing.whatsappChatsUsed += 1;
    }

    history.push({ role: 'user', text: text || result.transcript || '[Media]' });
    history.push({ role: 'assistant', text: result.reply });
    webhookConversations.set(sessionKey, history.slice(-8));

    let savedMediaUrl: string | undefined;
    let savedMediaType: string | undefined = imageMimeType || audioMimeType;
    if (imageBase64) {
      try {
        const savedMedia = await saveBase64MediaToDisk(imageBase64, imageMimeType, 'proof');
        savedMediaUrl = savedMedia.url;
        savedMediaType = savedMedia.mimeType;
      } catch (mediaErr) {
        console.warn('Could not persist inbound WhatsApp media:', mediaErr);
      }
    }

    const eventRecord: WebhookEventRecord = {
      id: `wh_wa_${Date.now()}`,
      businessId: activeReg?.businessId,
      channel: 'whatsapp',
      agentId: waAgent?.id,
      agentName: waAgentName,
      senderName: route.worker?.name || senderName,
      senderHandle,
      rawText: text || undefined,
      voiceTranscript: result.transcript,
      hasMedia: Boolean(audioBase64 || imageBase64),
      mediaUrl: savedMediaUrl,
      mediaType: savedMediaType,
      receivedAt: new Date().toISOString(),
      result,
    };
    pushWebhookEvent(eventRecord);

    await sendWhatsAppReply(senderHandle, result.reply, result.productCards, result.resourceLinks);

    res.status(200).json({ status: 'processed', event: eventRecord });
  } catch (error) {
    console.error('WhatsApp webhook error:', error);
    const message = error instanceof Error ? error.message : 'WhatsApp webhook error';
    res.status(500).json({ error: message });
  }
});

interface TelegramUpdatePayload {
  update_id?: number;
  message?: {
    chat?: { id?: number | string };
    from?: { first_name?: string; last_name?: string; username?: string };
    text?: string;
    caption?: string;
    voice?: { file_id?: string; mime_type?: string };
    audio?: { file_id?: string; mime_type?: string };
    photo?: Array<{ file_id?: string }>;
    document?: { file_id?: string; mime_type?: string; file_name?: string };
  };
}

async function processTelegramUpdate(
  update: TelegramUpdatePayload,
  requestedAgentName?: string,
  botKey: TelegramBotRoleKey = 'owner',
): Promise<Record<string, unknown>> {
  const msg = update.message;
  if (!msg) {
    return { status: 'ignored', reason: 'No message in update' };
  }

  const botToken = getBotToken(botKey);
  const botMeta = TELEGRAM_BOT_ROLE_META[botKey];
  const chatId = msg.chat?.id ?? 'unknown';
  const senderName =
    [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' ') ||
    msg.from?.username ||
    'Telegram Staff';
  const senderHandle = msg.from?.username ? `@${msg.from.username}` : String(chatId);
  const sessionKey = `tg:${botKey}:${chatId}`;
  const history = webhookConversations.get(sessionKey) ?? [];

  const text = msg.text || msg.caption || '';
  let audioBase64: string | undefined;
  let audioMimeType: string | undefined;
  let imageBase64: string | undefined;
  let imageMimeType: string | undefined;

  // 1. Check for /start LINK-... or SHOP-... pairing code
  const pairingCode = extractPairingCode(text);
  if (pairingCode) {
    const target = findPairingTarget(pairingCode);
    if (target) {
      const existingIdx = target.reg.pairedSenders.findIndex(
        (p) =>
          p.channel === 'telegram' &&
          (p.botKey ?? 'owner') === botKey &&
          normalizeHandle(p.senderHandle) === normalizeHandle(senderHandle),
      );
      const record = {
        channel: 'telegram' as const,
        botKey,
        senderHandle,
        senderName,
        agentId: target.agent.id,
        workerId: target.worker?.id,
        pairedAtIso: new Date().toISOString(),
      };
      if (existingIdx >= 0) {
        target.reg.pairedSenders[existingIdx] = record;
      } else {
        target.reg.pairedSenders.unshift(record);
      }
      persistedPairingsByBusiness.set(target.reg.businessId, target.reg.pairedSenders);
      persistPairingsToDisk();

      const quota = canUseChannelChat(target.reg.billing, 'telegram');
      const remainingText =
        quota.limit === null
          ? 'Unlimited chats (Business Pro)'
          : `${quota.remaining}/${quota.limit} Telegram chats remaining`;

      const reply = target.isShopCustomer
        ? `[${botMeta.displayName} · ${target.reg.businessContext.businessName}] Welcome ${senderName}! Ask for any product price, check what is in stock, or send what you want to order. (${remainingText})`
        : `[${botMeta.displayName}] Connected! You are now linked to "${target.reg.businessContext.businessName}" via "${target.agent.name}". ${remainingText}.`;
      await sendTelegramReply(botToken, chatId, reply);
      return {
        status: 'paired',
        botKey,
        businessId: target.reg.businessId,
        agentId: target.agent.id,
        reply,
      };
    }

    const notFoundReply = `[${botMeta.displayName}] Pairing code "${pairingCode}" was not found. Open KAGUA DESK to copy or scan a fresh QR link.`;
    await sendTelegramReply(botToken, chatId, notFoundReply);
    return { status: 'pairing_not_found', reply: notFoundReply };
  }

  // Handle bare /start without a pairing code gracefully without spending a quota chat
  if (text.trim() === '/start') {
    const routeCheck = resolveSenderRoute('telegram', senderHandle, requestedAgentName, botKey);
    const bizName = routeCheck.reg?.businessContext.businessName;
    const agentName = routeCheck.agent?.name;
    const welcome =
      botKey === 'shop'
        ? `[${botMeta.displayName}] Welcome ${senderName}!${bizName ? ` Shopping with "${bizName}".` : ''} Ask me about any product, price, delivery, or tell me what you'd like to order.`
        : bizName && agentName
          ? `[${botMeta.displayName}] Welcome ${senderName}! Connected to "${bizName}" (${botMeta.whenToUse}). Send text, a voice note, a photo, or a PDF receipt anytime.`
          : `[${botMeta.displayName}] Welcome ${senderName}! Scan your business's QR code in KAGUA DESK to link this bot.`;
    await sendTelegramReply(botToken, chatId, welcome);
    return { status: 'welcome', botKey, reply: welcome };
  }

  const voiceFileId = msg.voice?.file_id || msg.audio?.file_id;
  if (voiceFileId) {
    const media = await fetchTelegramFileBase64(
      botToken,
      voiceFileId,
      msg.voice?.mime_type || msg.audio?.mime_type || 'audio/ogg',
    );
    if (media) {
      audioBase64 = media.base64;
      audioMimeType = msg.voice?.mime_type || msg.audio?.mime_type || media.mimeType;
    }
  } else if (msg.photo && msg.photo.length > 0) {
    const largest = msg.photo[msg.photo.length - 1];
    if (largest.file_id) {
      const media = await fetchTelegramFileBase64(botToken, largest.file_id, 'image/jpeg');
      if (media) {
        imageBase64 = media.base64;
        imageMimeType = media.mimeType;
      }
    }
  } else if (msg.document?.file_id) {
    const docMime = msg.document.mime_type || '';
    const docName = (msg.document.file_name || '').toLowerCase();
    const isImageOrPdf =
      docMime.startsWith('image/') ||
      docMime === 'application/pdf' ||
      /\.(jpg|jpeg|png|webp|gif|pdf)$/.test(docName);
    const isAudioDoc =
      docMime.startsWith('audio/') || /\.(ogg|oga|mp3|wav|m4a|aac|webm)$/.test(docName);

    if (isImageOrPdf) {
      const media = await fetchTelegramFileBase64(
        botToken,
        msg.document.file_id,
        docMime || undefined,
      );
      if (media) {
        imageBase64 = media.base64;
        imageMimeType = docMime || media.mimeType;
      }
    } else if (isAudioDoc) {
      const media = await fetchTelegramFileBase64(
        botToken,
        msg.document.file_id,
        docMime || undefined,
      );
      if (media) {
        audioBase64 = media.base64;
        audioMimeType = docMime || media.mimeType;
      }
    }
  }

  if (!text.trim() && !audioBase64 && !imageBase64) {
    const unsupportedReply =
      `[${botMeta.displayName}] I could not read that attachment format yet. Please send a text message, voice note, photo, or PDF receipt/invoice.`;
    await sendTelegramReply(botToken, chatId, unsupportedReply);
    return { status: 'unsupported_media', botKey, reply: unsupportedReply };
  }

  const route = resolveSenderRoute('telegram', senderHandle, requestedAgentName, botKey);
  const activeReg = route.reg;

  // 2. Enforce plan chat quota before running AI
  if (activeReg) {
    const quota = canUseChannelChat(activeReg.billing, 'telegram');
    if (!quota.allowed) {
      const plan = PLANS[activeReg.billing.planTier];
      const limitMsg = `[KAGUA DESK] Your "${plan.name}" plan limit of ${quota.limit} Telegram chats has been reached for ${activeReg.businessContext.businessName}. Ask the business owner to upgrade in KAGUA DESK Plans & Billing.`;
      await sendTelegramReply(botToken, chatId, limitMsg);
      return { status: 'quota_exceeded', botKey, reply: limitMsg };
    }
  }

  const tgAgent = route.agent;
  const tgAgentName = tgAgent?.name || requestedAgentName || botMeta.displayName;
  const tgContext: BusinessAgentContext = activeReg
    ? {
        ...activeReg.businessContext,
        agentProfile: {
          name: tgAgentName,
          role: tgAgent?.role || botMeta.whenToUse,
          instructions:
            tgAgent?.instructions ||
            `${botMeta.whenToUse}. Extract receipts, product photos, stock counts, and field updates accurately.`,
          allowedCapabilities: tgAgent?.allowedCapabilities ?? botMeta.capabilities,
          shopCustomerOnly: botKey === 'shop' || tgAgent?.id === '__shop_customer__',
        },
      }
    : {
        ...getDefaultWebhookBusinessContext(),
        agentProfile: {
          name: tgAgentName,
          role: botMeta.whenToUse,
          instructions: `${botMeta.whenToUse}.`,
          allowedCapabilities: botMeta.capabilities,
          shopCustomerOnly: botKey === 'shop',
        },
      };

  const result = await runKaguaAgentTurn({
    channel: 'telegram',
    senderName: botKey === 'shop' ? senderName : route.worker?.name || senderName,
    senderHandle,
    text,
    audioBase64,
    audioMimeType,
    imageBase64,
    imageMimeType,
    conversationHistory: history,
    businessContext: tgContext,
  });

  if (activeReg) {
    activeReg.billing.telegramChatsUsed += 1;
  }

  history.push({ role: 'user', text: text || result.transcript || '[Media]' });
  history.push({ role: 'assistant', text: result.reply });
  webhookConversations.set(sessionKey, history.slice(-8));

  let savedMediaUrl: string | undefined;
  let savedMediaType: string | undefined = imageMimeType || audioMimeType;
  if (imageBase64) {
    try {
      const savedMedia = await saveBase64MediaToDisk(imageBase64, imageMimeType, 'proof');
      savedMediaUrl = savedMedia.url;
      savedMediaType = savedMedia.mimeType;
    } catch (mediaErr) {
      console.warn('Could not persist inbound Telegram media:', mediaErr);
    }
  }

  const eventRecord: WebhookEventRecord = {
    id: `wh_tg_${botKey}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    businessId: activeReg?.businessId,
    channel: 'telegram',
    agentId: tgAgent?.id,
    agentName: tgAgentName,
    senderName: botKey === 'shop' ? senderName : route.worker?.name || senderName,
    senderHandle,
    rawText: text || undefined,
    voiceTranscript: result.transcript,
    hasMedia: Boolean(audioBase64 || imageBase64),
    mediaUrl: savedMediaUrl,
    mediaType: savedMediaType,
    receivedAt: new Date().toISOString(),
    result,
  };
  pushWebhookEvent(eventRecord);

  await sendTelegramReply(botToken, chatId, result.reply);
  await sendTelegramProductCards(botToken, chatId, result.productCards);
  await sendTelegramResourceCards(botToken, chatId, result.resourceLinks);

  return { status: 'processed', botKey, event: eventRecord };
}

function startPollingForBot(botKey: TelegramBotRoleKey): void {
  const state = botStates[botKey];
  const initialToken = getBotToken(botKey);
  if (!initialToken || process.env.TELEGRAM_MODE === 'webhook') {
    return;
  }
  if (state.pollingStarted) return;
  state.pollingStarted = true;

  void (async () => {
    await refreshTelegramBotInfo(botKey);

    try {
      await fetch(
        `https://api.telegram.org/bot${initialToken}/deleteWebhook?drop_pending_updates=false`,
        { signal: AbortSignal.timeout(8000) },
      );
    } catch {
      // ignore transient startup check
    }

    state.pollingActive = true;
    let consecutiveFailures = 0;
    console.log(
      `KAGUA DESK [${botKey}] polling active${state.detectedUsername ? ` (${state.detectedUsername})` : ''}`,
    );

    while (getBotToken(botKey) && process.env.TELEGRAM_MODE !== 'webhook') {
      const currentToken = getBotToken(botKey)!;
      try {
        const res = await fetch(
          `https://api.telegram.org/bot${currentToken}/getUpdates?offset=${state.offset}&timeout=10&allowed_updates=${encodeURIComponent(JSON.stringify(['message']))}`,
          {
            headers: { Connection: 'close' },
            signal: AbortSignal.timeout(18000),
          },
        );

        if (res.status === 401 || res.status === 404) {
          state.error = `Invalid bot token (HTTP ${res.status})`;
          state.pollingActive = false;
          await new Promise((r) => setTimeout(r, 15000));
          continue;
        }

        if (res.status === 409) {
          await fetch(
            `https://api.telegram.org/bot${currentToken}/deleteWebhook?drop_pending_updates=false`,
          ).catch(() => {});
          await new Promise((r) => setTimeout(r, 3000));
          continue;
        }

        const data = (await res.json()) as {
          ok?: boolean;
          result?: TelegramUpdatePayload[];
          description?: string;
        };

        if (!data.ok) {
          state.error = data.description || 'Telegram getUpdates failed';
          await new Promise((r) => setTimeout(r, 5000));
          continue;
        }

        consecutiveFailures = 0;
        state.error = null;
        state.pollingActive = true;

        for (const update of data.result ?? []) {
          if (typeof update.update_id === 'number') {
            state.offset = Math.max(state.offset, update.update_id + 1);
          }
          try {
            await processTelegramUpdate(update, undefined, botKey);
          } catch (err) {
            console.error(`Error processing [${botKey}] Telegram update:`, err);
          }
        }
      } catch (err) {
        consecutiveFailures += 1;
        const msg = err instanceof Error ? err.message : 'network timeout';
        if (consecutiveFailures >= 3) {
          state.error = `Reconnecting to Telegram (${msg})`;
        }
        const delayMs = Math.min(30000, 2000 * 2 ** Math.min(consecutiveFailures - 1, 4));
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }

    state.pollingActive = false;
    state.pollingStarted = false;
  })();
}

export function startTelegramPolling(): void {
  if (process.env.TELEGRAM_MODE === 'webhook') return;
  for (const botKey of TELEGRAM_BOT_ORDER) {
    startPollingForBot(botKey);
  }
}

// Telegram Bot API Webhook (Multi-Bot Central Router + Quota Enforcer)
apiRouter.post('/webhooks/telegram/:botKey?', async (req: Request, res: Response) => {
  try {
    const expectedSecret = process.env.TELEGRAM_SECRET_TOKEN;
    if (expectedSecret) {
      const receivedSecret = req.header('x-telegram-bot-api-secret-token');
      if (receivedSecret !== expectedSecret) {
        res.status(401).json({ error: 'Invalid Telegram secret token' });
        return;
      }
    }

    const rawKey = String(req.params.botKey || req.query.bot || 'owner').toLowerCase();
    const botKey: TelegramBotRoleKey = TELEGRAM_BOT_ORDER.includes(rawKey as TelegramBotRoleKey)
      ? (rawKey as TelegramBotRoleKey)
      : 'owner';

    const requestedAgentName =
      typeof req.query.agentName === 'string' && req.query.agentName.trim()
        ? req.query.agentName.trim()
        : undefined;

    const result = await processTelegramUpdate(
      req.body as TelegramUpdatePayload,
      requestedAgentName,
      botKey,
    );
    res.status(200).json(result);
  } catch (error) {
    console.error('Telegram webhook error:', error);
    const message = error instanceof Error ? error.message : 'Telegram webhook error';
    res.status(500).json({ error: message });
  }
});

// Live webhook event feed for syncing external messages into the owner dashboard
apiRouter.get('/webhooks/events', (_req: Request, res: Response) => {
  res.json({ events: recentWebhookEvents });
});

apiRouter.post('/webhooks/events/:id/ack', (req: Request, res: Response) => {
  const { id } = req.params;
  const found = recentWebhookEvents.find((e) => e.id === id);
  if (found) {
    found.imported = true;
  }
  res.json({ ok: true });
});

// Helper to convert currency strings cleanly
export type { CurrencyCode };
