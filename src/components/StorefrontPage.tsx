import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  MapPin,
  MessageSquare,
  Minus,
  Package,
  PlayCircle,
  Plus,
  QrCode,
  Search,
  Send,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Star,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { formatMoney } from '../lib/currency.ts';
import type {
  PaymentMethod,
  PublicStorefrontData,
  ShopOrder,
  ShopOrderLineItem,
} from '../types/kagua.ts';
import { FastImage } from './FastImage.tsx';

interface StorefrontPageProps {
  storefront: PublicStorefrontData;
  isOwnerPreview: boolean;
  shopTelegramUrl?: string;
  onExitPreview?: () => void;
  onSubmitOrder: (
    order: Omit<ShopOrder, 'id' | 'ownerId' | 'orderNumber' | 'createdAtIso'>,
  ) => Promise<{ orderNumber: string; whatsappText: string }>;
}

export function StorefrontPage({
  storefront,
  isOwnerPreview,
  shopTelegramUrl,
  onExitPreview,
  onSubmitOrder,
}: StorefrontPageProps) {
  const visibleProducts = useMemo(
    () => storefront.products.filter((p) => p.published),
    [storefront.products],
  );

  const orderedCategories = useMemo(() => {
    const unique = Array.from(new Set(visibleProducts.map((p) => p.category).filter(Boolean)));
    const ordered: string[] = [];
    for (const cat of storefront.categoryOrder ?? []) {
      if (unique.includes(cat) && !ordered.includes(cat)) {
        ordered.push(cat);
      }
    }
    for (const cat of unique) {
      if (!ordered.includes(cat)) {
        ordered.push(cat);
      }
    }
    return ordered;
  }, [visibleProducts, storefront.categoryOrder]);

  const categories = useMemo(
    () => ['All', ...orderedCategories],
    [orderedCategories],
  );

  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartOpen, setCartOpen] = useState(false);

  // Checkout fields
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryNote, setDeliveryNote] = useState('');
  const [preferredPayment, setPreferredPayment] = useState<PaymentMethod>(
    (storefront.acceptedPayments[0] as PaymentMethod) || 'MTN MoMo',
  );
  const [submitting, setSubmitting] = useState(false);
  const [orderConfirmation, setOrderConfirmation] = useState<{
    orderNumber: string;
    whatsappText: string;
  } | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const filteredProducts = useMemo(() => {
    const filtered = visibleProducts.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q)
      );
    });
    return [...filtered].sort((a, b) => {
      const aFeat = a.featured ? 0 : 1;
      const bFeat = b.featured ? 0 : 1;
      if (aFeat !== bFeat) return aFeat - bFeat;
      const aIdx = orderedCategories.indexOf(a.category);
      const bIdx = orderedCategories.indexOf(b.category);
      return aIdx - bIdx;
    });
  }, [visibleProducts, selectedCategory, searchQuery, orderedCategories]);

  const cartLines = useMemo(() => {
    const lines: Array<{
      product: PublicStorefrontData['products'][number];
      qty: number;
      lineTotal: number;
    }> = [];
    for (const [prodId, qty] of Object.entries(cart)) {
      if (qty <= 0) continue;
      const product = visibleProducts.find((p) => p.id === prodId);
      if (product) {
        lines.push({
          product,
          qty,
          lineTotal: qty * product.sellingPrice,
        });
      }
    }
    return lines;
  }, [cart, visibleProducts]);

  const cartItemCount = cartLines.reduce((s, l) => s + l.qty, 0);
  const cartSubtotal = cartLines.reduce((s, l) => s + l.lineTotal, 0);

  const getMethodPaymentDetail = (method: string): string | null => {
    if (method === 'MTN MoMo') {
      return (
        storefront.momoPayInfo?.trim() ||
        'Send via MTN MoMo once our WhatsApp AI Agent confirms stock.'
      );
    }
    if (method === 'Airtel Money') {
      return (
        storefront.airtelPayInfo?.trim() ||
        'Send via Airtel Money once our WhatsApp AI Agent confirms stock.'
      );
    }
    if (method === 'Bank Transfer') {
      return (
        storefront.bankTransferInfo?.trim() ||
        'Bank details provided upon WhatsApp AI Agent confirmation.'
      );
    }
    if (method === 'Cash') {
      return 'Pay cash at store counter or upon driver arrival.';
    }
    return storefront.paymentInstructions?.trim() || null;
  };

  const selectedMethodDetail = getMethodPaymentDetail(preferredPayment);

  const updateCartQty = (productId: string, nextQty: number) => {
    setCart((prev) => {
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      }
      return { ...prev, [productId]: nextQty };
    });
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim() || cartLines.length === 0) return;

    setSubmitting(true);
    try {
      const orderItems: ShopOrderLineItem[] = cartLines.map((l) => ({
        itemId: l.product.id,
        sku: l.product.sku,
        name: l.product.name,
        quantity: l.qty,
        unitPrice: l.product.sellingPrice,
        total: l.lineTotal,
      }));

      const confirmation = await onSubmitOrder({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        deliveryNote: deliveryNote.trim() || undefined,
        items: orderItems,
        totalAmount: cartSubtotal,
        currency: storefront.defaultCurrency,
        preferredPayment,
        status: 'new',
        channel: 'whatsapp',
      });

      setOrderConfirmation(confirmation);
      setCart({});
    } finally {
      setSubmitting(false);
    }
  };

  const waDigits = (storefront.whatsappHandle || '').replace(/\D/g, '');
  const waShareHref =
    waDigits && orderConfirmation
      ? `https://wa.me/${waDigits}?text=${encodeURIComponent(orderConfirmation.whatsappText)}`
      : null;

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-900 flex flex-col">
      {/* Owner Preview Top Banner */}
      {isOwnerPreview && (
        <div className="bg-slate-900 text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <ShoppingBag className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="truncate">
              Previewing live customer storefront · Shareable link:{' '}
              <span className="font-mono text-emerald-300">?shop={storefront.shopSlug}</span>
            </span>
          </div>
          {onExitPreview && (
            <button
              type="button"
              onClick={onExitPreview}
              className="min-h-[32px] px-3 py-1 rounded-lg bg-white text-slate-900 font-semibold hover:bg-slate-100 inline-flex items-center gap-1.5 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to KAGUA DESK
            </button>
          )}
        </div>
      )}

      {/* Storefront Sticky Navbar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <FastImage
              src={storefront.logoUrl}
              alt={`${storefront.businessName} logo`}
              priority
              className="w-full h-full object-contain p-1"
              wrapperClassName="w-10 h-10 rounded-xl bg-white border border-slate-200 shrink-0"
              fallback={
                <div className="w-10 h-10 rounded-xl bg-[#1D4ED8] text-white font-display font-extrabold text-sm flex items-center justify-center shrink-0">
                  {storefront.businessName.slice(0, 2).toUpperCase()}
                </div>
              }
            />
            <div className="min-w-0">
              <p className="font-display text-sm sm:text-base font-extrabold text-slate-900 truncate leading-tight">
                {storefront.businessName}
              </p>
              <p className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3 shrink-0" />
                {storefront.city}, {storefront.country}
              </p>
            </div>
          </div>

          <div className="hidden md:block flex-1 max-w-sm">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products..."
                className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[#F4F6F9] border border-slate-200 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setOrderConfirmation(null);
              setCartOpen(true);
            }}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Cart ({cartItemCount})</span>
            {cartSubtotal > 0 && (
              <span className="hidden sm:inline font-mono tabular-nums text-emerald-300">
                · {formatMoney(cartSubtotal, storefront.defaultCurrency)}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Main Storefront Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Hero Banner */}
        <section className="bg-white rounded-3xl border border-slate-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-xs">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
                {storefront.industry || 'Verified Storefront'} · {storefront.defaultCurrency}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight text-balance">
                {storefront.shopHeadline || `Shop ${storefront.businessName}`}
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                {storefront.shopDescription ||
                  'Browse live product prices and checkout directly to our WhatsApp AI Agent for instant confirmation and payment.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pt-3 border-t border-slate-100 text-xs text-slate-600">
              {shopTelegramUrl && (
                <a
                  href={shopTelegramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[36px] px-3.5 rounded-xl bg-[#1D4ED8] text-white font-semibold hover:bg-blue-800 inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  Chat &amp; Order on Telegram
                </a>
              )}
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                <MessageSquare className="w-4 h-4" />
                WhatsApp Checkout {storefront.whatsappHandle ? `(${storefront.whatsappHandle})` : ''}
              </span>
              {storefront.deliveryInfo && (
                <>
                  <span className="text-slate-300">·</span>
                  <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                    <Truck className="w-3.5 h-3.5 text-slate-500" />
                    {storefront.deliveryInfo}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 min-h-[200px] lg:min-h-[260px] bg-slate-100">
            <FastImage
              src={storefront.shopBannerUrl || '/src/assets/images/shop_hero_hardware_1797048321704.jpg'}
              alt={`${storefront.businessName} storefront`}
              priority
              className="w-full h-full object-cover"
              wrapperClassName="w-full h-full"
            />
          </div>
        </section>

        {/* Mobile Search + Category Tabs */}
        <div className="space-y-3">
          <div className="md:hidden relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products..."
              className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-white border border-slate-200 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <Package className="w-9 h-9 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-900">No products match this search</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredProducts.map((product, idx) => {
              const qtyInCart = cart[product.id] ?? 0;
              const outOfStock = product.stockQty <= 0;

              return (
                <article
                  key={product.id}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col justify-between transition-all hover:border-slate-300"
                >
                  <div>
                    <div className="aspect-[4/3] bg-slate-100 relative overflow-hidden border-b border-slate-100">
                      <FastImage
                        src={product.imageUrl}
                        alt={product.name}
                        priority={idx < 3}
                        className="w-full h-full object-cover"
                        wrapperClassName="w-full h-full"
                        fallback={
                          <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-1.5 bg-[#F4F6F9]">
                            <Package className="w-9 h-9 stroke-[1.5]" />
                            <span className="text-xs font-medium text-slate-500">
                              {product.category}
                            </span>
                          </div>
                        }
                      />
                      {product.featured && (
                        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-white/95 border border-slate-200 text-[11px] font-semibold text-amber-700 inline-flex items-center gap-1 shadow-xs">
                          <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                          Popular
                        </span>
                      )}
                    </div>

                    <div className="p-4 space-y-2">
                      <p className="text-[11px] font-medium text-slate-500">{product.category}</p>
                      <h2 className="font-display text-base font-bold text-slate-900 leading-snug">
                        {product.name}
                      </h2>
                      {product.description && (
                        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                          {product.description}
                        </p>
                      )}
                      {(() => {
                        const matchedVideo = (storefront.resources ?? []).find(
                          (r) =>
                            r.kind === 'product_video' &&
                            r.url &&
                            (r.linkedItemId === product.id ||
                              r.linkedItemName?.toLowerCase() === product.name.toLowerCase()),
                        );
                        if (!matchedVideo?.url) return null;
                        return (
                          <a
                            href={matchedVideo.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline pt-1"
                          >
                            <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>Watch product video</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="px-4 pb-4 pt-2 space-y-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <p className="font-mono tabular-nums text-lg font-extrabold text-slate-900">
                          {formatMoney(product.sellingPrice, product.currency)}
                        </p>
                        <p className="text-[11px] text-slate-500">per {product.unit}</p>
                      </div>
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          outOfStock ? 'text-red-600' : 'text-emerald-700'
                        }`}
                      >
                        {outOfStock ? 'Out of stock' : `${product.stockQty} available`}
                      </span>
                    </div>

                    {qtyInCart > 0 ? (
                      <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50/70 p-1">
                        <button
                          type="button"
                          onClick={() => updateCartQty(product.id, qtyInCart - 1)}
                          className="min-w-[40px] min-h-[38px] rounded-lg bg-white text-slate-800 flex items-center justify-center hover:bg-slate-100"
                          aria-label={`Remove one ${product.name}`}
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="font-mono tabular-nums text-sm font-bold text-[#1D4ED8]">
                          {qtyInCart} in cart
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(product.id, qtyInCart + 1)}
                          disabled={qtyInCart >= product.stockQty}
                          className="min-w-[40px] min-h-[38px] rounded-lg bg-[#1D4ED8] text-white flex items-center justify-center hover:bg-blue-800 disabled:opacity-40"
                          aria-label={`Add one more ${product.name}`}
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => updateCartQty(product.id, 1)}
                        className="w-full min-h-[44px] rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-40 transition-colors inline-flex items-center justify-center gap-2"
                      >
                        <Plus className="w-4 h-4" />
                        {outOfStock ? 'Out of Stock' : 'Add to Cart'}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Customer Payment Accounts & Delivery Info Section */}
        <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 space-y-5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
                Payment & Fulfillment
              </p>
              <h2 className="font-display text-xl font-bold text-slate-900 mt-0.5">
                How to Pay & Delivery Info
              </h2>
            </div>
            {storefront.whatsappHandle && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl self-start sm:self-auto">
                <MessageSquare className="w-3.5 h-3.5" />
                WhatsApp AI Line: {storefront.whatsappHandle}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {storefront.acceptedPayments.includes('MTN MoMo') && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                  <Smartphone className="w-4 h-4 text-amber-700 shrink-0" />
                  MTN MoMo
                </div>
                <p className="text-xs font-mono text-slate-800 break-words leading-relaxed">
                  {getMethodPaymentDetail('MTN MoMo')}
                </p>
              </div>
            )}

            {storefront.acceptedPayments.includes('Airtel Money') && (
              <div className="rounded-2xl border border-red-200 bg-red-50/50 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-red-900 font-bold text-sm">
                  <Smartphone className="w-4 h-4 text-red-700 shrink-0" />
                  Airtel Money
                </div>
                <p className="text-xs font-mono text-slate-800 break-words leading-relaxed">
                  {getMethodPaymentDetail('Airtel Money')}
                </p>
              </div>
            )}

            {storefront.acceptedPayments.includes('Bank Transfer') && (
              <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                  <Building2 className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                  Bank Transfer
                </div>
                <p className="text-xs font-mono text-slate-800 break-words leading-relaxed">
                  {getMethodPaymentDetail('Bank Transfer')}
                </p>
              </div>
            )}

            {storefront.acceptedPayments.includes('Cash') && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
                  <CreditCard className="w-4 h-4 text-emerald-700 shrink-0" />
                  Cash on Delivery / Pickup
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  Pay cash at store counter or upon driver arrival.
                </p>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-600">
            <div className="flex items-start gap-2">
              <Truck className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-800">Delivery & Pickup</p>
                <p className="mt-0.5">
                  {storefront.deliveryInfo || 'Same-day local delivery & counter pickup'}
                </p>
              </div>
            </div>
            {storefront.paymentInstructions && (
              <div className="flex items-start gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-800">Order & Payment Note</p>
                  <p className="mt-0.5">{storefront.paymentInstructions}</p>
                </div>
              </div>
            )}
          </div>

          {(() => {
            const publicExtras = (storefront.resources ?? []).filter(
              (r) => Boolean(r.url || r.paymentDetails || r.imageUrl),
            );
            if (publicExtras.length === 0) return null;
            return (
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Store Videos, Payment QRs &amp; Company Links
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {publicExtras.map((res) => (
                    <div
                      key={res.id}
                      className="rounded-2xl border border-slate-200 bg-[#F7F8FA] p-3.5 flex items-start gap-3"
                    >
                      {res.imageUrl ? (
                        <FastImage
                          src={res.imageUrl}
                          alt={res.title}
                          wrapperClassName="w-12 h-12 rounded-lg border border-slate-200 bg-white shrink-0"
                          className="w-12 h-12 object-cover"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-lg border border-slate-200 bg-white flex items-center justify-center shrink-0 text-[#1D4ED8]">
                          {res.kind === 'payment_qr' || res.kind === 'payment_link' ? (
                            <QrCode className="w-4 h-4 text-emerald-700" />
                          ) : (
                            <PlayCircle className="w-4 h-4" />
                          )}
                        </div>
                      )}
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="text-xs font-bold text-slate-900 truncate">{res.title}</p>
                        {res.paymentDetails && (
                          <p className="text-[11px] font-mono text-slate-800 break-all">
                            {res.paymentDetails}
                          </p>
                        )}
                        {res.description && (
                          <p className="text-[11px] text-slate-600 line-clamp-2">
                            {res.description}
                          </p>
                        )}
                        {res.url && (
                          <a
                            href={res.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline pt-0.5"
                          >
                            Open link
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </section>
      </main>

      {/* Storefront Footer */}
      <footer className="bg-slate-900 text-slate-300 mt-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3 min-w-0">
            {storefront.logoUrl && (
              <FastImage
                src={storefront.logoUrl}
                alt={`${storefront.businessName} logo`}
                className="w-full h-full object-contain p-1"
                wrapperClassName="w-9 h-9 rounded-lg bg-white shrink-0"
              />
            )}
            <div className="min-w-0">
              <p className="font-display font-bold text-white truncate">{storefront.businessName}</p>
              <p className="text-slate-400 mt-0.5 truncate">
                {storefront.city}, {storefront.country} · {storefront.paymentInstructions}
              </p>
            </div>
          </div>
          <p className="text-slate-400 shrink-0">
            Powered by <span className="font-bold text-white">KAGUA DESK</span> · WhatsApp AI Commerce
          </p>
        </div>
      </footer>

      {/* Cart & Checkout Slide-Over Drawer */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Shopping cart and WhatsApp AI checkout"
        >
          <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {orderConfirmation ? 'Order Sent to AI Agent' : `Your Cart (${cartItemCount})`}
                </h2>
                <p className="text-xs text-slate-500">{storefront.businessName}</p>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
                aria-label="Close cart"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {orderConfirmation ? (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 space-y-2">
                    <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
                      <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                      Order {orderConfirmation.orderNumber} Confirmed
                    </div>
                    <p className="text-xs text-emerald-800 leading-relaxed">
                      Your order has been logged for {storefront.businessName}’s WhatsApp AI Agent. Complete payment using <span className="font-semibold">{preferredPayment}</span>:
                    </p>
                    {selectedMethodDetail && (
                      <div className="p-2.5 rounded-xl bg-white border border-emerald-200 text-xs font-mono text-slate-800 break-words">
                        {selectedMethodDetail}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <p className="text-[11px] font-semibold text-slate-500 mb-1.5">
                      Order Message for WhatsApp AI Agent
                    </p>
                    <pre className="text-xs font-mono text-slate-800 whitespace-pre-wrap leading-relaxed">
                      {orderConfirmation.whatsappText}
                    </pre>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    {shopTelegramUrl && (
                      <a
                        href={shopTelegramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full min-h-[46px] rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-blue-800 flex items-center justify-center gap-2"
                      >
                        <Send className="w-4 h-4" />
                        Confirm Order on Telegram
                      </a>
                    )}
                    {waShareHref && (
                      <a
                        href={waShareHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full min-h-[46px] rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 flex items-center justify-center gap-2"
                      >
                        <MessageSquare className="w-4 h-4" />
                        Send on WhatsApp ({storefront.whatsappHandle})
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(orderConfirmation.whatsappText);
                        setCopiedSummary(true);
                        setTimeout(() => setCopiedSummary(false), 1800);
                      }}
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-800 hover:bg-slate-50 flex items-center justify-center gap-2"
                    >
                      {copiedSummary ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                      {copiedSummary ? 'Copied Order Summary' : 'Copy Order Message'}
                    </button>
                  </div>
                </div>
              ) : cartLines.length === 0 ? (
                <div className="py-16 text-center">
                  <ShoppingCart className="w-9 h-9 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-800">Your cart is empty</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Add products from the shop catalog to checkout via WhatsApp AI Agent.
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    {cartLines.map(({ product, qty, lineTotal }) => (
                      <div
                        key={product.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-white"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {product.name}
                          </p>
                          <p className="text-xs font-mono tabular-nums text-slate-500">
                            {formatMoney(product.sellingPrice, product.currency)} × {qty} ={' '}
                            <span className="font-bold text-slate-800">
                              {formatMoney(lineTotal, product.currency)}
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, qty - 1)}
                            className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-50"
                            aria-label={`Decrease quantity for ${product.name}`}
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="font-mono tabular-nums text-xs font-bold w-6 text-center">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, qty + 1)}
                            disabled={qty >= product.stockQty}
                            className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                            aria-label={`Increase quantity for ${product.name}`}
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, 0)}
                            className="w-8 h-8 rounded-lg text-slate-400 hover:text-red-600 flex items-center justify-center"
                            aria-label={`Remove ${product.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl bg-[#F4F6F9] border border-slate-200 p-4 flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-700">Order Subtotal</span>
                    <span className="font-mono tabular-nums text-lg font-extrabold text-slate-900">
                      {formatMoney(cartSubtotal, storefront.defaultCurrency)}
                    </span>
                  </div>

                  <form id="shop-checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Your Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="e.g. Ronald Ssekandi"
                        className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        WhatsApp / Phone Number *
                      </label>
                      <input
                        type="text"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="+256 772 ..."
                        className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Preferred Payment Method
                      </label>
                      <select
                        value={preferredPayment}
                        onChange={(e) => setPreferredPayment(e.target.value as PaymentMethod)}
                        className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm bg-white"
                      >
                        {storefront.acceptedPayments.map((pm) => (
                          <option key={pm} value={pm}>
                            {pm}
                          </option>
                        ))}
                      </select>

                      {selectedMethodDetail && (
                        <div className="mt-2 rounded-xl border border-blue-200 bg-blue-50/70 p-2.5 text-xs">
                          <p className="font-semibold text-[#1D4ED8]">{preferredPayment} Details</p>
                          <p className="font-mono text-slate-800 mt-0.5 break-words">
                            {selectedMethodDetail}
                          </p>
                        </div>
                      )}

                      {storefront.paymentInstructions && (
                        <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                          {storefront.paymentInstructions}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Delivery Address / Site Note (Optional)
                      </label>
                      <input
                        type="text"
                        value={deliveryNote}
                        onChange={(e) => setDeliveryNote(e.target.value)}
                        placeholder="e.g. Kira Road site, deliver before 3pm"
                        className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
                      />
                    </div>
                  </form>
                </>
              )}
            </div>

            {cartLines.length > 0 && !orderConfirmation && (
              <div className="p-4 border-t border-slate-200 bg-white">
                <button
                  type="submit"
                  form="shop-checkout-form"
                  disabled={submitting}
                  className="w-full min-h-[48px] rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  <MessageSquare className="w-4 h-4" />
                  {submitting
                    ? 'Sending to AI Agent...'
                    : `Send Order to WhatsApp AI Agent (${formatMoney(cartSubtotal, storefront.defaultCurrency)})`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
