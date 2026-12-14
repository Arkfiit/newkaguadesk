import { useState } from 'react';
import {
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crown,
  Mail,
  MessageSquare,
  Pause,
  Pencil,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Send,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { formatMoney, formatRelativeTime } from '../lib/currency.ts';
import {
  AGENT_CAPABILITIES,
  AGENT_PRESETS,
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
  AgentCapabilityId,
  AgentConfig,
  BusinessBillingState,
  BusinessProfile,
  ReceiptEmailLog,
  TelegramBotRoleKey,
  WorkerContact,
} from '../types/kagua.ts';
import { ConnectChannelModal, type PlatformChannelConfig } from './ConnectChannelModal.tsx';
import { FastImage } from './FastImage.tsx';
import { OptimizedImageUpload } from './OptimizedImageUpload.tsx';

interface AgentsHubTabProps {
  business: BusinessProfile;
  agents: AgentConfig[];
  workers: WorkerContact[];
  receiptEmails: ReceiptEmailLog[];
  billing: BusinessBillingState;
  platformChannels: PlatformChannelConfig;
  onUpdateBusiness: (updated: BusinessProfile) => Promise<void>;
  onSaveAgent: (data: Omit<AgentConfig, 'id' | 'ownerId'>, existingId?: string) => Promise<void>;
  onSaveWorker: (data: Omit<WorkerContact, 'id' | 'ownerId'>, existingId?: string) => Promise<void>;
  onTestAgentInSimulator: (agent: AgentConfig, worker?: WorkerContact) => void;
  onOpenPlansModal: () => void;
  onWorkerPaired?: (workerId: string | undefined, senderHandle: string, senderName: string) => void;
  onRefreshChannelConfig?: () => Promise<void>;
}

export function AgentsHubTab({
  business,
  agents,
  workers,
  receiptEmails,
  billing,
  platformChannels,
  onUpdateBusiness,
  onSaveAgent,
  onSaveWorker,
  onTestAgentInSimulator,
  onOpenPlansModal,
  onWorkerPaired,
  onRefreshChannelConfig,
}: AgentsHubTabProps) {
  const [section, setSection] = useState<'agents' | 'workers' | 'emails'>('agents');
  const [expandedEmailId, setExpandedEmailId] = useState<string | null>(null);
  const [channelEditorOpen, setChannelEditorOpen] = useState(false);
  const [waInput, setWaInput] = useState(business.whatsappHandle ?? '');
  const [tgInput, setTgInput] = useState(business.telegramHandle ?? '');
  const [savingChannels, setSavingChannels] = useState(false);
  const [refreshingBot, setRefreshingBot] = useState(false);

  const [agentSheet, setAgentSheet] = useState<{ open: boolean; agent: AgentConfig | null }>({
    open: false,
    agent: null,
  });
  const [workerSheet, setWorkerSheet] = useState<{ open: boolean; worker: WorkerContact | null }>({
    open: false,
    worker: null,
  });
  const [connectTarget, setConnectTarget] = useState<{
    agent: AgentConfig;
    worker?: WorkerContact | null;
    botRoleOverride?: TelegramBotRoleKey;
    customPairingCode?: string;
  } | null>(null);

  const openQrForBotRole = (botKey: TelegramBotRoleKey) => {
    const meta = TELEGRAM_BOT_ROLE_META[botKey];
    if (botKey === 'shop') {
      const shopAgent: AgentConfig = {
        id: '__shop_customer__',
        ownerId: business.id,
        name: meta.displayName,
        role: meta.whenToUse,
        channel: 'telegram',
        channelHandle: platformChannels.telegramBots?.shop?.username || meta.defaultUsername,
        instructions: meta.whenToUse,
        status: 'active',
        allowedCapabilities: meta.capabilities,
        botRole: 'shop',
      };
      setConnectTarget({
        agent: shopAgent,
        worker: null,
        botRoleOverride: 'shop',
        customPairingCode: makeShopPairingCode(business.name, business.id),
      });
      return;
    }

    const matchedAgent =
      agents.find((a) => resolveBotRoleForAgent(a) === botKey) ??
      ({
        id: `__bot_${botKey}__`,
        ownerId: business.id,
        name: meta.displayName,
        role: meta.whenToUse,
        channel: 'telegram',
        channelHandle: platformChannels.telegramBots?.[botKey]?.username || meta.defaultUsername,
        instructions: meta.whenToUse,
        status: 'active',
        allowedCapabilities: meta.capabilities,
        botRole: botKey,
        pairingCode: makeRoleBotPairingCode(business.name, business.id, botKey),
      } satisfies AgentConfig);

    const matchedWorker =
      botKey === 'owner'
        ? null
        : workers.find((w) => w.assignedAgentId === matchedAgent.id) ?? null;
    setConnectTarget({
      agent: matchedAgent,
      worker: matchedWorker,
      botRoleOverride: botKey,
    });
  };

  const activePlan = PLANS[billing.planTier];
  const atAgentLimit = activePlan.maxAgents !== null && agents.length >= activePlan.maxAgents;
  const atWorkerLimit = activePlan.maxWorkers !== null && workers.length >= activePlan.maxWorkers;

  const waRemainingText =
    activePlan.whatsappChatsLimit === null
      ? `${billing.whatsappChatsUsed} / Unlimited`
      : `${billing.whatsappChatsUsed} / ${activePlan.whatsappChatsLimit}`;
  const tgRemainingText =
    activePlan.telegramChatsLimit === null
      ? `${billing.telegramChatsUsed} / Unlimited`
      : `${billing.telegramChatsUsed} / ${activePlan.telegramChatsLimit}`;

  const handleOpenChannelEditor = () => {
    setWaInput(business.whatsappHandle ?? '');
    setTgInput(business.telegramHandle ?? '');
    setChannelEditorOpen(true);
  };

  const handleSaveBusinessChannels = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingChannels(true);
    try {
      await onUpdateBusiness({
        ...business,
        whatsappHandle: waInput.trim() || undefined,
        telegramHandle: tgInput.trim() || undefined,
      });
      setChannelEditorOpen(false);
    } finally {
      setSavingChannels(false);
    }
  };

  const toggleAgentStatus = async (agent: AgentConfig) => {
    await onSaveAgent(
      {
        name: agent.name,
        role: agent.role,
        channel: agent.channel,
        channelHandle: agent.channelHandle,
        instructions: agent.instructions,
        status: agent.status === 'active' ? 'paused' : 'active',
        allowedCapabilities: defaultCapabilitiesForAgent(agent),
        pairingCode:
          agent.pairingCode || makePairingCode(business.name, agent.name, agent.id),
      },
      agent.id,
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            AI Agents & Connected Workers
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Create task-scoped WhatsApp & Telegram AI agents and pair each worker in 1 tap via QR code
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              if (atWorkerLimit) {
                onOpenPlansModal();
              } else {
                setWorkerSheet({ open: true, worker: null });
              }
            }}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm font-semibold px-4 py-2 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4 text-[#1D4ED8]" />
            {atWorkerLimit ? `Worker Limit (${activePlan.maxWorkers})` : 'Connect Worker'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (atAgentLimit) {
                onOpenPlansModal();
              } else {
                setAgentSheet({ open: true, agent: null });
              }
            }}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold px-4 py-2 hover:bg-blue-800 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {atAgentLimit ? `Upgrade (${agents.length}/${activePlan.maxAgents} Agents)` : 'New AI Agent'}
          </button>
        </div>
      </div>

      {/* Plan Quota + Central KAGUA DESK Line Strip */}
      <div className="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm font-bold text-slate-900">{activePlan.name} Plan</p>
                <span className="font-mono text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                  ${activePlan.priceMonthlyUsd}/mo
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                WhatsApp chats: <span className="font-mono font-semibold text-slate-900">{waRemainingText}</span>
                {' · '}
                Telegram chats: <span className="font-mono font-semibold text-slate-900">{tgRemainingText}</span>
                {' · '}
                Agents: <span className="font-mono font-semibold text-slate-900">{agents.length}/{activePlan.maxAgents ?? '∞'}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenPlansModal}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap self-start lg:self-auto"
          >
            {billing.planTier === 'unlimited' ? 'Manage Plan' : 'Upgrade Plan'}
          </button>
        </div>

        {/* 5-Bot Scannable Telegram QR Hub */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-[#1D4ED8] flex items-center justify-center shrink-0">
                <Send className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900">
                  5 Telegram Role Bots — Scan QR by Role &amp; Purpose
                </p>
                <p className="text-[11px] text-slate-500">
                  Customers, cashiers, storekeepers, riders, and owners each scan the bot built for their job
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              {onRefreshChannelConfig && (
                <button
                  type="button"
                  disabled={refreshingBot}
                  onClick={() => {
                    setRefreshingBot(true);
                    void onRefreshChannelConfig().finally(() => setRefreshingBot(false));
                  }}
                  className="min-h-[34px] px-3 rounded-xl border border-slate-200 bg-white text-[11px] font-semibold text-[#1D4ED8] hover:bg-slate-50 inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${refreshingBot ? 'animate-spin' : ''}`} />
                  Refresh Bot Status
                </button>
              )}
              <button
                type="button"
                onClick={handleOpenChannelEditor}
                className="min-h-[34px] px-3 rounded-xl border border-slate-200 bg-white text-[11px] font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                {billing.planTier === 'unlimited' ? 'Custom Numbers' : 'Contact Numbers'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {TELEGRAM_BOT_ORDER.map((botKey) => {
              const meta = TELEGRAM_BOT_ROLE_META[botKey];
              const live = platformChannels.telegramBots?.[botKey];
              const username = live?.username || meta.defaultUsername;
              const isLive = Boolean(live?.liveConfigured);
              const isPolling = Boolean(live?.pollingActive);

              return (
                <div
                  key={botKey}
                  className="rounded-xl border border-slate-200 bg-[#F9FAFC] p-3 flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] font-bold text-slate-900 truncate">
                        {meta.displayName}
                      </span>
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          isPolling
                            ? 'bg-emerald-500'
                            : isLive
                              ? 'bg-blue-500'
                              : 'bg-amber-400'
                        }`}
                        title={
                          isPolling
                            ? 'Live polling active'
                            : isLive
                              ? 'Token configured'
                              : 'Waiting for bot token in Secrets'
                        }
                      />
                    </div>
                    <p className="font-mono text-[11px] font-semibold text-[#1D4ED8] truncate">
                      {username}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-700 truncate">
                      For: {meta.audience}
                    </p>
                    <p className="text-[11px] text-slate-500 leading-snug line-clamp-2">
                      {meta.whenToUse}
                    </p>
                    {live?.error && (
                      <p className="text-[10px] text-rose-600 truncate">{live.error}</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => openQrForBotRole(botKey)}
                    className="w-full min-h-[34px] px-2.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-800 hover:border-[#1D4ED8] hover:text-[#1D4ED8] inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    Scan QR
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-500">
            <span className="flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              WhatsApp Central Line: <span className="font-mono font-semibold text-slate-700">{platformChannels.whatsappNumber}</span> (deferred until Meta verification)
            </span>
          </div>
        </div>
      </div>

      {channelEditorOpen && (
        <form
          onSubmit={handleSaveBusinessChannels}
          className="surface-card rounded-2xl p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                {business.name} Contact Numbers
              </h2>
              <p className="text-xs text-slate-500">
                Displayed on your public Online Shop checkout. Internal AI chats run through KAGUA DESK&apos;s central WhatsApp & Telegram lines automatically.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setChannelEditorOpen(false)}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              aria-label="Close channel editor"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Shop WhatsApp Number (for customer orders)
              </label>
              <input
                type="text"
                value={waInput}
                onChange={(e) => setWaInput(e.target.value)}
                placeholder="e.g. +256 772 456 789"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Optional Telegram Handle
              </label>
              <input
                type="text"
                value={tgInput}
                onChange={(e) => setTgInput(e.target.value)}
                placeholder="e.g. @KaguaKampalaBot"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setChannelEditorOpen(false)}
              className="min-h-[40px] px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingChannels}
              className="min-h-[40px] px-4 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-50"
            >
              {savingChannels ? 'Saving...' : 'Save Numbers'}
            </button>
          </div>
        </form>
      )}

      {/* Section Switcher */}
      <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-xl max-w-full overflow-x-auto">
        <button
          type="button"
          onClick={() => setSection('agents')}
          className={`min-h-[36px] px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
            section === 'agents' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Bot className="w-3.5 h-3.5" />
          AI Agents ({agents.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('workers')}
          className={`min-h-[36px] px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
            section === 'workers' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Human Workers ({workers.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('emails')}
          className={`min-h-[36px] px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
            section === 'emails' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Mail className="w-3.5 h-3.5" />
          Email Receipts ({receiptEmails.length})
        </button>
      </div>

      {section === 'agents' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {agents.map((agent) => {
            const assignedWorkers = workers.filter((w) => w.assignedAgentId === agent.id);
            const isTelegram = agent.channel === 'telegram';
            const isActive = agent.status === 'active';
            const caps = defaultCapabilitiesForAgent(agent);

            return (
              <div
                key={agent.id}
                className="surface-card rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          isTelegram ? 'bg-blue-50 text-blue-700' : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {isTelegram ? (
                          <Send className="w-4 h-4" />
                        ) : (
                          <MessageSquare className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-display text-base font-bold text-slate-900 truncate">
                          {agent.name}
                        </h2>
                        <p className="text-xs text-slate-500 truncate">{agent.role}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setAgentSheet({ open: true, agent })}
                      className="min-w-[36px] min-h-[36px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center shrink-0"
                      aria-label={`Edit ${agent.name}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="text-xs text-slate-600 flex items-center justify-between gap-2 pt-1">
                    <span className="font-mono truncate">
                      {isTelegram ? 'Telegram' : 'WhatsApp'} · {agent.pairingCode || makePairingCode(business.name, agent.name, agent.id)}
                    </span>
                    <span
                      className={`font-semibold shrink-0 ${
                        isActive ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {isActive ? 'Active' : 'Paused'}
                    </span>
                  </div>

                  <div className="bg-[#F7F8FA] border border-slate-200/80 rounded-xl p-3 space-y-1.5">
                    <p className="text-[11px] font-semibold text-slate-700 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      Permitted Tasks ({caps.length})
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                      {AGENT_CAPABILITIES.filter((c) => caps.includes(c.id))
                        .map((c) => c.label)
                        .join(' · ')}
                    </p>
                  </div>

                  <div className="text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">Assigned workers: </span>
                    {assignedWorkers.length === 0 ? (
                      <span>None assigned yet</span>
                    ) : (
                      <span>{assignedWorkers.map((w) => w.name).join(', ')}</span>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void toggleAgentStatus(agent)}
                    className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
                  >
                    {isActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {isActive ? 'Pause' : 'Resume'}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConnectTarget({ agent, worker: assignedWorkers[0] ?? null })}
                      className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                      title="Open 1-tap QR pairing link"
                    >
                      <QrCode className="w-3.5 h-3.5 text-emerald-700" />
                      Connect
                    </button>
                    <button
                      type="button"
                      onClick={() => onTestAgentInSimulator(agent, assignedWorkers[0])}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-blue-800 whitespace-nowrap"
                    >
                      Chat Test
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {section === 'workers' && (
        <div className="surface-card rounded-2xl overflow-hidden">
          {workers.length === 0 ? (
            <div className="p-10 text-center">
              <Users className="w-7 h-7 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800">No workers connected yet</p>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Add a staff member, assign them to a task-scoped AI agent, and share their 1-tap QR pairing link.
              </p>
              <button
                type="button"
                onClick={() => setWorkerSheet({ open: true, worker: null })}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold px-4 py-2"
              >
                <UserPlus className="w-4 h-4" />
                Connect First Worker
              </button>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#F4F6F9] text-xs font-semibold text-slate-500">
                      <th className="py-3 px-5">Worker</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Phone / Handle</th>
                      <th className="py-3 px-4">Assigned AI Agent</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {workers.map((w) => {
                      const assignedAgent = agents.find((a) => a.id === w.assignedAgentId);
                      return (
                        <tr key={w.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-3">
                              <FastImage
                                src={w.photoUrl}
                                alt={w.name}
                                className="w-full h-full object-cover"
                                wrapperClassName="w-9 h-9 rounded-full border border-slate-200 shrink-0"
                                fallback={
                                  <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center shrink-0">
                                    {w.name.slice(0, 2).toUpperCase()}
                                  </div>
                                }
                              />
                              <span className="font-semibold text-slate-900">{w.name}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600">{w.role}</td>
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                            {w.channel === 'whatsapp' ? 'WhatsApp' : 'Telegram'} · {w.channelHandle}
                          </td>
                          <td className="py-3.5 px-4 font-medium text-slate-900">
                            {assignedAgent ? assignedAgent.name : 'Unassigned'}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`text-xs font-semibold ${
                                w.status === 'active' ? 'text-emerald-700' : 'text-slate-400'
                              }`}
                            >
                              {w.status === 'active' ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <div className="inline-flex items-center gap-2">
                              {assignedAgent && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setConnectTarget({ agent: assignedAgent, worker: w })}
                                    className="min-h-[36px] px-3 rounded-lg border border-slate-200 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 inline-flex items-center gap-1.5"
                                  >
                                    <QrCode className="w-3.5 h-3.5" />
                                    QR Link
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onTestAgentInSimulator(assignedAgent, w)}
                                    className="min-h-[36px] px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                  >
                                    Simulate
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => setWorkerSheet({ open: true, worker: w })}
                                className="min-h-[36px] px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                Edit
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Rows */}
              <div className="md:hidden divide-y divide-slate-100">
                {workers.map((w) => {
                  const assignedAgent = agents.find((a) => a.id === w.assignedAgentId);
                  return (
                    <div key={w.id} className="p-4 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setWorkerSheet({ open: true, worker: w })}
                        className="text-left min-w-0 flex-1 flex items-center gap-3"
                      >
                        <FastImage
                          src={w.photoUrl}
                          alt={w.name}
                          className="w-full h-full object-cover"
                          wrapperClassName="w-10 h-10 rounded-full border border-slate-200 shrink-0"
                          fallback={
                            <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center shrink-0">
                              {w.name.slice(0, 2).toUpperCase()}
                            </div>
                          }
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-slate-900 truncate">{w.name}</p>
                          <p className="text-xs text-slate-500 mt-0.5 truncate">
                            {w.role} · {w.channel === 'whatsapp' ? 'WhatsApp' : 'Telegram'} ({w.channelHandle})
                          </p>
                          <p className="text-xs text-[#1D4ED8] font-medium mt-1 truncate">
                            AI Agent: {assignedAgent ? assignedAgent.name : 'Unassigned'}
                          </p>
                        </div>
                      </button>
                      {assignedAgent && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setConnectTarget({ agent: assignedAgent, worker: w })}
                            className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 inline-flex items-center gap-1"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            QR
                          </button>
                          <button
                            type="button"
                            onClick={() => onTestAgentInSimulator(assignedAgent, w)}
                            className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Test
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {section === 'emails' && (
        <div className="surface-card rounded-2xl overflow-hidden divide-y divide-slate-100">
          {receiptEmails.length === 0 ? (
            <div className="p-10 text-center">
              <Mail className="w-7 h-7 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800">No email receipts dispatched yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Ask any WhatsApp or Telegram agent to send a receipt to a customer email address in the Live Chat Lab.
              </p>
            </div>
          ) : (
            receiptEmails.map((mail) => {
              const expanded = expandedEmailId === mail.id;
              return (
                <div key={mail.id} className="p-4 sm:px-5">
                  <button
                    type="button"
                    onClick={() => setExpandedEmailId(expanded ? null : mail.id)}
                    className="w-full text-left flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500 truncate">
                        To: <span className="font-mono text-slate-700">{mail.toEmail}</span> · Agent: {mail.agentName} ·{' '}
                        {formatRelativeTime(mail.sentAtIso)}
                      </p>
                      <p className="text-sm font-semibold text-slate-900 mt-1 truncate">
                        {mail.subject}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <p className="font-mono tabular-nums text-sm font-bold text-slate-900">
                          {formatMoney(mail.amount, mail.currency)}
                        </p>
                        <p className="text-[11px] font-semibold text-emerald-700 capitalize">
                          {mail.status}
                        </p>
                      </div>
                      {expanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {expanded && (
                    <pre className="mt-3 p-3.5 rounded-xl bg-[#F7F8FA] border border-slate-200 text-xs font-mono text-slate-700 whitespace-pre-wrap leading-relaxed">
                      {mail.bodyText}
                    </pre>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Agent Create/Edit Sheet */}
      {agentSheet.open && (
        <AgentFormSheet
          businessName={business.name}
          existing={agentSheet.agent}
          onClose={() => setAgentSheet({ open: false, agent: null })}
          onSubmit={onSaveAgent}
        />
      )}

      {/* Worker Create/Edit Sheet */}
      {workerSheet.open && (
        <WorkerFormSheet
          existing={workerSheet.worker}
          agents={agents}
          onClose={() => setWorkerSheet({ open: false, worker: null })}
          onSubmit={onSaveWorker}
        />
      )}

      {/* 1-Tap QR Pairing Modal */}
      {connectTarget && (
        <ConnectChannelModal
          business={business}
          agent={connectTarget.agent}
          worker={connectTarget.worker}
          platform={platformChannels}
          botRoleOverride={connectTarget.botRoleOverride}
          customPairingCode={connectTarget.customPairingCode}
          onClose={() => setConnectTarget(null)}
          onWorkerPaired={onWorkerPaired}
        />
      )}
    </div>
  );
}

function AgentFormSheet({
  businessName,
  existing,
  onClose,
  onSubmit,
}: {
  businessName: string;
  existing: AgentConfig | null;
  onClose: () => void;
  onSubmit: (data: Omit<AgentConfig, 'id' | 'ownerId'>, existingId?: string) => Promise<void>;
}) {
  const [name, setName] = useState(existing?.name ?? '');
  const [role, setRole] = useState(existing?.role ?? '');
  const [channel, setChannel] = useState<'whatsapp' | 'telegram'>(existing?.channel ?? 'whatsapp');
  const [instructions, setInstructions] = useState(
    existing?.instructions ?? AGENT_PRESETS[0].instructions,
  );
  const [capabilities, setCapabilities] = useState<AgentCapabilityId[]>(
    existing ? defaultCapabilitiesForAgent(existing) : AGENT_PRESETS[0].capabilities,
  );
  const [saving, setSaving] = useState(false);

  const applyPreset = (presetId: string) => {
    const preset = AGENT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    if (!existing) {
      setName(preset.label);
    }
    setRole(preset.role);
    setChannel(preset.defaultChannel);
    setInstructions(preset.instructions);
    setCapabilities(preset.capabilities);
  };

  const toggleCapability = (capId: AgentCapabilityId) => {
    setCapabilities((prev) => {
      if (prev.includes(capId)) {
        return prev.length > 1 ? prev.filter((c) => c !== capId) : prev;
      }
      return [...prev, capId];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !role.trim()) return;
    setSaving(true);
    try {
      const pairingCode =
        existing?.pairingCode ||
        makePairingCode(businessName, name.trim(), existing?.id ?? String(Date.now()));
      await onSubmit(
        {
          name: name.trim(),
          role: role.trim(),
          channel,
          channelHandle:
            existing?.channelHandle ||
            (channel === 'whatsapp' ? 'Central KAGUA WhatsApp' : '@Kaguadeskbot'),
          instructions: instructions.trim() || 'Assist business workers within permitted tasks only.',
          status: existing?.status ?? 'active',
          allowedCapabilities: capabilities,
          pairingCode,
        },
        existing?.id,
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={existing ? 'Edit Named Agent' : 'Create Named Agent'}
    >
      <div className="w-full md:max-w-xl bg-white rounded-t-3xl md:rounded-3xl border border-slate-200 shadow-xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900">
              {existing ? 'Edit AI Agent' : 'Create Task-Scoped AI Agent'}
            </h3>
            <p className="text-xs text-slate-500">
              Pick a quick preset or choose exactly what workers connected to this agent can do
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
          {/* 1-Tap Role Presets */}
          <div>
            <p className="text-xs font-semibold text-slate-600 mb-2">Quick Role Presets</p>
            <div className="grid grid-cols-2 gap-2">
              {AGENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  className="text-left px-3 py-2 rounded-xl border border-slate-200 hover:border-[#1D4ED8] hover:bg-blue-50/40 transition-colors"
                >
                  <p className="text-xs font-semibold text-slate-900 truncate">{preset.label}</p>
                  <p className="text-[11px] text-slate-500 truncate">{preset.capabilities.length} tasks</p>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">AI Agent Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Counter Cashier AI"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Channel</label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as 'whatsapp' | 'telegram')}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm bg-white"
              >
                <option value="whatsapp">WhatsApp</option>
                <option value="telegram">Telegram</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Assigned AI Role *</label>
            <input
              type="text"
              required
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g. Counter Sales & Email Receipts Only"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
            />
          </div>

          {/* Permitted Tasks Checkboxes */}
          <div>
            <p className="text-xs font-semibold text-slate-600 mb-2">
              Allowed Tasks (Workers connected here can ONLY do checked tasks)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {AGENT_CAPABILITIES.map((cap) => {
                const checked = capabilities.includes(cap.id);
                return (
                  <button
                    key={cap.id}
                    type="button"
                    onClick={() => toggleCapability(cap.id)}
                    className={`text-left px-3 py-2 rounded-xl border flex items-start gap-2.5 transition-colors ${
                      checked
                        ? 'border-[#1D4ED8] bg-blue-50/60 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        checked ? 'text-[#1D4ED8]' : 'text-slate-300'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold leading-tight">{cap.label}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{cap.shortHelp}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Extra AI Instructions (Optional)
            </label>
            <textarea
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50"
          >
            {saving ? 'Saving AI Agent...' : existing ? 'Update AI Agent' : 'Save AI Agent'}
          </button>
        </form>
      </div>
    </div>
  );
}

function WorkerFormSheet({
  existing,
  agents,
  onClose,
  onSubmit,
}: {
  existing: WorkerContact | null;
  agents: AgentConfig[];
  onClose: () => void;
  onSubmit: (data: Omit<WorkerContact, 'id' | 'ownerId'>, existingId?: string) => Promise<void>;
}) {
  const [name, setName] = useState(existing?.name ?? '');
  const [role, setRole] = useState(existing?.role ?? 'Sales Cashier');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [channel, setChannel] = useState<'whatsapp' | 'telegram'>(existing?.channel ?? 'whatsapp');
  const [channelHandle, setChannelHandle] = useState(existing?.channelHandle ?? '');
  const [assignedAgentId, setAssignedAgentId] = useState(
    existing?.assignedAgentId ?? agents[0]?.id ?? '',
  );
  const [photoUrl, setPhotoUrl] = useState(existing?.photoUrl ?? '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    setSaving(true);
    try {
      await onSubmit(
        {
          name: name.trim(),
          role: role.trim() || 'Shop Staff',
          phone: phone.trim(),
          channel,
          channelHandle: channelHandle.trim() || phone.trim(),
          assignedAgentId,
          status: existing?.status ?? 'active',
          photoUrl: photoUrl.trim() || undefined,
        },
        existing?.id,
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={existing ? 'Edit Worker Connection' : 'Connect Worker to Agent'}
    >
      <div className="w-full md:max-w-lg bg-white rounded-t-3xl md:rounded-3xl border border-slate-200 shadow-xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h3 className="font-display text-lg font-bold text-slate-900">
            {existing ? 'Edit Connected Worker' : 'Connect Shop Worker to AI Agent'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5">
            <OptimizedImageUpload
              preset="avatar"
              variant="avatar"
              label="Worker Profile Picture (Optional)"
              helperText="Compressed avatar shown beside this worker in your staff directory."
              value={photoUrl}
              onChange={setPhotoUrl}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Worker Full Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Sarah Nabirye"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Job Role</label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Worker WhatsApp Phone *</label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+256 772 ..."
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Channel</label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as 'whatsapp' | 'telegram')}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm bg-white"
              >
                <option value="whatsapp">WhatsApp</option>
                <option value="telegram">Telegram</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Telegram Handle (Optional)</label>
              <input
                type="text"
                value={channelHandle}
                onChange={(e) => setChannelHandle(e.target.value)}
                placeholder={channel === 'whatsapp' ? 'Same as phone' : '@telegram_user'}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Assign to AI Agent *
            </label>
            <select
              value={assignedAgentId}
              onChange={(e) => setAssignedAgentId(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm bg-white"
            >
              {agents.map((ag) => (
                <option key={ag.id} value={ag.id}>
                  {ag.name} ({ag.channel === 'whatsapp' ? 'WhatsApp' : 'Telegram'})
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50"
          >
            {saving ? 'Saving Worker...' : existing ? 'Update Worker' : 'Connect Worker'}
          </button>
        </form>
      </div>
    </div>
  );
}
