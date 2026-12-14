import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import {
  AnimatedArrowDownRightIcon,
  AnimatedArrowUpRightIcon,
  AnimatedBotIcon,
  AnimatedFileSpreadsheetIcon,
  AnimatedMessageSquareIcon,
  AnimatedPackageIcon,
  AnimatedSendIcon,
  AnimatedShoppingBagIcon,
  AnimatedUsersIcon,
} from './AnimatedIcons.tsx';
import { formatMoney, formatRelativeTime, isWithinPeriod } from '../lib/currency.ts';
import type {
  AgentConfig,
  BusinessProfile,
  Item,
  LedgerTransaction,
  ProofLog,
  TimePeriod,
  WorkerContact,
} from '../types/kagua.ts';

interface OverviewTabProps {
  business: BusinessProfile;
  agents: AgentConfig[];
  workers: WorkerContact[];
  period: TimePeriod;
  onChangePeriod: (period: TimePeriod) => void;
  onRefresh: () => void;
  refreshing: boolean;
  items: Item[];
  transactions: LedgerTransaction[];
  proofLogs: ProofLog[];
  onInspectProof: (proof: ProofLog) => void;
  onQuickLogTransaction: (kind: 'sale' | 'purchase' | 'expense') => void;
  onOpenSimulator: () => void;
  onOpenAgentsHub: () => void;
  onOpenContacts: () => void;
  onOpenInvoices: () => void;
  onOpenShop: () => void;
  onOpenStockItem: (item: Item) => void;
}

export function OverviewTab({
  business,
  agents,
  workers,
  period,
  onChangePeriod,
  onRefresh,
  refreshing,
  items,
  transactions,
  proofLogs,
  onInspectProof,
  onQuickLogTransaction,
  onOpenSimulator,
  onOpenAgentsHub,
  onOpenContacts,
  onOpenInvoices,
  onOpenShop,
  onOpenStockItem,
}: OverviewTabProps) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const periodTransactions = useMemo(
    () =>
      transactions.filter(
        (tx) => tx.status !== 'rejected' && isWithinPeriod(tx.occurredAt, period),
      ),
    [transactions, period],
  );

  const salesTotal = periodTransactions
    .filter((t) => t.kind === 'sale')
    .reduce((sum, t) => sum + t.amount, 0);

  const expensesTotal = periodTransactions
    .filter((t) => t.kind === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const purchasesTotal = periodTransactions
    .filter((t) => t.kind === 'purchase')
    .reduce((sum, t) => sum + t.amount, 0);

  const stockValue = items.reduce((sum, item) => sum + item.stockQty * item.costPrice, 0);
  const lowStockItems = items.filter((item) => item.stockQty <= item.reorderLevel);
  const pendingProofs = proofLogs.filter((p) => p.reviewStatus === 'pending_review');

  const currency = business.defaultCurrency;

  // Build real daily/bucket cashflow bars from transactions
  const cashflowBuckets = useMemo(() => {
    const valid = transactions.filter((t) => t.status !== 'rejected');
    const bucketCount = period === 'today' ? 4 : period === '7d' ? 7 : 6;
    const now = Date.now();
    const spanMs =
      period === 'today'
        ? 6 * 3600 * 1000
        : period === '7d'
          ? 24 * 3600 * 1000
          : 5 * 24 * 3600 * 1000;

    const buckets = Array.from({ length: bucketCount }, (_, idx) => {
      const endMs = now - (bucketCount - 1 - idx) * spanMs;
      const startMs = endMs - spanMs;
      const d = new Date(endMs);
      const label =
        period === 'today'
          ? `${String(d.getHours()).padStart(2, '0')}:00`
          : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      return { label, startMs, endMs, sales: 0, outflow: 0 };
    });

    for (const tx of valid) {
      const tMs = new Date(tx.occurredAt).getTime();
      const target = buckets.find((b) => tMs >= b.startMs && tMs <= b.endMs + 60000);
      if (target) {
        if (tx.kind === 'sale') target.sales += tx.amount;
        else target.outflow += tx.amount;
      }
    }

    const maxVal = Math.max(
      1,
      ...buckets.map((b) => Math.max(b.sales, b.outflow)),
    );

    return { buckets, maxVal };
  }, [transactions, period]);

  const channelBreakdown = useMemo(() => {
    const waCount = periodTransactions.filter((t) => t.channel === 'whatsapp').length;
    const tgCount = periodTransactions.filter((t) => t.channel === 'telegram').length;
    const manualCount = periodTransactions.filter((t) => t.channel === 'manual').length;
    const total = Math.max(1, waCount + tgCount + manualCount);
    return {
      waCount,
      tgCount,
      manualCount,
      waPct: Math.round((waCount / total) * 100),
      tgPct: Math.round((tgCount / total) * 100),
      manualPct: Math.round((manualCount / total) * 100),
    };
  }, [periodTransactions]);

  const periodLabels: Array<{ id: TimePeriod; label: string }> = [
    { id: 'today', label: 'Today' },
    { id: '7d', label: '7 Days' },
    { id: '30d', label: 'Month' },
  ];

  const netOperatingCash = salesTotal - expensesTotal - purchasesTotal;

  return (
    <div className="space-y-6">
      {/* Header Row & Period Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-[26px] font-bold text-slate-900 tracking-tight text-balance">
            Business Overview
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {business.name} · {business.city}, {business.country} · {currency}
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <div
            className="inline-flex items-center p-1 bg-slate-200/75 rounded-xl"
            role="tablist"
            aria-label="Overview period"
          >
            {periodLabels.map((p) => {
              const active = period === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChangePeriod(p.id)}
                  className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors shrink-0"
            aria-label="Refresh business overview"
            title="Refresh overview"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-[#1D4ED8]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Pending Owner Review Queue Banner */}
      {pendingProofs.length > 0 && (
        <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-amber-950">
                {pendingProofs.length}{' '}
                {pendingProofs.length === 1 ? 'AI agent entry requires' : 'AI agent entries require'} owner approval
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                Agent-submitted photos, high-value receipts, stock write-offs, and draft updates wait here for your approval before posting.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onInspectProof(pendingProofs[0])}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-900 text-white text-xs font-semibold hover:bg-amber-800 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Inspect Next Proof
          </button>
        </div>
      )}

      {/* 4 KPI Cards — full readable numbers on mobile & animated icon badges */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div
          onMouseEnter={() => setHoveredKey('sales')}
          onMouseLeave={() => setHoveredKey(null)}
          className="surface-card rounded-2xl p-4 sm:p-5 flex items-start justify-between gap-3 transition-colors hover:border-slate-300"
        >
          <div className="min-w-0">
            <span className="text-xs font-semibold text-slate-500">Sales Total</span>
            <p className="font-display tabular-nums text-xl sm:text-2xl font-bold text-slate-900 mt-2">
              {formatMoney(salesTotal, currency)}
            </p>
            <p className="text-xs text-emerald-700 font-medium mt-1.5 tabular-nums">
              {periodTransactions.filter((t) => t.kind === 'sale').length} sales logged
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <AnimatedArrowUpRightIcon className="w-5 h-5" strokeWidth={1.8} hovered={hoveredKey === 'sales'} />
          </span>
        </div>

        <div
          onMouseEnter={() => setHoveredKey('expenses')}
          onMouseLeave={() => setHoveredKey(null)}
          className="surface-card rounded-2xl p-4 sm:p-5 flex items-start justify-between gap-3 transition-colors hover:border-slate-300"
        >
          <div className="min-w-0">
            <span className="text-xs font-semibold text-slate-500">Expenses Total</span>
            <p className="font-display tabular-nums text-xl sm:text-2xl font-bold text-slate-900 mt-2">
              {formatMoney(expensesTotal, currency)}
            </p>
            <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
              {periodTransactions.filter((t) => t.kind === 'expense').length} operating costs
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-red-50 text-red-700 flex items-center justify-center shrink-0">
            <AnimatedArrowDownRightIcon className="w-5 h-5" strokeWidth={1.8} hovered={hoveredKey === 'expenses'} />
          </span>
        </div>

        <div
          onMouseEnter={() => setHoveredKey('purchases')}
          onMouseLeave={() => setHoveredKey(null)}
          className="surface-card rounded-2xl p-4 sm:p-5 flex items-start justify-between gap-3 transition-colors hover:border-slate-300"
        >
          <div className="min-w-0">
            <span className="text-xs font-semibold text-slate-500">Purchases</span>
            <p className="font-display tabular-nums text-xl sm:text-2xl font-bold text-slate-900 mt-2">
              {formatMoney(purchasesTotal, currency)}
            </p>
            <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
              {periodTransactions.filter((t) => t.kind === 'purchase').length} supplier restocks
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-blue-50 text-[#1D4ED8] flex items-center justify-center shrink-0">
            <AnimatedShoppingBagIcon className="w-5 h-5" strokeWidth={1.8} hovered={hoveredKey === 'purchases'} />
          </span>
        </div>

        <div
          onMouseEnter={() => setHoveredKey('stock')}
          onMouseLeave={() => setHoveredKey(null)}
          className="surface-card rounded-2xl p-4 sm:p-5 flex items-start justify-between gap-3 transition-colors hover:border-slate-300"
        >
          <div className="min-w-0">
            <span className="text-xs font-semibold text-slate-500">Stock Value</span>
            <p className="font-display tabular-nums text-xl sm:text-2xl font-bold text-slate-900 mt-2">
              {formatMoney(stockValue, currency)}
            </p>
            <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
              {items.length} SKUs · {lowStockItems.length} low stock
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <AnimatedPackageIcon className="w-5 h-5" strokeWidth={1.8} hovered={hoveredKey === 'stock'} />
          </span>
        </div>
      </div>

      {/* Quick Operations Bar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => onQuickLogTransaction('sale')}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold px-4 py-2 hover:bg-blue-800 transition-colors whitespace-nowrap"
        >
          <Wallet className="w-4 h-4" strokeWidth={1.8} />
          Log Sale
        </button>
        <button
          type="button"
          onMouseEnter={() => setHoveredKey('btn-inv')}
          onMouseLeave={() => setHoveredKey(null)}
          onClick={onOpenInvoices}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm font-semibold px-4 py-2 hover:bg-slate-50 transition-colors whitespace-nowrap"
        >
          <AnimatedFileSpreadsheetIcon className="w-4 h-4 text-[#1D4ED8]" strokeWidth={1.8} hovered={hoveredKey === 'btn-inv'} />
          Invoices & Receipts
        </button>
        <button
          type="button"
          onClick={() => onQuickLogTransaction('expense')}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm font-semibold px-4 py-2 hover:bg-slate-50 transition-colors whitespace-nowrap"
        >
          Log Expense
        </button>
        <button
          type="button"
          onClick={() => onQuickLogTransaction('purchase')}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm font-semibold px-4 py-2 hover:bg-slate-50 transition-colors whitespace-nowrap"
        >
          Log Purchase
        </button>
        <button
          type="button"
          onMouseEnter={() => setHoveredKey('btn-contacts')}
          onMouseLeave={() => setHoveredKey(null)}
          onClick={onOpenContacts}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm font-semibold px-4 py-2 hover:bg-slate-50 transition-colors whitespace-nowrap"
        >
          <AnimatedUsersIcon className="w-4 h-4 text-slate-500" strokeWidth={1.8} hovered={hoveredKey === 'btn-contacts'} />
          Contacts & Quotes
        </button>
        <button
          type="button"
          onClick={onOpenShop}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm font-semibold px-4 py-2 hover:bg-slate-50 transition-colors whitespace-nowrap"
        >
          <AnimatedShoppingBagIcon className="w-4 h-4 text-[#1D4ED8]" strokeWidth={1.8} />
          Products & Shop
        </button>
        <button
          type="button"
          onMouseEnter={() => setHoveredKey('btn-bot')}
          onMouseLeave={() => setHoveredKey(null)}
          onClick={onOpenSimulator}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-semibold px-4 py-2 hover:bg-emerald-100 transition-colors whitespace-nowrap"
        >
          <AnimatedBotIcon className="w-4 h-4 text-emerald-700" strokeWidth={1.8} hovered={hoveredKey === 'btn-bot'} />
          Test AI Agent
        </button>
      </div>

      {/* Desktop Analytics Row: Cashflow Activity + Business Agent Coverage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-7 surface-card rounded-2xl p-5 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Cashflow Pulse
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Sales inflow vs. supplier purchases & operating expenses
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-medium text-slate-500">Net Period Flow</p>
              <p
                className={`font-mono tabular-nums text-sm font-bold ${
                  netOperatingCash >= 0 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {netOperatingCash >= 0 ? '+' : ''}
                {formatMoney(netOperatingCash, currency)}
              </p>
            </div>
          </div>

          <div
            className={`grid gap-2 items-end h-40 pt-3 border-b border-slate-100 pb-3 ${
              cashflowBuckets.buckets.length === 4
                ? 'grid-cols-4'
                : cashflowBuckets.buckets.length === 6
                  ? 'grid-cols-6'
                  : 'grid-cols-7'
            }`}
          >
            {cashflowBuckets.buckets.map((bucket, idx) => {
              const salesH = Math.max(4, Math.round((bucket.sales / cashflowBuckets.maxVal) * 100));
              const outH = Math.max(4, Math.round((bucket.outflow / cashflowBuckets.maxVal) * 100));
              return (
                <div
                  key={idx}
                  className="flex flex-col items-center gap-2 h-full justify-end min-w-0"
                >
                  <div className="w-full flex items-end justify-center gap-1 h-28">
                    <div
                      className="w-2.5 sm:w-3.5 rounded-t-md bg-[#1D4ED8] transition-all"
                      style={{ height: `${bucket.sales > 0 ? salesH : 4}%` }}
                      title={`Sales: ${formatMoney(bucket.sales, currency)}`}
                    />
                    <div
                      className="w-2.5 sm:w-3.5 rounded-t-md bg-slate-300 transition-all"
                      style={{ height: `${bucket.outflow > 0 ? outH : 4}%` }}
                      title={`Outflow: ${formatMoney(bucket.outflow, currency)}`}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-slate-500 whitespace-nowrap truncate max-w-full">
                    {bucket.label}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#1D4ED8]" />
                Sales Inflow
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-300" />
                Purchases & Expenses
              </span>
            </div>
            <span className="font-mono tabular-nums">{periodTransactions.length} entries</span>
          </div>
        </section>

        <section className="lg:col-span-5 surface-card rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                WhatsApp & AI Agent Setup
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                AI channels connected directly to {business.name}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAgentsHub}
              className="text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
            >
              Manage AI Agents
            </button>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 font-medium">Business WhatsApp Line</span>
              <span className="font-mono text-slate-900 font-semibold">
                {business.whatsappHandle || 'Not linked yet'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 font-medium">Business Telegram Bot</span>
              <span className="font-mono text-slate-900 font-semibold">
                {business.telegramHandle || 'Not linked yet'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 font-medium">Active AI Agents</span>
              <span className="font-mono tabular-nums font-bold text-slate-900">
                {agents.filter((a) => a.status === 'active').length} of {agents.length}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 font-medium">Connected Shop Workers</span>
              <span className="font-mono tabular-nums font-bold text-slate-900">
                {workers.length}
              </span>
            </div>
          </div>

          {/* Channel Capture Bar */}
          <div className="space-y-2 pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>Period capture mix</span>
              <span className="font-mono tabular-nums">
                WA {channelBreakdown.waPct}% · TG {channelBreakdown.tgPct}% · Desk {channelBreakdown.manualPct}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden flex">
              <div
                className="bg-emerald-600 h-full"
                style={{ width: `${channelBreakdown.waPct}%` }}
              />
              <div
                className="bg-[#1D4ED8] h-full"
                style={{ width: `${channelBreakdown.tgPct}%` }}
              />
              <div
                className="bg-slate-400 h-full"
                style={{ width: `${channelBreakdown.manualPct}%` }}
              />
            </div>
          </div>
        </section>
      </div>

      {/* Two-Column Operational Feed + Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Recent AI Agent Actions Feed */}
        <section className="lg:col-span-7 surface-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Recent AI Agent Actions
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tap any WhatsApp or Telegram AI agent entry to inspect proof or approve
              </p>
            </div>
            <span className="font-mono tabular-nums text-xs text-slate-500 shrink-0">
              {proofLogs.length} logs
            </span>
          </div>

          {proofLogs.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-700">No AI agent logs yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Send a message in the AI Agent Chat Lab to test automated bookkeeping for {business.name}.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {proofLogs.slice(0, 8).map((proof) => {
                const isPending = proof.reviewStatus === 'pending_review';
                const isRejected = proof.reviewStatus === 'rejected';
                const channelName =
                  proof.channel === 'whatsapp'
                    ? 'WhatsApp'
                    : proof.channel === 'telegram'
                      ? 'Telegram'
                      : 'Manual';

                return (
                  <button
                    key={proof.id}
                    type="button"
                    onClick={() => onInspectProof(proof)}
                    className="w-full text-left px-5 py-4 hover:bg-slate-50 transition-colors flex items-start justify-between gap-3 min-h-[68px]"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          proof.channel === 'telegram'
                            ? 'bg-blue-50 text-blue-700'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {proof.channel === 'telegram' ? (
                          <AnimatedSendIcon className="w-4 h-4" strokeWidth={1.8} />
                        ) : (
                          <AnimatedMessageSquareIcon className="w-4 h-4" strokeWidth={1.8} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {proof.extractedSummary || proof.rawText || proof.voiceTranscript || proof.actionType}
                        </p>
                        <p className="text-xs text-slate-500 mt-1 truncate">
                          {proof.agentName || channelName} · {proof.workerName || proof.senderName} ·{' '}
                          {formatRelativeTime(proof.createdAtIso)}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      {isPending ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 whitespace-nowrap">
                          <Clock className="w-3.5 h-3.5" />
                          Review
                        </span>
                      ) : isRejected ? (
                        <span className="text-xs font-semibold text-red-700 whitespace-nowrap">
                          Rejected
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Posted
                        </span>
                      )}
                      <p className="font-mono tabular-nums text-[11px] text-slate-400 mt-1">
                        {Math.round(proof.confidence * 100)}%
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Low-Stock Alerts */}
        <section className="lg:col-span-5 surface-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Low-Stock Alerts
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Items at or below reorder threshold
              </p>
            </div>
            <span className="font-mono tabular-nums text-xs font-semibold text-amber-700 shrink-0">
              {lowStockItems.length} flagged
            </span>
          </div>

          {lowStockItems.length === 0 ? (
            <div className="p-8 text-center">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-800">All stock levels healthy</p>
              <p className="text-xs text-slate-500 mt-1">
                No items are below their reorder threshold.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {lowStockItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenStockItem(item)}
                  className="w-full text-left px-5 py-4 hover:bg-slate-50 transition-colors flex items-center justify-between gap-3 min-h-[64px]"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{item.name}</p>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {item.sku} · Reorder at {item.reorderLevel} {item.unit}s
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono tabular-nums text-sm font-bold text-amber-700 flex items-center justify-end gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {item.stockQty} {item.unit}s
                    </p>
                    <p className="text-xs text-[#1D4ED8] font-medium mt-0.5">Restock</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
