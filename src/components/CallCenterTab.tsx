import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Check,
  Mic,
  PhoneCall,
  PhoneForwarded,
  PhoneIncoming,
  Save,
} from 'lucide-react';
import type { BusinessProfile } from '../types/kagua.ts';

interface CallCenterTabProps {
  business: BusinessProfile;
  onOpenChatLab: () => void;
  onOpenAgentsHub: () => void;
}

interface CallCenterDraft {
  desiredPhoneLine: string;
  greetingNote: string;
  operatingHours: string;
}

const DRAFT_STORAGE_PREFIX = 'kagua_call_center_draft_v1_';

export function CallCenterTab({
  business,
  onOpenChatLab,
  onOpenAgentsHub,
}: CallCenterTabProps) {
  const [draft, setDraft] = useState<CallCenterDraft>({
    desiredPhoneLine: '',
    greetingNote: `Hello, thank you for calling ${business.name}. Our sales desk can check stock, quote prices, or send payment details.`,
    operatingHours: 'Mon–Sat · 08:00 – 18:30',
  });
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(`${DRAFT_STORAGE_PREFIX}${business.id}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<CallCenterDraft>;
        setDraft({
          desiredPhoneLine: parsed.desiredPhoneLine || '',
          greetingNote:
            parsed.greetingNote ||
            `Hello, thank you for calling ${business.name}. Our sales desk can check stock, quote prices, or send payment details.`,
          operatingHours: parsed.operatingHours || 'Mon–Sat · 08:00 – 18:30',
        });
      }
    } catch {
      // ignore local storage errors
    }
  }, [business.id, business.name]);

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      window.localStorage.setItem(`${DRAFT_STORAGE_PREFIX}${business.id}`, JSON.stringify(draft));
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
            Roadmap Feature · Coming Soon
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
            Call Center &amp; Voice Call Agent
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Live phone call routing and an AI voice Call Agent for {business.name} are scheduled for a future release. Meanwhile, workers and customers can already send voice notes in Telegram, WhatsApp, and the AI Chat Lab.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenChatLab}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-blue-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Mic className="w-4 h-4" />
            Test Voice Notes Now
          </button>
          <button
            type="button"
            onClick={onOpenAgentsHub}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Bot className="w-4 h-4 text-[#1D4ED8]" />
            AI Agents Hub
          </button>
        </div>
      </div>

      {/* Planned Capabilities Grid (Flat Single-Elevation) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="surface-card rounded-2xl p-5 space-y-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#F4F6F9] border border-slate-200 flex items-center justify-center text-[#1D4ED8]">
            <PhoneIncoming className="w-5 h-5" />
          </div>
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Planned · Inbound Calls
          </p>
          <h2 className="font-display text-base font-bold text-slate-900">
            Inbound Phone Order Desk
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Customers call a local business line to ask product prices, check live warehouse stock, and request payment QRs or video links to be sent to their WhatsApp or Telegram.
          </p>
        </div>

        <div className="surface-card rounded-2xl p-5 space-y-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#F4F6F9] border border-slate-200 flex items-center justify-center text-[#1D4ED8]">
            <PhoneCall className="w-5 h-5" />
          </div>
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Planned · Outbound Follow-ups
          </p>
          <h2 className="font-display text-base font-bold text-slate-900">
            Order &amp; Invoice Reminders
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Trigger automated voice confirmation calls for large credit orders, delivery dispatch updates, and overdue customer invoices with transcripts saved to the workspace.
          </p>
        </div>

        <div className="surface-card rounded-2xl p-5 space-y-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#F4F6F9] border border-slate-200 flex items-center justify-center text-[#1D4ED8]">
            <PhoneForwarded className="w-5 h-5" />
          </div>
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Planned · Human Handoff
          </p>
          <h2 className="font-display text-base font-bold text-slate-900">
            Warm Transfer to Staff
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Route callers directly to your counter cashier, store manager, or owner mobile phone whenever a customer asks for custom bulk pricing or urgent delivery support.
          </p>
        </div>
      </div>

      {/* Early Setup Notes (Saved Locally for When User Builds Telephony Later) */}
      <form onSubmit={handleSaveDraft} className="surface-card rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Future Call Line Notes (Saved Locally)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Optional planning notes for {business.name} when you activate your phone/SIP Call Agent later.
            </p>
          </div>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <Check className="w-4 h-4" />
              Notes saved
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Planned Business Phone / SIP Line
            </label>
            <input
              type="text"
              value={draft.desiredPhoneLine}
              onChange={(e) => setDraft((prev) => ({ ...prev, desiredPhoneLine: e.target.value }))}
              placeholder="e.g., +256 393 000 000"
              className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Call Answering Hours
            </label>
            <input
              type="text"
              value={draft.operatingHours}
              onChange={(e) => setDraft((prev) => ({ ...prev, operatingHours: e.target.value }))}
              className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            Draft Call Agent Greeting Script
          </label>
          <textarea
            rows={2}
            value={draft.greetingNote}
            onChange={(e) => setDraft((prev) => ({ ...prev, greetingNote: e.target.value }))}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={onOpenChatLab}
            className="text-xs font-semibold text-[#1D4ED8] hover:underline inline-flex items-center gap-1"
          >
            Voice notes already work in AI Chat Lab
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="submit"
            className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 inline-flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            Save Planning Notes
          </button>
        </div>
      </form>
    </div>
  );
}
