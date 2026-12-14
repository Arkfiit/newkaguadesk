import { useState } from 'react';
import { Building2, LogIn, LogOut, Plus, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { slugifyBusinessName } from '../lib/currency.ts';
import {
  CURRENCY_OPTIONS,
  type BusinessProfile,
  type CurrencyCode,
  type Item,
  type Party,
  type PaymentMethod,
} from '../types/kagua.ts';
import { OptimizedImageUpload } from './OptimizedImageUpload.tsx';

const PAYMENT_METHODS: PaymentMethod[] = [
  'MTN MoMo',
  'Airtel Money',
  'Cash',
  'Bank Transfer',
  'Credit',
];

function SheetShell({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full md:max-w-lg bg-white rounded-t-3xl md:rounded-3xl border border-slate-200 shadow-xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="md:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-bold text-slate-900 truncate">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto pb-safe">{children}</div>
      </div>
    </div>
  );
}

export function TransactionFormSheet({
  initialKind,
  defaultCurrency,
  items,
  parties,
  onClose,
  onSubmit,
}: {
  initialKind: 'sale' | 'purchase' | 'expense';
  defaultCurrency: CurrencyCode;
  items: Item[];
  parties: Party[];
  onClose: () => void;
  onSubmit: (data: {
    kind: 'sale' | 'purchase' | 'expense';
    title: string;
    amount: number;
    currency: CurrencyCode;
    paymentMethod: PaymentMethod;
    partyName?: string;
    itemId?: string;
    quantity?: number;
    category?: string;
  }) => Promise<void>;
}) {
  const [kind, setKind] = useState<'sale' | 'purchase' | 'expense'>(initialKind);
  const [title, setTitle] = useState('');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('MTN MoMo');
  const [partyName, setPartyName] = useState('');
  const [category, setCategory] = useState(
    initialKind === 'expense' ? 'Transport & Delivery' : 'Counter Entry',
  );
  const [saving, setSaving] = useState(false);

  const handleItemSelect = (id: string) => {
    setSelectedItemId(id);
    const found = items.find((i) => i.id === id);
    if (found) {
      const qty = Math.max(1, Number(quantity) || 1);
      const unitVal = kind === 'purchase' ? found.costPrice : found.sellingPrice;
      setTitle(`${qty} ${found.unit}s ${found.name}`);
      setAmount(String(qty * unitVal));
      setCurrency(found.currency);
    }
  };

  const handleQtyChange = (val: string) => {
    setQuantity(val);
    if (selectedItemId) {
      const found = items.find((i) => i.id === selectedItemId);
      const qty = Math.max(0, Number(val) || 0);
      if (found && qty > 0) {
        const unitVal = kind === 'purchase' ? found.costPrice : found.sellingPrice;
        setTitle(`${qty} ${found.unit}s ${found.name}`);
        setAmount(String(qty * unitVal));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!title.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) return;
    setSaving(true);
    try {
      await onSubmit({
        kind,
        title: title.trim(),
        amount: numericAmount,
        currency,
        paymentMethod,
        partyName: partyName.trim() || undefined,
        itemId: selectedItemId || undefined,
        quantity: selectedItemId ? Math.max(1, Number(quantity) || 1) : undefined,
        category: category.trim() || undefined,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <SheetShell title="Log Ledger Entry" subtitle="Manual counter entry with instant KPI update" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
          {(['sale', 'expense', 'purchase'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={`min-h-[38px] rounded-lg text-xs font-semibold capitalize transition-colors ${
                kind === k ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {k}
            </button>
          ))}
        </div>

        {kind !== 'expense' && (
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Catalog Item (Optional)
              </label>
              <select
                value={selectedItemId}
                onChange={(e) => handleItemSelect(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm bg-white"
              >
                <option value="">Custom description...</option>
                {items.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.name} ({it.stockQty} {it.unit}s)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Qty</label>
              <input
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => handleQtyChange(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm font-mono tabular-nums"
              />
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Description *</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={kind === 'expense' ? 'e.g. Boda delivery to Ntinda' : 'e.g. 10 bags Tororo Cement'}
            className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Amount *</label>
            <input
              type="number"
              required
              min="1"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="350000"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Currency</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-2.5 text-sm bg-white font-mono"
            >
              {CURRENCY_OPTIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Payment Method</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm bg-white"
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {kind === 'purchase' ? 'Supplier' : kind === 'sale' ? 'Customer' : 'Category'}
            </label>
            {kind === 'expense' ? (
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm"
              />
            ) : (
              <input
                type="text"
                list="party-suggestions"
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                placeholder="Walk-in / Contact"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm"
              />
            )}
            <datalist id="party-suggestions">
              {parties.map((p) => (
                <option key={p.id} value={p.name} />
              ))}
            </datalist>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[48px] rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50 transition-colors"
        >
          {saving ? 'Saving Entry...' : 'Save to Ledger'}
        </button>
      </form>
    </SheetShell>
  );
}

const PRODUCT_PHOTO_PRESETS = [
  { label: 'Cement Bags', url: '/src/assets/images/item_cement_bags_1796976176177.jpg' },
  { label: 'Steel Rebar', url: '/src/assets/images/product_steel_rebar_1797048323455.jpg' },
  { label: 'Mabati Sheets', url: '/src/assets/images/product_mabati_roofing_1797048322387.jpg' },
  { label: 'Paint Bucket', url: '/src/assets/images/product_sadolin_paint_1797048324128.jpg' },
  { label: 'Agro Inputs', url: '/src/assets/images/product_agro_fertilizer_1797048323486.jpg' },
];

export function ItemFormSheet({
  existingItem,
  defaultCurrency,
  onClose,
  onSubmit,
}: {
  existingItem?: Item | null;
  defaultCurrency: CurrencyCode;
  onClose: () => void;
  onSubmit: (data: Omit<Item, 'id' | 'ownerId'>, existingId?: string) => Promise<void>;
}) {
  const [name, setName] = useState(existingItem?.name ?? '');
  const [sku, setSku] = useState(existingItem?.sku ?? '');
  const [category, setCategory] = useState(existingItem?.category ?? 'Cement & Aggregates');
  const [unit, setUnit] = useState(existingItem?.unit ?? 'bag');
  const [costPrice, setCostPrice] = useState(String(existingItem?.costPrice ?? ''));
  const [sellingPrice, setSellingPrice] = useState(String(existingItem?.sellingPrice ?? ''));
  const [stockQty, setStockQty] = useState(String(existingItem?.stockQty ?? '0'));
  const [reorderLevel, setReorderLevel] = useState(String(existingItem?.reorderLevel ?? '10'));
  const [currency, setCurrency] = useState<CurrencyCode>(existingItem?.currency ?? defaultCurrency);
  const [description, setDescription] = useState(existingItem?.description ?? '');
  const [imageUrl, setImageUrl] = useState(existingItem?.imageUrl ?? '');
  const [publishedToShop, setPublishedToShop] = useState(existingItem?.publishedToShop ?? true);
  const [featuredInShop, setFeaturedInShop] = useState(existingItem?.featuredInShop ?? false);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !sku.trim()) return;
    setSaving(true);
    try {
      await onSubmit(
        {
          name: name.trim(),
          sku: sku.trim().toUpperCase(),
          category: category.trim() || 'General',
          unit: unit.trim() || 'unit',
          costPrice: Math.max(0, Number(costPrice) || 0),
          sellingPrice: Math.max(0, Number(sellingPrice) || 0),
          stockQty: Math.max(0, Number(stockQty) || 0),
          reorderLevel: Math.max(0, Number(reorderLevel) || 0),
          currency,
          description: description.trim() || undefined,
          imageUrl: imageUrl.trim() || undefined,
          publishedToShop,
          featuredInShop,
        },
        existingItem?.id,
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <SheetShell
      title={existingItem ? 'Edit Product & Stock' : 'Add Product to Catalog & Shop'}
      subtitle="Published items appear on your shareable customer storefront & AI agent catalog"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Product Name *</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Simba Cement 50kg"
            className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">SKU *</label>
            <input
              type="text"
              required
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="CEM-SIM-50"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono uppercase"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Unit</label>
            <input
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="bag, sheet, piece"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Currency</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm bg-white font-mono"
            >
              {CURRENCY_OPTIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Cost Price</label>
            <input
              type="number"
              min="0"
              value={costPrice}
              onChange={(e) => setCostPrice(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Shop Selling Price</label>
            <input
              type="number"
              min="0"
              value={sellingPrice}
              onChange={(e) => setSellingPrice(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Stock On Hand</label>
            <input
              type="number"
              min="0"
              value={stockQty}
              onChange={(e) => setStockQty(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Reorder Alert At</label>
            <input
              type="number"
              min="0"
              value={reorderLevel}
              onChange={(e) => setReorderLevel(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono tabular-nums"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Shop Description (Shown to Customers & AI Agents)
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief specs, grade, or packaging details..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
          />
        </div>

        <div className="space-y-3">
          <OptimizedImageUpload
            preset="product"
            label="Upload & Compress Product Photo"
            helperText="Automatically resized & WebP-compressed for fast storefront loading."
            value={imageUrl}
            onChange={setImageUrl}
          />
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Or Paste Photo URL / Quick Preset
            </label>
            <input
              type="text"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://... or choose preset below"
              className="w-full min-h-[40px] rounded-xl border border-slate-200 px-3.5 text-xs font-mono"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRODUCT_PHOTO_PRESETS.map((preset) => (
              <button
                key={preset.url}
                type="button"
                onClick={() => setImageUrl(preset.url)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                  imageUrl === preset.url
                    ? 'bg-blue-50 border-blue-300 text-[#1D4ED8]'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
            <input
              type="checkbox"
              checked={publishedToShop}
              onChange={(e) => setPublishedToShop(e.target.checked)}
              className="w-4 h-4 rounded text-[#1D4ED8]"
            />
            <span className="text-xs font-semibold text-slate-800">List on Online Shop</span>
          </label>
          <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
            <input
              type="checkbox"
              checked={featuredInShop}
              onChange={(e) => setFeaturedInShop(e.target.checked)}
              className="w-4 h-4 rounded text-[#1D4ED8]"
            />
            <span className="text-xs font-semibold text-slate-800">Feature in Hero</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[48px] rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50"
        >
          {saving ? 'Saving Product...' : existingItem ? 'Update Product' : 'Save Product'}
        </button>
      </form>
    </SheetShell>
  );
}

export function PartyFormSheet({
  initialType,
  existingParty,
  defaultCurrency,
  onClose,
  onSubmit,
}: {
  initialType: 'customer' | 'supplier';
  existingParty?: Party | null;
  defaultCurrency: CurrencyCode;
  onClose: () => void;
  onSubmit: (data: Omit<Party, 'id' | 'ownerId'>, existingId?: string) => Promise<void>;
}) {
  const [type, setType] = useState<'customer' | 'supplier'>(existingParty?.type ?? initialType);
  const [name, setName] = useState(existingParty?.name ?? '');
  const [phone, setPhone] = useState(existingParty?.phone ?? '');
  const [channelHandle, setChannelHandle] = useState(existingParty?.channelHandle ?? '');
  const [balance, setBalance] = useState(String(existingParty?.balance ?? '0'));
  const [notes, setNotes] = useState(existingParty?.notes ?? '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSubmit(
        {
          type,
          name: name.trim(),
          phone: phone.trim() || undefined,
          channelHandle: channelHandle.trim() || undefined,
          balance: Number(balance) || 0,
          currency: existingParty?.currency ?? defaultCurrency,
          notes: notes.trim() || undefined,
        },
        existingParty?.id,
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <SheetShell
      title={existingParty ? 'Edit Contact' : 'Add Customer or Supplier'}
      subtitle="Positive balance = receivable from customer · Negative = payable to supplier"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
          {(['customer', 'supplier'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={`min-h-[38px] rounded-lg text-xs font-semibold capitalize ${
                type === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Full / Business Name *</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Wakiso Hardware Distributors"
            className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Phone</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+256 772 ..."
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Balance ({defaultCurrency})</label>
            <input
              type="number"
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono tabular-nums"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">WhatsApp / Telegram Handle</label>
          <input
            type="text"
            value={channelHandle}
            onChange={(e) => setChannelHandle(e.target.value)}
            placeholder="WhatsApp or @telegram"
            className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Notes</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[48px] rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50"
        >
          {saving ? 'Saving Contact...' : 'Save Contact'}
        </button>
      </form>
    </SheetShell>
  );
}

export function QuotationFormSheet({
  defaultCurrency,
  onClose,
  onSubmit,
}: {
  defaultCurrency: CurrencyCode;
  onClose: () => void;
  onSubmit: (data: {
    customerName: string;
    summary: string;
    totalAmount: number;
    currency: CurrencyCode;
    validDays: number;
  }) => Promise<void>;
}) {
  const [customerName, setCustomerName] = useState('');
  const [summary, setSummary] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [validDays, setValidDays] = useState('14');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const total = Number(totalAmount);
    if (!customerName.trim() || !summary.trim() || !Number.isFinite(total) || total <= 0) return;
    setSaving(true);
    try {
      await onSubmit({
        customerName: customerName.trim(),
        summary: summary.trim(),
        totalAmount: total,
        currency,
        validDays: Math.max(1, Number(validDays) || 14),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <SheetShell title="New Quotation" subtitle="Create a quick customer quote" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Customer *</label>
          <input
            type="text"
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="e.g. Entebbe Villa Contractors"
            className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Quoted Items Summary *</label>
          <textarea
            rows={3}
            required
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="e.g. 50 bags Tororo Cement, 30 pcs Steel Rebar Y12"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Total Amount *</label>
            <input
              type="number"
              required
              min="1"
              value={totalAmount}
              onChange={(e) => setTotalAmount(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Currency</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-2.5 text-sm bg-white font-mono"
            >
              {CURRENCY_OPTIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Valid For (Days)</label>
          <input
            type="number"
            min="1"
            value={validDays}
            onChange={(e) => setValidDays(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono tabular-nums"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[48px] rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50"
        >
          {saving ? 'Creating Quote...' : 'Save Quotation'}
        </button>
      </form>
    </SheetShell>
  );
}

export function SettingsSheet({
  business,
  workspaces,
  user,
  ownerAvatarUrl,
  onClose,
  onSaveBusiness,
  onSaveOwnerAvatar,
  onSwitchBusiness,
  onOpenNewBusiness,
  onSignIn,
  onSignOut,
}: {
  business: BusinessProfile;
  workspaces: Array<{ business: BusinessProfile }>;
  user: User | null;
  ownerAvatarUrl?: string;
  onClose: () => void;
  onSaveBusiness: (updated: BusinessProfile) => Promise<void>;
  onSaveOwnerAvatar: (url: string) => Promise<void>;
  onSwitchBusiness: (businessId: string) => void;
  onOpenNewBusiness: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}) {
  const [name, setName] = useState(business.name);
  const [country, setCountry] = useState(business.country);
  const [city, setCity] = useState(business.city);
  const [defaultCurrency, setDefaultCurrency] = useState<CurrencyCode>(business.defaultCurrency);
  const [threshold, setThreshold] = useState(String(business.highValueThreshold));
  const [whatsappHandle, setWhatsappHandle] = useState(business.whatsappHandle ?? '');
  const [telegramHandle, setTelegramHandle] = useState(business.telegramHandle ?? '');
  const [logoUrl, setLogoUrl] = useState(business.logoUrl ?? '');
  const [avatarUrl, setAvatarUrl] = useState(ownerAvatarUrl ?? user?.photoURL ?? '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveBusiness({
        ...business,
        name: name.trim() || business.name,
        country: country.trim() || business.country,
        city: city.trim() || business.city,
        defaultCurrency,
        highValueThreshold: Math.max(0, Number(threshold) || 0),
        whatsappHandle: whatsappHandle.trim() || undefined,
        telegramHandle: telegramHandle.trim() || undefined,
        logoUrl: logoUrl.trim() || undefined,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <SheetShell
      title="Business & Currency Settings"
      subtitle="Settings for this customer business only — logo, currency, threshold & profile"
      onClose={onClose}
    >
      <div className="space-y-5">
        {/* Cloud Sync / Google Auth + Owner Avatar Card */}
        <div className="rounded-2xl border border-slate-200 bg-[#F4F6F9] p-4 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500">Cloud Workspace Sync</p>
              {user ? (
                <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                  {user.displayName || user.email}
                </p>
              ) : (
                <p className="text-xs text-slate-600 mt-0.5">
                  Sign in with Google to save and sync your business workspaces across devices.
                </p>
              )}
            </div>
            {user ? (
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5 shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 inline-flex items-center gap-1.5 shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </button>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200/80">
            <OptimizedImageUpload
              preset="avatar"
              variant="avatar"
              label="Owner Profile Photo"
              helperText="Compressed avatar shown on your workspace sidebar."
              value={avatarUrl}
              onChange={(nextUrl) => {
                setAvatarUrl(nextUrl);
                void onSaveOwnerAvatar(nextUrl);
              }}
            />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5">
            <OptimizedImageUpload
              preset="logo"
              variant="card"
              label="Company / Business Logo"
              helperText="Used automatically on Invoices, Official Receipts, and your Online Shop."
              value={logoUrl}
              onChange={setLogoUrl}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Business Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Country</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">City / Market</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Default Currency
              </label>
              <select
                value={defaultCurrency}
                onChange={(e) => setDefaultCurrency(e.target.value as CurrencyCode)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm bg-white font-mono"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} · {c.country}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Review Threshold ({defaultCurrency})
              </label>
              <input
                type="number"
                min="0"
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Business WhatsApp (Optional)
              </label>
              <input
                type="text"
                value={whatsappHandle}
                onChange={(e) => setWhatsappHandle(e.target.value)}
                placeholder="+256 772 ..."
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Business Telegram (Optional)
              </label>
              <input
                type="text"
                value={telegramHandle}
                onChange={(e) => setTelegramHandle(e.target.value)}
                placeholder="@BusinessBot"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50"
          >
            {saving ? 'Saving Settings...' : 'Save Business Settings'}
          </button>
        </form>

        {/* Multi-Business Workspaces */}
        <div className="rounded-2xl border border-slate-200 bg-[#F4F6F9] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="w-4 h-4 text-[#1D4ED8] shrink-0" strokeWidth={1.75} />
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900">
                  {workspaces.length} Active {workspaces.length === 1 ? 'Business' : 'Businesses'}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  Each business keeps its own ledger, currency & WhatsApp agents
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenNewBusiness();
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Business
            </button>
          </div>

          {workspaces.length > 1 && (
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Switch Workspace
              </label>
              <select
                value={business.id}
                onChange={(e) => {
                  onSwitchBusiness(e.target.value);
                  onClose();
                }}
                className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900"
              >
                {workspaces.map((ws) => (
                  <option key={ws.business.id} value={ws.business.id}>
                    {ws.business.name} ({ws.business.defaultCurrency})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>
    </SheetShell>
  );
}

export function NewBusinessSheet({
  onClose,
  onCreateBusiness,
}: {
  onClose: () => void;
  onCreateBusiness: (data: {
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
  }) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('Hardware & Construction');
  const [country, setCountry] = useState('Uganda');
  const [city, setCity] = useState('Kampala');
  const [defaultCurrency, setDefaultCurrency] = useState<CurrencyCode>('UGX');
  const [threshold, setThreshold] = useState('1000000');
  const [agentName, setAgentName] = useState('Counter Sales AI Agent');
  const [agentChannel, setAgentChannel] = useState<'whatsapp' | 'telegram'>('whatsapp');
  const [whatsappHandle, setWhatsappHandle] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [shopSlug, setShopSlug] = useState('');
  const [seedStarterCatalog, setSeedStarterCatalog] = useState(true);
  const [saving, setSaving] = useState(false);

  const applyBradPreset = () => {
    setName('Brad Hardware & Builders');
    setIndustry('Hardware & Construction');
    setCountry('Uganda');
    setCity('Kampala · Ntinda');
    setDefaultCurrency('UGX');
    setAgentName('Brad Counter AI Agent');
    setShopSlug('brad-hardware-builders');
    setSeedStarterCatalog(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const resolvedSlug = slugifyBusinessName(shopSlug.trim() || name.trim());
      await onCreateBusiness({
        name: name.trim(),
        industry: industry.trim() || 'General Trade',
        country: country.trim() || 'Uganda',
        city: city.trim() || 'Kampala',
        defaultCurrency,
        highValueThreshold: Math.max(0, Number(threshold) || 0),
        agentName: agentName.trim() || 'Counter Sales AI Agent',
        agentChannel,
        whatsappHandle: whatsappHandle.trim() || undefined,
        logoUrl: logoUrl.trim() || undefined,
        shopSlug: resolvedSlug,
        seedStarterCatalog,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <SheetShell
      title="Add Customer Business"
      subtitle="Creates an independent workspace with its own Online Shop, ledger & AI Agents"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900">Quick Example Store</p>
            <p className="text-[11px] text-slate-600 truncate">
              Load Brad Hardware & Builders with ready Shop catalog
            </p>
          </div>
          <button
            type="button"
            onClick={applyBradPreset}
            className="min-h-[34px] px-3 py-1 rounded-lg bg-white border border-blue-200 text-xs font-semibold text-[#1D4ED8] hover:bg-blue-100/50 whitespace-nowrap shrink-0"
          >
            Use Example
          </button>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Business Name *</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => {
              const v = e.target.value;
              setName(v);
              if (!shopSlug || shopSlug === slugifyBusinessName(name)) {
                setShopSlug(slugifyBusinessName(v, ''));
              }
            }}
            placeholder="e.g. Brad Hardware & Builders"
            className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Shareable Online Shop Link Slug
          </label>
          <div className="flex items-center rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
            <span className="px-3 text-xs font-mono text-slate-500 border-r border-slate-200 py-3">
              ?shop=
            </span>
            <input
              type="text"
              value={shopSlug}
              onChange={(e) => setShopSlug(slugifyBusinessName(e.target.value, ''))}
              placeholder="brad-hardware-builders"
              className="flex-1 min-h-[44px] bg-white px-3 text-sm font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Industry</label>
            <input
              type="text"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Currency</label>
            <select
              value={defaultCurrency}
              onChange={(e) => setDefaultCurrency(e.target.value as CurrencyCode)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm bg-white font-mono"
            >
              {CURRENCY_OPTIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} · {c.country}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Country</label>
            <input
              type="text"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">City</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              First Named AI Agent
            </label>
            <input
              type="text"
              value={agentName}
              onChange={(e) => setAgentName(e.target.value)}
              placeholder="e.g. Brad Counter AI Agent"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Channel</label>
            <select
              value={agentChannel}
              onChange={(e) => setAgentChannel(e.target.value as 'whatsapp' | 'telegram')}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm bg-white"
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="telegram">Telegram</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Business WhatsApp (Optional)
            </label>
            <input
              type="text"
              value={whatsappHandle}
              onChange={(e) => setWhatsappHandle(e.target.value)}
              placeholder="Business number"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Review Limit ({defaultCurrency})
            </label>
            <input
              type="number"
              min="0"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5">
          <OptimizedImageUpload
            preset="logo"
            variant="card"
            label="Company Logo (Optional)"
            helperText="Shown automatically on Invoices, Receipts, and Online Shop."
            value={logoUrl}
            onChange={setLogoUrl}
          />
        </div>

        <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
          <input
            type="checkbox"
            checked={seedStarterCatalog}
            onChange={(e) => setSeedStarterCatalog(e.target.checked)}
            className="w-4 h-4 rounded text-[#1D4ED8]"
          />
          <span className="text-xs font-medium text-slate-700">
            Pre-load sample Products & Shop items so the storefront is ready immediately
          </span>
        </label>

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[48px] rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50"
        >
          {saving ? 'Creating Workspace...' : 'Create Business & Shop'}
        </button>
      </form>
    </SheetShell>
  );
}

