import { Check, Crown, MessageSquare, Send, ShieldCheck, X } from 'lucide-react';
import { PLAN_ORDER, PLANS } from '../lib/plans.ts';
import type { BusinessBillingState, PlanTierId } from '../types/kagua.ts';

interface PlansBillingModalProps {
  businessName: string;
  billing: BusinessBillingState;
  onSelectPlan: (tier: PlanTierId) => void;
  onClose: () => void;
}

export function PlansBillingModal({
  businessName,
  billing,
  onSelectPlan,
  onClose,
}: PlansBillingModalProps) {
  const activePlan = PLANS[billing.planTier];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Plans and Chat Quotas"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-6xl bg-white rounded-t-3xl md:rounded-3xl border border-slate-200 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-bold text-slate-900 truncate">
              Plans & Chat Allowances — {businessName}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Free accounts include 3 WhatsApp & 5 Telegram chats. Scale up to 2,000 chats at $59 or unlimited with Business Pro ($99).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            aria-label="Close plans modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Current Usage Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-[#F4F6F9] border border-slate-200/80 p-4">
            <div className="flex items-center justify-between gap-3 bg-white rounded-xl border border-slate-200 px-3.5 py-2.5">
              <div className="flex items-center gap-2.5">
                <MessageSquare className="w-4 h-4 text-emerald-700" />
                <div>
                  <p className="text-xs font-semibold text-slate-800">WhatsApp Agent Chats</p>
                  <p className="text-[11px] text-slate-500">Current plan: {activePlan.name}</p>
                </div>
              </div>
              <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                {activePlan.whatsappChatsLimit === null
                  ? `${billing.whatsappChatsUsed} / ∞`
                  : `${billing.whatsappChatsUsed} / ${activePlan.whatsappChatsLimit}`}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 bg-white rounded-xl border border-slate-200 px-3.5 py-2.5">
              <div className="flex items-center gap-2.5">
                <Send className="w-4 h-4 text-[#1D4ED8]" />
                <div>
                  <p className="text-xs font-semibold text-slate-800">Telegram Agent Chats</p>
                  <p className="text-[11px] text-slate-500">Current plan: {activePlan.name}</p>
                </div>
              </div>
              <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                {activePlan.telegramChatsLimit === null
                  ? `${billing.telegramChatsUsed} / ∞`
                  : `${billing.telegramChatsUsed} / ${activePlan.telegramChatsLimit}`}
              </span>
            </div>
          </div>

          {/* 5-Tier Plan Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {PLAN_ORDER.map((tierId) => {
              const plan = PLANS[tierId];
              const isCurrent = billing.planTier === tierId;
              const isHighest = tierId === 'unlimited';

              return (
                <div
                  key={tierId}
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 transition-colors ${
                    isCurrent
                      ? 'border-[#1D4ED8] bg-blue-50/40 ring-1 ring-[#1D4ED8]/20'
                      : isHighest
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-bold uppercase tracking-wider ${
                          isHighest && !isCurrent
                            ? 'text-amber-400'
                            : isCurrent
                              ? 'text-[#1D4ED8]'
                              : 'text-slate-500'
                        }`}
                      >
                        {plan.name}
                      </span>
                      {isHighest && (
                        <Crown
                          className={`w-4 h-4 ${isCurrent ? 'text-[#1D4ED8]' : 'text-amber-400'}`}
                        />
                      )}
                    </div>

                    <div>
                      <div className="flex items-baseline gap-1">
                        <span className="font-display text-2xl font-extrabold tabular-nums">
                          ${plan.priceMonthlyUsd}
                        </span>
                        <span
                          className={`text-xs ${
                            isHighest && !isCurrent ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          /month
                        </span>
                      </div>
                      <p
                        className={`text-xs mt-1 leading-snug ${
                          isHighest && !isCurrent ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {plan.tagline}
                      </p>
                    </div>

                    <ul className="space-y-2 pt-2 border-t border-current/10">
                      {plan.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-xs leading-snug">
                          <Check
                            className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                              isHighest && !isCurrent ? 'text-emerald-400' : 'text-emerald-600'
                            }`}
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    disabled={isCurrent}
                    onClick={() => {
                      onSelectPlan(tierId);
                      onClose();
                    }}
                    className={`w-full min-h-[42px] rounded-xl text-xs font-semibold transition-colors ${
                      isCurrent
                        ? 'bg-slate-200 text-slate-600 cursor-default'
                        : isHighest
                          ? 'bg-white text-slate-900 hover:bg-slate-100'
                          : 'bg-[#1D4ED8] text-white hover:bg-blue-800'
                    }`}
                  >
                    {isCurrent
                      ? 'Current Plan'
                      : plan.priceMonthlyUsd > activePlan.priceMonthlyUsd
                        ? `Upgrade to ${plan.name}`
                        : `Switch to ${plan.name}`}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
            <span>
              WhatsApp chats use KAGUA DESK&apos;s centralized verified number so your shop workers connect via QR code in seconds. Business Pro ($99/mo) unlocks unlimited chats and a dedicated business number option.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
