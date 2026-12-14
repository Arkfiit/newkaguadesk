import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronsUpDown,
  X,
} from 'lucide-react';
import {
  AnimatedBotIcon,
  AnimatedBuildingIcon,
  AnimatedCpuIcon,
  AnimatedFileSpreadsheetIcon,
  AnimatedLayoutDashboardIcon,
  AnimatedMenuIcon,
  AnimatedPhoneCallIcon,
  AnimatedPlusIcon,
  AnimatedReceiptTextIcon,
  AnimatedSettingsIcon,
  AnimatedStoreIcon,
  AnimatedUsersIcon,
  AnimatedVideoResourcesIcon,
  type AnimatedIconProps,
} from './components/AnimatedIcons.tsx';
import { AgentSimulator } from './components/AgentSimulator.tsx';
import { AgentsHubTab } from './components/AgentsHubTab.tsx';
import { AuthDialog } from './components/AuthDialog.tsx';
import { CallCenterTab } from './components/CallCenterTab.tsx';
import { DirectoryQuotesTab } from './components/DirectoryQuotesTab.tsx';
import { FastImage } from './components/FastImage.tsx';
import {
  DocumentFormSheet,
  DocumentPreviewSheet,
  InvoicesReceiptsTab,
} from './components/InvoicesReceiptsTab.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import {
  ItemFormSheet,
  NewBusinessSheet,
  PartyFormSheet,
  QuotationFormSheet,
  SettingsSheet,
  TransactionFormSheet,
} from './components/LedgerModals.tsx';
import { LedgerTab } from './components/LedgerTab.tsx';
import { OnboardingFlow, type OnboardingPayload } from './components/OnboardingFlow.tsx';
import { OverviewTab } from './components/OverviewTab.tsx';
import { ProductsShopTab } from './components/ProductsShopTab.tsx';
import { ProofDrawer } from './components/ProofDrawer.tsx';
import { ResourcesTab } from './components/ResourcesTab.tsx';
import { StorefrontPage } from './components/StorefrontPage.tsx';
import type { PlatformChannelConfig } from './components/ConnectChannelModal.tsx';
import { PlansBillingModal } from './components/PlansBillingModal.tsx';
import {
  buildKampalaHardwareSeed,
  buildSecondDemoBusinessSeed,
  type BusinessWorkspaceData,
} from './data/seedKampalaHardware.ts';
import {
  formatMoney,
  isWithinPeriod,
  makeSafeId,
  slugifyBusinessName,
} from './lib/currency.ts';
import {
  buildTelegramConnectLink,
  defaultCapabilitiesForAgent,
  getAgentMetaMap,
  getBusinessBillingState,
  makePairingCode,
  makeShopPairingCode,
  PLANS,
  saveAgentMeta,
  saveBusinessBillingState,
  TELEGRAM_BOT_ROLE_META,
} from './lib/plans.ts';
import {
  auth,
  createBusinessInFirestore,
  createDocumentInFirestore,
  createProofLogInFirestore,
  createQuotationInFirestore,
  createReceiptEmailInFirestore,
  createShopOrderInFirestore,
  createTransactionInFirestore,
  deleteResourceInFirestore,
  loadPublicStorefrontFromFirestore,
  loadUserAvatarFromFirestore,
  loadUserCloudState,
  loadWorkspaceFromFirestore,
  logOut,
  reviewProofAndTransactionInFirestore,
  saveAgentInFirestore,
  saveBusinessSettingsInFirestore,
  saveItemInFirestore,
  saveLocalResources,
  savePartyInFirestore,
  saveResourceInFirestore,
  saveUserAvatarInFirestore,
  saveWorkerInFirestore,
  seedDemoWorkspacesForUser,
  syncPublicStorefrontInFirestore,
  updateDocumentPaymentInFirestore,
  updateItemStockInFirestore,
  updateQuotationStatusInFirestore,
  updateShopOrderStatusInFirestore,
} from './lib/firebase.ts';
import type {
  AgentConfig,
  AgentMutationPayload,
  AgentTurnResponse,
  BusinessBillingState,
  BusinessDocument,
  BusinessProfile,
  BusinessResource,
  CurrencyCode,
  DocumentLineItem,
  Item,
  LedgerTransaction,
  Party,
  PaymentMethod,
  PlanTierId,
  ProofLog,
  PublicStorefrontData,
  Quotation,
  ReceiptEmailLog,
  ShopOrder,
  TimePeriod,
  WebhookEventRecord,
  WorkerContact,
} from './types/kagua.ts';

function ownerAvatarStorageKey(uid?: string): string {
  return `kagua_owner_avatar_${uid || 'demo'}`;
}

type NavTab =
  | 'overview'
  | 'shop'
  | 'ledger'
  | 'invoices'
  | 'directory'
  | 'resources'
  | 'agents'
  | 'agent'
  | 'call_center';

function buildInitialDemoWorkspaces(): BusinessWorkspaceData[] {
  return [
    buildKampalaHardwareSeed('demo-owner'),
    buildSecondDemoBusinessSeed('demo-owner'),
  ];
}

export default function App() {
  const initialWorkspaces = useMemo(() => buildInitialDemoWorkspaces(), []);

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [authDialogOpen, setAuthDialogOpen] = useState(false);

  const [workspaces, setWorkspaces] = useState<BusinessWorkspaceData[]>(initialWorkspaces);
  const [activeBusinessId, setActiveBusinessId] = useState<string>(initialWorkspaces[0].business.id);

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.business.id === activeBusinessId) ?? workspaces[0],
    [workspaces, activeBusinessId],
  );

  const {
    business,
    agents,
    workers,
    receiptEmails,
    items,
    parties,
    transactions,
    quotations,
    documents,
    shopOrders,
    proofLogs,
    resources,
  } = activeWorkspace;

  const [urlShopSlug, setUrlShopSlug] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('shop');
  });
  const [previewShopSlug, setPreviewShopSlug] = useState<string | null>(null);
  const [remoteStorefront, setRemoteStorefront] = useState<PublicStorefrontData | null>(null);
  const [remoteStorefrontLoading, setRemoteStorefrontLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [period, setPeriod] = useState<TimePeriod>('today');
  const [refreshing, setRefreshing] = useState(false);
  const [simTarget, setSimTarget] = useState<{
    agentId: string | null;
    workerId: string | null;
    promptText?: string | null;
  }>({
    agentId: null,
    workerId: null,
    promptText: null,
  });

  // Modals & Drawers
  const [inspectingProof, setInspectingProof] = useState<ProofLog | null>(null);
  const [txModalKind, setTxModalKind] = useState<'sale' | 'purchase' | 'expense' | null>(null);
  const [docFormType, setDocFormType] = useState<'invoice' | 'receipt' | null>(null);
  const [previewDoc, setPreviewDoc] = useState<BusinessDocument | null>(null);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [businessMenuOpen, setBusinessMenuOpen] = useState(false);
  const [mobileBusinessSheetOpen, setMobileBusinessSheetOpen] = useState(false);
  const [hoveredNav, setHoveredNav] = useState<string | null>(null);
  const [itemModalState, setItemModalState] = useState<{ open: boolean; item: Item | null }>({
    open: false,
    item: null,
  });
  const [partyModalState, setPartyModalState] = useState<{
    open: boolean;
    type: 'customer' | 'supplier';
    party: Party | null;
  }>({ open: false, type: 'customer', party: null });
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newBusinessOpen, setNewBusinessOpen] = useState(false);
  const [plansModalOpen, setPlansModalOpen] = useState(false);
  const [billingState, setBillingState] = useState<BusinessBillingState>(() =>
    getBusinessBillingState(initialWorkspaces[0].business.id),
  );
  const [platformChannels, setPlatformChannels] = useState<PlatformChannelConfig>({
    whatsappNumber: '+256 700 800 900',
    telegramBotUsername: '@Kaguadeskbot',
    whatsappLiveConfigured: false,
    telegramLiveConfigured: false,
  });
  const [toast, setToast] = useState<string | null>(null);
  const [ownerAvatarUrl, setOwnerAvatarUrl] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return localStorage.getItem(ownerAvatarStorageKey()) ?? '';
  });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3400);
  }, []);

  const updateActiveWorkspace = useCallback(
    (updater: (ws: BusinessWorkspaceData) => BusinessWorkspaceData) => {
      setWorkspaces((prev) =>
        prev.map((ws) => (ws.business.id === activeWorkspace.business.id ? updater(ws) : ws)),
      );
    },
    [activeWorkspace.business.id],
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
      if (nextUser) {
        setAuthDialogOpen(false);
        setSyncingCloud(true);
        try {
          const [cloudState, cloudAvatar] = await Promise.all([
            loadUserCloudState(nextUser),
            loadUserAvatarFromFirestore(nextUser.uid),
          ]);
          const localAvatar =
            typeof window !== 'undefined'
              ? localStorage.getItem(ownerAvatarStorageKey(nextUser.uid)) ?? ''
              : '';
          setOwnerAvatarUrl(cloudAvatar || localAvatar || nextUser.photoURL || '');
          if (cloudState.needsOnboarding) {
            setNeedsOnboarding(true);
          } else if (cloudState.workspaces.length > 0) {
            setWorkspaces(cloudState.workspaces);
            setActiveBusinessId(cloudState.workspaces[0].business.id);
            setNeedsOnboarding(false);
            setDemoMode(false);
            showToast(`Synced ${cloudState.workspaces.length} business workspaces`);
          }
        } catch (err) {
          console.error(err);
          showToast('Cloud sync failed; continuing in local workspace mode');
        } finally {
          setSyncingCloud(false);
        }
      } else {
        setNeedsOnboarding(false);
        if (typeof window !== 'undefined') {
          setOwnerAvatarUrl(localStorage.getItem(ownerAvatarStorageKey()) ?? '');
        }
      }
    });
    return unsub;
  }, [showToast]);

  const enrichedAgents = useMemo(() => {
    const metaMap = getAgentMetaMap(business.id);
    return agents.map((ag) => {
      const stored = metaMap[ag.id];
      return {
        ...ag,
        allowedCapabilities: stored?.allowedCapabilities ?? defaultCapabilitiesForAgent(ag),
        pairingCode:
          stored?.pairingCode ||
          ag.pairingCode ||
          makePairingCode(business.name, ag.name, ag.id),
      };
    });
  }, [agents, business.id, business.name]);

  useEffect(() => {
    setBillingState(getBusinessBillingState(business.id));
  }, [business.id]);

  const importedWebhookIdsRef = useRef<Set<string>>(new Set());

  const refreshChannelConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/channels/telegram/refresh', { method: 'POST' });
      if (!res.ok) return;
      const cfg = (await res.json()) as PlatformChannelConfig;
      if (cfg && typeof cfg.whatsappNumber === 'string') {
        setPlatformChannels(cfg);
      }
    } catch {
      // ignore offline startup check
    }
  }, []);

  useEffect(() => {
    void fetch('/api/channels/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg) => {
        if (cfg && typeof cfg.whatsappNumber === 'string') {
          setPlatformChannels(cfg as PlatformChannelConfig);
        }
      })
      .catch(() => {
        // ignore offline startup check
      });
  }, []);

  const handleSelectPlan = useCallback(
    (tier: PlanTierId) => {
      const next: BusinessBillingState = {
        ...billingState,
        planTier: tier,
      };
      setBillingState(next);
      saveBusinessBillingState(business.id, next);
      showToast(`Switched ${business.name} to ${PLANS[tier].name} plan`);
    },
    [billingState, business.id, business.name, showToast],
  );

  const handleChannelChatConsumed = useCallback(
    (channel: 'whatsapp' | 'telegram') => {
      setBillingState((prev) => {
        const next: BusinessBillingState = {
          ...prev,
          whatsappChatsUsed:
            channel === 'whatsapp' ? prev.whatsappChatsUsed + 1 : prev.whatsappChatsUsed,
          telegramChatsUsed:
            channel === 'telegram' ? prev.telegramChatsUsed + 1 : prev.telegramChatsUsed,
        };
        saveBusinessBillingState(business.id, next);
        return next;
      });
    },
    [business.id],
  );

  const activeShopSlug = previewShopSlug ?? urlShopSlug;

  const matchedWorkspaceForShop = useMemo(() => {
    if (!activeShopSlug) return null;
    const normalized = activeShopSlug.toLowerCase();
    return (
      workspaces.find(
        (ws) =>
          (ws.business.shopSlug || slugifyBusinessName(ws.business.name)).toLowerCase() ===
          normalized,
      ) ?? null
    );
  }, [activeShopSlug, workspaces]);

  useEffect(() => {
    if (!urlShopSlug || matchedWorkspaceForShop) {
      setRemoteStorefront(null);
      return;
    }
    let cancelled = false;
    setRemoteStorefrontLoading(true);
    void loadPublicStorefrontFromFirestore(urlShopSlug)
      .then((res) => {
        if (!cancelled) setRemoteStorefront(res);
      })
      .finally(() => {
        if (!cancelled) setRemoteStorefrontLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [urlShopSlug, matchedWorkspaceForShop]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      if (user) {
        const refreshed = await loadWorkspaceFromFirestore(business.id, user.uid);
        updateActiveWorkspace(() => refreshed);
      }
      showToast('Overview refreshed');
    } finally {
      setRefreshing(false);
    }
  };

  const handleSignIn = async () => {
    setAuthDialogOpen(true);
  };

  const handleSignOut = async () => {
    await logOut();
    const demo = buildInitialDemoWorkspaces();
    setWorkspaces(demo);
    setActiveBusinessId(demo[0].business.id);
    setNeedsOnboarding(false);
    setDemoMode(false);
    setSettingsOpen(false);
    showToast('Signed out');
  };

  const handleCompleteOnboarding = async (payload: OnboardingPayload) => {
    if (!user) return;
    const newOwnerId = user.uid;
    const newBizId = makeSafeId('biz');
    const resolvedSlug = payload.shopSlug || slugifyBusinessName(payload.name);

    const newBusiness: BusinessProfile = {
      id: newBizId,
      ownerId: newOwnerId,
      name: payload.name,
      industry: payload.industry,
      country: payload.country,
      city: payload.city,
      defaultCurrency: payload.defaultCurrency,
      highValueThreshold: payload.highValueThreshold,
      whatsappHandle: payload.whatsappHandle,
      telegramHandle: payload.telegramHandle,
      logoUrl: payload.logoUrl,
      shopSlug: resolvedSlug,
      shopHeadline: payload.shopHeadline,
      shopDescription: payload.shopDescription,
      shopBannerUrl: '/src/assets/images/shop_hero_hardware_1797048321704.jpg',
      shopPublished: true,
      acceptedPayments: payload.acceptedPayments,
      momoPayInfo: payload.momoPayInfo,
      airtelPayInfo: payload.airtelPayInfo,
      bankTransferInfo: payload.bankTransferInfo,
      deliveryInfo: payload.deliveryInfo,
      paymentInstructions: `Pay via ${payload.acceptedPayments.join(', ')} upon AI Agent confirmation.`,
      seeded: true,
    };

    const initialAgent: AgentConfig = {
      id: makeSafeId('agent'),
      ownerId: newOwnerId,
      name: payload.agentName,
      role: 'Shop Orders, Counter Sales & Receipts AI Agent',
      channel: payload.agentChannel,
      channelHandle:
        payload.agentChannel === 'whatsapp'
          ? payload.whatsappHandle || 'WhatsApp Business AI Line'
          : payload.telegramHandle || '@KaguaBot',
      instructions:
        'Pick products & exact prices from Products & Shop, confirm shop orders, log sales, share product videos & payment QRs, and dispatch email receipts.',
      status: 'active',
    };

    const starterItems: Item[] = payload.seedStarterCatalog
      ? buildKampalaHardwareSeed(newOwnerId)
          .items.slice(0, 4)
          .map((it) => ({
            ...it,
            id: makeSafeId('item'),
            ownerId: newOwnerId,
            currency: payload.defaultCurrency,
          }))
      : [];

    const newWorkspace: BusinessWorkspaceData = {
      business: newBusiness,
      agents: [initialAgent],
      workers: [],
      receiptEmails: [],
      items: starterItems,
      parties: [],
      transactions: [],
      quotations: [],
      documents: [],
      shopOrders: [],
      proofLogs: [],
      resources: [],
    };

    await createBusinessInFirestore(newBusiness, initialAgent);
    for (const stItem of starterItems) {
      await saveItemInFirestore(newBizId, stItem, true);
    }
    await syncPublicStorefrontInFirestore(newBusiness, starterItems);

    setWorkspaces([newWorkspace]);
    setActiveBusinessId(newBizId);
    setSimTarget({ agentId: initialAgent.id, workerId: null, promptText: null });
    setActiveTab('overview');
    setNeedsOnboarding(false);
    setDemoMode(false);
    showToast(`Welcome to KAGUA DESK — ${newBusiness.name} is ready`);
  };

  const handleUseDemoWorkspacesFromOnboarding = async () => {
    if (!user) return;
    const seeded = await seedDemoWorkspacesForUser(user);
    if (seeded.length > 0) {
      setWorkspaces(seeded);
      setActiveBusinessId(seeded[0].business.id);
    }
    setActiveTab('overview');
    setNeedsOnboarding(false);
    setDemoMode(false);
    showToast('Loaded sample multi-business workspaces');
  };

  const findMatchingItem = (itemName?: string, itemSku?: string): Item | undefined => {
    if (itemSku) {
      const bySku = items.find((i) => i.sku.toLowerCase() === itemSku.toLowerCase());
      if (bySku) return bySku;
    }
    if (!itemName) return undefined;
    const target = itemName.toLowerCase();
    return (
      items.find((i) => i.name.toLowerCase() === target) ??
      items.find(
        (i) =>
          i.name.toLowerCase().includes(target) ||
          target.includes(i.name.toLowerCase().split(' ')[0]),
      )
    );
  };

  const ownerId = user?.uid ?? business.ownerId;

  const handleSaveOwnerAvatar = async (nextUrl: string) => {
    const trimmed = nextUrl.trim();
    setOwnerAvatarUrl(trimmed);
    if (typeof window !== 'undefined') {
      if (trimmed) {
        localStorage.setItem(ownerAvatarStorageKey(user?.uid), trimmed);
      } else {
        localStorage.removeItem(ownerAvatarStorageKey(user?.uid));
      }
    }
    if (user) {
      await saveUserAvatarInFirestore(user.uid, trimmed);
    }
    showToast(trimmed ? 'Owner profile photo updated' : 'Owner profile photo removed');
  };

  const handleCreateBusiness = async (data: {
    name: string;
    industry: string;
    country: string;
    city: string;
    defaultCurrency: CurrencyCode;
    highValueThreshold: number;
    agentName: string;
    agentChannel: 'whatsapp' | 'telegram';
    whatsappHandle?: string;
    telegramHandle?: string;
    logoUrl?: string;
    shopSlug: string;
    seedStarterCatalog?: boolean;
  }) => {
    const newOwnerId = user?.uid ?? 'demo-owner';
    const newBizId = makeSafeId('biz');
    const resolvedSlug = data.shopSlug || slugifyBusinessName(data.name);

    const newBusiness: BusinessProfile = {
      id: newBizId,
      ownerId: newOwnerId,
      name: data.name,
      industry: data.industry,
      country: data.country,
      city: data.city,
      defaultCurrency: data.defaultCurrency,
      highValueThreshold: data.highValueThreshold,
      whatsappHandle: data.whatsappHandle,
      telegramHandle: data.telegramHandle,
      logoUrl: data.logoUrl,
      shopSlug: resolvedSlug,
      shopHeadline: `Shop Quality Supplies from ${data.name}`,
      shopDescription:
        'Browse live product prices and send your order directly to our WhatsApp AI Agent for instant confirmation and payment.',
      shopBannerUrl: '/src/assets/images/shop_hero_hardware_1797048321704.jpg',
      shopPublished: true,
      acceptedPayments: ['MTN MoMo', 'Airtel Money', 'Cash', 'Bank Transfer'],
      momoPayInfo: undefined,
      airtelPayInfo: undefined,
      bankTransferInfo: undefined,
      deliveryInfo: 'Same-day local delivery & counter pickup',
      paymentInstructions:
        'Pay via MTN MoMo, Airtel Money, Cash on Delivery, or Bank Transfer upon WhatsApp AI Agent confirmation.',
      seeded: true,
    };

    const initialAgent: AgentConfig = {
      id: makeSafeId('agent'),
      ownerId: newOwnerId,
      name: data.agentName,
      role: 'Shop Orders, Counter Sales & Receipts AI Agent',
      channel: data.agentChannel,
      channelHandle:
        data.agentChannel === 'whatsapp'
          ? data.whatsappHandle || 'WhatsApp Business AI Line'
          : data.telegramHandle || '@KaguaBot',
      instructions:
        'Pick products & exact prices from Products & Shop, confirm shop orders, log sales, update product photos/prices, and dispatch email receipts.',
      status: 'active',
    };

    const starterItems: Item[] = data.seedStarterCatalog
      ? buildKampalaHardwareSeed(newOwnerId)
          .items.slice(0, 4)
          .map((it) => ({
            ...it,
            id: makeSafeId('item'),
            ownerId: newOwnerId,
            currency: data.defaultCurrency,
          }))
      : [];

    const newWorkspace: BusinessWorkspaceData = {
      business: newBusiness,
      agents: [initialAgent],
      workers: [],
      receiptEmails: [],
      items: starterItems,
      parties: [],
      transactions: [],
      quotations: [],
      documents: [],
      shopOrders: [],
      proofLogs: [],
      resources: [],
    };

    setWorkspaces((prev) => [...prev, newWorkspace]);
    setActiveBusinessId(newBizId);
    setSimTarget({ agentId: initialAgent.id, workerId: null });
    if (user) {
      await createBusinessInFirestore(newBusiness, initialAgent);
      for (const stItem of starterItems) {
        await saveItemInFirestore(newBizId, stItem, true);
      }
      await syncPublicStorefrontInFirestore(newBusiness, starterItems);
    }
    showToast(`Created ${newBusiness.name} & Products & Shop`);
  };

  const handleSaveAgent = async (
    data: Omit<AgentConfig, 'id' | 'ownerId'>,
    existingId?: string,
  ) => {
    const isNew = !existingId;
    const agentId = existingId ?? makeSafeId('agent');
    const pairingCode =
      data.pairingCode || makePairingCode(business.name, data.name, agentId);
    const allowedCapabilities = defaultCapabilitiesForAgent({
      name: data.name,
      role: data.role,
      allowedCapabilities: data.allowedCapabilities,
    });
    const agent: AgentConfig = {
      id: agentId,
      ownerId,
      ...data,
      allowedCapabilities,
      pairingCode,
    };
    saveAgentMeta(business.id, agentId, {
      allowedCapabilities,
      pairingCode,
    });
    updateActiveWorkspace((ws) => ({
      ...ws,
      agents: isNew ? [agent, ...ws.agents] : ws.agents.map((a) => (a.id === agent.id ? agent : a)),
    }));
    if (user) {
      await saveAgentInFirestore(business.id, agent, isNew);
    }
    showToast(isNew ? `Created agent ${agent.name}` : `Updated ${agent.name}`);
  };

  const handleSaveWorker = async (
    data: Omit<WorkerContact, 'id' | 'ownerId'>,
    existingId?: string,
  ) => {
    const isNew = !existingId;
    const worker: WorkerContact = {
      id: existingId ?? makeSafeId('worker'),
      ownerId,
      ...data,
    };
    updateActiveWorkspace((ws) => ({
      ...ws,
      workers: isNew
        ? [worker, ...ws.workers]
        : ws.workers.map((w) => (w.id === worker.id ? worker : w)),
    }));
    if (user) {
      await saveWorkerInFirestore(business.id, worker, isNew);
    }
    showToast(isNew ? `Connected worker ${worker.name}` : `Updated ${worker.name}`);
  };

  const handleSaveResource = async (resource: BusinessResource, isNew: boolean) => {
    const nextList = isNew
      ? [resource, ...resources]
      : resources.map((r) => (r.id === resource.id ? resource : r));
    updateActiveWorkspace((ws) => ({
      ...ws,
      resources: nextList,
    }));
    saveLocalResources(business.id, nextList);
    if (user) {
      await saveResourceInFirestore(business.id, resource, isNew);
    }
    showToast(isNew ? `Added resource: ${resource.title}` : `Updated ${resource.title}`);
  };

  const handleDeleteResource = async (resourceId: string) => {
    const target = resources.find((r) => r.id === resourceId);
    const nextList = resources.filter((r) => r.id !== resourceId);
    updateActiveWorkspace((ws) => ({
      ...ws,
      resources: nextList,
    }));
    saveLocalResources(business.id, nextList);
    if (user) {
      await deleteResourceInFirestore(business.id, resourceId);
    }
    showToast(target ? `Removed ${target.title}` : 'Removed resource');
  };

  const handleAddManualTransaction = async (data: {
    kind: 'sale' | 'purchase' | 'expense';
    title: string;
    amount: number;
    currency: CurrencyCode;
    paymentMethod: PaymentMethod;
    partyName?: string;
    itemId?: string;
    quantity?: number;
    category?: string;
  }) => {
    const matchedItem = data.itemId ? items.find((i) => i.id === data.itemId) : undefined;
    const tx: LedgerTransaction = {
      id: makeSafeId('tx'),
      ownerId,
      kind: data.kind,
      title: data.title,
      category: data.category,
      partyName: data.partyName,
      itemId: matchedItem?.id,
      itemName: matchedItem?.name,
      quantity: data.quantity,
      unitPrice: matchedItem
        ? data.kind === 'purchase'
          ? matchedItem.costPrice
          : matchedItem.sellingPrice
        : undefined,
      amount: data.amount,
      currency: data.currency,
      paymentMethod: data.paymentMethod,
      status: 'posted',
      channel: 'manual',
      occurredAt: new Date().toISOString(),
    };

    updateActiveWorkspace((ws) => {
      let nextItems = ws.items;
      if (matchedItem && data.quantity) {
        const delta =
          data.kind === 'sale' ? -data.quantity : data.kind === 'purchase' ? data.quantity : 0;
        if (delta !== 0) {
          const nextQty = Math.max(0, matchedItem.stockQty + delta);
          nextItems = ws.items.map((i) =>
            i.id === matchedItem.id ? { ...i, stockQty: nextQty } : i,
          );
        }
      }
      return {
        ...ws,
        transactions: [tx, ...ws.transactions],
        items: nextItems,
      };
    });

    if (user) {
      if (matchedItem && data.quantity) {
        const delta =
          data.kind === 'sale' ? -data.quantity : data.kind === 'purchase' ? data.quantity : 0;
        if (delta !== 0) {
          await updateItemStockInFirestore(
            business.id,
            matchedItem.id,
            Math.max(0, matchedItem.stockQty + delta),
          );
        }
      }
      await createTransactionInFirestore(business.id, tx);
    }

    showToast(`Logged ${data.kind}: ${formatMoney(data.amount, data.currency)}`);
  };

  const handleAdjustStock = async (item: Item, delta: number) => {
    const nextQty = Math.max(0, item.stockQty + delta);
    const updatedItems = items.map((i) => (i.id === item.id ? { ...i, stockQty: nextQty } : i));
    updateActiveWorkspace((ws) => ({
      ...ws,
      items: updatedItems,
    }));
    if (user) {
      await updateItemStockInFirestore(business.id, item.id, nextQty);
      await syncPublicStorefrontInFirestore(business, updatedItems);
    }
  };

  const handleSaveItem = async (data: Omit<Item, 'id' | 'ownerId'>, existingId?: string) => {
    const isNew = !existingId;
    const item: Item = {
      id: existingId ?? makeSafeId('item'),
      ownerId,
      ...data,
    };
    const updatedItems = isNew
      ? [item, ...items]
      : items.map((i) => (i.id === item.id ? item : i));
    updateActiveWorkspace((ws) => ({
      ...ws,
      items: updatedItems,
    }));
    if (user) {
      await saveItemInFirestore(business.id, item, isNew);
      await syncPublicStorefrontInFirestore(business, updatedItems);
    }
    showToast(isNew ? `Added ${item.name} to Products & Shop` : `Updated ${item.name}`);
  };

  const handleToggleItemShopFlag = async (
    item: Item,
    field: 'publishedToShop' | 'featuredInShop',
  ) => {
    const nextValue =
      field === 'publishedToShop'
        ? !(item.publishedToShop !== false)
        : !Boolean(item.featuredInShop);
    const updatedItem: Item = { ...item, [field]: nextValue };
    const updatedItems = items.map((i) => (i.id === item.id ? updatedItem : i));
    updateActiveWorkspace((ws) => ({
      ...ws,
      items: updatedItems,
    }));
    if (user) {
      await saveItemInFirestore(business.id, updatedItem, false);
      await syncPublicStorefrontInFirestore(business, updatedItems);
    }
    showToast(
      field === 'publishedToShop'
        ? nextValue
          ? `${item.name} is now live in Online Shop`
          : `${item.name} hidden from Online Shop`
        : nextValue
          ? `${item.name} marked Featured`
          : `Removed Featured tag from ${item.name}`,
    );
  };

  const handleSaveParty = async (data: Omit<Party, 'id' | 'ownerId'>, existingId?: string) => {
    const isNew = !existingId;
    const party: Party = {
      id: existingId ?? makeSafeId('party'),
      ownerId,
      ...data,
    };
    updateActiveWorkspace((ws) => ({
      ...ws,
      parties: isNew ? [party, ...ws.parties] : ws.parties.map((p) => (p.id === party.id ? party : p)),
    }));
    if (user) {
      await savePartyInFirestore(business.id, party, isNew);
    }
    showToast(isNew ? `Saved ${party.name}` : `Updated ${party.name}`);
  };

  const handleCreateQuotation = async (data: {
    customerName: string;
    summary: string;
    totalAmount: number;
    currency: CurrencyCode;
    validDays: number;
  }) => {
    const validUntil = new Date(Date.now() + data.validDays * 86400000).toISOString().slice(0, 10);
    const quote: Quotation = {
      id: makeSafeId('qt'),
      ownerId,
      quoteNumber: `QT-2026-${String(quotations.length + 16).padStart(3, '0')}`,
      customerName: data.customerName,
      summary: data.summary,
      totalAmount: data.totalAmount,
      currency: data.currency,
      status: 'sent',
      validUntil,
      channel: 'manual',
    };
    updateActiveWorkspace((ws) => ({
      ...ws,
      quotations: [quote, ...ws.quotations],
    }));
    if (user) {
      await createQuotationInFirestore(business.id, quote);
    }
    showToast(`Created quotation ${quote.quoteNumber}`);
  };

  const handleConvertQuotationToSale = async (quote: Quotation) => {
    const tx: LedgerTransaction = {
      id: makeSafeId('tx'),
      ownerId,
      kind: 'sale',
      title: `Quote ${quote.quoteNumber} — ${quote.summary}`,
      category: 'Converted Quote',
      partyName: quote.customerName,
      amount: quote.totalAmount,
      currency: quote.currency,
      paymentMethod: 'Bank Transfer',
      status: 'posted',
      channel: 'manual',
      occurredAt: new Date().toISOString(),
    };
    updateActiveWorkspace((ws) => ({
      ...ws,
      quotations: ws.quotations.map((q) => (q.id === quote.id ? { ...q, status: 'accepted' } : q)),
      transactions: [tx, ...ws.transactions],
    }));
    if (user) {
      await updateQuotationStatusInFirestore(business.id, quote.id, 'accepted');
      await createTransactionInFirestore(business.id, tx);
    }
    showToast(`Converted ${quote.quoteNumber} to sale`);
  };

  const handleConvertQuotationToInvoice = async (quote: Quotation) => {
    const issueDate = new Date().toISOString().slice(0, 10);
    const dueDate = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    const invoiceNum = `INV-2026-${String(documents.filter((d) => d.docType === 'invoice').length + 103).padStart(3, '0')}`;
    const docRecord: BusinessDocument = {
      id: makeSafeId('doc'),
      ownerId,
      docType: 'invoice',
      docNumber: invoiceNum,
      customerName: quote.customerName,
      summary: quote.summary,
      lineItems: [
        {
          id: makeSafeId('li'),
          description: quote.summary,
          quantity: 1,
          unitPrice: quote.totalAmount,
          total: quote.totalAmount,
        },
      ],
      subtotal: quote.totalAmount,
      taxRate: 0,
      taxAmount: 0,
      totalAmount: quote.totalAmount,
      paidAmount: 0,
      currency: quote.currency,
      paymentMethod: 'Bank Transfer',
      status: 'unpaid',
      issueDate,
      dueDate,
      notes: `Converted from ${quote.quoteNumber}`,
      channel: 'manual',
    };

    updateActiveWorkspace((ws) => ({
      ...ws,
      quotations: ws.quotations.map((q) => (q.id === quote.id ? { ...q, status: 'accepted' } : q)),
      documents: [docRecord, ...ws.documents],
    }));

    if (user) {
      await updateQuotationStatusInFirestore(business.id, quote.id, 'accepted');
      await createDocumentInFirestore(business.id, docRecord);
    }

    setActiveTab('invoices');
    setPreviewDoc(docRecord);
    showToast(`Converted ${quote.quoteNumber} to ${invoiceNum}`);
  };

  const handleCreateDocument = async (data: {
    docType: 'invoice' | 'receipt';
    customerName: string;
    customerPhone?: string;
    customerEmail?: string;
    lineItems: DocumentLineItem[];
    taxRate: number;
    currency: CurrencyCode;
    paymentMethod: PaymentMethod;
    dueDays: number;
    paidImmediately: boolean;
    notes?: string;
  }) => {
    const subtotal = data.lineItems.reduce((s, l) => s + l.total, 0);
    const taxAmount = Math.round(subtotal * (data.taxRate / 100));
    const totalAmount = subtotal + taxAmount;
    const paidAmount = data.paidImmediately || data.docType === 'receipt' ? totalAmount : 0;
    const issueDate = new Date().toISOString().slice(0, 10);
    const dueDate =
      data.docType === 'invoice'
        ? new Date(Date.now() + data.dueDays * 86400000).toISOString().slice(0, 10)
        : undefined;
    const countForType = documents.filter((d) => d.docType === data.docType).length;
    const docNumber =
      data.docType === 'invoice'
        ? `INV-2026-${String(countForType + 103).padStart(3, '0')}`
        : `RCP-2026-${String(countForType + 202).padStart(3, '0')}`;
    const summary = data.lineItems
      .map((l) => `${l.quantity}x ${l.description}`)
      .join(', ')
      .slice(0, 160);

    let linkedTx: LedgerTransaction | null = null;
    if (paidAmount > 0) {
      linkedTx = {
        id: makeSafeId('tx'),
        ownerId,
        kind: 'sale',
        title: `${docNumber} — ${summary}`,
        category: data.docType === 'receipt' ? 'Official Receipt' : 'Paid Invoice',
        partyName: data.customerName,
        amount: paidAmount,
        currency: data.currency,
        paymentMethod: data.paymentMethod,
        status: 'posted',
        channel: 'manual',
        occurredAt: new Date().toISOString(),
      };
    }

    const docRecord: BusinessDocument = {
      id: makeSafeId('doc'),
      ownerId,
      docType: data.docType,
      docNumber,
      customerName: data.customerName,
      customerPhone: data.customerPhone,
      customerEmail: data.customerEmail,
      summary,
      lineItems: data.lineItems,
      subtotal,
      taxRate: data.taxRate,
      taxAmount,
      totalAmount,
      paidAmount,
      currency: data.currency,
      paymentMethod: data.paymentMethod,
      status: paidAmount >= totalAmount ? 'paid' : 'unpaid',
      issueDate,
      dueDate,
      notes: data.notes,
      channel: 'manual',
      linkedTransactionId: linkedTx?.id,
    };

    updateActiveWorkspace((ws) => ({
      ...ws,
      documents: [docRecord, ...ws.documents],
      transactions: linkedTx ? [linkedTx, ...ws.transactions] : ws.transactions,
    }));

    if (user) {
      if (linkedTx) {
        await createTransactionInFirestore(business.id, linkedTx);
      }
      await createDocumentInFirestore(business.id, docRecord);
    }

    setPreviewDoc(docRecord);
    showToast(`Issued ${docNumber} (${formatMoney(totalAmount, data.currency)})`);
  };

  const handleRecordDocumentPayment = async (doc: BusinessDocument, method: PaymentMethod) => {
    const remaining = Math.max(0, doc.totalAmount - doc.paidAmount);
    if (remaining <= 0) return;

    const receiptNum = `RCP-2026-${String(documents.filter((d) => d.docType === 'receipt').length + 202).padStart(3, '0')}`;
    const tx: LedgerTransaction = {
      id: makeSafeId('tx'),
      ownerId,
      kind: 'sale',
      title: `Payment for ${doc.docNumber} (${doc.customerName})`,
      category: 'Invoice Settlement',
      partyName: doc.customerName,
      amount: remaining,
      currency: doc.currency,
      paymentMethod: method,
      status: 'posted',
      channel: 'manual',
      occurredAt: new Date().toISOString(),
    };

    const receiptDoc: BusinessDocument = {
      id: makeSafeId('doc'),
      ownerId,
      docType: 'receipt',
      docNumber: receiptNum,
      customerName: doc.customerName,
      customerPhone: doc.customerPhone,
      customerEmail: doc.customerEmail,
      summary: `Settlement of ${doc.docNumber}: ${doc.summary}`,
      lineItems: doc.lineItems,
      subtotal: remaining,
      taxRate: 0,
      taxAmount: 0,
      totalAmount: remaining,
      paidAmount: remaining,
      currency: doc.currency,
      paymentMethod: method,
      status: 'paid',
      issueDate: new Date().toISOString().slice(0, 10),
      notes: `Receipt for settled invoice ${doc.docNumber}`,
      channel: 'manual',
      linkedTransactionId: tx.id,
    };

    updateActiveWorkspace((ws) => ({
      ...ws,
      documents: [
        receiptDoc,
        ...ws.documents.map((d) =>
          d.id === doc.id
            ? { ...d, paidAmount: d.totalAmount, status: 'paid' as const, paymentMethod: method }
            : d,
        ),
      ],
      transactions: [tx, ...ws.transactions],
    }));

    if (user) {
      await createTransactionInFirestore(business.id, tx);
      await updateDocumentPaymentInFirestore(business.id, doc.id, {
        paidAmount: doc.totalAmount,
        status: 'paid',
        paymentMethod: method,
        linkedTransactionId: tx.id,
      });
      await createDocumentInFirestore(business.id, receiptDoc);
    }

    showToast(`Settled ${doc.docNumber} & issued ${receiptNum}`);
  };

  const handleSendDocumentEmail = async (doc: BusinessDocument, toEmail: string) => {
    const emailLog: ReceiptEmailLog = {
      id: makeSafeId('email'),
      ownerId,
      toEmail,
      subject: `${business.name} — ${doc.docType === 'invoice' ? 'Invoice' : 'Receipt'} ${doc.docNumber}`,
      bodyText: `${doc.docNumber} for ${doc.customerName}: ${doc.summary} (${formatMoney(doc.totalAmount, doc.currency)}). Status: ${doc.status.toUpperCase()}.`,
      amount: doc.totalAmount,
      currency: doc.currency,
      agentName: doc.agentName || 'Owner Desk',
      status: 'sent',
      sentAtIso: new Date().toISOString(),
    };

    updateActiveWorkspace((ws) => ({
      ...ws,
      receiptEmails: [emailLog, ...ws.receiptEmails],
    }));

    if (user) {
      await createReceiptEmailInFirestore(business.id, emailLog);
    }
    showToast(`Emailed ${doc.docNumber} to ${toEmail}`);
  };

  const handleSaveBusiness = async (updated: BusinessProfile) => {
    updateActiveWorkspace((ws) => ({ ...ws, business: updated }));
    if (user) {
      await saveBusinessSettingsInFirestore(updated);
      await syncPublicStorefrontInFirestore(updated, items);
    }
    showToast('Business, shop & currency settings updated');
  };

  const handleSubmitShopOrder = async (
    orderInput: Omit<ShopOrder, 'id' | 'ownerId' | 'orderNumber' | 'createdAtIso'>,
    targetWorkspace?: BusinessWorkspaceData | null,
  ): Promise<{ orderNumber: string; whatsappText: string }> => {
    const ws = targetWorkspace ?? activeWorkspace;
    const orderNumber = `ORD-2026-${String(ws.shopOrders.length + 102).padStart(3, '0')}`;
    const newOrder: ShopOrder = {
      id: makeSafeId('ord'),
      ownerId: ws.business.ownerId,
      orderNumber,
      ...orderInput,
      createdAtIso: new Date().toISOString(),
    };

    const whatsappAgent =
      ws.agents.find((a) => a.channel === 'whatsapp' && a.status === 'active') ?? ws.agents[0];
    const itemsSummary = newOrder.items.map((i) => `${i.quantity}x ${i.name}`).join(', ');
    const whatsappText = [
      `New Shop Order ${orderNumber} — ${ws.business.name}`,
      `Customer: ${newOrder.customerName} (${newOrder.customerPhone})`,
      `Items: ${itemsSummary}`,
      `Total: ${formatMoney(newOrder.totalAmount, newOrder.currency)}`,
      `Payment: ${newOrder.preferredPayment}`,
      newOrder.deliveryNote ? `Delivery: ${newOrder.deliveryNote}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const proof: ProofLog = {
      id: makeSafeId('proof'),
      ownerId: ws.business.ownerId,
      channel: 'whatsapp',
      agentName: whatsappAgent?.name || 'WhatsApp AI Agent',
      senderName: newOrder.customerName,
      senderHandle: newOrder.customerPhone,
      actionType: 'record_sale',
      rawText: whatsappText,
      extractedSummary: `Shop Order ${orderNumber}: ${itemsSummary} (${formatMoney(newOrder.totalAmount, newOrder.currency)})`,
      confidence: 1,
      reviewStatus: 'approved',
      agentReply: `[${whatsappAgent?.name || 'WhatsApp AI Agent'} · KAGUA DESK] Received storefront order ${orderNumber} from ${newOrder.customerName}. Ready for ${newOrder.preferredPayment} confirmation.`,
      linkedRecordId: newOrder.id,
      linkedRecordType: 'shopOrder',
      createdAtIso: newOrder.createdAtIso,
    };

    setWorkspaces((prev) =>
      prev.map((w) =>
        w.business.id === ws.business.id
          ? {
              ...w,
              shopOrders: [newOrder, ...w.shopOrders],
              proofLogs: [proof, ...w.proofLogs],
            }
          : w,
      ),
    );

    if (user && ws.business.ownerId === user.uid) {
      await createShopOrderInFirestore(ws.business.id, newOrder);
      await createProofLogInFirestore(ws.business.id, proof);
    }

    showToast(`Shop order ${orderNumber} received via WhatsApp AI Agent`);
    return { orderNumber, whatsappText };
  };

  const handleFulfillShopOrder = async (order: ShopOrder) => {
    const itemsSummary = order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ');
    const tx: LedgerTransaction = {
      id: makeSafeId('tx'),
      ownerId,
      kind: 'sale',
      title: `Shop Order ${order.orderNumber} — ${itemsSummary}`,
      category: 'Online Shop Sale',
      partyName: order.customerName,
      amount: order.totalAmount,
      currency: order.currency,
      paymentMethod: order.preferredPayment,
      status: 'posted',
      channel: 'whatsapp',
      agentName: agents[0]?.name || 'WhatsApp AI Agent',
      occurredAt: new Date().toISOString(),
    };

    const receiptNum = `RCP-2026-${String(documents.filter((d) => d.docType === 'receipt').length + 202).padStart(3, '0')}`;
    const docRecord: BusinessDocument = {
      id: makeSafeId('doc'),
      ownerId,
      docType: 'receipt',
      docNumber: receiptNum,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      summary: `${order.orderNumber}: ${itemsSummary}`,
      lineItems: order.items.map((li) => ({
        id: makeSafeId('li'),
        description: li.name,
        quantity: li.quantity,
        unitPrice: li.unitPrice,
        total: li.total,
      })),
      subtotal: order.totalAmount,
      taxRate: 0,
      taxAmount: 0,
      totalAmount: order.totalAmount,
      paidAmount: order.totalAmount,
      currency: order.currency,
      paymentMethod: order.preferredPayment,
      status: 'paid',
      issueDate: new Date().toISOString().slice(0, 10),
      notes: order.deliveryNote || `Fulfilled from Online Shop ${order.orderNumber}`,
      channel: 'whatsapp',
      agentName: agents[0]?.name || 'WhatsApp AI Agent',
      linkedTransactionId: tx.id,
    };

    const nextItems = items.map((item) => {
      const ordered = order.items.find((oi) => oi.itemId === item.id || oi.sku === item.sku);
      if (!ordered) return item;
      return { ...item, stockQty: Math.max(0, item.stockQty - ordered.quantity) };
    });

    updateActiveWorkspace((ws) => ({
      ...ws,
      shopOrders: ws.shopOrders.map((o) =>
        o.id === order.id ? { ...o, status: 'fulfilled' } : o,
      ),
      transactions: [tx, ...ws.transactions],
      documents: [docRecord, ...ws.documents],
      items: nextItems,
    }));

    if (user) {
      await updateShopOrderStatusInFirestore(business.id, order.id, 'fulfilled');
      await createTransactionInFirestore(business.id, tx);
      await createDocumentInFirestore(business.id, docRecord);
      for (const nextIt of nextItems) {
        const prev = items.find((i) => i.id === nextIt.id);
        if (prev && prev.stockQty !== nextIt.stockQty) {
          await updateItemStockInFirestore(business.id, nextIt.id, nextIt.stockQty);
        }
      }
      await syncPublicStorefrontInFirestore(business, nextItems);
    }

    showToast(`Order ${order.orderNumber} fulfilled & receipt ${receiptNum} created`);
  };

  const handleUpdateShopOrderStatus = async (orderId: string, status: ShopOrder['status']) => {
    updateActiveWorkspace((ws) => ({
      ...ws,
      shopOrders: ws.shopOrders.map((o) => (o.id === orderId ? { ...o, status } : o)),
    }));
    if (user) {
      await updateShopOrderStatusInFirestore(business.id, orderId, status);
    }
    showToast(`Order marked as ${status}`);
  };

  const executeNonTxAgentMutation = async (
    mut: AgentMutationPayload,
    ctx: {
      channel: 'whatsapp' | 'telegram';
      resolvedAgentName: string;
      senderHandle: string;
      proofId: string;
    },
  ): Promise<{ linkedRecordId?: string; linkedRecordType?: string }> => {
    let linkedRecordId: string | undefined;
    let linkedRecordType: string | undefined;

    if (mut.kind === 'stock_adjustment') {
      const matchedItem = findMatchingItem(mut.itemName);
      if (matchedItem) {
        linkedRecordId = matchedItem.id;
        linkedRecordType = 'item';
        if (typeof mut.quantityDelta === 'number') {
          const nextQty = Math.max(0, matchedItem.stockQty + mut.quantityDelta);
          const nextItems = items.map((i) =>
            i.id === matchedItem.id ? { ...i, stockQty: nextQty } : i,
          );
          updateActiveWorkspace((ws) => ({
            ...ws,
            items: ws.items.map((i) => (i.id === matchedItem.id ? { ...i, stockQty: nextQty } : i)),
          }));
          if (user) {
            await updateItemStockInFirestore(business.id, matchedItem.id, nextQty);
            await syncPublicStorefrontInFirestore(business, nextItems);
          }
        }
      }
    } else if (mut.kind === 'item_upsert') {
      const existing = findMatchingItem(mut.itemName, mut.itemSku);
      const updatedItem: Item = existing
        ? {
            ...existing,
            name: mut.itemName || existing.name,
            sku: mut.itemSku ? mut.itemSku.toUpperCase() : existing.sku,
            category: mut.itemCategory || existing.category,
            unit: mut.itemUnit || existing.unit,
            description: mut.itemDescription ?? existing.description,
            publishedToShop: mut.publishedToShop ?? existing.publishedToShop ?? true,
            costPrice: mut.costPrice ?? existing.costPrice,
            sellingPrice: mut.sellingPrice ?? existing.sellingPrice,
            stockQty: mut.stockQty ?? existing.stockQty,
            currency: mut.currency || existing.currency,
          }
        : {
            id: makeSafeId('item'),
            ownerId,
            sku: (
              mut.itemSku ||
              `SKU-${(mut.itemName || 'ITEM').replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase()}`
            ).toUpperCase(),
            name: mut.itemName || 'New Catalog Item',
            category: mut.itemCategory || 'General',
            unit: mut.itemUnit || 'unit',
            description: mut.itemDescription,
            publishedToShop: mut.publishedToShop ?? true,
            costPrice: mut.costPrice ?? Math.round((mut.sellingPrice ?? 0) * 0.85),
            sellingPrice: mut.sellingPrice ?? 0,
            stockQty: mut.stockQty ?? 0,
            reorderLevel: mut.reorderLevel ?? 10,
            currency: mut.currency || business.defaultCurrency,
          };

      linkedRecordId = updatedItem.id;
      linkedRecordType = 'item';

      const nextItems = existing
        ? items.map((i) => (i.id === updatedItem.id ? updatedItem : i))
        : [updatedItem, ...items];

      updateActiveWorkspace((ws) => ({
        ...ws,
        items: existing
          ? ws.items.map((i) => (i.id === updatedItem.id ? updatedItem : i))
          : [updatedItem, ...ws.items],
      }));

      if (user) {
        await saveItemInFirestore(business.id, updatedItem, !existing);
        await syncPublicStorefrontInFirestore(business, nextItems);
      }
    } else if (mut.kind === 'field_update') {
      const targetName = (mut.targetName || '').toLowerCase();
      const fieldName = (mut.fieldName || '').toLowerCase();
      const rawNewVal = mut.newValue ?? '';

      if (mut.targetType === 'item') {
        const existingItem = findMatchingItem(mut.targetName);
        if (existingItem) {
          const numericVal = Number(rawNewVal.replace(/[^0-9.-]/g, ''));
          const updatedItem: Item = { ...existingItem };
          if (fieldName.includes('selling') && Number.isFinite(numericVal)) {
            updatedItem.sellingPrice = Math.max(0, numericVal);
          } else if (fieldName.includes('cost') && Number.isFinite(numericVal)) {
            updatedItem.costPrice = Math.max(0, numericVal);
          } else if (fieldName.includes('stock') && Number.isFinite(numericVal)) {
            updatedItem.stockQty = Math.max(0, numericVal);
          }
          linkedRecordId = updatedItem.id;
          linkedRecordType = 'item';
          const nextItems = items.map((i) => (i.id === updatedItem.id ? updatedItem : i));
          updateActiveWorkspace((ws) => ({
            ...ws,
            items: ws.items.map((i) => (i.id === updatedItem.id ? updatedItem : i)),
          }));
          if (user) {
            await saveItemInFirestore(business.id, updatedItem, false);
            await syncPublicStorefrontInFirestore(business, nextItems);
          }
        }
      } else {
        const existingParty =
          parties.find((p) => p.name.toLowerCase() === targetName) ??
          parties.find(
            (p) =>
              p.name.toLowerCase().includes(targetName) ||
              targetName.includes(p.name.toLowerCase().split(' ')[0]),
          );
        if (existingParty) {
          const updatedParty: Party = {
            ...existingParty,
            phone: fieldName.includes('phone') || fieldName.includes('number') ? rawNewVal : existingParty.phone,
            notes: fieldName.includes('note') ? rawNewVal : existingParty.notes,
          };
          linkedRecordId = updatedParty.id;
          linkedRecordType = 'party';
          updateActiveWorkspace((ws) => ({
            ...ws,
            parties: ws.parties.map((p) => (p.id === updatedParty.id ? updatedParty : p)),
          }));
          if (user) {
            await savePartyInFirestore(business.id, updatedParty, false);
          }
        }
      }
    } else if (mut.kind === 'receipt_email') {
      const emailLog: ReceiptEmailLog = {
        id: makeSafeId('email'),
        ownerId,
        toEmail: mut.toEmail || 'customer@example.com',
        subject: mut.emailSubject || `${business.name} Receipt`,
        bodyText: mut.emailBody || mut.summary || mut.title,
        amount: mut.amount ?? 0,
        currency: mut.currency || business.defaultCurrency,
        agentName: ctx.resolvedAgentName,
        status: 'sent',
        sentAtIso: new Date().toISOString(),
      };
      linkedRecordId = emailLog.id;
      linkedRecordType = 'receiptEmail';
      updateActiveWorkspace((ws) => ({
        ...ws,
        receiptEmails: [emailLog, ...ws.receiptEmails],
      }));
      if (user) {
        await createReceiptEmailInFirestore(business.id, emailLog);
      }
    } else if (mut.kind === 'quotation') {
      const qtId = makeSafeId('qt');
      linkedRecordId = qtId;
      linkedRecordType = 'quotation';
      const validDays = mut.validDays ?? 14;
      const quote: Quotation = {
        id: qtId,
        ownerId,
        quoteNumber: `QT-2026-${String(quotations.length + 16).padStart(3, '0')}`,
        customerName: mut.partyName || 'Customer',
        summary: mut.summary || mut.title,
        totalAmount: mut.amount ?? 0,
        currency: mut.currency,
        status: 'sent',
        validUntil: new Date(Date.now() + validDays * 86400000).toISOString().slice(0, 10),
        channel: ctx.channel,
        proofId: ctx.proofId,
      };
      updateActiveWorkspace((ws) => ({
        ...ws,
        quotations: [quote, ...ws.quotations],
      }));
      if (user) {
        await createQuotationInFirestore(business.id, quote);
      }
    } else if (mut.kind === 'party') {
      const existing = parties.find(
        (p) => p.name.toLowerCase() === (mut.partyName || '').toLowerCase(),
      );
      const party: Party = {
        id: existing?.id ?? makeSafeId('party'),
        ownerId,
        type: mut.partyType ?? 'customer',
        name: mut.partyName || 'Contact',
        phone: mut.partyPhone ?? existing?.phone,
        channelHandle: ctx.senderHandle,
        balance: (existing?.balance ?? 0) + (mut.balanceDelta ?? 0),
        currency: mut.currency,
        notes: mut.partyNotes ?? existing?.notes,
      };
      linkedRecordId = party.id;
      linkedRecordType = 'party';
      updateActiveWorkspace((ws) => ({
        ...ws,
        parties: existing
          ? ws.parties.map((p) => (p.id === party.id ? party : p))
          : [party, ...ws.parties],
      }));
      if (user) {
        await savePartyInFirestore(business.id, party, !existing);
      }
    } else if (mut.kind === 'document') {
      const docId = makeSafeId('doc');
      linkedRecordId = docId;
      linkedRecordType = 'document';
      const docType = mut.docType === 'receipt' ? 'receipt' : 'invoice';
      const totalAmount = Math.max(0, mut.amount ?? 0);
      const taxRate = mut.taxRate ?? 0;
      const taxAmount =
        taxRate > 0 ? Math.round(totalAmount - totalAmount / (1 + taxRate / 100)) : 0;
      const subtotal = Math.max(0, totalAmount - taxAmount);
      const dueDays = mut.dueDays ?? 14;
      const issueDate = new Date().toISOString().slice(0, 10);
      const dueDate =
        docType === 'invoice'
          ? new Date(Date.now() + dueDays * 86400000).toISOString().slice(0, 10)
          : undefined;
      const countForType = documents.filter((d) => d.docType === docType).length;
      const docNumber =
        docType === 'invoice'
          ? `INV-2026-${String(countForType + 103).padStart(3, '0')}`
          : `RCP-2026-${String(countForType + 202).padStart(3, '0')}`;
      const paidAmount = docType === 'receipt' ? totalAmount : 0;

      const docRecord: BusinessDocument = {
        id: docId,
        ownerId,
        docType,
        docNumber,
        customerName: mut.partyName || 'Customer',
        customerPhone: mut.partyPhone,
        customerEmail: mut.toEmail,
        summary: mut.summary || mut.title,
        lineItems:
          mut.lineItems && mut.lineItems.length > 0
            ? mut.lineItems
            : [
                {
                  id: makeSafeId('li'),
                  description: mut.summary || mut.title,
                  quantity: 1,
                  unitPrice: subtotal,
                  total: subtotal,
                },
              ],
        subtotal,
        taxRate,
        taxAmount,
        totalAmount,
        paidAmount,
        currency: mut.currency,
        paymentMethod: mut.paymentMethod ?? 'Bank Transfer',
        status: docType === 'receipt' ? 'paid' : 'unpaid',
        issueDate,
        dueDate,
        notes: mut.partyNotes,
        channel: ctx.channel,
        agentName: ctx.resolvedAgentName,
        proofId: ctx.proofId,
      };

      updateActiveWorkspace((ws) => ({
        ...ws,
        documents: [docRecord, ...ws.documents],
      }));
      if (user) {
        await createDocumentInFirestore(business.id, docRecord);
      }
    }

    return { linkedRecordId, linkedRecordType };
  };

  const handleCommitAgentTurn = async ({
    channel,
    agentName,
    workerName,
    senderName,
    senderHandle,
    rawText,
    imagePreviewUrl,
    mediaType,
    result,
  }: {
    channel: 'whatsapp' | 'telegram';
    agentName?: string;
    workerName?: string;
    senderName: string;
    senderHandle: string;
    rawText?: string;
    imagePreviewUrl?: string;
    mediaType?: string;
    result: AgentTurnResponse;
  }) => {
    if (result.mutations.length === 0 && result.mode === 'clarification') {
      return;
    }

    const resolvedAgentName = agentName || 'KAGUA DESK AI Agent';
    const resolvedWorkerName = workerName || senderName;

    const mutations =
      result.mutations.length > 0
        ? result.mutations
        : [
            {
              kind: 'summary' as const,
              actionType: 'summary_query' as const,
              title: 'Summary inquiry',
              currency: business.defaultCurrency,
              confidence: result.confidence,
              reviewStatus: 'approved' as const,
            },
          ];

    for (const mut of mutations) {
      const proofId = makeSafeId('proof');
      let linkedRecordId: string | undefined;
      let linkedRecordType: string | undefined;
      const isPending = mut.reviewStatus === 'pending_review';

      if (mut.kind === 'sale' || mut.kind === 'purchase' || mut.kind === 'expense') {
        const matchedItem = findMatchingItem(mut.itemName);
        const txId = makeSafeId('tx');
        linkedRecordId = txId;
        linkedRecordType = mut.kind;

        const tx: LedgerTransaction = {
          id: txId,
          ownerId,
          kind: mut.kind,
          title: mut.title,
          category: mut.category,
          partyName: mut.partyName,
          itemId: matchedItem?.id,
          itemName: matchedItem?.name ?? mut.itemName,
          quantity: mut.quantity,
          unitPrice: mut.unitPrice,
          amount: mut.amount ?? 0,
          currency: mut.currency,
          paymentMethod: mut.paymentMethod ?? 'Cash',
          status: isPending ? 'pending_review' : 'posted',
          channel,
          agentName: resolvedAgentName,
          workerName: resolvedWorkerName,
          proofId,
          occurredAt: new Date().toISOString(),
        };

        let nextStockQty: number | null = null;
        if (!isPending && matchedItem && mut.quantity) {
          const delta =
            mut.kind === 'sale' ? -mut.quantity : mut.kind === 'purchase' ? mut.quantity : 0;
          if (delta !== 0) {
            nextStockQty = Math.max(0, matchedItem.stockQty + delta);
          }
        }

        updateActiveWorkspace((ws) => ({
          ...ws,
          transactions: [tx, ...ws.transactions],
          items:
            nextStockQty !== null && matchedItem
              ? ws.items.map((i) => (i.id === matchedItem.id ? { ...i, stockQty: nextStockQty } : i))
              : ws.items,
        }));

        if (user) {
          if (nextStockQty !== null && matchedItem) {
            await updateItemStockInFirestore(business.id, matchedItem.id, nextStockQty);
          }
          await createTransactionInFirestore(business.id, tx);
        }
      } else if (mut.kind !== 'summary' && !isPending) {
        // Strictly execute non-transaction mutations right away ONLY when approved;
        // pending_review entries (including all agent-sent photos) wait for owner approval.
        const executed = await executeNonTxAgentMutation(mut, {
          channel,
          resolvedAgentName,
          senderHandle,
          proofId,
        });
        linkedRecordId = executed.linkedRecordId;
        linkedRecordType = executed.linkedRecordType;
      }

      const proof: ProofLog = {
        id: proofId,
        ownerId,
        channel,
        agentName: resolvedAgentName,
        workerName: resolvedWorkerName,
        senderName,
        senderHandle,
        actionType: mut.actionType,
        rawText,
        voiceTranscript: result.transcript,
        mediaUrl: imagePreviewUrl,
        mediaType: imagePreviewUrl ? mediaType || 'image/webp' : undefined,
        extractedSummary: result.extractedSummary || mut.title,
        confidence: mut.confidence,
        reviewStatus: mut.reviewStatus,
        reviewReason: mut.reviewReason,
        agentReply: result.reply,
        linkedRecordId,
        linkedRecordType,
        pendingMutation: isPending ? mut : undefined,
        createdAtIso: new Date().toISOString(),
      };

      updateActiveWorkspace((ws) => ({
        ...ws,
        proofLogs: [proof, ...ws.proofLogs],
      }));
      if (user) {
        await createProofLogInFirestore(business.id, proof);
      }
    }

    const anyPending = result.mutations.some((m) => m.reviewStatus === 'pending_review');
    if (result.mutations.length > 0) {
      showToast(
        anyPending
          ? 'Saved for Owner Review before posting'
          : `${resolvedAgentName} updated ${business.name}`,
      );
    }
  };

  const handleImportWebhookEvent = async (ev: WebhookEventRecord) => {
    await handleCommitAgentTurn({
      channel: ev.channel,
      agentName: ev.agentName,
      workerName: ev.senderName,
      senderName: ev.senderName,
      senderHandle: ev.senderHandle,
      rawText: ev.rawText,
      imagePreviewUrl: ev.mediaUrl,
      mediaType: ev.mediaType,
      result: ev.result,
    });
    await fetch(`/api/webhooks/events/${encodeURIComponent(ev.id)}/ack`, { method: 'POST' });
    showToast(`Synced ${ev.channel} event to ${business.name}`);
  };

  const handleApproveProof = async (proof: ProofLog) => {
    const linkedTx = transactions.find(
      (t) => t.proofId === proof.id || t.id === proof.linkedRecordId,
    );

    let stockUpdate: { itemId: string; nextQty: number } | null = null;
    let executedRecord: { linkedRecordId?: string; linkedRecordType?: string } | undefined;

    if (linkedTx && linkedTx.itemId && linkedTx.quantity) {
      const targetItem = items.find((i) => i.id === linkedTx.itemId);
      if (targetItem) {
        const delta =
          linkedTx.kind === 'sale'
            ? -linkedTx.quantity
            : linkedTx.kind === 'purchase'
              ? linkedTx.quantity
              : 0;
        if (delta !== 0) {
          stockUpdate = { itemId: targetItem.id, nextQty: Math.max(0, targetItem.stockQty + delta) };
        }
      }
    } else if (
      proof.pendingMutation &&
      proof.pendingMutation.kind !== 'sale' &&
      proof.pendingMutation.kind !== 'purchase' &&
      proof.pendingMutation.kind !== 'expense' &&
      proof.pendingMutation.kind !== 'summary'
    ) {
      executedRecord = await executeNonTxAgentMutation(proof.pendingMutation, {
        channel: proof.channel === 'telegram' ? 'telegram' : 'whatsapp',
        resolvedAgentName: proof.agentName || 'KAGUA DESK AI Agent',
        senderHandle: proof.senderHandle || proof.senderName || 'Verified Owner',
        proofId: proof.id,
      });
    } else if (proof.actionType === 'adjust_stock' && proof.linkedRecordId) {
      const targetItem = items.find((i) => i.id === proof.linkedRecordId);
      const match = (proof.extractedSummary || '').match(/\((-?\d+)/);
      const delta = match ? Number(match[1]) : -2;
      if (targetItem && delta !== 0) {
        stockUpdate = { itemId: targetItem.id, nextQty: Math.max(0, targetItem.stockQty + delta) };
      }
    }

    const nextLinkedRecord =
      executedRecord?.linkedRecordId && executedRecord?.linkedRecordType
        ? { id: executedRecord.linkedRecordId, type: executedRecord.linkedRecordType }
        : undefined;

    updateActiveWorkspace((ws) => ({
      ...ws,
      proofLogs: ws.proofLogs.map((p) =>
        p.id === proof.id
          ? {
              ...p,
              reviewStatus: 'approved',
              reviewReason: 'Approved by business owner',
              linkedRecordId: nextLinkedRecord?.id ?? p.linkedRecordId,
              linkedRecordType: nextLinkedRecord?.type ?? p.linkedRecordType,
            }
          : p,
      ),
      transactions: linkedTx
        ? ws.transactions.map((t) => (t.id === linkedTx.id ? { ...t, status: 'posted' } : t))
        : ws.transactions,
      items: stockUpdate
        ? ws.items.map((i) =>
            i.id === stockUpdate.itemId ? { ...i, stockQty: stockUpdate.nextQty } : i,
          )
        : ws.items,
    }));

    if (user) {
      if (stockUpdate) {
        await updateItemStockInFirestore(business.id, stockUpdate.itemId, stockUpdate.nextQty);
      }
      await reviewProofAndTransactionInFirestore(
        business.id,
        proof.id,
        'approved',
        'Approved by business owner',
        linkedTx?.id,
        nextLinkedRecord,
      );
    }

    showToast('Entry approved and posted');
  };

  const handleRejectProof = async (proof: ProofLog, reason: string) => {
    const linkedTx = transactions.find(
      (t) => t.proofId === proof.id || t.id === proof.linkedRecordId,
    );

    updateActiveWorkspace((ws) => ({
      ...ws,
      proofLogs: ws.proofLogs.map((p) =>
        p.id === proof.id ? { ...p, reviewStatus: 'rejected', reviewReason: reason } : p,
      ),
      transactions: linkedTx
        ? ws.transactions.map((t) => (t.id === linkedTx.id ? { ...t, status: 'rejected' } : t))
        : ws.transactions,
    }));

    if (user) {
      await reviewProofAndTransactionInFirestore(
        business.id,
        proof.id,
        'rejected',
        reason,
        linkedTx?.id,
      );
    }
    showToast('Entry marked as rejected');
  };

  const agentTotals = useMemo(() => {
    const valid = transactions.filter((t) => t.status !== 'rejected');
    return {
      salesToday: valid
        .filter((t) => t.kind === 'sale' && isWithinPeriod(t.occurredAt, 'today'))
        .reduce((s, t) => s + t.amount, 0),
      expensesToday: valid
        .filter((t) => t.kind === 'expense' && isWithinPeriod(t.occurredAt, 'today'))
        .reduce((s, t) => s + t.amount, 0),
      purchasesMonth: valid
        .filter((t) => t.kind === 'purchase' && isWithinPeriod(t.occurredAt, '30d'))
        .reduce((s, t) => s + t.amount, 0),
      stockValue: items.reduce((s, i) => s + i.stockQty * i.costPrice, 0),
      lowStockCount: items.filter((i) => i.stockQty <= i.reorderLevel).length,
    };
  }, [items, transactions]);

  const pendingCount = proofLogs.filter((p) => p.reviewStatus === 'pending_review').length;

  // Keep backend multi-tenant router in sync with active business, agents, workers, and plan quota
  useEffect(() => {
    const payload = {
      businessId: business.id,
      billing: billingState,
      agents: enrichedAgents,
      workers,
      businessContext: {
        businessName: business.name,
        city: business.city,
        country: business.country,
        defaultCurrency: business.defaultCurrency,
        highValueThreshold: business.highValueThreshold,
        shopSlug: business.shopSlug,
        acceptedPayments: business.acceptedPayments,
        paymentInstructions: business.paymentInstructions,
        items: items.map((i) => ({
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
        parties: parties.map((p) => ({
          name: p.name,
          type: p.type,
          phone: p.phone,
          balance: p.balance,
        })),
        resources: resources.map((r) => ({
          id: r.id,
          kind: r.kind,
          title: r.title,
          url: r.url,
          description: r.description,
          linkedItemName: r.linkedItemName,
          paymentDetails: r.paymentDetails,
          imageUrl: r.imageUrl,
          shareWithCustomers: r.shareWithCustomers,
        })),
        totals: agentTotals,
      },
    };
    void fetch('/api/channels/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {
      // ignore transient sync failures
    });
  }, [
    agentTotals,
    billingState,
    business.acceptedPayments,
    business.city,
    business.country,
    business.defaultCurrency,
    business.highValueThreshold,
    business.id,
    business.name,
    business.paymentInstructions,
    business.shopSlug,
    enrichedAgents,
    items,
    parties,
    resources,
    workers,
  ]);

  const importWebhookEventRef = useRef(handleImportWebhookEvent);
  importWebhookEventRef.current = handleImportWebhookEvent;

  // Auto-sync live Telegram/WhatsApp messages & plan usage counts from backend into the owner dashboard
  useEffect(() => {
    if (!platformChannels.telegramLiveConfigured && !platformChannels.whatsappLiveConfigured) {
      return;
    }

    let cancelled = false;
    const syncLiveState = async () => {
      try {
        const [stateRes, eventsRes] = await Promise.all([
          fetch(`/api/channels/state/${encodeURIComponent(business.id)}`),
          fetch('/api/webhooks/events'),
        ]);

        if (!cancelled && stateRes.ok) {
          const stateJson = (await stateRes.json()) as {
            billing?: BusinessBillingState;
          };
          if (stateJson.billing) {
            setBillingState((prev) => {
              const nextWa = Math.max(prev.whatsappChatsUsed, stateJson.billing!.whatsappChatsUsed);
              const nextTg = Math.max(prev.telegramChatsUsed, stateJson.billing!.telegramChatsUsed);
              if (nextWa === prev.whatsappChatsUsed && nextTg === prev.telegramChatsUsed) {
                return prev;
              }
              const next: BusinessBillingState = {
                ...prev,
                whatsappChatsUsed: nextWa,
                telegramChatsUsed: nextTg,
              };
              saveBusinessBillingState(business.id, next);
              return next;
            });
          }
        }

        if (!cancelled && eventsRes.ok) {
          const evJson = (await eventsRes.json()) as { events?: WebhookEventRecord[] };
          const pending = (evJson.events ?? [])
            .filter(
              (ev) =>
                !ev.imported &&
                ev.businessId === business.id &&
                !importedWebhookIdsRef.current.has(ev.id),
            )
            .reverse();

          for (const ev of pending) {
            if (cancelled) break;
            importedWebhookIdsRef.current.add(ev.id);
            await importWebhookEventRef.current(ev);
          }
        }
      } catch {
        // ignore transient poll failures
      }
    };

    void syncLiveState();
    const timer = window.setInterval(() => {
      void syncLiveState();
    }, 4000);
    const onFocus = () => {
      void syncLiveState();
    };
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [
    business.id,
    platformChannels.telegramLiveConfigured,
    platformChannels.whatsappLiveConfigured,
  ]);

  type AnimatedIconComponent = React.ComponentType<AnimatedIconProps>;

  const operationsNavItems: Array<{
    id: NavTab;
    label: string;
    icon: AnimatedIconComponent;
  }> = [
    { id: 'overview', label: 'Overview', icon: AnimatedLayoutDashboardIcon },
    { id: 'shop', label: 'Products & Shop', icon: AnimatedStoreIcon },
    { id: 'ledger', label: 'Sales & Costs', icon: AnimatedReceiptTextIcon },
    { id: 'invoices', label: 'Invoices & Receipts', icon: AnimatedFileSpreadsheetIcon },
    { id: 'directory', label: 'Contacts & Quotes', icon: AnimatedUsersIcon },
    { id: 'resources', label: 'Resources', icon: AnimatedVideoResourcesIcon },
  ];

  const aiNavItems: Array<{
    id: NavTab;
    label: string;
    icon: AnimatedIconComponent;
  }> = [
    { id: 'agents', label: 'AI Agents & Workers', icon: AnimatedCpuIcon },
    { id: 'agent', label: 'AI Agent Chat Lab', icon: AnimatedBotIcon },
    { id: 'call_center', label: 'Call Center', icon: AnimatedPhoneCallIcon },
  ];

  const activeNavLabel =
    [...operationsNavItems, ...aiNavItems].find((item) => item.id === activeTab)?.label ??
    'Overview';

  const mobileNavItems: Array<{
    id: NavTab | 'more';
    shortLabel: string;
    icon: AnimatedIconComponent;
  }> = [
    { id: 'overview', shortLabel: 'Overview', icon: AnimatedLayoutDashboardIcon },
    { id: 'shop', shortLabel: 'Shop', icon: AnimatedStoreIcon },
    { id: 'ledger', shortLabel: 'Ledger', icon: AnimatedReceiptTextIcon },
    { id: 'invoices', shortLabel: 'Invoices', icon: AnimatedFileSpreadsheetIcon },
    { id: 'more', shortLabel: 'More', icon: AnimatedMenuIcon },
  ];

  const moreTabActive =
    activeTab === 'directory' ||
    activeTab === 'resources' ||
    activeTab === 'agents' ||
    activeTab === 'agent' ||
    activeTab === 'call_center';

  const resolvedStorefront: PublicStorefrontData | null = useMemo(() => {
    if (!activeShopSlug) return null;
    if (matchedWorkspaceForShop) {
      const ws = matchedWorkspaceForShop;
      return {
        businessId: ws.business.id,
        shopSlug: ws.business.shopSlug || slugifyBusinessName(ws.business.name),
        businessName: ws.business.name,
        industry: ws.business.industry,
        city: ws.business.city,
        country: ws.business.country,
        defaultCurrency: ws.business.defaultCurrency,
        shopHeadline: ws.business.shopHeadline,
        shopDescription: ws.business.shopDescription,
        shopBannerUrl: ws.business.shopBannerUrl,
        logoUrl: ws.business.logoUrl,
        whatsappHandle: ws.business.whatsappHandle,
        telegramHandle: ws.business.telegramHandle,
        acceptedPayments: ws.business.acceptedPayments ?? ['MTN MoMo', 'Airtel Money', 'Cash'],
        momoPayInfo: ws.business.momoPayInfo,
        airtelPayInfo: ws.business.airtelPayInfo,
        bankTransferInfo: ws.business.bankTransferInfo,
        deliveryInfo: ws.business.deliveryInfo,
        categoryOrder: ws.business.categoryOrder,
        paymentInstructions: ws.business.paymentInstructions,
        shopPublished: ws.business.shopPublished ?? true,
        products: ws.items.map((it) => ({
          id: it.id,
          sku: it.sku,
          name: it.name,
          category: it.category,
          unit: it.unit,
          sellingPrice: it.sellingPrice,
          stockQty: it.stockQty,
          currency: it.currency,
          description: it.description,
          imageUrl: it.imageUrl,
          published: it.publishedToShop !== false,
          featured: Boolean(it.featuredInShop),
        })),
        resources: ws.resources
          .filter((r) => r.shareWithCustomers)
          .map((r) => ({
            id: r.id,
            kind: r.kind,
            title: r.title,
            description: r.description,
            url: r.url,
            imageUrl: r.imageUrl,
            paymentDetails: r.paymentDetails,
            linkedItemId: r.linkedItemId,
            linkedItemName: r.linkedItemName,
          })),
      };
    }
    return remoteStorefront;
  }, [activeShopSlug, matchedWorkspaceForShop, remoteStorefront]);

  if (activeShopSlug) {
    if (remoteStorefrontLoading && !resolvedStorefront) {
      return (
        <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-6 text-sm text-slate-600">
          Loading storefront...
        </div>
      );
    }

    if (resolvedStorefront) {
      const shopBotUsername =
        platformChannels.telegramBots?.shop?.username ||
        TELEGRAM_BOT_ROLE_META.shop.defaultUsername;
      const shopCode = makeShopPairingCode(
        resolvedStorefront.businessName,
        resolvedStorefront.businessId,
      );
      const shopTelegramUrl = buildTelegramConnectLink(shopBotUsername, shopCode);

      return (
        <StorefrontPage
          storefront={resolvedStorefront}
          isOwnerPreview={Boolean(previewShopSlug || matchedWorkspaceForShop)}
          shopTelegramUrl={shopTelegramUrl}
          onExitPreview={() => {
            setPreviewShopSlug(null);
            setUrlShopSlug(null);
            if (typeof window !== 'undefined') {
              const url = new URL(window.location.href);
              url.searchParams.delete('shop');
              window.history.replaceState({}, '', url.toString());
            }
          }}
          onSubmitOrder={(order) => handleSubmitShopOrder(order, matchedWorkspaceForShop)}
        />
      );
    }

    return (
      <div className="min-h-screen bg-[#F4F6F9] flex flex-col items-center justify-center p-6 text-center space-y-3">
        <p className="font-display text-lg font-bold text-slate-900">Storefront not found</p>
        <p className="text-sm text-slate-500">
          This shop link is inactive or unpublished.
        </p>
        <button
          type="button"
          onClick={() => {
            setPreviewShopSlug(null);
            setUrlShopSlug(null);
            if (typeof window !== 'undefined') {
              const url = new URL(window.location.href);
              url.searchParams.delete('shop');
              window.history.replaceState({}, '', url.toString());
            }
          }}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold"
        >
          Go to KAGUA DESK
        </button>
      </div>
    );
  }

  if (authLoading && !demoMode) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex flex-col items-center justify-center p-6 text-center space-y-2">
        <p className="font-display text-lg font-extrabold tracking-tight text-slate-900">
          KAGUA DESK
        </p>
        <p className="text-sm text-slate-500">Checking your workspace session...</p>
      </div>
    );
  }

  if (!user && !demoMode) {
    return (
      <LandingPage
        onEnterDemo={() => {
          const demo = buildInitialDemoWorkspaces();
          setWorkspaces(demo);
          setActiveBusinessId(demo[0].business.id);
          setDemoMode(true);
        }}
      />
    );
  }

  if (user && syncingCloud && (needsOnboarding || workspaces[0]?.business.ownerId === 'demo-owner')) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex flex-col items-center justify-center p-6 text-center space-y-2">
        <p className="font-display text-lg font-extrabold tracking-tight text-slate-900">
          KAGUA DESK
        </p>
        <p className="text-sm text-slate-500">Preparing your business workspace...</p>
      </div>
    );
  }

  if (user && needsOnboarding) {
    return (
      <OnboardingFlow
        userEmail={user.email}
        userDisplayName={user.displayName}
        onCompleteOnboarding={handleCompleteOnboarding}
        onUseDemoWorkspaces={handleUseDemoWorkspacesFromOnboarding}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0F172A] flex flex-col md:flex-row">
      {/* Desktop & Tablet Sidebar Rail */}
      <aside className="hidden md:flex md:flex-col md:w-64 lg:w-[272px] md:shrink-0 bg-white border-r border-[#E5E8EF] sticky top-0 h-screen">
        <div className="h-16 px-4 border-b border-[#E5E8EF] flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#1D4ED8] text-white font-display font-extrabold text-sm flex items-center justify-center shrink-0 shadow-xs">
            KD
          </div>
          <div className="min-w-0">
            <span className="font-display text-base font-extrabold tracking-tight text-slate-900 block leading-none">
              KAGUA DESK
            </span>
            <span className="text-[11px] font-medium text-slate-500 block mt-1 truncate">
              Pan-African SME Ops
            </span>
          </div>
        </div>

        {/* Multi-Business Workspace Switcher + Direct Add Business */}
        <div className="p-3.5 border-b border-[#E5E8EF] relative space-y-2">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Businesses ({workspaces.length})
            </span>
            <button
              type="button"
              onMouseEnter={() => setHoveredNav('add-biz')}
              onMouseLeave={() => setHoveredNav(null)}
              onClick={() => {
                setBusinessMenuOpen(false);
                setNewBusinessOpen(true);
              }}
              className="text-[11px] font-semibold text-[#1D4ED8] hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <AnimatedPlusIcon className="w-3.5 h-3.5" hovered={hoveredNav === 'add-biz'} />
              Add Business
            </button>
          </div>

          <button
            type="button"
            onClick={() => setBusinessMenuOpen((prev) => !prev)}
            onMouseEnter={() => setHoveredNav('biz-switch')}
            onMouseLeave={() => setHoveredNav(null)}
            aria-expanded={businessMenuOpen}
            aria-label="Switch active business"
            className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#E5E8EF] bg-[#F4F6F9] hover:bg-slate-100/80 transition-colors flex items-center justify-between gap-2.5 text-left"
          >
            <span className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-[#1D4ED8] flex items-center justify-center shrink-0 overflow-hidden">
              {business.logoUrl ? (
                <FastImage
                  src={business.logoUrl}
                  alt={`${business.name} logo`}
                  priority
                  className="w-full h-full object-contain p-0.5"
                  wrapperClassName="w-full h-full bg-white"
                  fallback={<AnimatedBuildingIcon className="w-4 h-4" hovered={hoveredNav === 'biz-switch'} />}
                />
              ) : (
                <AnimatedBuildingIcon className="w-4 h-4" hovered={hoveredNav === 'biz-switch'} />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-bold text-slate-900 truncate leading-tight">
                {business.name}
              </p>
              <p className="text-[11px] text-slate-500 truncate mt-0.5 leading-tight">
                {business.city} · <span className="font-mono font-semibold">{business.defaultCurrency}</span>
              </p>
            </div>
            <ChevronsUpDown className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          {businessMenuOpen && (
            <>
              <button
                type="button"
                aria-label="Close business switcher"
                onClick={() => setBusinessMenuOpen(false)}
                className="fixed inset-0 z-20 cursor-default bg-transparent"
              />
              <div className="absolute left-3.5 right-3.5 top-full mt-1 z-30 bg-white border border-slate-200 rounded-2xl shadow-xl p-1.5 space-y-1">
                <div className="max-h-56 overflow-y-auto space-y-0.5">
                  {workspaces.map((ws) => {
                    const isCurrent = ws.business.id === business.id;
                    return (
                      <button
                        key={ws.business.id}
                        type="button"
                        onClick={() => {
                          setActiveBusinessId(ws.business.id);
                          setBusinessMenuOpen(false);
                        }}
                        className={`w-full px-3 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition-colors ${
                          isCurrent ? 'bg-blue-50 text-[#1D4ED8]' : 'hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{ws.business.name}</p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {ws.business.city} · {ws.business.defaultCurrency}
                          </p>
                        </div>
                        {isCurrent && <Check className="w-4 h-4 text-[#1D4ED8] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                <div className="pt-1 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setBusinessMenuOpen(false);
                      setNewBusinessOpen(true);
                    }}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold text-[#1D4ED8] hover:bg-blue-50 flex items-center gap-2 transition-colors"
                  >
                    <AnimatedPlusIcon className="w-4 h-4" />
                    Create Another Business
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        <nav className="flex-1 p-3 space-y-5 overflow-y-auto" aria-label="Workspace navigation">
          <div>
            <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Operations
            </p>
            <div className="space-y-1">
              {operationsNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setHoveredNav(item.id)}
                    onMouseLeave={() => setHoveredNav(null)}
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-[13px] font-semibold flex items-center justify-between transition-colors ${
                      active
                        ? 'bg-blue-50 text-[#1D4ED8]'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 whitespace-nowrap">
                      <Icon
                        className="w-[18px] h-[18px] shrink-0"
                        strokeWidth={1.8}
                        active={active}
                        hovered={hoveredNav === item.id}
                      />
                      {item.label}
                    </span>
                    {item.id === 'overview' && pendingCount > 0 && (
                      <span className="font-mono tabular-nums text-[11px] font-bold px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800">
                        {pendingCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              WhatsApp & Telegram AI
            </p>
            <div className="space-y-1">
              {aiNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setHoveredNav(item.id)}
                    onMouseLeave={() => setHoveredNav(null)}
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-[13px] font-semibold flex items-center justify-between transition-colors ${
                      active
                        ? 'bg-blue-50 text-[#1D4ED8]'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 whitespace-nowrap">
                      <Icon
                        className="w-[18px] h-[18px] shrink-0"
                        strokeWidth={1.8}
                        active={active}
                        hovered={hoveredNav === item.id}
                      />
                      {item.label}
                    </span>
                    {item.id === 'agents' && (
                      <span className="font-mono tabular-nums text-[11px] text-slate-400">
                        {agents.length}
                      </span>
                    )}
                    {item.id === 'call_center' && (
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Soon
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        <div className="p-3 border-t border-[#E5E8EF]">
          <button
            type="button"
            onMouseEnter={() => setHoveredNav('settings-footer')}
            onMouseLeave={() => setHoveredNav(null)}
            onClick={() => setSettingsOpen(true)}
            className="w-full p-2.5 rounded-xl hover:bg-slate-50 transition-colors flex items-center gap-3 text-left"
          >
            <FastImage
              src={ownerAvatarUrl || user?.photoURL || '/src/assets/images/avatar_owner_kampala_1796976176963.jpg'}
              alt="Business owner profile"
              priority
              className="w-full h-full object-cover"
              wrapperClassName="w-9 h-9 rounded-full border border-slate-200 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {user?.displayName || 'Workspace Owner'}
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                {user ? 'Cloud Sync Active' : 'Settings & Currency'}
              </p>
            </div>
            <AnimatedSettingsIcon
              className="w-4 h-4 text-slate-400 shrink-0"
              strokeWidth={1.8}
              hovered={hoveredNav === 'settings-footer'}
            />
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Compact Sticky Top Bar (52px) — Tap Business to Switch / Add */}
        <header className="md:hidden sticky top-0 z-30 h-[52px] px-3.5 bg-white/95 backdrop-blur-md border-b border-[#E5E8EF] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMobileBusinessSheetOpen(true)}
            className="flex items-center gap-2.5 min-w-0 py-1 pr-2 rounded-xl hover:bg-slate-100/80 transition-colors text-left"
            aria-label="Switch or add customer business"
          >
            {business.logoUrl ? (
              <FastImage
                src={business.logoUrl}
                alt={`${business.name} logo`}
                priority
                className="w-full h-full object-contain p-0.5"
                wrapperClassName="w-8 h-8 rounded-xl bg-white border border-slate-200 shrink-0"
                fallback={
                  <div className="w-8 h-8 rounded-xl bg-[#1D4ED8] text-white font-display font-extrabold text-[11px] flex items-center justify-center shrink-0">
                    {business.name.slice(0, 2).toUpperCase() || 'KD'}
                  </div>
                }
              />
            ) : (
              <div className="w-8 h-8 rounded-xl bg-[#1D4ED8] text-white font-display font-extrabold text-[11px] flex items-center justify-center shrink-0">
                {business.name.slice(0, 2).toUpperCase() || 'KD'}
              </div>
            )}
            <div className="min-w-0">
              <span className="font-display text-sm font-extrabold tracking-tight text-slate-900 flex items-center gap-1 leading-tight">
                <span className="truncate">{business.name}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </span>
              <span className="text-[10px] font-medium text-slate-500 block leading-tight truncate">
                KAGUA DESK · {business.defaultCurrency} · {workspaces.length} {workspaces.length === 1 ? 'biz' : 'businesses'}
              </span>
            </div>
          </button>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setNewBusinessOpen(true)}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#1D4ED8] hover:bg-blue-50"
              aria-label="Add another business"
              title="Add business"
            >
              <AnimatedPlusIcon className="w-[18px] h-[18px]" strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 -mr-1.5"
              aria-label="Business and currency settings"
            >
              <AnimatedSettingsIcon className="w-[18px] h-[18px]" strokeWidth={1.8} />
            </button>
          </div>
        </header>

        {/* Desktop Clean Top Bar (Breadcrumb Left, Actions Right) */}
        <header className="hidden md:flex h-16 px-6 lg:px-8 bg-white/95 backdrop-blur-md border-b border-[#E5E8EF] items-center justify-between gap-6 sticky top-0 z-20">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 truncate">
              <span className="text-slate-500 font-medium truncate">{business.name}</span>
              <span className="text-slate-300" aria-hidden="true">/</span>
              <span className="font-display font-bold text-slate-900 whitespace-nowrap">
                {activeNavLabel}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 truncate">
              {business.defaultCurrency} · {agents.length} Named AI Agents · {workers.length} Workers
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setPlansModalOpen(true)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              {PLANS[billingState.planTier].name}
            </button>

            {pendingCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  const firstPending = proofLogs.find((p) => p.reviewStatus === 'pending_review');
                  if (firstPending) {
                    setInspectingProof(firstPending);
                  } else {
                    setActiveTab('overview');
                  }
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 tabular-nums"
              >
                {pendingCount} Pending Review
              </button>
            )}

            {!authLoading && !user && (
              <>
                <button
                  type="button"
                  onClick={() => setDemoMode(false)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  Landing Page
                </button>
                <button
                  type="button"
                  onClick={() => setAuthDialogOpen(true)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-900 text-xs font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  Sign In
                </button>
              </>
            )}

            <button
              type="button"
              onMouseEnter={() => setHoveredNav('log-sale-top')}
              onMouseLeave={() => setHoveredNav(null)}
              onClick={() => setTxModalKind('sale')}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-blue-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <AnimatedPlusIcon className="w-3.5 h-3.5" hovered={hoveredNav === 'log-sale-top'} />
              {syncingCloud ? 'Syncing...' : 'Log Sale'}
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Viewport */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-24 md:pb-10">
          {activeTab === 'overview' && (
            <OverviewTab
              business={business}
              agents={agents}
              workers={workers}
              period={period}
              onChangePeriod={setPeriod}
              onRefresh={() => void handleRefresh()}
              refreshing={refreshing}
              items={items}
              transactions={transactions}
              proofLogs={proofLogs}
              onInspectProof={(proof) => setInspectingProof(proof)}
              onQuickLogTransaction={(kind) => setTxModalKind(kind)}
              onOpenContacts={() => setActiveTab('directory')}
              onOpenInvoices={() => setActiveTab('invoices')}
              onOpenShop={() => setActiveTab('shop')}
              onOpenAgentsHub={() => setActiveTab('agents')}
              onOpenSimulator={() => setActiveTab('agent')}
              onOpenStockItem={(item) => setItemModalState({ open: true, item })}
            />
          )}

          {activeTab === 'shop' && (
            <ProductsShopTab
              business={business}
              items={items}
              shopOrders={shopOrders}
              platformChannels={platformChannels}
              onAdjustStock={handleAdjustStock}
              onAddItem={() => setItemModalState({ open: true, item: null })}
              onEditItem={(item) => setItemModalState({ open: true, item })}
              onToggleItemShopFlag={handleToggleItemShopFlag}
              onUpdateBusiness={handleSaveBusiness}
              onPreviewShop={() =>
                setPreviewShopSlug(business.shopSlug || slugifyBusinessName(business.name))
              }
              onFulfillOrder={handleFulfillShopOrder}
              onUpdateOrderStatus={handleUpdateShopOrderStatus}
            />
          )}

          {activeTab === 'ledger' && (
            <LedgerTab
              defaultCurrency={business.defaultCurrency}
              transactions={transactions}
              proofLogs={proofLogs}
              onInspectProof={(proof) => setInspectingProof(proof)}
              onAddTransaction={(kind) => setTxModalKind(kind)}
            />
          )}

          {activeTab === 'invoices' && (
            <InvoicesReceiptsTab
              business={business}
              documents={documents}
              items={items}
              parties={parties}
              onOpenNewDocument={(docType) => setDocFormType(docType)}
              onInspectDocument={(doc) => setPreviewDoc(doc)}
              onRecordPayment={handleRecordDocumentPayment}
            />
          )}

          {activeTab === 'directory' && (
            <DirectoryQuotesTab
              defaultCurrency={business.defaultCurrency}
              parties={parties}
              quotations={quotations}
              onAddParty={(type) => setPartyModalState({ open: true, type, party: null })}
              onEditParty={(party) =>
                setPartyModalState({ open: true, type: party.type, party })
              }
              onAddQuotation={() => setQuoteModalOpen(true)}
              onConvertQuotationToSale={handleConvertQuotationToSale}
              onConvertQuotationToInvoice={handleConvertQuotationToInvoice}
            />
          )}

          {activeTab === 'resources' && (
            <ResourcesTab
              business={business}
              items={items}
              resources={resources}
              onSaveResource={handleSaveResource}
              onDeleteResource={handleDeleteResource}
              onTestInAgentLab={(promptText) => {
                const shopAgent =
                  enrichedAgents.find((a) => /shop/i.test(a.role)) ?? enrichedAgents[0];
                setSimTarget({
                  agentId: shopAgent?.id ?? null,
                  workerId: null,
                  promptText,
                });
                setActiveTab('agent');
              }}
            />
          )}

          {activeTab === 'agents' && (
            <AgentsHubTab
              business={business}
              agents={enrichedAgents}
              workers={workers}
              receiptEmails={receiptEmails}
              billing={billingState}
              platformChannels={platformChannels}
              onUpdateBusiness={handleSaveBusiness}
              onSaveAgent={handleSaveAgent}
              onSaveWorker={handleSaveWorker}
              onTestAgentInSimulator={(ag, wk) => {
                setSimTarget({ agentId: ag.id, workerId: wk?.id ?? null, promptText: null });
                setActiveTab('agent');
              }}
              onOpenPlansModal={() => setPlansModalOpen(true)}
              onWorkerPaired={(workerId, senderHandle, senderName) => {
                showToast(
                  workerId
                    ? `Paired ${senderName} (${senderHandle}) to agent`
                    : `Paired ${senderHandle}`,
                );
              }}
              onRefreshChannelConfig={refreshChannelConfig}
            />
          )}

          {activeTab === 'agent' && (
            <AgentSimulator
              business={business}
              agents={enrichedAgents}
              workers={workers}
              billing={billingState}
              initialAgentId={simTarget.agentId}
              initialWorkerId={simTarget.workerId}
              initialPrompt={simTarget.promptText}
              items={items}
              parties={parties}
              resources={resources}
              totals={agentTotals}
              onCommitAgentTurn={handleCommitAgentTurn}
              onImportWebhookEvent={handleImportWebhookEvent}
              onChannelChatConsumed={handleChannelChatConsumed}
              onOpenPlansModal={() => setPlansModalOpen(true)}
            />
          )}

          {activeTab === 'call_center' && (
            <CallCenterTab
              business={business}
              onOpenChatLab={() => setActiveTab('agent')}
              onOpenAgentsHub={() => setActiveTab('agents')}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (60px) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5E8EF] pb-safe"
        aria-label="Mobile bottom navigation"
      >
        <div className="grid grid-cols-5 h-[60px] items-center">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.id === 'more' ? mobileMoreOpen || moreTabActive : activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'more') {
                    setMobileMoreOpen(true);
                  } else {
                    setMobileMoreOpen(false);
                    setActiveTab(item.id);
                  }
                }}
                className={`h-full flex flex-col items-center justify-center gap-1 transition-colors relative ${
                  active ? 'text-[#1D4ED8]' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={1.8} active={active} />
                <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                  {item.shortLabel}
                </span>
                {item.id === 'overview' && pendingCount > 0 && (
                  <span className="absolute top-1.5 right-3.5 font-mono text-[10px] font-bold text-amber-700">
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile Switch / Add Business Bottom Sheet */}
      {mobileBusinessSheetOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex items-end bg-slate-950/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Switch or add business"
          onClick={() => setMobileBusinessSheetOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-3xl border-t border-slate-200 shadow-2xl p-5 pb-safe space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Switch or Add Business
                </h3>
                <p className="text-xs text-slate-500">
                  Manage multiple businesses with separate ledgers & agents
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileBusinessSheetOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                aria-label="Close business switcher"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto">
              {workspaces.map((ws) => {
                const isCurrent = ws.business.id === business.id;
                return (
                  <button
                    key={ws.business.id}
                    type="button"
                    onClick={() => {
                      setActiveBusinessId(ws.business.id);
                      setMobileBusinessSheetOpen(false);
                    }}
                    className={`w-full min-h-[56px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors ${
                      isCurrent
                        ? 'bg-blue-50/70 border-blue-200 text-[#1D4ED8]'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-900'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 overflow-hidden ${
                          ws.business.logoUrl
                            ? 'bg-white border border-slate-200'
                            : isCurrent
                              ? 'bg-[#1D4ED8] text-white'
                              : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {ws.business.logoUrl ? (
                          <FastImage
                            src={ws.business.logoUrl}
                            alt={`${ws.business.name} logo`}
                            className="w-full h-full object-contain p-1"
                            wrapperClassName="w-full h-full bg-white"
                            fallback={<AnimatedBuildingIcon className="w-5 h-5" active={isCurrent} />}
                          />
                        ) : (
                          <AnimatedBuildingIcon className="w-5 h-5" active={isCurrent} />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{ws.business.name}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {ws.business.city}, {ws.business.country} · {ws.business.defaultCurrency}
                        </p>
                      </div>
                    </div>
                    {isCurrent && <Check className="w-5 h-5 text-[#1D4ED8] shrink-0" />}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setMobileBusinessSheetOpen(false);
                setNewBusinessOpen(true);
              }}
              className="w-full min-h-[48px] rounded-2xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-blue-800 flex items-center justify-center gap-2 transition-colors"
            >
              <AnimatedPlusIcon className="w-4 h-4" />
              Add New Business
            </button>
          </div>
        </div>
      )}

      {/* Mobile More Bottom Sheet — Clean Spaced Access to All Modules */}
      {mobileMoreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex items-end bg-slate-950/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="More workspace modules"
          onClick={() => setMobileMoreOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-3xl border-t border-slate-200 shadow-2xl p-5 pb-safe space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  More Tools & Channels
                </h3>
                <p className="text-xs text-slate-500">{business.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('directory');
                  setMobileMoreOpen(false);
                }}
                className="w-full min-h-[56px] px-3.5 py-2.5 rounded-2xl border border-slate-200 hover:bg-slate-50 flex items-center gap-3 text-left"
              >
                <span className="w-10 h-10 rounded-xl bg-blue-50 text-[#1D4ED8] flex items-center justify-center shrink-0">
                  <AnimatedUsersIcon className="w-5 h-5" strokeWidth={1.8} active />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Contacts & Quotes</p>
                  <p className="text-xs text-slate-500">Customers, suppliers & price quotes</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('resources');
                  setMobileMoreOpen(false);
                }}
                className="w-full min-h-[56px] px-3.5 py-2.5 rounded-2xl border border-slate-200 hover:bg-slate-50 flex items-center gap-3 text-left"
              >
                <span className="w-10 h-10 rounded-xl bg-blue-50 text-[#1D4ED8] flex items-center justify-center shrink-0">
                  <AnimatedVideoResourcesIcon className="w-5 h-5" strokeWidth={1.8} active />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Resources</p>
                  <p className="text-xs text-slate-500">Product videos, payment QRs &amp; POS links</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('agents');
                  setMobileMoreOpen(false);
                }}
                className="w-full min-h-[56px] px-3.5 py-2.5 rounded-2xl border border-slate-200 hover:bg-slate-50 flex items-center gap-3 text-left"
              >
                <span className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <AnimatedCpuIcon className="w-5 h-5" strokeWidth={1.8} active />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">AI Agents & Workers</p>
                  <p className="text-xs text-slate-500">Named WhatsApp/Telegram AI agents & staff</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('agent');
                  setMobileMoreOpen(false);
                }}
                className="w-full min-h-[56px] px-3.5 py-2.5 rounded-2xl border border-slate-200 hover:bg-slate-50 flex items-center gap-3 text-left"
              >
                <span className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                  <AnimatedBotIcon className="w-5 h-5" strokeWidth={1.8} active />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">AI Agent Chat Lab</p>
                  <p className="text-xs text-slate-500">Test text, voice notes & product/receipt photos</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('call_center');
                  setMobileMoreOpen(false);
                }}
                className="w-full min-h-[56px] px-3.5 py-2.5 rounded-2xl border border-slate-200 hover:bg-slate-50 flex items-center gap-3 text-left"
              >
                <span className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                  <AnimatedPhoneCallIcon className="w-5 h-5" strokeWidth={1.8} active />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Call Center · Coming Soon</p>
                  <p className="text-xs text-slate-500">Future voice Call Agent &amp; phone line desk</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  setMobileBusinessSheetOpen(true);
                }}
                className="w-full min-h-[56px] px-3.5 py-2.5 rounded-2xl border border-slate-200 hover:bg-slate-50 flex items-center gap-3 text-left"
              >
                <span className="w-10 h-10 rounded-xl bg-blue-50 text-[#1D4ED8] flex items-center justify-center shrink-0">
                  <AnimatedBuildingIcon className="w-5 h-5" strokeWidth={1.8} active />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Switch / Add Business</p>
                  <p className="text-xs text-slate-500">
                    {workspaces.length} active {workspaces.length === 1 ? 'business' : 'businesses'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  setSettingsOpen(true);
                }}
                className="w-full min-h-[56px] px-3.5 py-2.5 rounded-2xl border border-slate-200 hover:bg-slate-50 flex items-center gap-3 text-left"
              >
                <span className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                  <AnimatedSettingsIcon className="w-5 h-5" strokeWidth={1.8} active />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Business & Currency Settings</p>
                  <p className="text-xs text-slate-500">Currency, cloud sync & channels</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Proof & Audit Inspection Drawer */}
      <ProofDrawer
        proof={inspectingProof}
        onClose={() => setInspectingProof(null)}
        onApprove={handleApproveProof}
        onReject={handleRejectProof}
      />

      {/* Slide-up Forms & Settings Sheets */}
      {txModalKind && (
        <TransactionFormSheet
          initialKind={txModalKind}
          defaultCurrency={business.defaultCurrency}
          items={items}
          parties={parties}
          onClose={() => setTxModalKind(null)}
          onSubmit={handleAddManualTransaction}
        />
      )}

      {docFormType && (
        <DocumentFormSheet
          initialDocType={docFormType}
          defaultCurrency={business.defaultCurrency}
          items={items}
          parties={parties}
          onClose={() => setDocFormType(null)}
          onSubmit={handleCreateDocument}
        />
      )}

      {previewDoc && (
        <DocumentPreviewSheet
          business={business}
          doc={previewDoc}
          onClose={() => setPreviewDoc(null)}
          onRecordPayment={handleRecordDocumentPayment}
          onSendEmail={handleSendDocumentEmail}
        />
      )}

      {itemModalState.open && (
        <ItemFormSheet
          existingItem={itemModalState.item}
          defaultCurrency={business.defaultCurrency}
          onClose={() => setItemModalState({ open: false, item: null })}
          onSubmit={handleSaveItem}
        />
      )}

      {partyModalState.open && (
        <PartyFormSheet
          initialType={partyModalState.type}
          existingParty={partyModalState.party}
          defaultCurrency={business.defaultCurrency}
          onClose={() => setPartyModalState({ open: false, type: 'customer', party: null })}
          onSubmit={handleSaveParty}
        />
      )}

      {quoteModalOpen && (
        <QuotationFormSheet
          defaultCurrency={business.defaultCurrency}
          onClose={() => setQuoteModalOpen(false)}
          onSubmit={handleCreateQuotation}
        />
      )}

      {settingsOpen && (
        <SettingsSheet
          business={business}
          workspaces={workspaces}
          user={user}
          ownerAvatarUrl={ownerAvatarUrl}
          onClose={() => setSettingsOpen(false)}
          onSaveBusiness={handleSaveBusiness}
          onSaveOwnerAvatar={handleSaveOwnerAvatar}
          onSwitchBusiness={(id) => setActiveBusinessId(id)}
          onOpenNewBusiness={() => setNewBusinessOpen(true)}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
        />
      )}

      {newBusinessOpen && (
        <NewBusinessSheet
          onClose={() => setNewBusinessOpen(false)}
          onCreateBusiness={handleCreateBusiness}
        />
      )}

      {plansModalOpen && (
        <PlansBillingModal
          businessName={business.name}
          billing={billingState}
          onSelectPlan={handleSelectPlan}
          onClose={() => setPlansModalOpen(false)}
        />
      )}

      <AuthDialog
        open={authDialogOpen}
        onClose={() => setAuthDialogOpen(false)}
        onSuccess={() => setAuthDialogOpen(false)}
      />

      {/* Confirmation Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 max-w-xs"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
