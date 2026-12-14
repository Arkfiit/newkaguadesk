import React, { useEffect, useRef, useState } from 'react';
import { Send, Check, AlertTriangle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface ChatEntry {
  id: string;
  sender: 'merchant' | 'agent';
  text: string;
  time: string;
  channel: 'whatsapp' | 'telegram';
}

interface LedgerRow {
  id: string;
  kind: 'SALE' | 'EXPENSE' | 'ALERT';
  label: string;
  meta: string;
  amountText: string;
  time: string;
}

const INITIAL_MESSAGES: ChatEntry[] = [
  {
    id: 'm-1',
    sender: 'merchant',
    text: 'Sold 4 bags of cement at 32,000 each and paid 15,000 for delivery',
    time: '10:14',
    channel: 'whatsapp',
  },
  {
    id: 'm-2',
    sender: 'agent',
    text: 'Logged Sale (+UGX 128,000) & Delivery Expense (-UGX 15,000). Tororo Cement updated to 146 bags.',
    time: '10:14',
    channel: 'whatsapp',
  },
];

const INITIAL_LEDGER: LedgerRow[] = [
  {
    id: 'l-2',
    kind: 'EXPENSE',
    label: 'Boda Delivery Fee',
    meta: 'WhatsApp · Transport',
    amountText: '-15,000',
    time: '10:14',
  },
  {
    id: 'l-1',
    kind: 'SALE',
    label: '4x Tororo Cement (50kg)',
    meta: 'WhatsApp · Cash Counter',
    amountText: '+128,000',
    time: '10:14',
  },
];

function formatNum(value: number): string {
  return value.toLocaleString('en-US');
}

function nowHHMM(): string {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function HeroLiveSyncDemo() {
  const [channel, setChannel] = useState<'whatsapp' | 'telegram'>('whatsapp');
  const [messages, setMessages] = useState<ChatEntry[]>(INITIAL_MESSAGES);
  const [ledger, setLedger] = useState<LedgerRow[]>(INITIAL_LEDGER);
  const [dailyRevenue, setDailyRevenue] = useState<number>(128000);
  const [dailyExpenses, setDailyExpenses] = useState<number>(15000);
  const [cementStock, setCementStock] = useState<number>(146);
  const [sugarStock, setSugarStock] = useState<number>(3);
  const [syncPulseKey, setSyncPulseKey] = useState<number>(0);
  const [customText, setCustomText] = useState<string>('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  const applyEvent = (
    userText: string,
    agentReply: string,
    row: Omit<LedgerRow, 'id' | 'time'>,
    delta: { revenue?: number; expense?: number; cementDelta?: number; sugarDelta?: number },
  ) => {
    const time = nowHHMM();
    const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const chLabel = channel === 'whatsapp' ? 'WhatsApp' : 'Telegram';

    setMessages((prev) => [
      ...prev.slice(-6),
      { id: `u-${uid}`, sender: 'merchant', text: userText, time, channel },
      { id: `a-${uid}`, sender: 'agent', text: agentReply, time, channel },
    ]);

    setLedger((prev) => [
      {
        ...row,
        id: `row-${uid}`,
        meta: `${chLabel} · ${row.meta}`,
        time,
      },
      ...prev.slice(0, 4),
    ]);

    if (delta.revenue) setDailyRevenue((v) => v + delta.revenue!);
    if (delta.expense) setDailyExpenses((v) => v + delta.expense!);
    if (delta.cementDelta) setCementStock((v) => Math.max(0, v + delta.cementDelta!));
    if (delta.sugarDelta) setSugarStock((v) => Math.max(1, v + delta.sugarDelta!));
    setSyncPulseKey((k) => k + 1);
  };

  const handlePreset = (preset: 'sale' | 'stock' | 'expense') => {
    if (preset === 'sale') {
      applyEvent(
        'Sold 6 tins Cooking Oil (2L) at 18,500 each via MoMo',
        'Recorded MoMo Sale (+UGX 111,000). Cooking Oil stock deducted (-6).',
        {
          kind: 'SALE',
          label: '6x Cooking Oil (2L)',
          meta: 'MTN MoMo',
          amountText: '+111,000',
        },
        { revenue: 111000 },
      );
      return;
    }

    if (preset === 'stock') {
      applyEvent(
        'Check low stock items right now',
        `Low-stock check: Sugar 50kg has ${sugarStock} bags left (reorder point: 10). Tororo Cement: ${cementStock} bags.`,
        {
          kind: 'ALERT',
          label: `Low Stock Alert: Sugar 50kg (${sugarStock} bags left)`,
          meta: 'Threshold < 10',
          amountText: `${sugarStock} left`,
        },
        {},
      );
      return;
    }

    applyEvent(
      'Paid 28,000 for shop electricity token',
      'Logged Expense (-UGX 28,000) under Utilities & Electricity.',
      {
        kind: 'EXPENSE',
        label: 'Shop Electricity Token',
        meta: 'Utilities',
        amountText: '-28,000',
      },
      { expense: 28000 },
    );
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = customText.trim();
    if (!raw) return;
    setCustomText('');

    const lower = raw.toLowerCase();
    const nums = (raw.replace(/,/g, '').match(/\d+/g) || []).map((n) => Number(n));
    const looksExpense = /paid|expense|boda|delivery|fuel|rent|token|lunch|transport/.test(lower);
    const looksStock = /stock|low|check|inventory|left|balance/.test(lower) && !/sold|paid/.test(lower);

    if (looksStock) {
      applyEvent(
        raw,
        `Inventory check: Sugar 50kg (${sugarStock} bags left — low), Tororo Cement (${cementStock} bags).`,
        {
          kind: 'ALERT',
          label: `Inventory Query: ${sugarStock} Sugar / ${cementStock} Cement`,
          meta: 'Stock Check',
          amountText: `${sugarStock} low`,
        },
        {},
      );
      return;
    }

    if (looksExpense) {
      const amount = nums.find((n) => n >= 500) ?? 20000;
      applyEvent(
        raw,
        `Recorded Expense (-UGX ${formatNum(amount)}) and updated net daily cash.`,
        {
          kind: 'EXPENSE',
          label: raw.length > 32 ? `${raw.slice(0, 32)}...` : raw,
          meta: 'Chat Expense',
          amountText: `-${formatNum(amount)}`,
        },
        { expense: amount },
      );
      return;
    }

    // Default: parse as sale
    let qty = 1;
    let unitPrice = 32000;
    if (nums.length >= 2) {
      qty = Math.min(50, Math.max(1, nums[0]));
      unitPrice = Math.max(500, nums[1]);
    } else if (nums.length === 1) {
      if (nums[0] < 100) {
        qty = nums[0];
      } else {
        unitPrice = nums[0];
      }
    }
    const total = qty * unitPrice;
    const isCement = lower.includes('cement');

    applyEvent(
      raw,
      `Posted Sale (+UGX ${formatNum(total)}).${isCement ? ` Tororo Cement reduced by ${qty} bags.` : ' Ledger updated.'}`,
      {
        kind: 'SALE',
        label: raw.length > 32 ? `${raw.slice(0, 32)}...` : raw,
        meta: 'Instant Sync',
        amountText: `+${formatNum(total)}`,
      },
      { revenue: total, cementDelta: isCement ? -qty : 0 },
    );
  };

  return (
    <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-[0_24px_60px_-20px_rgba(9,13,22,0.14)] overflow-hidden">
      {/* Window Chrome */}
      <div className="px-4 py-3 bg-[#090D16] text-white flex flex-wrap items-center justify-between gap-3 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-[#10B981]" />
          <span className="font-mono text-xs text-slate-300 tracking-tight">
            kagua-live-sync · {channel === 'whatsapp' ? 'WhatsApp' : 'Telegram'}
          </span>
        </div>

        <div className="flex items-center gap-1 bg-white/5 p-0.5 rounded-lg border border-white/10">
          <button
            type="button"
            onClick={() => setChannel('whatsapp')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
              channel === 'whatsapp'
                ? 'bg-[#10B981] text-[#090D16] font-semibold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            WhatsApp
          </button>
          <button
            type="button"
            onClick={() => setChannel('telegram')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
              channel === 'telegram'
                ? 'bg-[#10B981] text-[#090D16] font-semibold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Telegram
          </button>
        </div>
      </div>

      {/* Split Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E7EB]">
        {/* Left Panel: Chat Interface */}
        <div className="lg:col-span-6 p-4 sm:p-5 bg-[#FAFAFA] flex flex-col justify-between gap-3.5">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E5E7EB]">
            <div>
              <p className="text-xs font-bold text-[#090D16]">
                Kagua Desk AI Agent
              </p>
              <p className="text-[11px] text-slate-500">
                Try sending a message or click a preset below
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#047857] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
              Online
            </span>
          </div>

          {/* Chat Feed */}
          <div className="h-[205px] overflow-y-auto space-y-2.5 pr-1">
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
                className={`flex ${msg.sender === 'merchant' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed border ${
                    msg.sender === 'merchant'
                      ? 'bg-[#090D16] text-white border-[#090D16]'
                      : 'bg-white text-slate-800 border-[#E5E7EB]'
                  }`}
                >
                  <p>{msg.text}</p>
                  <div
                    className={`mt-1 flex items-center justify-end gap-1.5 font-mono text-[10px] ${
                      msg.sender === 'merchant' ? 'text-slate-400' : 'text-[#047857]'
                    }`}
                  >
                    <span>{msg.time}</span>
                    {msg.sender === 'agent' && (
                      <>
                        <span>·</span>
                        <span>Synced</span>
                      </>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* Preset Trigger Actions */}
          <div className="space-y-2.5 pt-1">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => handlePreset('sale')}
                className="px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:border-[#10B981] hover:text-[#047857] text-[11px] font-medium text-slate-700 transition-colors"
              >
                Record a Sale
              </button>
              <button
                type="button"
                onClick={() => handlePreset('stock')}
                className="px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:border-[#F59E0B] hover:text-amber-700 text-[11px] font-medium text-slate-700 transition-colors"
              >
                Check Low Stock
              </button>
              <button
                type="button"
                onClick={() => handlePreset('expense')}
                className="px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:border-[#10B981] hover:text-[#047857] text-[11px] font-medium text-slate-700 transition-colors"
              >
                Log an Expense
              </button>
            </div>

            <form onSubmit={handleCustomSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder="e.g. Sold 2 cement at 32,000..."
                aria-label="Send a sample message to Kagua Desk AI Agent"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-[#E5E7EB] bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#10B981]"
              />
              <button
                type="submit"
                aria-label="Send demo message"
                className="px-3 py-2 rounded-lg bg-[#047857] hover:bg-[#065F46] text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
          </div>
        </div>

        {/* Right Panel: Kagua Desk Live Ledger */}
        <motion.div
          key={syncPulseKey}
          initial={syncPulseKey > 0 ? { backgroundColor: 'rgba(16, 185, 129, 0.08)' } : false}
          animate={{ backgroundColor: '#FFFFFF' }}
          transition={{ duration: 0.7 }}
          className="lg:col-span-6 p-4 sm:p-5 flex flex-col justify-between gap-3.5"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E5E7EB]">
            <div>
              <p className="text-xs font-bold text-[#090D16]">
                Kagua Desk Live Ledger
              </p>
              <p className="text-[11px] text-slate-500">
                Real-time inventory &amp; profit book
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 font-mono text-[11px] font-semibold text-[#047857]">
              <Check className="w-3 h-3" />
              Synced
            </span>
          </div>

          {/* Live KPI Cards */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA]">
              <p className="text-[11px] text-slate-500">Daily Revenue</p>
              <p className="font-mono tabular-nums text-base sm:text-lg font-bold text-[#090D16] mt-0.5">
                UGX {formatNum(dailyRevenue)}
              </p>
            </div>
            <div className="p-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA]">
              <p className="text-[11px] text-slate-500">Expenses</p>
              <p className="font-mono tabular-nums text-base sm:text-lg font-bold text-slate-800 mt-0.5">
                UGX {formatNum(dailyExpenses)}
              </p>
            </div>
            <div className="p-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA]">
              <p className="text-[11px] text-slate-500">Tororo Cement</p>
              <p className="font-mono tabular-nums text-sm font-bold text-[#090D16] mt-0.5">
                {cementStock} bags
              </p>
            </div>
            <div className="p-3 rounded-xl border border-amber-200 bg-amber-50/60">
              <div className="flex items-center justify-between gap-1">
                <p className="text-[11px] font-medium text-amber-900">Sugar 50kg</p>
                <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
              </div>
              <p className="font-mono tabular-nums text-sm font-bold text-amber-900 mt-0.5">
                {sugarStock} bags left
              </p>
            </div>
          </div>

          {/* Live Ledger Stream */}
          <div className="space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Latest Ledger Rows
            </p>
            <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-xl overflow-hidden bg-white">
              <AnimatePresence initial={false}>
                {ledger.slice(0, 3).map((row) => (
                  <motion.div
                    key={row.id}
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className="px-3 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#090D16] truncate">
                        {row.label}
                      </p>
                      <p className="font-mono text-[10px] text-slate-500 truncate">
                        {row.meta} · {row.time}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono tabular-nums text-xs font-bold ${
                          row.kind === 'SALE'
                            ? 'text-[#047857]'
                            : row.kind === 'ALERT'
                              ? 'text-amber-700'
                              : 'text-slate-800'
                        }`}
                      >
                        {row.amountText}
                      </p>
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#047857]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                        Synced
                      </span>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
