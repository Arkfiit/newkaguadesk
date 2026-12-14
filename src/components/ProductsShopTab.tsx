import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Edit3,
  ExternalLink,
  Eye,
  LayoutList,
  MessageSquare,
  Minus,
  Package,
  Plus,
  QrCode,
  Search,
  ShoppingBag,
  Smartphone,
  Star,
  Store,
  Truck,
} from 'lucide-react';
import { formatMoney, formatRelativeTime, slugifyBusinessName } from '../lib/currency.ts';
import { makeShopPairingCode, TELEGRAM_BOT_ROLE_META } from '../lib/plans.ts';
import type { AgentConfig, BusinessProfile, Item, ShopOrder } from '../types/kagua.ts';
import { ConnectChannelModal, type PlatformChannelConfig } from './ConnectChannelModal.tsx';
import { FastImage } from './FastImage.tsx';
import { OptimizedImageUpload } from './OptimizedImageUpload.tsx';

interface ProductsShopTabProps {
  business: BusinessProfile;
  items: Item[];
  shopOrders: ShopOrder[];
  platformChannels?: PlatformChannelConfig;
  onAdjustStock: (item: Item, delta: number) => Promise<void>;
  onAddItem: () => void;
  onEditItem: (item: Item) => void;
  onToggleItemShopFlag: (item: Item, field: 'publishedToShop' | 'featuredInShop') => Promise<void>;
  onUpdateBusiness: (updated: BusinessProfile) => Promise<void>;
  onPreviewShop: () => void;
  onFulfillOrder: (order: ShopOrder) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: ShopOrder['status']) => Promise<void>;
}

type ShopSubTab = 'catalog' | 'stock' | 'orders' | 'settings';

const AVAILABLE_PAYMENT_METHODS = [
  'MTN MoMo',
  'Airtel Money',
  'Cash',
  'Bank Transfer',
] as const;

const HERO_BANNER_PRESETS = [
  { label: 'Hardware Store', url: '/src/assets/images/shop_hero_hardware_1797048321704.jpg' },
  { label: 'Cement Depot', url: '/src/assets/images/item_cement_bags_1796976176177.jpg' },
  { label: 'Agro Inputs', url: '/src/assets/images/product_agro_fertilizer_1797048323486.jpg' },
];

export function mergeCategoryOrder(savedOrder: string[] | undefined, itemCategories: string[]): string[] {
  const uniqueFromItems = Array.from(new Set(itemCategories.filter(Boolean)));
  const ordered: string[] = [];
  for (const cat of savedOrder ?? []) {
    if (uniqueFromItems.includes(cat) && !ordered.includes(cat)) {
      ordered.push(cat);
    }
  }
  for (const cat of uniqueFromItems) {
    if (!ordered.includes(cat)) {
      ordered.push(cat);
    }
  }
  return ordered;
}

export function ProductsShopTab({
  business,
  items,
  shopOrders,
  platformChannels,
  onAdjustStock,
  onAddItem,
  onEditItem,
  onToggleItemShopFlag,
  onUpdateBusiness,
  onPreviewShop,
  onFulfillOrder,
  onUpdateOrderStatus,
}: ProductsShopTabProps) {
  const [subTab, setSubTab] = useState<ShopSubTab>('catalog');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shopQrOpen, setShopQrOpen] = useState(false);

  const organizerSectionRef = useRef<HTMLElement | null>(null);
  const paymentFormRef = useRef<HTMLDivElement | null>(null);
  const storefrontDetailsRef = useRef<HTMLDivElement | null>(null);

  // Shop & Payment Setup State
  const [shopSlug, setShopSlug] = useState(
    business.shopSlug || slugifyBusinessName(business.name),
  );
  const [shopHeadline, setShopHeadline] = useState(
    business.shopHeadline || `${business.name} Online Shop`,
  );
  const [shopDescription, setShopDescription] = useState(
    business.shopDescription ||
      'Browse verified stock, check prices, and send your order directly to our WhatsApp AI Agent.',
  );
  const [shopBannerUrl, setShopBannerUrl] = useState(
    business.shopBannerUrl || '/src/assets/images/shop_hero_hardware_1797048321704.jpg',
  );
  const [logoUrl, setLogoUrl] = useState(business.logoUrl ?? '');
  const [shopPublished, setShopPublished] = useState(business.shopPublished ?? true);
  const [acceptedPayments, setAcceptedPayments] = useState<string[]>(
    business.acceptedPayments && business.acceptedPayments.length > 0
      ? business.acceptedPayments
      : ['MTN MoMo', 'Airtel Money', 'Cash'],
  );
  const [momoPayInfo, setMomoPayInfo] = useState(business.momoPayInfo || '');
  const [airtelPayInfo, setAirtelPayInfo] = useState(business.airtelPayInfo || '');
  const [bankTransferInfo, setBankTransferInfo] = useState(business.bankTransferInfo || '');
  const [deliveryInfo, setDeliveryInfo] = useState(
    business.deliveryInfo || 'Same-day local delivery & counter pickup',
  );
  const [paymentInstructions, setPaymentInstructions] = useState(
    business.paymentInstructions ||
      'Pay via MTN MoMo, Airtel Money, Cash on Delivery, or Bank Transfer upon WhatsApp AI Agent confirmation.',
  );
  const [categoryOrder, setCategoryOrder] = useState<string[]>(business.categoryOrder ?? []);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingOrderMsg, setSavingOrderMsg] = useState(false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState(false);

  // Sync form state whenever active business changes
  useEffect(() => {
    setShopSlug(business.shopSlug || slugifyBusinessName(business.name));
    setShopHeadline(business.shopHeadline || `${business.name} Online Shop`);
    setShopDescription(
      business.shopDescription ||
        'Browse verified stock, check prices, and send your order directly to our WhatsApp AI Agent.',
    );
    setShopBannerUrl(
      business.shopBannerUrl || '/src/assets/images/shop_hero_hardware_1797048321704.jpg',
    );
    setLogoUrl(business.logoUrl ?? '');
    setShopPublished(business.shopPublished ?? true);
    setAcceptedPayments(
      business.acceptedPayments && business.acceptedPayments.length > 0
        ? business.acceptedPayments
        : ['MTN MoMo', 'Airtel Money', 'Cash'],
    );
    setMomoPayInfo(business.momoPayInfo || '');
    setAirtelPayInfo(business.airtelPayInfo || '');
    setBankTransferInfo(business.bankTransferInfo || '');
    setDeliveryInfo(business.deliveryInfo || 'Same-day local delivery & counter pickup');
    setPaymentInstructions(
      business.paymentInstructions ||
        'Pay via MTN MoMo, Airtel Money, Cash on Delivery, or Bank Transfer upon WhatsApp AI Agent confirmation.',
    );
    setCategoryOrder(business.categoryOrder ?? []);
    setSelectedCategory('All');
  }, [business]);

  const defaultCurrency = business.defaultCurrency;
  const activeSlug = business.shopSlug || slugifyBusinessName(business.name);
  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?shop=${activeSlug}`
      : `/?shop=${activeSlug}`;

  const orderedCategories = useMemo(
    () =>
      mergeCategoryOrder(
        categoryOrder,
        items.map((i) => i.category),
      ),
    [categoryOrder, items],
  );

  const categoriesWithAll = useMemo(
    () => ['All', ...orderedCategories],
    [orderedCategories],
  );

  const filteredCatalog = useMemo(() => {
    const filtered = items.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q)
      );
    });
    return [...filtered].sort((a, b) => {
      const aFeat = a.featuredInShop ? 0 : 1;
      const bFeat = b.featuredInShop ? 0 : 1;
      if (aFeat !== bFeat) return aFeat - bFeat;
      const aIdx = orderedCategories.indexOf(a.category);
      const bIdx = orderedCategories.indexOf(b.category);
      return aIdx - bIdx;
    });
  }, [items, selectedCategory, searchQuery, orderedCategories]);

  const filteredStock = useMemo(() => {
    return items.filter((item) => {
      if (onlyLowStock && item.stockQty > item.reorderLevel) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [items, onlyLowStock, searchQuery]);

  const publishedItems = items.filter((i) => i.publishedToShop !== false);
  const publishedCount = publishedItems.length;
  const itemsWithPhotoAndDesc = publishedItems.filter(
    (i) => Boolean(i.imageUrl) && Boolean(i.description?.trim()),
  ).length;
  const featuredItems = publishedItems.filter((i) => Boolean(i.featuredInShop));
  const totalUnits = items.reduce((sum, i) => sum + i.stockQty, 0);
  const totalCostValue = items.reduce((sum, i) => sum + i.stockQty * i.costPrice, 0);
  const lowCount = items.filter((i) => i.stockQty <= i.reorderLevel).length;
  const pendingOrdersCount = shopOrders.filter((o) => o.status === 'new').length;

  // Real readiness checks for the Shop Optimization Checklist
  const hasHeadlineAndBanner = Boolean(shopHeadline.trim() && shopBannerUrl.trim());
  const allPublishedHaveMedia =
    publishedCount > 0 && itemsWithPhotoAndDesc === publishedCount;
  const hasFeaturedItems = featuredItems.length > 0;
  const hasStructuredPaymentInfo = Boolean(
    (acceptedPayments.includes('MTN MoMo') && momoPayInfo.trim()) ||
      (acceptedPayments.includes('Airtel Money') && airtelPayInfo.trim()) ||
      (acceptedPayments.includes('Bank Transfer') && bankTransferInfo.trim()) ||
      (acceptedPayments.includes('Cash') && paymentInstructions.trim()),
  );
  const isLiveWithAgent = shopPublished && Boolean(business.whatsappHandle?.trim());

  const optimizationChecks = [
    {
      id: 'branding',
      title: 'Storefront headline & cover photo set',
      detail: hasHeadlineAndBanner
        ? `"${shopHeadline.trim()}" ready for shoppers`
        : 'Add a clear shop headline and hero photo',
      ready: hasHeadlineAndBanner,
      actionLabel: hasHeadlineAndBanner ? 'Edit Look' : 'Set Branding',
      onAction: () =>
        storefrontDetailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
    },
    {
      id: 'catalog-media',
      title: 'Products include photos & descriptions',
      detail:
        publishedCount === 0
          ? 'Add your first product so customers can shop'
          : `${itemsWithPhotoAndDesc} of ${publishedCount} live products complete`,
      ready: allPublishedHaveMedia,
      actionLabel: publishedCount === 0 ? 'Add Product' : 'Add Product',
      onAction: () => {
        const missingItem = publishedItems.find(
          (i) => !i.imageUrl || !i.description?.trim(),
        );
        if (missingItem) {
          onEditItem(missingItem);
        } else {
          onAddItem();
        }
      },
    },
    {
      id: 'featured',
      title: 'Best-selling products pinned at top',
      detail: hasFeaturedItems
        ? `${featuredItems.length} featured item${featuredItems.length === 1 ? '' : 's'} shown first`
        : 'Tap the Star button on top products to pin them first',
      ready: hasFeaturedItems,
      actionLabel: hasFeaturedItems ? 'Manage Pins' : 'Top Catalog',
      onAction: () => window.scrollTo({ top: 0, behavior: 'smooth' }),
    },
    {
      id: 'payments',
      title: 'Customer payment accounts & delivery configured',
      detail: hasStructuredPaymentInfo
        ? `${acceptedPayments.join(', ')} ready for customers`
        : 'Add your MTN MoMo code, Airtel Money number, or bank details',
      ready: hasStructuredPaymentInfo,
      actionLabel: hasStructuredPaymentInfo ? 'Edit Payments' : 'Add Payment Info',
      onAction: () =>
        paymentFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
    },
    {
      id: 'live-agent',
      title: 'Public shop live & WhatsApp AI Agent connected',
      detail: isLiveWithAgent
        ? `Orders route directly to ${business.whatsappHandle}`
        : 'Publish shop link & ensure WhatsApp AI line is set',
      ready: isLiveWithAgent,
      actionLabel: 'Preview Store',
      onAction: onPreviewShop,
    },
  ];

  const readyChecksCount = optimizationChecks.filter((c) => c.ready).length;

  const handleCopyLink = () => {
    void navigator.clipboard?.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const togglePaymentMethod = (method: string) => {
    setAcceptedPayments((prev) =>
      prev.includes(method) ? prev.filter((m) => m !== method) : [...prev, method],
    );
  };

  const buildUpdatedBusinessPayload = (nextCategoryOrder?: string[]): BusinessProfile => {
    const cleanPayments = acceptedPayments.length > 0 ? acceptedPayments : ['Cash'];
    return {
      ...business,
      shopSlug: slugifyBusinessName(shopSlug || business.name),
      shopHeadline: shopHeadline.trim() || `${business.name} Online Shop`,
      shopDescription: shopDescription.trim() || undefined,
      shopBannerUrl: shopBannerUrl.trim() || undefined,
      logoUrl: logoUrl.trim() || undefined,
      shopPublished,
      acceptedPayments: cleanPayments,
      momoPayInfo: momoPayInfo.trim() || undefined,
      airtelPayInfo: airtelPayInfo.trim() || undefined,
      bankTransferInfo: bankTransferInfo.trim() || undefined,
      deliveryInfo: deliveryInfo.trim() || undefined,
      categoryOrder: nextCategoryOrder ?? orderedCategories,
      paymentInstructions: paymentInstructions.trim() || undefined,
    };
  };

  const handleMoveCategory = async (category: string, direction: -1 | 1) => {
    const current = [...orderedCategories];
    const index = current.indexOf(category);
    if (index < 0) return;
    const target = index + direction;
    if (target < 0 || target >= current.length) return;
    const [moved] = current.splice(index, 1);
    current.splice(target, 0, moved);
    setCategoryOrder(current);
    await onUpdateBusiness(buildUpdatedBusinessPayload(current));
    setSavingOrderMsg(true);
    setTimeout(() => setSavingOrderMsg(false), 1800);
  };

  const handleSaveShopSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await onUpdateBusiness(buildUpdatedBusinessPayload());
      setSettingsSavedMsg(true);
      setTimeout(() => setSettingsSavedMsg(false), 2400);
    } finally {
      setSavingSettings(false);
    }
  };

  const scrollToOrganizer = () => {
    if (subTab !== 'catalog') {
      setSubTab('catalog');
      setTimeout(() => {
        organizerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else {
      organizerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const renderOrganizerAndPaymentStudio = (includeChecklistAndOrder: boolean) => (
    <section
      ref={organizerSectionRef}
      id="organize-shop-studio"
      className="space-y-5 pt-4 border-t border-slate-200/90"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
            Storefront Optimization & Payments
          </p>
          <h2 className="font-display text-xl font-bold text-slate-900 tracking-tight mt-0.5">
            Organize & Optimize Your Shop
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Complete what customers need below — payment accounts, delivery info, and category order show live on your public shop.
          </p>
        </div>

        <button
          type="button"
          onClick={onPreviewShop}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold hover:bg-emerald-100 inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
        >
          <Eye className="w-4 h-4 text-emerald-700" />
          See Customer View
        </button>
      </div>

      {includeChecklistAndOrder && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Shop Optimization Checklist */}
          <div className="lg:col-span-7 surface-card rounded-2xl p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Shop Readiness Checklist
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Make sure buyers see full prices, photos, and exact payment accounts
                </p>
              </div>
              <span className="font-mono tabular-nums text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 whitespace-nowrap">
                {readyChecksCount} / {optimizationChecks.length} ready
              </span>
            </div>

            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {optimizationChecks.map((check) => (
                <div
                  key={check.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                        check.ready
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      {check.ready ? (
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 leading-snug">
                        {check.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {check.detail}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={check.onAction}
                    className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0 whitespace-nowrap"
                  >
                    {check.actionLabel}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Organize Category Order */}
          <div className="lg:col-span-5 surface-card rounded-2xl p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <LayoutList className="w-4 h-4 text-[#1D4ED8]" />
                <h3 className="font-display text-base font-bold text-slate-900">
                  Category Display Order
                </h3>
              </div>
              {savingOrderMsg && (
                <span className="text-[11px] font-semibold text-emerald-700">
                  Order saved
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Control which category tabs appear first on your customer shop. Featured products always pin to the top.
            </p>

            {orderedCategories.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-xl">
                Add products to organize categories.
              </p>
            ) : (
              <div className="space-y-2">
                {orderedCategories.map((cat, idx) => {
                  const catCount = items.filter(
                    (i) => i.category === cat && i.publishedToShop !== false,
                  ).length;
                  return (
                    <div
                      key={cat}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC]"
                    >
                      <div className="min-w-0 flex items-center gap-2.5">
                        <span className="font-mono tabular-nums text-[11px] font-bold text-slate-400 w-4">
                          {idx + 1}.
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">{cat}</p>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            {catCount} live item{catCount === 1 ? '' : 's'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => void handleMoveCategory(cat, -1)}
                          aria-label={`Move ${cat} up`}
                          className="min-w-[34px] min-h-[34px] rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-35"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === orderedCategories.length - 1}
                          onClick={() => void handleMoveCategory(cat, 1)}
                          aria-label={`Move ${cat} down`}
                          className="min-w-[34px] min-h-[34px] rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-35"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Structured Payment Setup + Storefront Look + Live Customer View Preview */}
      <form
        onSubmit={handleSaveShopSettings}
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
      >
        {/* Left Column: Payment Info & Storefront Branding */}
        <div className="lg:col-span-7 space-y-5">
          {/* Payment & Delivery Accounts Card */}
          <div ref={paymentFormRef} className="surface-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#1D4ED8]" />
                <h3 className="font-display text-base font-bold text-slate-900">
                  Payment Accounts & Delivery Info
                </h3>
              </div>
              <span className="text-[11px] font-semibold text-slate-500">
                Visible to customers
              </span>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Choose how customers pay and fill in your real merchant code, mobile money line, or bank account so buyers see clear payment steps on your shop and at checkout.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {AVAILABLE_PAYMENT_METHODS.map((pm) => {
                const checked = acceptedPayments.includes(pm);
                return (
                  <label
                    key={pm}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition-colors min-h-[42px] ${
                      checked
                        ? 'bg-blue-50/70 border-blue-300 text-slate-900'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePaymentMethod(pm)}
                      className="w-4 h-4 rounded text-[#1D4ED8]"
                    />
                    <span className="text-xs font-semibold truncate">{pm}</span>
                  </label>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {acceptedPayments.includes('MTN MoMo') && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    MTN MoMo Merchant / Pay Number
                  </label>
                  <input
                    type="text"
                    value={momoPayInfo}
                    onChange={(e) => setMomoPayInfo(e.target.value)}
                    placeholder="e.g. MoMo Pay Code 442910 · Brad Hardware"
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3 text-sm bg-white"
                  />
                </div>
              )}

              {acceptedPayments.includes('Airtel Money') && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Airtel Money Merchant / Pay Number
                  </label>
                  <input
                    type="text"
                    value={airtelPayInfo}
                    onChange={(e) => setAirtelPayInfo(e.target.value)}
                    placeholder="e.g. Airtel Merchant 118822 · +256 752 440912"
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3 text-sm bg-white"
                  />
                </div>
              )}
            </div>

            {acceptedPayments.includes('Bank Transfer') && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Bank Account Details
                </label>
                <input
                  type="text"
                  value={bankTransferInfo}
                  onChange={(e) => setBankTransferInfo(e.target.value)}
                  placeholder="e.g. Stanbic Bank Uganda · Acc 9030019284712 (Nakasero)"
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3 text-sm bg-white"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Delivery & Counter Pickup Schedule
              </label>
              <input
                type="text"
                value={deliveryInfo}
                onChange={(e) => setDeliveryInfo(e.target.value)}
                placeholder="e.g. Same-day Kampala delivery · Counter pickup at Nakasero Yard"
                className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3 text-sm bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Checkout & Payment Confirmation Note
              </label>
              <textarea
                rows={2}
                value={paymentInstructions}
                onChange={(e) => setPaymentInstructions(e.target.value)}
                placeholder="e.g. Send your MoMo screenshot or reference in WhatsApp after placing your order."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white"
              />
            </div>
          </div>

          {/* Storefront Look & URL Card */}
          <div ref={storefrontDetailsRef} className="surface-card rounded-2xl p-5 space-y-4">
            <h3 className="font-display text-base font-bold text-slate-900">
              Storefront Headline, Cover & Link
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Shareable Store URL Slug
                </label>
                <div className="flex items-center rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
                  <span className="px-2.5 text-xs font-mono text-slate-500 border-r border-slate-200 py-2.5">
                    ?shop=
                  </span>
                  <input
                    type="text"
                    value={shopSlug}
                    onChange={(e) => setShopSlug(slugifyBusinessName(e.target.value, ''))}
                    className="flex-1 min-h-[42px] bg-white px-3 text-sm font-mono min-w-0"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Hero Headline
                </label>
                <input
                  type="text"
                  value={shopHeadline}
                  onChange={(e) => setShopHeadline(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Store Description
              </label>
              <textarea
                rows={2}
                value={shopDescription}
                onChange={(e) => setShopDescription(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                <OptimizedImageUpload
                  preset="logo"
                  variant="card"
                  label="Company Logo (Shop, Invoices & Receipts)"
                  helperText="Appears on your storefront header, footer, invoices, and payment receipts."
                  value={logoUrl}
                  onChange={setLogoUrl}
                />
              </div>

              <div className="space-y-2.5">
                <OptimizedImageUpload
                  preset="banner"
                  variant="card"
                  label="Storefront Cover Photo (Compressed Banner)"
                  helperText="Resized & WebP-compressed for instant mobile loading."
                  value={shopBannerUrl}
                  onChange={setShopBannerUrl}
                />
                <input
                  type="text"
                  value={shopBannerUrl}
                  onChange={(e) => setShopBannerUrl(e.target.value)}
                  placeholder="Or paste cover image URL"
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 px-3.5 text-xs font-mono"
                />
                <div className="flex flex-wrap gap-1.5">
                  {HERO_BANNER_PRESETS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setShopBannerUrl(preset.url)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                        shopBannerUrl === preset.url
                          ? 'bg-blue-50 border-blue-300 text-[#1D4ED8]'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
              <input
                type="checkbox"
                checked={shopPublished}
                onChange={(e) => setShopPublished(e.target.checked)}
                className="w-4 h-4 rounded text-[#1D4ED8]"
              />
              <span className="text-xs font-semibold text-slate-800">
                Publish storefront publicly via shareable link
              </span>
            </label>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={savingSettings}
                className="min-h-[46px] px-5 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50 inline-flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                {savingSettings ? 'Saving & Publishing...' : 'Save & Publish Shop Updates'}
              </button>
              {settingsSavedMsg && (
                <p className="text-xs font-semibold text-emerald-700">
                  Saved — customers now see your updated shop & payment info.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Live "What Customers See" Preview */}
        <div className="lg:col-span-5 surface-card rounded-2xl p-5 space-y-4 lg:sticky lg:top-20">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                Live Customer Preview
              </p>
              <h3 className="font-display text-base font-bold text-slate-900">
                What Customers See
              </h3>
            </div>
            <button
              type="button"
              onClick={onPreviewShop}
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
            >
              Open Full Shop
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 overflow-hidden bg-[#F4F6F9]">
            {/* Mini Hero Preview */}
            <div className="h-24 bg-slate-200 relative overflow-hidden">
              {shopBannerUrl && (
                <FastImage
                  src={shopBannerUrl}
                  alt="Storefront cover preview"
                  className="w-full h-full object-cover"
                  wrapperClassName="w-full h-full"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-900/35 to-transparent p-3 flex flex-col justify-end">
                <p className="text-xs font-bold text-white leading-tight line-clamp-1">
                  {shopHeadline || business.name}
                </p>
                <p className="text-[11px] text-slate-200 truncate">
                  {publishedCount} products · {business.city}, {business.country}
                </p>
              </div>
            </div>

            {/* Payment & Delivery Info Preview */}
            <div className="p-3.5 space-y-3 bg-white">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  How Customers Pay
                </p>
                <div className="space-y-2 text-xs">
                  {acceptedPayments.includes('MTN MoMo') && (
                    <div className="p-2.5 rounded-xl border border-amber-200 bg-amber-50/60 flex items-start gap-2">
                      <Smartphone className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900">MTN MoMo</p>
                        <p className="text-[11px] font-mono text-slate-700 break-words">
                          {momoPayInfo.trim() || 'Add MTN MoMo code/number on the left'}
                        </p>
                      </div>
                    </div>
                  )}

                  {acceptedPayments.includes('Airtel Money') && (
                    <div className="p-2.5 rounded-xl border border-red-200 bg-red-50/50 flex items-start gap-2">
                      <Smartphone className="w-3.5 h-3.5 text-red-700 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900">Airtel Money</p>
                        <p className="text-[11px] font-mono text-slate-700 break-words">
                          {airtelPayInfo.trim() || 'Add Airtel Money pay number on the left'}
                        </p>
                      </div>
                    </div>
                  )}

                  {acceptedPayments.includes('Bank Transfer') && (
                    <div className="p-2.5 rounded-xl border border-blue-200 bg-blue-50/50 flex items-start gap-2">
                      <Building2 className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900">Bank Transfer</p>
                        <p className="text-[11px] font-mono text-slate-700 break-words">
                          {bankTransferInfo.trim() || 'Add bank account details on the left'}
                        </p>
                      </div>
                    </div>
                  )}

                  {acceptedPayments.includes('Cash') && (
                    <div className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900">Cash on Delivery / Pickup</p>
                        <p className="text-[11px] text-slate-600">
                          Pay at store counter or upon driver arrival
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-1.5 text-[11px] text-slate-600">
                <p className="flex items-start gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                  <span>{deliveryInfo.trim() || 'Same-day local delivery & counter pickup'}</span>
                </p>
                <p className="flex items-start gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                  <span>
                    {paymentInstructions.trim() ||
                      'Orders confirm via our WhatsApp AI Agent.'}
                  </span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </form>
    </section>
  );

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Products & Shop
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Shareable storefront catalog, live stock levels, customer orders & AI agent pricing
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <button
            type="button"
            onClick={handleCopyLink}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs font-semibold hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {copiedLink ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                Copied Link
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-slate-500" />
                Copy Shop Link
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShopQrOpen(true)}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-blue-50 border border-blue-200 text-[#1D4ED8] text-xs font-semibold hover:bg-blue-100 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <QrCode className="w-4 h-4" />
            Shop Bot QR
          </button>

          <button
            type="button"
            onClick={onPreviewShop}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold hover:bg-emerald-100 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Eye className="w-4 h-4 text-emerald-700" />
            Preview Customer Shop
          </button>

          <button
            type="button"
            onClick={onAddItem}
            className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold px-4 py-2 hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Product
          </button>
        </div>
      </div>

      {/* Shareable Storefront Status Card */}
      <div className="surface-card rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          {business.logoUrl ? (
            <FastImage
              src={business.logoUrl}
              alt={`${business.name} logo`}
              className="w-full h-full object-contain p-1"
              wrapperClassName="w-11 h-11 rounded-xl bg-white border border-slate-200 shrink-0"
              priority
              fallback={
                <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#1D4ED8] flex items-center justify-center shrink-0">
                  <Store className="w-5 h-5" />
                </div>
              }
            />
          ) : (
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#1D4ED8] flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-bold text-slate-900">
                {business.shopHeadline || `${business.name} Online Shop`}
              </p>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                  business.shopPublished !== false
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {business.shopPublished !== false ? 'Live Storefront' : 'Hidden Draft'}
              </span>
            </div>
            <p className="text-xs font-mono text-slate-500 mt-1 truncate">
              {shareUrl}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              <span className="tabular-nums font-semibold text-slate-700">{publishedCount}</span> products visible to customers · Accepted:{' '}
              {(business.acceptedPayments ?? ['MTN MoMo', 'Airtel Money', 'Cash']).join(', ')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={scrollToOrganizer}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Optimize & Payment Info
          </button>
          <button
            type="button"
            onClick={onPreviewShop}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            Open Store
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Segmented Navigation Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap items-center p-1 bg-slate-200/75 rounded-xl self-start"
          role="tablist"
          aria-label="Products and shop sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'catalog'}
            onClick={() => setSubTab('catalog')}
            className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              subTab === 'catalog' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Shop Catalog ({items.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'stock'}
            onClick={() => setSubTab('stock')}
            className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              subTab === 'stock' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Stock & Reorder ({lowCount} low)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'orders'}
            onClick={() => setSubTab('orders')}
            className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
              subTab === 'orders' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Shop Orders ({shopOrders.length})
            {pendingOrdersCount > 0 && (
              <span className="font-mono tabular-nums text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-[#1D4ED8]">
                {pendingOrdersCount}
              </span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'settings'}
            onClick={() => setSubTab('settings')}
            className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              subTab === 'settings' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Shop & Payments
          </button>
        </div>

        {(subTab === 'catalog' || subTab === 'stock') && (
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products, SKU, category..."
              className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </div>
        )}
      </div>

      {/* TAB 1: SHOP CATALOG GRID + ORGANIZE & OPTIMIZE STUDIO DIRECTLY BELOW */}
      {subTab === 'catalog' && (
        <div className="space-y-8">
          <div className="space-y-4">
            {/* Category Filter Row */}
            {categoriesWithAll.length > 2 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {categoriesWithAll.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            )}

            {filteredCatalog.length === 0 ? (
              <div className="surface-card rounded-2xl p-10 text-center">
                <ShoppingBag className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-900">No products in catalog yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Add your first product or send a product photo to your AI Agent in WhatsApp.
                </p>
                <button
                  type="button"
                  onClick={onAddItem}
                  className="mt-4 min-h-[42px] px-4 py-2 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-blue-800 inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Add Product
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredCatalog.map((item, idx) => {
                  const isPublished = item.publishedToShop !== false;
                  const isFeatured = Boolean(item.featuredInShop);
                  const isLow = item.stockQty <= item.reorderLevel;

                  return (
                    <article
                      key={item.id}
                      className="surface-card rounded-2xl overflow-hidden flex flex-col justify-between transition-colors hover:border-slate-300"
                    >
                      <div>
                        <div className="aspect-[4/3] bg-slate-100 relative overflow-hidden border-b border-slate-100">
                          <FastImage
                            src={item.imageUrl}
                            alt={item.name}
                            priority={idx < 3}
                            className="w-full h-full object-cover"
                            wrapperClassName="w-full h-full"
                            fallback={
                              <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-1.5 bg-[#F4F6F9]">
                                <Package className="w-8 h-8 stroke-[1.5]" />
                                <span className="text-[11px] font-medium text-slate-500">
                                  {item.category}
                                </span>
                              </div>
                            }
                          />
                        </div>

                        <div className="p-4 space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                            <span className="font-mono uppercase truncate">{item.sku}</span>
                            <span className="truncate">{item.category}</span>
                          </div>

                          <h3 className="font-display text-base font-bold text-slate-900 leading-snug">
                            {item.name}
                          </h3>

                          {item.description && (
                            <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                              {item.description}
                            </p>
                          )}

                          <div className="pt-1 flex items-baseline justify-between gap-2">
                            <div>
                              <p className="font-mono tabular-nums text-lg font-bold text-slate-900">
                                {formatMoney(item.sellingPrice, item.currency)}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                per {item.unit} · Cost {formatMoney(item.costPrice, item.currency)}
                              </p>
                            </div>
                            <span
                              className={`font-mono tabular-nums text-xs font-semibold ${
                                item.stockQty <= 0
                                  ? 'text-red-700'
                                  : isLow
                                    ? 'text-amber-700'
                                    : 'text-emerald-700'
                              }`}
                            >
                              {item.stockQty} {item.unit}s
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="px-4 py-3 bg-[#F8FAFC] border-t border-slate-100 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void onToggleItemShopFlag(item, 'publishedToShop')}
                            className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                              isPublished
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                : 'bg-white border-slate-200 text-slate-500'
                            }`}
                          >
                            {isPublished ? 'In Shop' : 'Hidden'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void onToggleItemShopFlag(item, 'featuredInShop')}
                            aria-label={`Toggle featured for ${item.name}`}
                            className={`min-h-[32px] px-2 py-1 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1 transition-colors ${
                              isFeatured
                                ? 'bg-amber-50 border-amber-200 text-amber-800'
                                : 'bg-white border-slate-200 text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            <Star className={`w-3 h-3 ${isFeatured ? 'fill-amber-500 text-amber-500' : ''}`} />
                            Featured
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onEditItem(item)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" />
                          Edit
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Directly below the Shop Catalog: Organize & Optimize Your Shop */}
          {renderOrganizerAndPaymentStudio(true)}
        </div>
      )}

      {/* TAB 2: STOCK & REORDER */}
      {subTab === 'stock' && (
        <div className="space-y-4">
          <div className="surface-card rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
            <div className="md:col-span-4 min-h-[150px] bg-slate-100">
              <FastImage
                src="/src/assets/images/item_cement_bags_1796976176177.jpg"
                alt="Warehouse inventory"
                className="w-full h-full object-cover max-h-48 md:max-h-none"
                wrapperClassName="w-full h-full"
              />
            </div>
            <div className="md:col-span-8 p-5 flex flex-col justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Inventory Cost Valuation</p>
                <p className="font-display tabular-nums text-2xl font-bold text-slate-900 mt-1">
                  {formatMoney(totalCostValue, defaultCurrency)}
                </p>
                <p className="text-sm text-slate-600 mt-1">
                  Tracking <span className="font-mono tabular-nums font-semibold">{items.length}</span> active SKUs and{' '}
                  <span className="font-mono tabular-nums font-semibold">{totalUnits}</span> units on hand.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
                <span className="font-medium text-amber-700 inline-flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span className="tabular-nums">{lowCount}</span> items need restock
                </span>
                <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setOnlyLowStock(false)}
                    className={`px-3 py-1 rounded-md text-xs font-semibold ${
                      !onlyLowStock ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    All ({items.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnlyLowStock(true)}
                    className={`px-3 py-1 rounded-md text-xs font-semibold ${
                      onlyLowStock ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Low Stock ({lowCount})
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="surface-card rounded-2xl overflow-hidden">
            {filteredStock.length === 0 ? (
              <div className="p-10 text-center">
                <Package className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-800">No stock items match this view</p>
              </div>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-[#F4F6F9] text-xs font-semibold text-slate-500">
                        <th className="py-3 px-5">SKU</th>
                        <th className="py-3 px-4">Product</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4 text-right">Cost</th>
                        <th className="py-3 px-4 text-right">Shop Price</th>
                        <th className="py-3 px-4 text-right">Stock Qty</th>
                        <th className="py-3 px-4 text-right">Reorder At</th>
                        <th className="py-3 px-5 text-right">Adjust</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredStock.map((item) => {
                        const isLow = item.stockQty <= item.reorderLevel;
                        return (
                          <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-3.5 px-5 font-mono text-xs text-slate-500 whitespace-nowrap">
                              {item.sku}
                            </td>
                            <td className="py-3.5 px-4">
                              <button
                                type="button"
                                onClick={() => onEditItem(item)}
                                className="font-semibold text-slate-900 hover:text-[#1D4ED8] text-left"
                              >
                                {item.name}
                              </button>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-slate-600">{item.category}</td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                              {formatMoney(item.costPrice, item.currency)}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                              {formatMoney(item.sellingPrice, item.currency)}
                            </td>
                            <td
                              className={`py-3.5 px-4 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                                isLow ? 'text-amber-700' : 'text-slate-900'
                              }`}
                            >
                              {isLow && <AlertTriangle className="w-3.5 h-3.5 inline mr-1 -mt-0.5" />}
                              {item.stockQty} {item.unit}s
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-500">
                              {item.reorderLevel}
                            </td>
                            <td className="py-3.5 px-5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() => void onAdjustStock(item, -1)}
                                  disabled={item.stockQty <= 0}
                                  className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                                  aria-label={`Decrease stock for ${item.name}`}
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="w-px h-5 bg-slate-200" />
                                <button
                                  type="button"
                                  onClick={() => void onAdjustStock(item, 1)}
                                  className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-700 hover:bg-slate-100"
                                  aria-label={`Increase stock for ${item.name}`}
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden divide-y divide-slate-100">
                  {filteredStock.map((item) => {
                    const isLow = item.stockQty <= item.reorderLevel;
                    return (
                      <div key={item.id} className="p-4 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => onEditItem(item)}
                          className="text-left min-w-0 flex-1"
                        >
                          <p className="text-xs font-mono text-slate-500">{item.sku}</p>
                          <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                            {item.name}
                          </p>
                          <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                            {formatMoney(item.sellingPrice, item.currency)} · {item.stockQty} {item.unit}s
                            {isLow ? ' (Low)' : ''}
                          </p>
                        </button>
                        <div className="inline-flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden shrink-0">
                          <button
                            type="button"
                            onClick={() => void onAdjustStock(item, -1)}
                            disabled={item.stockQty <= 0}
                            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-700 disabled:opacity-40"
                            aria-label={`Decrease stock for ${item.name}`}
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="w-px h-6 bg-slate-200" />
                          <button
                            type="button"
                            onClick={() => void onAdjustStock(item, 1)}
                            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-700"
                            aria-label={`Increase stock for ${item.name}`}
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SHOP ORDERS */}
      {subTab === 'orders' && (
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Customer Storefront Orders
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Orders submitted on your public shop website route straight to WhatsApp AI Agent & appear here
              </p>
            </div>
            <span className="font-mono tabular-nums text-xs text-slate-500">
              {shopOrders.length} orders
            </span>
          </div>

          {shopOrders.length === 0 ? (
            <div className="p-10 text-center">
              <Truck className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-900">No storefront orders yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Open & place a test order in Preview Customer Shop to see the WhatsApp checkout flow.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {shopOrders.map((order) => (
                <div
                  key={order.id}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-slate-900">
                        {order.orderNumber}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="font-semibold text-slate-800">{order.customerName}</span>
                      <span className="font-mono text-slate-500">{order.customerPhone}</span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-md capitalize ${
                          order.status === 'fulfilled'
                            ? 'bg-emerald-50 text-emerald-800'
                            : order.status === 'confirmed'
                              ? 'bg-blue-50 text-[#1D4ED8]'
                              : order.status === 'cancelled'
                                ? 'bg-red-50 text-red-700'
                                : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600">
                      {order.items
                        .map((li) => `${li.quantity}x ${li.name}`)
                        .join(', ')}
                    </p>

                    {order.deliveryNote && (
                      <p className="text-xs text-slate-500">
                        Delivery / Note: {order.deliveryNote}
                      </p>
                    )}

                    <p className="text-[11px] text-slate-400">
                      Payment: {order.preferredPayment} · {formatRelativeTime(order.createdAtIso)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <div className="text-left lg:text-right mr-2">
                      <p className="font-mono tabular-nums text-base font-bold text-slate-900">
                        {formatMoney(order.totalAmount, order.currency)}
                      </p>
                    </div>

                    {order.status !== 'fulfilled' && order.status !== 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => void onFulfillOrder(order)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-blue-800 inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Confirm & Create Sale
                      </button>
                    )}

                    {order.status === 'new' && (
                      <button
                        type="button"
                        onClick={() => void onUpdateOrderStatus(order.id, 'cancelled')}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: DEDICATED SHOP & PAYMENTS VIEW */}
      {subTab === 'settings' && renderOrganizerAndPaymentStudio(true)}

      {shopQrOpen && platformChannels && (
        <ConnectChannelModal
          business={business}
          agent={
            {
              id: '__shop_customer__',
              ownerId: business.id,
              name: TELEGRAM_BOT_ROLE_META.shop.displayName,
              role: TELEGRAM_BOT_ROLE_META.shop.whenToUse,
              channel: 'telegram',
              channelHandle:
                platformChannels.telegramBots?.shop?.username ||
                TELEGRAM_BOT_ROLE_META.shop.defaultUsername,
              instructions: TELEGRAM_BOT_ROLE_META.shop.whenToUse,
              status: 'active',
              allowedCapabilities: TELEGRAM_BOT_ROLE_META.shop.capabilities,
              botRole: 'shop',
            } satisfies AgentConfig
          }
          platform={platformChannels}
          botRoleOverride="shop"
          customPairingCode={makeShopPairingCode(business.name, business.id)}
          onClose={() => setShopQrOpen(false)}
        />
      )}
    </div>
  );
}
