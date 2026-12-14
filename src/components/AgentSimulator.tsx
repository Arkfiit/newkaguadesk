import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  ImagePlus,
  Link2,
  Loader2,
  MessageSquare,
  Mic,
  PlayCircle,
  QrCode,
  RefreshCw,
  Send,
  Square,
  Webhook,
  X,
} from 'lucide-react';
import { formatMoney, formatRelativeTime } from '../lib/currency.ts';
import { formatFileBytes, optimizeAndUploadImage } from '../lib/imageOptimizer.ts';
import {
  canUseChannelChat,
  defaultCapabilitiesForAgent,
  PLANS,
  resolveBotRoleForAgent,
} from '../lib/plans.ts';
import { FastImage } from './FastImage.tsx';
import type {
  AgentConfig,
  AgentTurnResponse,
  BusinessBillingState,
  BusinessProfile,
  BusinessResource,
  Item,
  Party,
  WebhookEventRecord,
  WorkerContact,
} from '../types/kagua.ts';

export interface SimChatMessage {
  id: string;
  role: 'user' | 'assistant';
  channel: 'whatsapp' | 'telegram';
  agentName?: string;
  senderName: string;
  text: string;
  transcript?: string;
  imagePreviewUrl?: string;
  hasAudio?: boolean;
  result?: AgentTurnResponse;
  timestamp: string;
}

interface AgentSimulatorProps {
  business: BusinessProfile;
  agents: AgentConfig[];
  workers: WorkerContact[];
  billing: BusinessBillingState;
  initialAgentId?: string | null;
  initialWorkerId?: string | null;
  initialPrompt?: string | null;
  items: Item[];
  parties: Party[];
  resources: BusinessResource[];
  totals: {
    salesToday: number;
    expensesToday: number;
    purchasesMonth: number;
    stockValue: number;
    lowStockCount: number;
  };
  onCommitAgentTurn: (params: {
    channel: 'whatsapp' | 'telegram';
    agentName?: string;
    workerName?: string;
    senderName: string;
    senderHandle: string;
    rawText?: string;
    imagePreviewUrl?: string;
    mediaType?: string;
    result: AgentTurnResponse;
  }) => Promise<void>;
  onImportWebhookEvent: (event: WebhookEventRecord) => Promise<void>;
  onChannelChatConsumed: (channel: 'whatsapp' | 'telegram') => void;
  onOpenPlansModal: () => void;
}

async function urlToBase64(url: string): Promise<{ base64: string; mimeType: string }> {
  const res = await fetch(url);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      resolve({ base64, mimeType: blob.type || 'image/jpeg' });
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function AgentSimulator({
  business,
  agents,
  workers,
  billing,
  initialAgentId,
  initialWorkerId,
  initialPrompt,
  items,
  parties,
  resources,
  totals,
  onCommitAgentTurn,
  onImportWebhookEvent,
  onChannelChatConsumed,
  onOpenPlansModal,
}: AgentSimulatorProps) {
  const defaultAgent =
    agents.find((a) => a.id === initialAgentId) ??
    agents.find((a) => a.status === 'active') ??
    agents[0];

  const defaultWorker =
    workers.find((w) => w.id === initialWorkerId) ??
    workers.find((w) => w.assignedAgentId === defaultAgent?.id) ??
    workers[0];

  const [subTab, setSubTab] = useState<'simulator' | 'webhooks'>('simulator');
  const [selectedAgentId, setSelectedAgentId] = useState<string>(defaultAgent?.id ?? '');
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>(defaultWorker?.id ?? 'custom');
  const [channel, setChannel] = useState<'whatsapp' | 'telegram'>(defaultAgent?.channel ?? 'whatsapp');
  const [senderName, setSenderName] = useState(defaultWorker?.name ?? 'Grace Namukasa');
  const [senderHandle, setSenderHandle] = useState(
    defaultWorker?.channelHandle ?? '+256 774 221 908',
  );
  const [inputText, setInputText] = useState('');
  const [pendingImage, setPendingImage] = useState<{
    previewUrl: string;
    base64: string;
    mimeType: string;
    statsLabel?: string;
  } | null>(null);
  const [compressingImage, setCompressingImage] = useState(false);
  const [recording, setRecording] = useState(false);
  const [pendingAudio, setPendingAudio] = useState<{
    base64: string;
    mimeType: string;
    durationSec: number;
  } | null>(null);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [messages, setMessages] = useState<SimChatMessage[]>([
    {
      id: 'welcome_sim',
      role: 'assistant',
      channel: defaultAgent?.channel ?? 'whatsapp',
      agentName: defaultAgent?.name ?? 'KAGUA DESK AI Agent',
      senderName: defaultAgent?.name ?? 'KAGUA DESK AI Agent',
      text: `${defaultAgent?.name ?? 'KAGUA DESK AI Agent'} ready for ${business.name} (${business.defaultCurrency}). Send text, record voice notes, upload product/receipt photos, pick products from Products & Shop, or email a receipt.`,
      timestamp: new Date().toISOString(),
    },
  ]);
  const [webhookEvents, setWebhookEvents] = useState<WebhookEventRecord[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordStartRef = useRef<number>(0);

  const selectedAgent = agents.find((a) => a.id === selectedAgentId) ?? agents[0];

  useEffect(() => {
    const nextAgent =
      agents.find((a) => a.id === initialAgentId) ??
      agents.find((a) => a.status === 'active') ??
      agents[0];
    const nextWorker =
      workers.find((w) => w.id === initialWorkerId) ??
      workers.find((w) => w.assignedAgentId === nextAgent?.id) ??
      workers[0];

    if (nextAgent) {
      setSelectedAgentId(nextAgent.id);
      setChannel(nextAgent.channel);
    }
    if (nextWorker) {
      setSelectedWorkerId(nextWorker.id);
      setSenderName(nextWorker.name);
      setSenderHandle(nextWorker.channelHandle || nextWorker.phone);
    }
    setMessages([
      {
        id: `welcome_${business.id}_${Date.now()}`,
        role: 'assistant',
        channel: nextAgent?.channel ?? 'whatsapp',
        agentName: nextAgent?.name ?? 'KAGUA DESK AI Agent',
        senderName: nextAgent?.name ?? 'KAGUA DESK AI Agent',
        text: `${nextAgent?.name ?? 'KAGUA DESK AI Agent'} ready for ${business.name} (${business.defaultCurrency}). Send text, voice notes, product photos, phone number updates, or pick items from Products & Shop.`,
        timestamp: new Date().toISOString(),
      },
    ]);
  }, [business.id, business.name, business.defaultCurrency, initialAgentId, initialWorkerId, agents, workers]);

  useEffect(() => {
    if (initialPrompt) {
      setInputText(initialPrompt);
    }
  }, [initialPrompt]);

  const loadWebhookEvents = async () => {
    setLoadingEvents(true);
    try {
      const res = await fetch('/api/webhooks/events');
      if (res.ok) {
        const json = (await res.json()) as { events: WebhookEventRecord[] };
        setWebhookEvents(json.events ?? []);
      }
    } catch {
      // ignore transient network check
    } finally {
      setLoadingEvents(false);
    }
  };

  useEffect(() => {
    if (subTab === 'webhooks') {
      void loadWebhookEvents();
    }
  }, [subTab]);

  const handleSelectAgent = (agentId: string) => {
    setSelectedAgentId(agentId);
    const ag = agents.find((a) => a.id === agentId);
    if (ag) {
      setChannel(ag.channel);
      const linkedWorker = workers.find((w) => w.assignedAgentId === ag.id);
      if (linkedWorker) {
        setSelectedWorkerId(linkedWorker.id);
        setSenderName(linkedWorker.name);
        setSenderHandle(linkedWorker.channelHandle || linkedWorker.phone);
      }
    }
  };

  const handleSelectWorker = (workerId: string) => {
    setSelectedWorkerId(workerId);
    if (workerId === 'custom') return;
    const wk = workers.find((w) => w.id === workerId);
    if (wk) {
      setSenderName(wk.name);
      setSenderHandle(wk.channelHandle || wk.phone);
      const wkAgent = agents.find((a) => a.id === wk.assignedAgentId);
      if (wkAgent) {
        setSelectedAgentId(wkAgent.id);
        setChannel(wkAgent.channel);
      }
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setCompressingImage(true);
    try {
      const uploaded = await optimizeAndUploadImage(file, 'proof');
      setPendingImage({
        previewUrl: uploaded.url,
        base64: uploaded.base64,
        mimeType: uploaded.mimeType,
        statsLabel: `${formatFileBytes(uploaded.originalBytes)} → ${formatFileBytes(uploaded.optimizedBytes)}`,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not compress attached image.');
    } finally {
      setCompressingImage(false);
    }
  };

  const toggleVoiceRecord = async () => {
    setErrorMsg(null);
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recordStartRef.current = Date.now();

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const durationSec = Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000));
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result || '');
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
          setPendingAudio({
            base64,
            mimeType: blob.type || 'audio/webm',
            durationSec,
          });
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setErrorMsg('Microphone access was blocked or unavailable. You can still type or upload photos.');
    }
  };

  const dispatchMessage = async (opts?: {
    overrideText?: string;
    overrideImage?: { previewUrl: string; base64: string; mimeType: string };
  }) => {
    const textToSend = (opts?.overrideText ?? inputText).trim();
    const imgToSend = opts?.overrideImage ?? pendingImage;
    const audioToSend = pendingAudio;

    if (!textToSend && !imgToSend && !audioToSend) return;

    const channelQuota = canUseChannelChat(billing, channel);
    if (!channelQuota.allowed) {
      const activePlan = PLANS[billing.planTier];
      setErrorMsg(
        `${activePlan.name} limit reached (${channelQuota.used}/${channelQuota.limit} ${
          channel === 'whatsapp' ? 'WhatsApp' : 'Telegram'
        } chats). Upgrade your plan to continue.`,
      );
      return;
    }

    const activeAgentName = selectedAgent?.name || 'KAGUA DESK Agent';

    setErrorMsg(null);
    setSending(true);

    const userMsg: SimChatMessage = {
      id: `sim_u_${Date.now()}`,
      role: 'user',
      channel,
      agentName: activeAgentName,
      senderName,
      text: textToSend || (audioToSend ? `Voice note (${audioToSend.durationSec}s)` : 'Photo attached'),
      imagePreviewUrl: imgToSend?.previewUrl,
      hasAudio: Boolean(audioToSend),
      timestamp: new Date().toISOString(),
    };

    const recentHistory = messages
      .filter((m) => !m.id.startsWith('welcome'))
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.transcript ? `${m.text} (${m.transcript})` : m.text }));

    setMessages((prev) => [...prev, userMsg]);
    if (!opts?.overrideText) setInputText('');
    setPendingImage(null);
    setPendingAudio(null);

    try {
      const response = await fetch('/api/agent/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId: business.id,
          channel,
          senderName,
          senderHandle,
          text: textToSend || undefined,
          audioBase64: audioToSend?.base64,
          audioMimeType: audioToSend?.mimeType,
          imageBase64: imgToSend?.base64,
          imageMimeType: imgToSend?.mimeType,
          conversationHistory: recentHistory,
          businessContext: {
            businessName: business.name,
            city: business.city,
            country: business.country,
            defaultCurrency: business.defaultCurrency,
            highValueThreshold: business.highValueThreshold,
            shopSlug: business.shopSlug,
            shopUrl:
              typeof window !== 'undefined' && business.shopSlug
                ? `${window.location.origin}/?shop=${business.shopSlug}`
                : undefined,
            acceptedPayments: business.acceptedPayments,
            paymentInstructions: business.paymentInstructions,
            agentProfile: selectedAgent
              ? {
                  name: selectedAgent.name,
                  role: selectedAgent.role,
                  instructions: selectedAgent.instructions,
                  allowedCapabilities: defaultCapabilitiesForAgent(selectedAgent),
                  shopCustomerOnly: resolveBotRoleForAgent(selectedAgent) === 'shop',
                }
              : undefined,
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
            totals,
          },
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Agent simulation failed');
      }

      const agentResult = data as AgentTurnResponse;
      onChannelChatConsumed(channel);

      await onCommitAgentTurn({
        channel,
        agentName: activeAgentName,
        workerName: senderName,
        senderName,
        senderHandle,
        rawText: textToSend || undefined,
        imagePreviewUrl: imgToSend?.previewUrl,
        mediaType: imgToSend?.mimeType,
        result: agentResult,
      });

      const botMsg: SimChatMessage = {
        id: `sim_b_${Date.now()}`,
        role: 'assistant',
        channel,
        agentName: activeAgentName,
        senderName: activeAgentName,
        text: agentResult.reply,
        transcript: agentResult.transcript,
        result: agentResult,
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI agent.';
      setErrorMsg(msg);
    } finally {
      setSending(false);
    }
  };

  const runPreset = async (presetId: string) => {
    if (sending) return;
    if (presetId === 'momo_sale') {
      await dispatchMessage({
        overrideText: 'Sold 12 bags Tororo Cement to Mukono Builders on MTN MoMo for 420,000 UGX.',
      });
    } else if (presetId === 'update_number') {
      await dispatchMessage({
        overrideText: 'Update Mukono Builders phone number to +256 772 889 104',
      });
    } else if (presetId === 'email_receipt') {
      await dispatchMessage({
        overrideText:
          'Send a receipt for 420,000 UGX Tororo Cement sale to accounts@mukonobuilders.co.ug',
      });
    } else if (presetId === 'clarify') {
      await dispatchMessage({
        overrideText: 'Sold 10 bags cement',
      });
    } else if (presetId === 'stock_drop') {
      await dispatchMessage({
        overrideText:
          'Two bags of Hima cement got damaged by rain near the loading bay, write off 2 bags.',
      });
    } else if (presetId === 'product_photo') {
      setSending(true);
      try {
        const img = await urlToBase64('/src/assets/images/item_cement_bags_1796976176177.jpg');
        setSending(false);
        await dispatchMessage({
          overrideText:
            'Product photo attached: update Tororo Cement 50kg Bag selling price to 36,500 UGX and stock to 160 bags.',
          overrideImage: {
            previewUrl: '/src/assets/images/item_cement_bags_1796976176177.jpg',
            ...img,
          },
        });
      } catch {
        setSending(false);
        setErrorMsg('Could not load product photo.');
      }
    } else if (presetId === 'receipt_ocr') {
      setSending(true);
      try {
        const img = await urlToBase64('/src/assets/images/sample_receipt_hardware_1796976177250.jpg');
        setSending(false);
        await dispatchMessage({
          overrideText: 'Cash sale receipt from counter attached, please log.',
          overrideImage: {
            previewUrl: '/src/assets/images/sample_receipt_hardware_1796976177250.jpg',
            ...img,
          },
        });
      } catch {
        setSending(false);
        setErrorMsg('Could not load sample receipt image.');
      }
    } else if (presetId === 'invoice_create') {
      await dispatchMessage({
        overrideText:
          'Create an invoice for Entebbe Villa Contractors for 40 bags Tororo Cement at 35,000 UGX each, due in 14 days on Bank Transfer.',
      });
    } else if (presetId === 'shop_quote') {
      const sampleItem = items[0];
      const itemText = sampleItem ? `10 ${sampleItem.unit}s of ${sampleItem.name}` : '10 bags Tororo Cement';
      await dispatchMessage({
        overrideText: `Pick ${itemText} from our Products & Shop catalog, create a quote for Ntinda Builders at catalog price, and share our online shop link.`,
      });
    } else if (presetId === 'shop_photos') {
      await dispatchMessage({
        overrideText: 'Show me photos, prices, and stock of cement and paint you sell in the shop.',
      });
    } else if (presetId === 'shop_resources') {
      await dispatchMessage({
        overrideText:
          'Send me the Tororo Cement product video and your MTN MoMo payment QR / payment machine details.',
      });
    }
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const waWebhookUrl = `${origin}/api/webhooks/whatsapp${selectedAgent ? `?agentName=${encodeURIComponent(selectedAgent.name)}` : ''}`;
  const tgWebhookUrl = `${origin}/api/webhooks/telegram${selectedAgent ? `?agentName=${encodeURIComponent(selectedAgent.name)}` : ''}`;

  const copyText = (val: string) => {
    void navigator.clipboard?.writeText(val);
    setCopiedUrl(val);
    setTimeout(() => setCopiedUrl(null), 1800);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            AI Agent Chat Lab — {business.name}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Preview how {business.name}’s workers chat with its named WhatsApp & Telegram AI agents — no personal WhatsApp required
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-200/75 rounded-xl self-start">
          <button
            type="button"
            onClick={() => setSubTab('simulator')}
            className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              subTab === 'simulator' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            AI Agent Chat Lab
          </button>
          <button
            type="button"
            onClick={() => setSubTab('webhooks')}
            className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
              subTab === 'webhooks' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            <Webhook className="w-3.5 h-3.5" />
            Business Webhooks
          </button>
        </div>
      </div>

      {subTab === 'simulator' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Named Agent, Worker Routing & Presets */}
          <div className="lg:col-span-4 space-y-4">
            <div className="surface-card rounded-2xl p-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                  Named AI Agent
                </label>
                <select
                  value={selectedAgentId}
                  onChange={(e) => handleSelectAgent(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                >
                  {agents.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.name} ({ag.channel === 'whatsapp' ? 'WhatsApp' : 'Telegram'})
                    </option>
                  ))}
                </select>
                {selectedAgent && (
                  <p className="text-[11px] text-slate-500 mt-1">
                    {selectedAgent.role} · {selectedAgent.channelHandle}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                  Connected Worker / Sender
                </label>
                <select
                  value={selectedWorkerId}
                  onChange={(e) => handleSelectWorker(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                >
                  {workers.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} · {w.role}
                    </option>
                  ))}
                  <option value="custom">Custom Sender...</option>
                </select>
              </div>

              {selectedWorkerId === 'custom' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">
                    Custom Sender Name
                  </label>
                  <input
                    type="text"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900"
                  />
                </div>
              )}

              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1.5">Channel</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setChannel('whatsapp')}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold flex items-center justify-center gap-2 border transition-colors ${
                      channel === 'whatsapp'
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <MessageSquare className="w-4 h-4 text-emerald-600" />
                    WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => setChannel('telegram')}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold flex items-center justify-center gap-2 border transition-colors ${
                      channel === 'telegram'
                        ? 'bg-blue-50 border-blue-300 text-blue-900'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Send className="w-4 h-4 text-blue-600" />
                    Telegram
                  </button>
                </div>
              </div>

              {/* Active Plan Chat Allowance */}
              {(() => {
                const quota = canUseChannelChat(billing, channel);
                const plan = PLANS[billing.planTier];
                return (
                  <div
                    className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
                      quota.allowed
                        ? 'bg-[#F7F8FA] border-slate-200'
                        : 'bg-amber-50 border-amber-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-slate-700">
                        {plan.name} · {channel === 'whatsapp' ? 'WhatsApp' : 'Telegram'} Chats
                      </p>
                      <p className="text-xs font-mono font-bold text-slate-900 mt-0.5">
                        {quota.limit === null
                          ? `${quota.used} / Unlimited`
                          : `${quota.used} / ${quota.limit} used (${quota.remaining} left)`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenPlansModal}
                      className="min-h-[34px] px-3 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800 shrink-0"
                    >
                      {quota.allowed ? 'Plans' : 'Upgrade'}
                    </button>
                  </div>
                );
              })()}
            </div>

            <div className="surface-card rounded-2xl p-4 space-y-2">
              <p className="text-xs font-semibold text-slate-500">One-Tap AI Agent Workflows</p>
              <button
                type="button"
                disabled={sending}
                onClick={() => void runPreset('shop_photos')}
                className="w-full text-left min-h-[44px] px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 transition-colors disabled:opacity-50"
              >
                <p className="text-xs font-semibold text-emerald-800">Pull Shop Product Photos & Prices</p>
                <p className="text-[11px] text-slate-600">Agent pulls matching store images + stock</p>
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => void runPreset('shop_resources')}
                className="w-full text-left min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-slate-100 transition-colors disabled:opacity-50"
              >
                <p className="text-xs font-semibold text-slate-900">Pull Product Video & MoMo QR</p>
                <p className="text-[11px] text-slate-600">Agent pulls video links & payment QR codes</p>
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => void runPreset('shop_quote')}
                className="w-full text-left min-h-[44px] px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50/50 hover:bg-blue-50 transition-colors disabled:opacity-50"
              >
                <p className="text-xs font-semibold text-[#1D4ED8]">Pick Shop Products → Quote & Link</p>
                <p className="text-[11px] text-slate-600">AI agent pulls exact Products & Shop prices</p>
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => void runPreset('momo_sale')}
                className="w-full text-left min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors disabled:opacity-50"
              >
                <p className="text-xs font-semibold text-slate-900">1. Routine MoMo Sale</p>
                <p className="text-[11px] text-slate-500">Auto-posts sale & deducts cement stock</p>
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => void runPreset('product_photo')}
                className="w-full text-left min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors disabled:opacity-50"
              >
                <p className="text-xs font-semibold text-slate-900">2. Product Photo → Draft for Review</p>
                <p className="text-[11px] text-slate-500">Reads product details & queues owner approval</p>
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => void runPreset('update_number')}
                className="w-full text-left min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors disabled:opacity-50"
              >
                <p className="text-xs font-semibold text-slate-900">3. Update Phone Number in Program</p>
                <p className="text-[11px] text-slate-500">Updates Mukono Builders contact record</p>
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => void runPreset('email_receipt')}
                className="w-full text-left min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors disabled:opacity-50"
              >
                <p className="text-xs font-semibold text-slate-900">4. Send Receipt to Email</p>
                <p className="text-[11px] text-slate-500">Dispatches formatted receipt to client inbox</p>
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => void runPreset('receipt_ocr')}
                className="w-full text-left min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors disabled:opacity-50"
              >
                <p className="text-xs font-semibold text-slate-900">5. Cash Receipt Photo OCR</p>
                <p className="text-[11px] text-slate-500">Reads receipt & flags high-value review</p>
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => void runPreset('clarify')}
                className="w-full text-left min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors disabled:opacity-50"
              >
                <p className="text-xs font-semibold text-slate-900">6. Missing Details Clarification</p>
                <p className="text-[11px] text-slate-500">Asks 1 brief question instead of guessing</p>
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => void runPreset('stock_drop')}
                className="w-full text-left min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors disabled:opacity-50"
              >
                <p className="text-xs font-semibold text-slate-900">7. Stock Write-Off (Pending Review)</p>
                <p className="text-[11px] text-slate-500">Queues negative stock delta for owner approval</p>
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => void runPreset('invoice_create')}
                className="w-full text-left min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors disabled:opacity-50"
              >
                <p className="text-xs font-semibold text-slate-900">8. Issue Customer Invoice</p>
                <p className="text-[11px] text-slate-500">Generates itemized invoice in Invoices & Receipts</p>
              </button>
            </div>
          </div>

          {/* Right: Chat Thread & Composer */}
          <div className="lg:col-span-8 surface-card rounded-2xl flex flex-col overflow-hidden min-h-[560px] max-h-[78vh]">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Bot className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                <div className="min-w-0">
                  <span className="font-display text-sm font-bold text-slate-900 truncate block">
                    {selectedAgent?.name || 'KAGUA DESK Agent'}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {channel === 'whatsapp' ? 'WhatsApp' : 'Telegram'} · Worker: {senderName}
                  </span>
                </div>
              </div>
              <span className="text-xs font-mono text-slate-500 shrink-0">{senderHandle}</span>
            </div>

            <div className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-4 bg-[#F4F6F9]">
              {messages.map((m) => {
                const isUser = m.role === 'user';
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm ${
                        isUser
                          ? channel === 'whatsapp'
                            ? 'bg-emerald-700 text-white'
                            : 'bg-[#1D4ED8] text-white'
                          : 'bg-white border border-slate-200 text-slate-900'
                      }`}
                    >
                      {m.imagePreviewUrl && (
                        <FastImage
                          src={m.imagePreviewUrl}
                          alt="Uploaded receipt or product attachment"
                          wrapperClassName="w-full max-h-48 rounded-xl mb-2.5"
                          className="w-full max-h-48 object-cover"
                        />
                      )}
                      {m.hasAudio && (
                        <p className="text-xs opacity-90 flex items-center gap-1.5 mb-1">
                          <Mic className="w-3.5 h-3.5" />
                          Voice note attached
                        </p>
                      )}
                      <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
                      {m.transcript && (
                        <p className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-600 italic">
                          Transcript: “{m.transcript}”
                        </p>
                      )}
                      {!isUser && m.result?.productCards && m.result.productCards.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {m.result.productCards.map((card) => (
                            <div
                              key={`${card.sku}-${card.name}`}
                              className="rounded-xl border border-slate-200 bg-[#F7F8FA] overflow-hidden flex items-center gap-2.5 p-2"
                            >
                              {card.imageUrl && (
                                <FastImage
                                  src={card.imageUrl}
                                  alt={card.name}
                                  wrapperClassName="w-14 h-14 rounded-lg shrink-0 bg-white border border-slate-200"
                                  className="w-14 h-14 object-cover"
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-slate-900 truncate">
                                  {card.name}
                                </p>
                                <p className="text-xs font-mono font-bold text-[#1D4ED8] mt-0.5">
                                  {formatMoney(card.sellingPrice, card.currency)} / {card.unit}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {card.stockQty} in stock · {card.sku}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      {!isUser && m.result?.resourceLinks && m.result.resourceLinks.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-2">
                          <p className="text-[11px] font-semibold text-slate-500">
                            Shared Videos, Payment QRs & Company Links
                          </p>
                          {m.result.resourceLinks.map((res) => {
                            const kindLabel =
                              res.kind === 'product_video'
                                ? 'Product Video'
                                : res.kind === 'store_video'
                                  ? 'Store Video'
                                  : res.kind === 'payment_qr'
                                    ? 'Payment QR / Machine'
                                    : res.kind === 'payment_link'
                                      ? 'Payment Link'
                                      : 'Company Resource';
                            return (
                              <div
                                key={`${res.id}-${res.title}`}
                                className="rounded-xl border border-slate-200 bg-[#F7F8FA] p-2.5 flex items-start gap-2.5"
                              >
                                {res.imageUrl ? (
                                  <FastImage
                                    src={res.imageUrl}
                                    alt={res.title}
                                    wrapperClassName="w-14 h-14 rounded-lg shrink-0 bg-white border border-slate-200"
                                    className="w-14 h-14 object-cover"
                                  />
                                ) : (
                                  <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 text-[#1D4ED8]">
                                    {res.kind === 'product_video' || res.kind === 'store_video' ? (
                                      <PlayCircle className="w-4 h-4" />
                                    ) : res.kind === 'payment_qr' || res.kind === 'payment_link' ? (
                                      <QrCode className="w-4 h-4" />
                                    ) : (
                                      <Link2 className="w-4 h-4" />
                                    )}
                                  </div>
                                )}
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <p className="text-[11px] text-slate-500">
                                    {kindLabel}
                                    {res.linkedItemName ? ` · ${res.linkedItemName}` : ''}
                                  </p>
                                  <p className="text-xs font-semibold text-slate-900 truncate">
                                    {res.title}
                                  </p>
                                  {res.paymentDetails && (
                                    <p className="text-[11px] font-mono font-semibold text-slate-800">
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
                            );
                          })}
                        </div>
                      )}
                      {m.result && m.result.mutations.length > 0 && (
                        <div className="mt-2.5 pt-2 border-t border-slate-100 space-y-1">
                          {m.result.mutations.map((mut, idx) => (
                            <div
                              key={idx}
                              className="flex items-center justify-between gap-2 text-xs font-medium"
                            >
                              <span className="truncate text-slate-700">{mut.title}</span>
                              {mut.reviewStatus === 'pending_review' ? (
                                <span className="inline-flex items-center gap-1 text-amber-700 shrink-0">
                                  <Clock className="w-3 h-3" />
                                  Pending Review
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-emerald-700 shrink-0">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Posted
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400 mt-1 px-1">
                      {m.senderName} · {formatRelativeTime(m.timestamp)}
                    </span>
                  </div>
                );
              })}

              {sending && (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
                  {selectedAgent?.name || 'KAGUA DESK agent'} is processing & updating {business.name}...
                </div>
              )}
            </div>

            {errorMsg && (
              <div className="px-4 py-2.5 bg-red-50 border-t border-red-200 text-xs text-red-700 flex items-center justify-between gap-2">
                <span>{errorMsg}</span>
                <button type="button" onClick={() => setErrorMsg(null)} aria-label="Dismiss error">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {(pendingImage || pendingAudio || compressingImage) && (
              <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center gap-3">
                {compressingImage && (
                  <div className="flex items-center gap-2 text-xs text-slate-600">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1D4ED8]" />
                    Compressing photo for fast upload...
                  </div>
                )}
                {pendingImage && (
                  <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl p-1.5 pr-2.5">
                    <FastImage
                      src={pendingImage.previewUrl}
                      alt="Pending attachment"
                      wrapperClassName="w-9 h-9 rounded-lg shrink-0"
                      className="w-9 h-9 object-cover"
                      priority
                    />
                    <span className="text-xs font-medium text-slate-700">
                      {pendingImage.statsLabel ? `Photo (${pendingImage.statsLabel})` : 'Photo attached'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingImage(null)}
                      className="text-slate-400 hover:text-slate-700"
                      aria-label="Remove image"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                {pendingAudio && (
                  <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2">
                    <Mic className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    <span className="text-xs font-medium text-slate-700">
                      Voice note ({pendingAudio.durationSec}s)
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingAudio(null)}
                      className="text-slate-400 hover:text-slate-700"
                      aria-label="Remove voice note"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void dispatchMessage();
              }}
              className="p-3 border-t border-slate-200 bg-white flex items-center gap-2"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 transition-colors shrink-0"
                title="Attach product photo, receipt, or MoMo screenshot"
                aria-label="Attach photo"
              >
                <ImagePlus className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => void toggleVoiceRecord()}
                className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
                  recording
                    ? 'bg-red-600 border-red-600 text-white'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
                title={recording ? 'Stop recording' : 'Record voice note'}
                aria-label={recording ? 'Stop voice recording' : 'Record voice note'}
              >
                {recording ? <Square className="w-4 h-4" /> : <Mic className="w-5 h-5" />}
              </button>

              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Ask AI agent: pick shop products, update price/phone, or email receipt..."
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />

              <button
                type="submit"
                disabled={sending || (!inputText.trim() && !pendingImage && !pendingAudio)}
                className="min-w-[44px] min-h-[44px] px-4 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-40 transition-colors inline-flex items-center justify-center gap-1.5 shrink-0"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 surface-card rounded-2xl p-5 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900">
              Live Webhook Endpoints
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Connect each named WhatsApp or Telegram agent directly to these endpoints. Passing <span className="font-mono">?agentName=...</span> attributes inbound messages to that named agent.
            </p>

            <div className="space-y-3">
              <div>
                <p className="text-xs font-semibold text-slate-700 mb-1">
                  WhatsApp Webhook (GET & POST)
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-xs font-mono bg-[#F7F8FA] border border-slate-200 rounded-xl px-3 py-2.5 truncate">
                    {waWebhookUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText(waWebhookUrl)}
                    className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50"
                    aria-label="Copy WhatsApp webhook URL"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700 mb-1">
                  Telegram Bot Webhook (POST)
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-xs font-mono bg-[#F7F8FA] border border-slate-200 rounded-xl px-3 py-2.5 truncate">
                    {tgWebhookUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText(tgWebhookUrl)}
                    className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50"
                    aria-label="Copy Telegram webhook URL"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {copiedUrl && (
                <p className="text-xs text-emerald-700 font-medium">Copied endpoint URL.</p>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 surface-card rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Inbound External Webhook Inbox
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Messages received via live WhatsApp/Telegram webhooks appear here for sync
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadWebhookEvents()}
                className="min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50"
                aria-label="Refresh webhook inbox"
              >
                <RefreshCw className={`w-4 h-4 ${loadingEvents ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {webhookEvents.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm font-medium text-slate-800">No external webhook events yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  POST a Meta WhatsApp or Telegram update payload to the endpoints on the left, then refresh.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {webhookEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500">
                        {ev.agentName || (ev.channel === 'whatsapp' ? 'WhatsApp' : 'Telegram')} ·{' '}
                        {ev.senderName} ({ev.senderHandle}) · {formatRelativeTime(ev.receivedAt)}
                      </p>
                      <p className="text-sm font-semibold text-slate-900 mt-1 truncate">
                        {ev.result.extractedSummary || ev.rawText || ev.voiceTranscript || 'Webhook update'}
                      </p>
                    </div>
                    {ev.imported ? (
                      <span className="text-xs font-medium text-emerald-700 shrink-0">Synced</span>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          await onImportWebhookEvent(ev);
                          await loadWebhookEvents();
                        }}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-blue-800 shrink-0"
                      >
                        Sync to Ledger
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
