import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Minus,
  PlayCircle,
  Plus,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { PLAN_ORDER, PLANS } from '../lib/plans.ts';
import { AuthDialog } from './AuthDialog.tsx';
import { HeroLiveSyncDemo } from './HeroLiveSyncDemo.tsx';
import {
  AuditCheckSvg,
  ChannelBridgeSvg,
  ChatLedgerSvg,
  KaguaLogoMark,
  LowStockBellSvg,
  ProfitBarsSvg,
  StatementExportSvg,
} from './LandingIcons.tsx';

interface LandingPageProps {
  onEnterDemo: () => void;
}

const ROTATING_CHANNELS = ['WhatsApp', 'Telegram', 'Voice Notes'] as const;

const MERCHANT_CATEGORIES = [
  'Hardware & Timber Yards',
  'Building Materials',
  'Pharmacies & Clinics',
  'Auto Spare Parts',
  'Agro-Vet Supply',
  'Wholesale Distributors',
  'Beverage Depots',
  'Electronics Counters',
  'Salon & Cosmetics',
  'General Supermarkets',
];

const FAQ_ITEMS = [
  {
    q: 'What happens if my shop has poor internet or goes offline?',
    a: 'Kagua Desk keeps your local store session ready in your browser and queues messages in WhatsApp and Telegram. Once signal returns, pending sales, photos, and stock counts sync into your ledger in timestamp order.',
  },
  {
    q: 'Can staff log sales and expenses without seeing my total profits?',
    a: 'Yes. Each team role connects to a scoped AI agent—Sales & Receipts, Stock & Purchases, Delivery & Expenses, or Shop Orders. Only the Business Owner agent unlocks daily profit margins, cost prices, and high-value approval queues.',
  },
  {
    q: 'How safe is my financial data and inventory ledger?',
    a: 'Your workspace records are isolated per business under Firebase authentication and role-scoped rules. High-value adjustments, damaged stock write-offs, and agent catalog edits pause for explicit owner confirmation before changing your books.',
  },
  {
    q: 'Which currencies and mobile money flows are supported?',
    a: 'Built-in multi-currency formatting supports UGX, KES, TZS, NGN, GHS, ZAR, and USD, alongside MTN MoMo, Airtel Money, bank transfer codes, and scannable checkout QR cards.',
  },
  {
    q: 'How fast can I upload my existing products?',
    a: 'Paste a spreadsheet list, send product photos directly to your Stock bot, or type prices naturally in chat. Kagua Desk structures SKUs, selling prices, and reorder alerts automatically in under 60 seconds.',
  },
];

const BENTO_SPRING = {
  type: 'spring' as const,
  stiffness: 240,
  damping: 26,
  mass: 0.9,
};

export function LandingPage({ onEnterDemo }: LandingPageProps) {
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'signin' | 'signup'>('signup');
  const [wordIndex, setWordIndex] = useState(0);
  const [hoveredCard, setHoveredCard] = useState<string | null>(null);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setWordIndex((prev) => (prev + 1) % ROTATING_CHANNELS.length);
    }, 2500);
    return () => window.clearInterval(timer);
  }, []);

  const openAuth = (mode: 'signin' | 'signup') => {
    setAuthInitialMode(mode);
    setAuthModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#090D16] font-[family-name:var(--font-inter)] flex flex-col overflow-x-hidden">
      {/* 1. Sticky Glassmorphic Navbar */}
      <header className="sticky top-0 z-40 bg-[#FAFAFA]/85 backdrop-blur-md border-b border-[#E5E7EB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 shrink-0 focus:outline-none"
          >
            <KaguaLogoMark className="w-8 h-8" />
            <span className="font-display text-lg font-extrabold tracking-[-0.03em] text-[#090D16] whitespace-nowrap">
              Kagua Desk
            </span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600"
          >
            <a
              href="#how-it-works"
              className="hover:text-[#090D16] transition-colors whitespace-nowrap"
            >
              How It Works
            </a>
            <a
              href="#features"
              className="hover:text-[#090D16] transition-colors whitespace-nowrap"
            >
              Features
            </a>
            <a
              href="#pricing"
              className="hover:text-[#090D16] transition-colors whitespace-nowrap"
            >
              Pricing
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => openAuth('signup')}
              className="group min-h-[40px] px-4 py-2 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span>Start Free</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* 2. Hero Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-16 lg:pb-20">
          <div className="max-w-4xl mx-auto text-center space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#E5E7EB] text-xs font-medium text-slate-700">
              <span className="w-2 h-2 rounded-full bg-[#10B981]" />
              <span>Built for modern merchants on WhatsApp &amp; Telegram</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold text-[#090D16] leading-[1.07] tracking-[-0.03em] text-balance">
              Run your entire inventory and shop from{' '}
              <span className="inline-flex flex-col items-center sm:items-start align-bottom min-w-[210px] sm:min-w-[270px]">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={ROTATING_CHANNELS[wordIndex]}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -14 }}
                    transition={{ duration: 0.32, ease: 'easeOut' }}
                    className="text-[#047857] relative inline-block pb-1"
                  >
                    {ROTATING_CHANNELS[wordIndex]}.
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 bottom-0 h-[3px] rounded-full bg-[#10B981]"
                    />
                  </motion.span>
                </AnimatePresence>
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto">
              Stop wrestling with complex spreadsheets. Text your sales, stock updates, and expenses—or take online shop orders—via your Kagua Desk AI agent, and watch your books update automatically in seconds.
            </p>

            <div className="flex flex-col items-center gap-3 pt-1">
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => openAuth('signup')}
                  className="group min-h-[48px] px-6 py-3 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <span>Create Free Account</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>

                <button
                  type="button"
                  onClick={onEnterDemo}
                  className="min-h-[48px] px-5 py-3 rounded-xl border border-[#E5E7EB] bg-white hover:bg-slate-50 text-[#090D16] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <PlayCircle className="w-4 h-4 text-[#047857]" />
                  <span>Explore Live Demo</span>
                </button>

                <button
                  type="button"
                  onClick={() => openAuth('signin')}
                  className="min-h-[48px] px-4 py-3 text-sm font-semibold text-slate-600 hover:text-[#090D16] transition-colors whitespace-nowrap"
                >
                  Sign In
                </button>
              </div>

              <p className="font-mono text-xs text-slate-500">
                No credit card required • Connects in 60 seconds
              </p>
            </div>
          </div>

          {/* Interactive Split-Screen Live-Sync Demo */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1 }}
            className="mt-10 lg:mt-12"
          >
            <HeroLiveSyncDemo />
          </motion.div>
        </section>

        {/* 3. Social Proof, Velocity Bar & Merchant Categories Marquee */}
        <section className="border-y border-[#E5E7EB] bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <p className="lg:col-span-5 text-sm font-medium text-slate-600">
              Trusted by fast-moving retailers, wholesalers, and distributors
            </p>
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-6">
              <div>
                <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-[#090D16]">
                  120,000+
                </p>
                <p className="text-xs text-slate-500 mt-0.5">Stock Updates Logged</p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-[#047857]">
                  &lt; 2 sec
                </p>
                <p className="text-xs text-slate-500 mt-0.5">Sync Speed</p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-[#090D16]">
                  99.9%
                </p>
                <p className="text-xs text-slate-500 mt-0.5">Uptime</p>
              </div>
            </div>
          </div>

          <div className="border-t border-[#E5E7EB] bg-[#FAFAFA] py-3.5 overflow-hidden">
            <div className="animate-kagua-marquee flex items-center gap-8 whitespace-nowrap w-max">
              {[...MERCHANT_CATEGORIES, ...MERCHANT_CATEGORIES].map((cat, idx) => (
                <span
                  key={`${cat}-${idx}`}
                  className="inline-flex items-center gap-3 text-xs font-mono text-slate-500"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                  <span>{cat}</span>
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Before vs. After Split Comparison */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 space-y-10">
          <div className="max-w-2xl space-y-2.5">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#047857]">
              Why Merchants Switch
            </p>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#090D16] tracking-[-0.03em] text-balance">
              Replace counter guesswork with verifiable daily books
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Before */}
            <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#E5E7EB]">
                  <h3 className="font-display text-lg font-bold text-[#090D16]">
                    Manual Notebooks &amp; Spreadsheets
                  </h3>
                  <span className="font-mono text-[11px] font-medium text-slate-500">
                    Before
                  </span>
                </div>
                <ul className="space-y-3.5 text-sm text-slate-600">
                  <li className="flex items-start gap-3">
                    <X className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <span>Paper receipts lost in drawers before end-of-day reconciliation</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <X className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <span>Late-night spreadsheet math errors across cash and mobile money</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <X className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <span>Blind stockouts discovered only when a paying customer walks away</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <X className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <span>Zero trace of which attendant edited prices or wrote off stock</span>
                  </li>
                </ul>
              </div>
              <p className="font-mono text-xs text-slate-400 pt-3 border-t border-[#E5E7EB]">
                Average reconciliation delay: 2–4 hours daily
              </p>
            </div>

            {/* After */}
            <div className="bg-[#090D16] text-white rounded-2xl border border-white/10 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/10">
                  <h3 className="font-display text-lg font-bold text-white">
                    Kagua Desk AI Agent
                  </h3>
                  <span className="font-mono text-[11px] font-semibold text-[#10B981]">
                    After
                  </span>
                </div>
                <ul className="space-y-3.5 text-sm text-slate-200">
                  <li className="flex items-start gap-3">
                    <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                    <span>Instant WhatsApp, Telegram, and voice-note logging straight from the counter</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                    <span>Live daily revenue, boda expenses, and net cash visibility on one screen</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                    <span>Automated Amber low-stock alerts sent before shelves run empty</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                    <span>Role-scoped staff permissions with owner sign-off on high-value entries</span>
                  </li>
                </ul>
              </div>
              <p className="font-mono text-xs text-[#10B981] pt-3 border-t border-white/10">
                Live sync latency: under 2 seconds per message
              </p>
            </div>
          </div>
        </section>

        {/* 5. Asymmetric 6-Card Bento Grid */}
        <section
          id="features"
          className="border-t border-[#E5E7EB] bg-white py-16 lg:py-20"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2.5">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#047857]">
                Platform Capabilities
              </p>
              <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#090D16] tracking-[-0.03em] text-balance">
                Everything built for high-tempo counter and warehouse operations
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Card 1 (Large): Natural Language Bookkeeping */}
              <motion.article
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ ...BENTO_SPRING, delay: 0 }}
                onMouseEnter={() => setHoveredCard('b1')}
                onMouseLeave={() => setHoveredCard(null)}
                className="lg:col-span-2 bg-[#FAFAFA] rounded-2xl border border-[#E5E7EB] p-6 sm:p-7 flex flex-col justify-between gap-6 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center">
                    <ChatLedgerSvg hovered={hoveredCard === 'b1'} />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#090D16]">
                    Natural Language Bookkeeping
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                    Send casual counter texts, receipt photos, or quick voice notes. Kagua Desk parses item names, unit prices, and payment channels into structured ledger rows automatically.
                  </p>
                </div>

                {/* Mini visual transformation */}
                <div className="bg-white rounded-xl border border-[#E5E7EB] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E5E7EB]">
                    <span className="font-mono text-xs text-slate-700">
                      &ldquo;Sold 12 iron sheets at 41,000, paid 18,000 boda&rdquo;
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[#047857]">
                      Parsed · 1.2s
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-3 font-mono text-xs">
                    <div>
                      <p className="text-[10px] text-slate-400">ITEM / ENTRY</p>
                      <p className="font-semibold text-[#090D16] mt-0.5">12x Iron Sheets</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">REVENUE</p>
                      <p className="font-semibold text-[#047857] mt-0.5">+492,000</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">EXPENSE</p>
                      <p className="font-semibold text-slate-700 mt-0.5">-18,000</p>
                    </div>
                  </div>
                </div>
              </motion.article>

              {/* Card 2: Real-Time Stock Alerts */}
              <motion.article
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ ...BENTO_SPRING, delay: 0.06 }}
                onMouseEnter={() => setHoveredCard('b2')}
                onMouseLeave={() => setHoveredCard(null)}
                className="bg-[#FAFAFA] rounded-2xl border border-[#E5E7EB] p-6 sm:p-7 flex flex-col justify-between gap-6 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center">
                    <LowStockBellSvg hovered={hoveredCard === 'b2'} />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#090D16]">
                    Real-Time Stock Alerts
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Every sale deducts stock across branches immediately and flags fast-moving items before they hit zero.
                  </p>
                </div>

                <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-amber-950">
                      Sugar 50kg: 3 bags left
                    </span>
                    <span className="w-2 h-2 rounded-full bg-[#F59E0B] animate-pulse" />
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-amber-200 overflow-hidden">
                    <div className="w-[15%] h-full bg-[#F59E0B] rounded-full" />
                  </div>
                  <p className="font-mono text-[11px] text-amber-800">
                    Reorder point: 20 bags · Alert sent to Owner
                  </p>
                </div>
              </motion.article>

              {/* Card 3: Multi-Channel Sync */}
              <motion.article
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ ...BENTO_SPRING, delay: 0.1 }}
                onMouseEnter={() => setHoveredCard('b3')}
                onMouseLeave={() => setHoveredCard(null)}
                className="bg-[#FAFAFA] rounded-2xl border border-[#E5E7EB] p-6 sm:p-7 flex flex-col justify-between gap-6 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center">
                    <ChannelBridgeSvg hovered={hoveredCard === 'b3'} />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#090D16]">
                    Multi-Channel Sync
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Bridge WhatsApp and Telegram bot pairings into one shared dashboard, catalog, and online storefront.
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-[#E5E7EB] p-3.5 space-y-2 font-mono text-xs">
                  <div className="flex items-center justify-between py-1 border-b border-[#E5E7EB]">
                    <span className="text-slate-600">WhatsApp Line</span>
                    <span className="text-[#047857] font-semibold">Connected</span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-slate-600">@Kaguadeskbot</span>
                    <span className="text-[#047857] font-semibold">Synced</span>
                  </div>
                </div>
              </motion.article>

              {/* Card 4: Instant Daily Profit Summaries */}
              <motion.article
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ ...BENTO_SPRING, delay: 0.14 }}
                onMouseEnter={() => setHoveredCard('b4')}
                onMouseLeave={() => setHoveredCard(null)}
                className="bg-[#FAFAFA] rounded-2xl border border-[#E5E7EB] p-6 sm:p-7 flex flex-col justify-between gap-6 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center">
                    <ProfitBarsSvg hovered={hoveredCard === 'b4'} />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#090D16]">
                    Instant Daily Profit Summaries
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Compare daily revenue against transport, restock, and utility costs in one glance—no calculator needed.
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-[#E5E7EB] p-4 space-y-3">
                  <div className="flex items-center justify-between font-mono text-xs">
                    <span className="text-slate-500">Net Margin</span>
                    <span className="font-bold text-[#047857]">+28.4%</span>
                  </div>
                  <div className="flex items-end gap-2 h-14 pt-2">
                    {[
                      { d: 'M', r: '62%', e: '24%' },
                      { d: 'T', r: '78%', e: '30%' },
                      { d: 'W', r: '54%', e: '22%' },
                      { d: 'T', r: '88%', e: '28%' },
                      { d: 'F', r: '96%', e: '34%' },
                    ].map((bar, i) => (
                      <div key={i} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                        <div className="w-full flex items-end gap-0.5 h-full">
                          <div
                            className="flex-1 bg-[#10B981] rounded-t-sm"
                            style={{ height: bar.r }}
                          />
                          <div
                            className="flex-1 bg-[#090D16] rounded-t-sm"
                            style={{ height: bar.e }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.article>

              {/* Card 5: Staff Permissions & Audit Trail */}
              <motion.article
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ ...BENTO_SPRING, delay: 0.18 }}
                onMouseEnter={() => setHoveredCard('b5')}
                onMouseLeave={() => setHoveredCard(null)}
                className="bg-[#FAFAFA] rounded-2xl border border-[#E5E7EB] p-6 sm:p-7 flex flex-col justify-between gap-6 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center">
                    <AuditCheckSvg hovered={hoveredCard === 'b5'} />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#090D16]">
                    Staff Permissions &amp; Audit Trail
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Every attendant logs through their assigned role while the owner reviews high-value changes before they post.
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-[#E5E7EB] divide-y divide-[#E5E7EB] font-mono text-xs">
                  <div className="px-3 py-2 flex items-center justify-between">
                    <span className="text-[#090D16] font-medium">Sarah · Sales</span>
                    <span className="text-slate-500">Sale +84,000</span>
                  </div>
                  <div className="px-3 py-2 flex items-center justify-between">
                    <span className="text-[#090D16] font-medium">Musa · Stock</span>
                    <span className="text-[#047857]">Approved</span>
                  </div>
                </div>
              </motion.article>

              {/* Card 6 (Large): One-Click Financial Exports */}
              <motion.article
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ ...BENTO_SPRING, delay: 0.22 }}
                onMouseEnter={() => setHoveredCard('b6')}
                onMouseLeave={() => setHoveredCard(null)}
                className="lg:col-span-2 bg-[#FAFAFA] rounded-2xl border border-[#E5E7EB] p-6 sm:p-7 flex flex-col justify-between gap-6 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center">
                    <StatementExportSvg hovered={hoveredCard === 'b6'} />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#090D16]">
                    One-Click Financial Exports
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                    Export clean PDF receipts stamped with your company logo, supplier balance statements, and spreadsheet-ready CSV books for banks or tax filing.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { title: 'Monthly P&L Statement', fmt: 'PDF · 142 KB' },
                    { title: 'Full Sales & Tax Ledger', fmt: 'XLSX / CSV' },
                    { title: 'Supplier Credit Summary', fmt: 'PDF · Verified' },
                  ].map((doc) => (
                    <div
                      key={doc.title}
                      className="bg-white rounded-xl border border-[#E5E7EB] p-3.5 flex flex-col justify-between gap-2"
                    >
                      <p className="text-xs font-semibold text-[#090D16]">{doc.title}</p>
                      <p className="font-mono text-[11px] text-[#047857]">{doc.fmt}</p>
                    </div>
                  ))}
                </div>
              </motion.article>
            </div>
          </div>
        </section>

        {/* 6. 3-Step "60-Second Setup" Timeline */}
        <section
          id="how-it-works"
          className="border-t border-[#E5E7EB] bg-[#FAFAFA] py-16 lg:py-20"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-2xl space-y-2.5">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#047857]">
                60-Second Setup
              </p>
              <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#090D16] tracking-[-0.03em] text-balance">
                Go live before your next customer walks in
              </h2>
            </div>

            <div className="relative">
              {/* Animated horizontal connector on desktop */}
              <div
                aria-hidden="true"
                className="hidden md:block absolute top-5 left-0 right-0 h-[1px] bg-[#E5E7EB]"
              >
                <motion.div
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{ duration: 0.8, ease: 'easeOut' }}
                  style={{ originX: 0 }}
                  className="h-full bg-[#10B981]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
                {[
                  {
                    step: '01',
                    title: '1. Connect Your Bot',
                    desc: 'Sign in with Google or email and scan one pairing QR code to connect your WhatsApp or Telegram business bots.',
                  },
                  {
                    step: '02',
                    title: '2. Upload or Text Your Products',
                    desc: 'Paste your price list, snap product photos, or send items in chat. Your catalog and online shop go live instantly.',
                  },
                  {
                    step: '03',
                    title: '3. Manage Business via Chat',
                    desc: 'Cashiers, riders, and storekeepers message sales and expenses while Kagua Desk keeps every book balanced.',
                  },
                ].map((item, idx) => (
                  <motion.div
                    key={item.step}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ ...BENTO_SPRING, delay: idx * 0.08 }}
                    className="space-y-4"
                  >
                    <div className="w-10 h-10 rounded-full bg-white border-2 border-[#10B981] flex items-center justify-center font-mono text-xs font-bold text-[#090D16]">
                      {item.step}
                    </div>
                    <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 space-y-2">
                      <h3 className="font-display text-lg font-bold text-[#090D16]">
                        {item.title}
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 7. Transparent Pricing Section (REAL 5-Tier Plans from src/lib/plans.ts) */}
        <section
          id="pricing"
          className="border-t border-[#E5E7EB] bg-white py-16 lg:py-20"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-xl space-y-2.5">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#047857]">
                  Transparent Pricing
                </p>
                <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#090D16] tracking-[-0.03em] text-balance">
                  Start free, scale as your chat volume grows
                </h2>
                <p className="text-sm text-slate-600">
                  Clear monthly agent chat limits, workers, and online shop tools with zero setup fees.
                </p>
              </div>

              {/* Monthly / Annual Animated Toggle Switch */}
              <div
                role="group"
                aria-label="Billing frequency"
                className="inline-flex items-center p-1 rounded-xl bg-[#FAFAFA] border border-[#E5E7EB] self-start"
              >
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`relative px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    billingCycle === 'monthly' ? 'text-[#090D16]' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {billingCycle === 'monthly' && (
                    <motion.span
                      layoutId="pricing-cycle-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                      className="absolute inset-0 bg-white rounded-lg border border-[#E5E7EB] shadow-xs"
                    />
                  )}
                  <span className="relative z-10">Monthly</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('annual')}
                  className={`relative px-4 py-2 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
                    billingCycle === 'annual' ? 'text-[#090D16]' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {billingCycle === 'annual' && (
                    <motion.span
                      layoutId="pricing-cycle-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                      className="absolute inset-0 bg-white rounded-lg border border-[#E5E7EB] shadow-xs"
                    />
                  )}
                  <span className="relative z-10">Annual</span>
                  <span className="relative z-10 font-mono text-[10px] text-[#047857] font-bold">
                    -20%
                  </span>
                </button>
              </div>
            </div>

            {/* 5 Real Tiers from PLANS */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 items-stretch">
              {PLAN_ORDER.map((tierId) => {
                const plan = PLANS[tierId];
                const isPopular = tierId === 'growth';
                const price =
                  plan.priceMonthlyUsd === 0
                    ? 0
                    : billingCycle === 'annual'
                      ? Math.round(plan.priceMonthlyUsd * 0.8)
                      : plan.priceMonthlyUsd;

                return (
                  <div
                    key={plan.id}
                    className={`rounded-2xl p-5 flex flex-col justify-between gap-6 border ${
                      isPopular
                        ? 'bg-[#090D16] text-white border-[#090D16]'
                        : 'bg-[#FAFAFA] text-[#090D16] border-[#E5E7EB]'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3
                            className={`font-display text-base font-bold ${
                              isPopular ? 'text-white' : 'text-[#090D16]'
                            }`}
                          >
                            {plan.name}
                          </h3>
                          <p
                            className={`text-xs mt-1 leading-relaxed ${
                              isPopular ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {plan.tagline}
                          </p>
                        </div>
                        {isPopular && (
                          <span className="font-mono text-[10px] font-bold uppercase tracking-wide text-[#10B981] shrink-0">
                            Popular
                          </span>
                        )}
                      </div>

                      <div className="flex items-baseline gap-1">
                        <span
                          className={`font-mono tabular-nums text-3xl font-extrabold ${
                            isPopular ? 'text-white' : 'text-[#090D16]'
                          }`}
                        >
                          ${price}
                        </span>
                        <span
                          className={`font-mono text-xs ${
                            isPopular ? 'text-slate-400' : 'text-slate-500'
                          }`}
                        >
                          /mo
                        </span>
                      </div>

                      <ul className="space-y-2.5 pt-2 border-t border-current/10">
                        {plan.highlights.map((feat) => (
                          <li key={feat} className="flex items-start gap-2 text-xs leading-snug">
                            <Check
                              className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                                isPopular ? 'text-[#10B981]' : 'text-[#047857]'
                              }`}
                            />
                            <span className={isPopular ? 'text-slate-200' : 'text-slate-700'}>
                              {feat}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => openAuth('signup')}
                      className={`w-full min-h-[42px] px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                        isPopular
                          ? 'bg-[#10B981] hover:bg-[#059669] text-[#090D16]'
                          : 'bg-white hover:bg-slate-100 text-[#090D16] border border-[#E5E7EB]'
                      }`}
                    >
                      {plan.priceMonthlyUsd === 0 ? 'Start Free Trial' : `Choose ${plan.name}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 8. FAQ Accordion */}
        <section className="border-t border-[#E5E7EB] bg-[#FAFAFA] py-16 lg:py-20">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="space-y-2 text-center">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#047857]">
                Common Questions
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#090D16] tracking-[-0.03em]">
                Built for practical store realities
              </h2>
            </div>

            <div className="bg-white rounded-2xl border border-[#E5E7EB] divide-y divide-[#E5E7EB] overflow-hidden">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="w-full px-5 sm:px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                    >
                      <span className="font-display text-sm sm:text-base font-semibold text-[#090D16]">
                        {item.q}
                      </span>
                      <span className="w-7 h-7 rounded-lg border border-[#E5E7EB] flex items-center justify-center shrink-0 text-slate-600">
                        {isOpen ? <Minus className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                      </span>
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22 }}
                          className="overflow-hidden"
                        >
                          <p className="px-5 sm:px-6 pb-5 text-sm text-slate-600 leading-relaxed">
                            {item.a}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* High-Impact Conversion Banner */}
        <section className="bg-[#090D16] text-white border-t border-white/10">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 text-center space-y-6">
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold tracking-[-0.03em] text-balance leading-[1.1]">
              Your shop already runs on chat. Now your books do too.
            </h2>
            <p className="text-sm sm:text-base text-slate-300 max-w-xl mx-auto">
              Connect with Google or Email in seconds, complete your store profile, and launch your AI ledger and online storefront immediately.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => openAuth('signup')}
                className="group min-h-[48px] px-6 py-3 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#090D16] text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>Get Started Free</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
              <button
                type="button"
                onClick={onEnterDemo}
                className="min-h-[48px] px-5 py-3 rounded-xl border border-white/15 hover:bg-white/5 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <PlayCircle className="w-4 h-4 text-[#10B981]" />
                <span>Explore Live Demo</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Obsidian Footer */}
      <footer className="bg-[#090D16] text-slate-400 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div className="inline-flex items-center gap-2.5">
            <KaguaLogoMark className="w-6 h-6" />
            <span className="font-display font-bold text-white">Kagua Desk</span>
          </div>
          <span>AI Back-Office, Inventory Ledger &amp; Commerce Operations</span>
          <div className="flex items-center gap-5">
            <a href="#features" className="hover:text-white transition-colors">
              Features
            </a>
            <a href="#pricing" className="hover:text-white transition-colors">
              Pricing
            </a>
            <button
              type="button"
              onClick={onEnterDemo}
              className="hover:text-white transition-colors"
            >
              Live Demo
            </button>
            <button
              type="button"
              onClick={() => openAuth('signin')}
              className="text-[#10B981] hover:underline font-semibold"
            >
              Sign In
            </button>
          </div>
        </div>
      </footer>

      <AuthDialog
        open={authModalOpen}
        initialMode={authInitialMode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => setAuthModalOpen(false)}
      />
    </div>
  );
}
