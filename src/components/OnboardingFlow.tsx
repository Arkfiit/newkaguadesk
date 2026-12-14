import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Loader2,
  LogOut,
  Sparkles,
} from 'lucide-react';
import { slugifyBusinessName } from '../lib/currency.ts';
import type { CurrencyCode, PaymentMethod } from '../types/kagua.ts';
import { OptimizedImageUpload } from './OptimizedImageUpload.tsx';

export interface OnboardingPayload {
  name: string;
  industry: string;
  country: string;
  city: string;
  defaultCurrency: CurrencyCode;
  highValueThreshold: number;
  logoUrl?: string;
  shopSlug: string;
  shopHeadline: string;
  shopDescription: string;
  acceptedPayments: PaymentMethod[];
  momoPayInfo?: string;
  airtelPayInfo?: string;
  bankTransferInfo?: string;
  deliveryInfo: string;
  agentName: string;
  agentChannel: 'whatsapp' | 'telegram';
  whatsappHandle?: string;
  telegramHandle?: string;
  seedStarterCatalog: boolean;
}

interface OnboardingFlowProps {
  userEmail?: string | null;
  userDisplayName?: string | null;
  onCompleteOnboarding: (payload: OnboardingPayload) => Promise<void>;
  onUseDemoWorkspaces: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

const CURRENCY_DEFAULTS: Record<CurrencyCode, { country: string; city: string; threshold: number }> = {
  UGX: { country: 'Uganda', city: 'Kampala', threshold: 1500000 },
  KES: { country: 'Kenya', city: 'Nairobi', threshold: 50000 },
  TZS: { country: 'Tanzania', city: 'Dar es Salaam', threshold: 1000000 },
  NGN: { country: 'Nigeria', city: 'Lagos', threshold: 250000 },
  GHS: { country: 'Ghana', city: 'Accra', threshold: 5000 },
  ZAR: { country: 'South Africa', city: 'Johannesburg', threshold: 10000 },
  USD: { country: 'United States', city: 'Remote', threshold: 500 },
};

const INDUSTRIES = [
  'Hardware & Building Materials',
  'Agro-Vet & Farm Supplies',
  'Supermarket & Mini-Mart',
  'Pharmacy & Health',
  'Electronics & Accessories',
  'Wholesale & Distribution',
  'Fashion & Apparel',
  'Food & Restaurant Supply',
  'General Retail & Services',
];

const PAYMENT_OPTIONS: PaymentMethod[] = [
  'MTN MoMo',
  'Airtel Money',
  'Bank Transfer',
  'Cash',
];

export function OnboardingFlow({
  userEmail,
  userDisplayName,
  onCompleteOnboarding,
  onUseDemoWorkspaces,
  onSignOut,
}: OnboardingFlowProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Business Identity
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState(INDUSTRIES[0]);
  const [defaultCurrency, setDefaultCurrency] = useState<CurrencyCode>('UGX');
  const [country, setCountry] = useState('Uganda');
  const [city, setCity] = useState('Kampala');
  const [logoUrl, setLogoUrl] = useState('');

  // Step 2: Storefront & Payments
  const [customSlug, setCustomSlug] = useState('');
  const [shopHeadline, setShopHeadline] = useState('');
  const [shopDescription, setShopDescription] = useState('');
  const [deliveryInfo, setDeliveryInfo] = useState('Same-day local delivery & counter pickup');
  const [acceptedPayments, setAcceptedPayments] = useState<PaymentMethod[]>([
    'MTN MoMo',
    'Airtel Money',
    'Cash',
  ]);
  const [momoPayInfo, setMomoPayInfo] = useState('');
  const [airtelPayInfo, setAirtelPayInfo] = useState('');
  const [bankTransferInfo, setBankTransferInfo] = useState('');

  // Step 3: AI Agents & Launch
  const [agentName, setAgentName] = useState('Kabula');
  const [agentChannel, setAgentChannel] = useState<'whatsapp' | 'telegram'>('whatsapp');
  const [whatsappHandle, setWhatsappHandle] = useState('');
  const [telegramHandle, setTelegramHandle] = useState('');
  const [highValueThreshold, setHighValueThreshold] = useState('1500000');
  const [seedStarterCatalog, setSeedStarterCatalog] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const effectiveSlug = useMemo(
    () => (customSlug.trim() ? slugifyBusinessName(customSlug) : slugifyBusinessName(name || 'my-shop')),
    [customSlug, name],
  );

  const handleCurrencyChange = (nextCurrency: CurrencyCode) => {
    setDefaultCurrency(nextCurrency);
    const preset = CURRENCY_DEFAULTS[nextCurrency];
    if (preset) {
      setCountry(preset.country);
      setCity(preset.city);
      setHighValueThreshold(String(preset.threshold));
    }
  };

  const togglePayment = (method: PaymentMethod) => {
    setAcceptedPayments((prev) => {
      if (prev.includes(method)) {
        if (prev.length === 1) return prev;
        return prev.filter((m) => m !== method);
      }
      return [...prev, method];
    });
  };

  const goToNextStep = () => {
    setErrorMsg(null);
    if (step === 1) {
      if (!name.trim()) {
        setErrorMsg('Enter your business name to continue.');
        return;
      }
      if (!country.trim() || !city.trim()) {
        setErrorMsg('Enter the country and city where your business operates.');
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      setStep(3);
    }
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!name.trim()) {
      setErrorMsg('Enter your business name.');
      setStep(1);
      return;
    }
    if (!agentName.trim()) {
      setErrorMsg('Give your primary AI assistant a name.');
      return;
    }

    setSubmitting(true);
    try {
      await onCompleteOnboarding({
        name: name.trim(),
        industry,
        country: country.trim(),
        city: city.trim(),
        defaultCurrency,
        highValueThreshold: Math.max(0, Number(highValueThreshold) || 0),
        logoUrl: logoUrl.trim() || undefined,
        shopSlug: effectiveSlug,
        shopHeadline: shopHeadline.trim() || `Shop ${name.trim()}`,
        shopDescription:
          shopDescription.trim() ||
          `Browse live stock and order directly from ${name.trim()} on WhatsApp or Telegram.`,
        acceptedPayments,
        momoPayInfo: momoPayInfo.trim() || undefined,
        airtelPayInfo: airtelPayInfo.trim() || undefined,
        bankTransferInfo: bankTransferInfo.trim() || undefined,
        deliveryInfo: deliveryInfo.trim() || 'Same-day local delivery & counter pickup',
        agentName: agentName.trim(),
        agentChannel,
        whatsappHandle: whatsappHandle.trim() || undefined,
        telegramHandle: telegramHandle.trim() || undefined,
        seedStarterCatalog,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save business setup.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoadSample = async () => {
    setErrorMsg(null);
    setLoadingDemo(true);
    try {
      await onUseDemoWorkspaces();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load sample businesses.');
    } finally {
      setLoadingDemo(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0F172A] flex flex-col">
      {/* Clean Onboarding Top Bar */}
      <header className="bg-white border-b border-[#E5E8EF]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <span className="font-display text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap">
            KAGUA DESK
          </span>

          <div className="flex items-center gap-3 min-w-0">
            <span className="hidden sm:inline text-xs text-slate-500 truncate">
              {userDisplayName ? `${userDisplayName} · ` : ''}
              {userEmail || 'Signed in'}
            </span>
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        {/* Progress Header */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#1D4ED8]">
                Step {step} of 3 · Business Onboarding
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mt-0.5 text-balance">
                {step === 1
                  ? 'Tell us about your business'
                  : step === 2
                    ? 'Online shop & how customers pay you'
                    : 'Set up your AI agent & launch workspace'}
              </h1>
            </div>

            <button
              type="button"
              disabled={loadingDemo || submitting}
              onClick={() => void handleLoadSample()}
              className="text-xs font-semibold text-slate-600 hover:text-[#1D4ED8] underline underline-offset-4 self-start sm:self-auto whitespace-nowrap"
            >
              {loadingDemo ? 'Creating demo businesses...' : 'Or start with sample businesses'}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 1, label: '01. Business Identity' },
              { id: 2, label: '02. Shop & Payments' },
              { id: 3, label: '03. AI Agent & Launch' },
            ].map((item) => {
              const active = step === item.id;
              const completed = step > item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id < step || (item.id === 2 && name.trim())) {
                      setStep(item.id as 1 | 2 | 3);
                    }
                  }}
                  className={`text-left px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-white border-[#1D4ED8] text-[#1D4ED8]'
                      : completed
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                        : 'bg-white/60 border-[#E5E8EF] text-slate-500'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    {completed && <Check className="w-3.5 h-3.5" />}
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Form Container */}
        <form
          onSubmit={(e) => void handleFinish(e)}
          className="surface-card rounded-2xl p-6 sm:p-8 space-y-6"
        >
          {step === 1 && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Business / Shop Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Nakasero Hardware & Tools"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Industry / Business Type
                  </label>
                  <select
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  >
                    {INDUSTRIES.map((ind) => (
                      <option key={ind} value={ind}>
                        {ind}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Default Currency
                  </label>
                  <select
                    value={defaultCurrency}
                    onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  >
                    <option value="UGX">UGX — Ugandan Shilling</option>
                    <option value="KES">KES — Kenyan Shilling</option>
                    <option value="TZS">TZS — Tanzanian Shilling</option>
                    <option value="NGN">NGN — Nigerian Naira</option>
                    <option value="GHS">GHS — Ghanaian Cedi</option>
                    <option value="ZAR">ZAR — South African Rand</option>
                    <option value="USD">USD — US Dollar</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Country *
                  </label>
                  <input
                    type="text"
                    required
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    City / Town *
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <OptimizedImageUpload
                  preset="logo"
                  variant="card"
                  label="Company Logo (Optional)"
                  helperText="Appears automatically on invoices, official receipts, and your online shop."
                  value={logoUrl}
                  onChange={setLogoUrl}
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Online Shop Slug
                  </label>
                  <input
                    type="text"
                    value={customSlug}
                    onChange={(e) => setCustomSlug(e.target.value)}
                    placeholder={slugifyBusinessName(name || 'my-shop')}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                  <p className="text-[11px] text-slate-500 mt-1 font-mono truncate">
                    /?shop={effectiveSlug}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Delivery &amp; Pickup Note
                  </label>
                  <input
                    type="text"
                    value={deliveryInfo}
                    onChange={(e) => setDeliveryInfo(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Storefront Headline
                  </label>
                  <input
                    type="text"
                    value={shopHeadline}
                    onChange={(e) => setShopHeadline(e.target.value)}
                    placeholder={`Shop Quality Supplies from ${name || 'Your Store'}`}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Short Store Description
                  </label>
                  <textarea
                    rows={2}
                    value={shopDescription}
                    onChange={(e) => setShopDescription(e.target.value)}
                    placeholder="What do you sell and how quickly do you deliver or fulfill orders?"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-3">
                <p className="text-xs font-semibold text-slate-700">
                  Accepted Payment Methods
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PAYMENT_OPTIONS.map((method) => {
                    const checked = acceptedPayments.includes(method);
                    return (
                      <button
                        key={method}
                        type="button"
                        onClick={() => togglePayment(method)}
                        className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold text-left flex items-center justify-between gap-2 transition-colors ${
                          checked
                            ? 'bg-blue-50 border-[#1D4ED8] text-[#1D4ED8]'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <span className="truncate">{method}</span>
                        {checked && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {acceptedPayments.includes('MTN MoMo') && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        MTN MoMo Merchant / Number (Optional)
                      </label>
                      <input
                        type="text"
                        value={momoPayInfo}
                        onChange={(e) => setMomoPayInfo(e.target.value)}
                        placeholder="e.g., Merchant 449201 · Name"
                        className="w-full min-h-[40px] rounded-xl border border-slate-200 px-3 text-xs font-mono text-slate-900"
                      />
                    </div>
                  )}

                  {acceptedPayments.includes('Airtel Money') && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Airtel Money / Paybill (Optional)
                      </label>
                      <input
                        type="text"
                        value={airtelPayInfo}
                        onChange={(e) => setAirtelPayInfo(e.target.value)}
                        placeholder="e.g., Airtel Merchant 118822"
                        className="w-full min-h-[40px] rounded-xl border border-slate-200 px-3 text-xs font-mono text-slate-900"
                      />
                    </div>
                  )}

                  {acceptedPayments.includes('Bank Transfer') && (
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Bank Account Details (Optional)
                      </label>
                      <input
                        type="text"
                        value={bankTransferInfo}
                        onChange={(e) => setBankTransferInfo(e.target.value)}
                        placeholder="e.g., Stanbic Bank · Account 90300123456"
                        className="w-full min-h-[40px] rounded-xl border border-slate-200 px-3 text-xs font-mono text-slate-900"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Primary AI Assistant Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={agentName}
                    onChange={(e) => setAgentName(e.target.value)}
                    placeholder="e.g., Kabula or Sales Desk"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Primary Messaging Channel
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAgentChannel('whatsapp')}
                      className={`min-h-[44px] rounded-xl border text-xs font-semibold transition-colors ${
                        agentChannel === 'whatsapp'
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      WhatsApp
                    </button>
                    <button
                      type="button"
                      onClick={() => setAgentChannel('telegram')}
                      className={`min-h-[44px] rounded-xl border text-xs font-semibold transition-colors ${
                        agentChannel === 'telegram'
                          ? 'bg-blue-50 border-[#1D4ED8] text-[#1D4ED8]'
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      Telegram
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Business WhatsApp Number (Optional)
                  </label>
                  <input
                    type="text"
                    value={whatsappHandle}
                    onChange={(e) => setWhatsappHandle(e.target.value)}
                    placeholder="+256 772 000 000"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Telegram Handle (Optional)
                  </label>
                  <input
                    type="text"
                    value={telegramHandle}
                    onChange={(e) => setTelegramHandle(e.target.value)}
                    placeholder="@YourShopBot"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Owner Approval Threshold ({defaultCurrency})
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={highValueThreshold}
                    onChange={(e) => setHighValueThreshold(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Any AI-logged transaction above this amount pauses in Pending Review until you approve it.
                  </p>
                </div>
              </div>

              <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-[#F4F6F9] p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={seedStarterCatalog}
                  onChange={(e) => setSeedStarterCatalog(e.target.checked)}
                  className="w-4 h-4 mt-0.5 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                />
                <span className="text-xs text-slate-700 leading-relaxed">
                  <strong className="font-semibold text-slate-900 block">
                    Include 4 starter catalog items to test immediately
                  </strong>
                  Leave unchecked to begin with a completely blank product list for {name || 'your store'}.
                </span>
              </label>

              <div className="rounded-xl border border-slate-200 bg-white p-4 flex items-center gap-3 text-xs text-slate-600">
                <Building2 className="w-5 h-5 text-[#1D4ED8] shrink-0" />
                <div>
                  <p className="font-semibold text-slate-900">
                    Ready to launch {name || 'your workspace'} ({city}, {country} · {defaultCurrency})
                  </p>
                  <p className="mt-0.5">
                    Shop link: <span className="font-mono">/?shop={effectiveSlug}</span> · Primary Agent: {agentName || 'Kabula'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {errorMsg && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
              {errorMsg}
            </p>
          )}

          {/* Footer Navigation */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((prev) => (prev === 3 ? 2 : 1))}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
            ) : (
              <div />
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={goToNextStep}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-2"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>{submitting ? 'Setting up workspace...' : 'Launch My Workspace'}</span>
              </button>
            )}
          </div>
        </form>
      </main>
    </div>
  );
}
