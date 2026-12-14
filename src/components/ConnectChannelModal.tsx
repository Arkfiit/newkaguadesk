import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageSquare,
  QrCode,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AGENT_CAPABILITIES,
  buildTelegramConnectLink,
  buildWhatsAppConnectLink,
  defaultCapabilitiesForAgent,
  makePairingCode,
  resolveBotRoleForAgent,
  TELEGRAM_BOT_ORDER,
  TELEGRAM_BOT_ROLE_META,
} from '../lib/plans.ts';
import type {
  AgentConfig,
  BusinessProfile,
  TelegramBotChannelInfo,
  TelegramBotRoleKey,
  WorkerContact,
} from '../types/kagua.ts';

export interface PlatformChannelConfig {
  whatsappNumber: string;
  telegramBotUsername: string;
  whatsappLiveConfigured: boolean;
  telegramLiveConfigured: boolean;
  telegramPollingActive?: boolean;
  telegramBotError?: string | null;
  telegramBots?: Record<TelegramBotRoleKey, TelegramBotChannelInfo>;
}

interface ConnectChannelModalProps {
  business: BusinessProfile;
  agent: AgentConfig;
  worker?: WorkerContact | null;
  platform: PlatformChannelConfig;
  botRoleOverride?: TelegramBotRoleKey;
  customPairingCode?: string;
  onClose: () => void;
  onWorkerPaired?: (workerId: string | undefined, senderHandle: string, senderName: string) => void;
}

export function ConnectChannelModal({
  business,
  agent,
  worker,
  platform,
  botRoleOverride,
  customPairingCode,
  onClose,
  onWorkerPaired,
}: ConnectChannelModalProps) {
  const isTelegram = Boolean(botRoleOverride) || (worker?.channel ?? agent.channel) === 'telegram';
  const [selectedBotKey, setSelectedBotKey] = useState<TelegramBotRoleKey>(
    () => botRoleOverride ?? resolveBotRoleForAgent(agent),
  );

  const pairingCode =
    customPairingCode ||
    worker?.pairingCode ||
    agent.pairingCode ||
    makePairingCode(business.name, agent.name, worker?.id ?? agent.id);

  const activeBotInfo = platform.telegramBots?.[selectedBotKey];
  const activeBotUsername =
    activeBotInfo?.username ||
    TELEGRAM_BOT_ROLE_META[selectedBotKey]?.defaultUsername ||
    platform.telegramBotUsername;
  const activeBotName =
    activeBotInfo?.displayName || TELEGRAM_BOT_ROLE_META[selectedBotKey]?.displayName;

  const connectUrl = isTelegram
    ? buildTelegramConnectLink(activeBotUsername, pairingCode)
    : buildWhatsAppConnectLink(platform.whatsappNumber, pairingCode);

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState<'link' | 'code' | null>(null);
  const [testingPair, setTestingPair] = useState(false);
  const [pairFeedback, setPairFeedback] = useState<string | null>(null);

  const capabilities = defaultCapabilitiesForAgent(agent);
  const capabilityLabels = AGENT_CAPABILITIES.filter((c) => capabilities.includes(c.id));

  useEffect(() => {
    let cancelled = false;
    void QRCode.toDataURL(connectUrl, {
      width: 220,
      margin: 1,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [connectUrl]);

  const handleCopy = (kind: 'link' | 'code', value: string) => {
    void navigator.clipboard?.writeText(value);
    setCopied(kind);
    setTimeout(() => setCopied((curr) => (curr === kind ? null : curr)), 1800);
  };

  const handleTestPairNow = async () => {
    setTestingPair(true);
    setPairFeedback(null);
    try {
      const res = await fetch('/api/channels/test-pair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: isTelegram ? 'telegram' : 'whatsapp',
          pairingCode,
          senderHandle:
            worker?.channelHandle ||
            worker?.phone ||
            (isTelegram ? '@shop_worker' : '+256 774 221 908'),
          senderName: worker?.name || 'Connected Staff',
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        agentName?: string;
        paired?: { senderHandle: string; senderName: string };
      };
      if (!res.ok) {
        setPairFeedback(json.error || 'Could not simulate pairing');
        return;
      }
      setPairFeedback(
        `Paired ${json.paired?.senderName || 'staff'} (${json.paired?.senderHandle}) directly to ${json.agentName}.`,
      );
      if (json.paired && onWorkerPaired) {
        onWorkerPaired(worker?.id, json.paired.senderHandle, json.paired.senderName);
      }
    } catch {
      setPairFeedback('Unable to reach pairing endpoint.');
    } finally {
      setTestingPair(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Connect ${agent.name}`}
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-lg bg-white rounded-t-3xl md:rounded-3xl border border-slate-200 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isTelegram ? 'bg-blue-50 text-[#1D4ED8]' : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {isTelegram ? <Send className="w-5 h-5" /> : <MessageSquare className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-base font-bold text-slate-900 truncate">
                {worker ? `Connect ${worker.name}` : `Connect ${agent.name}`}
              </h3>
              <p className="text-xs text-slate-500 truncate">
                {isTelegram ? '1-Tap Telegram Bot Pairing' : '1-Tap WhatsApp Pairing'} · Zero setup needed
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            aria-label="Close pairing dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Bot Picker for Telegram */}
          {isTelegram && (
            <div className="rounded-2xl border border-slate-200 p-3.5 bg-white space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="telegram-bot-select"
                  className="text-xs font-bold text-slate-900"
                >
                  Telegram Bot for This Role
                </label>
                <span
                  className={`text-[11px] font-semibold ${
                    activeBotInfo?.liveConfigured ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {activeBotInfo?.pollingActive
                    ? 'Live Polling Active'
                    : activeBotInfo?.liveConfigured
                      ? 'Bot Active'
                      : 'Waiting for Token'}
                </span>
              </div>
              <select
                id="telegram-bot-select"
                value={selectedBotKey}
                onChange={(e) => setSelectedBotKey(e.target.value as TelegramBotRoleKey)}
                className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-900 bg-[#F7F8FA]"
              >
                {TELEGRAM_BOT_ORDER.map((k) => {
                  const info = platform.telegramBots?.[k];
                  const meta = TELEGRAM_BOT_ROLE_META[k];
                  const uname = info?.username || meta.defaultUsername;
                  const statusLabel = info?.liveConfigured ? 'Live' : 'Pending token';
                  return (
                    <option key={k} value={k}>
                      {meta.displayName} ({uname}) · {meta.audience} [{statusLabel}]
                    </option>
                  );
                })}
              </select>
              <p className="text-[11px] text-slate-500">
                {TELEGRAM_BOT_ROLE_META[selectedBotKey].whenToUse}
              </p>
            </div>
          )}

          {/* Central Number Explanation */}
          <div className="rounded-2xl bg-[#F4F6F9] border border-slate-200/80 p-3.5 text-xs text-slate-600 leading-relaxed">
            <span className="font-semibold text-slate-900">How this works:</span>{' '}
            {selectedBotKey === 'shop' && isTelegram
              ? 'Customers scan this QR code or tap the button below.'
              : worker
                ? `${worker.name} simply scans this QR code or taps the button below.`
                : 'Share this QR code or link with your team.'}{' '}
            It opens{' '}
            <span className="font-mono font-semibold text-slate-900">
              {isTelegram ? `${activeBotName} (${activeBotUsername})` : platform.whatsappNumber}
            </span>{' '}
            with pairing code <span className="font-mono font-semibold text-[#1D4ED8]">{pairingCode}</span> and automatically connects them to{' '}
            <span className="font-semibold text-slate-900">{business.name}</span>.
          </div>

          {/* QR Code + Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center gap-4 rounded-2xl border border-slate-200 p-4 bg-white">
            <div className="w-40 h-40 rounded-2xl border border-slate-200 bg-white flex items-center justify-center p-2 shrink-0">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR code to connect ${agent.name}`}
                  className="w-full h-full object-contain"
                />
              ) : (
                <QrCode className="w-16 h-16 text-slate-300" />
              )}
            </div>

            <div className="flex-1 w-full space-y-2.5">
              <a
                href={connectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`w-full min-h-[44px] px-4 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                  isTelegram
                    ? 'bg-[#1D4ED8] hover:bg-blue-800'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {isTelegram ? <Send className="w-4 h-4" /> : <MessageSquare className="w-4 h-4" />}
                Open in {isTelegram ? 'Telegram' : 'WhatsApp'}
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </a>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy('link', connectUrl)}
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center gap-1.5"
                >
                  {copied === 'link' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied === 'link' ? 'Copied Link' : 'Copy Invite Link'}
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy('code', pairingCode)}
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center gap-1.5"
                >
                  {copied === 'code' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied === 'code' ? 'Copied Code' : 'Copy Code'}
                </button>
              </div>

              <p className="text-[11px] font-mono text-slate-500 text-center sm:text-left">
                Code: <span className="font-semibold text-slate-800">{pairingCode}</span>
              </p>
            </div>
          </div>

          {/* Agent Role Scope */}
          <div className="rounded-2xl border border-slate-200 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <ShieldCheck className="w-4 h-4 text-[#1D4ED8]" />
              Tasks Permitted for {agent.name}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {capabilityLabels.map((cap) => (
                <div
                  key={cap.id}
                  className="flex items-start gap-2 text-xs text-slate-700 bg-[#F7F8FA] rounded-lg px-2.5 py-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{cap.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Instant In-App Pairing Test */}
          <div className="rounded-2xl border border-blue-200/80 bg-blue-50/50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-slate-700">
              <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8]" />
                Test 1-Tap Pairing Locally
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Simulate {worker ? worker.name : 'a worker'} sending <span className="font-mono">{pairingCode}</span> to the central router right now.
              </p>
            </div>
            <button
              type="button"
              disabled={testingPair}
              onClick={() => void handleTestPairNow()}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {testingPair ? 'Pairing...' : 'Test Pair Now'}
            </button>
          </div>

          {pairFeedback && (
            <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5">
              {pairFeedback}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
