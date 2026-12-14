import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileImage,
  MessageSquare,
  Mic,
  Send,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import { formatMoney, formatRelativeTime } from '../lib/currency.ts';
import type { ProofLog } from '../types/kagua.ts';
import { FastImage } from './FastImage.tsx';

interface ProofDrawerProps {
  proof: ProofLog | null;
  onClose: () => void;
  onApprove: (proof: ProofLog) => Promise<void>;
  onReject: (proof: ProofLog, reason: string) => Promise<void>;
}

export function ProofDrawer({ proof, onClose, onApprove, onReject }: ProofDrawerProps) {
  const [submitting, setSubmitting] = useState(false);
  const [rejectNote, setRejectNote] = useState('');
  const [showRejectInput, setShowRejectInput] = useState(false);

  if (!proof) return null;

  const channelLabel =
    proof.channel === 'whatsapp'
      ? 'WhatsApp'
      : proof.channel === 'telegram'
        ? 'Telegram'
        : 'Manual Entry';

  const isPending = proof.reviewStatus === 'pending_review';
  const isApproved = proof.reviewStatus === 'approved';
  const isRejected = proof.reviewStatus === 'rejected';

  const handleApproveClick = async () => {
    setSubmitting(true);
    try {
      await onApprove(proof);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleRejectClick = async () => {
    setSubmitting(true);
    try {
      await onReject(proof, rejectNote.trim() || 'Rejected by business owner');
      setShowRejectInput(false);
      setRejectNote('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Proof and Audit Inspection"
    >
      <div className="w-full md:max-w-xl bg-white rounded-t-3xl md:rounded-3xl border border-slate-200 shadow-xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="md:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>

        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-bold text-slate-900 truncate">
              Proof & Audit Trail
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {channelLabel} · {proof.senderName} · {formatRelativeTime(proof.createdAtIso)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            aria-label="Close proof drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Status Summary */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2 text-sm font-semibold">
              {isPending && (
                <span className="inline-flex items-center gap-1.5 text-amber-700">
                  <Clock className="w-4 h-4" />
                  Pending Owner Review
                </span>
              )}
              {isApproved && (
                <span className="inline-flex items-center gap-1.5 text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  Approved & Posted
                </span>
              )}
              {isRejected && (
                <span className="inline-flex items-center gap-1.5 text-red-700">
                  <XCircle className="w-4 h-4" />
                  Rejected
                </span>
              )}
            </div>
            <span className="font-mono tabular-nums text-xs text-slate-600">
              AI Confidence {Math.round(proof.confidence * 100)}%
            </span>
          </div>

          {proof.reviewReason && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
              <ShieldAlert className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">Review Flag</p>
                <p className="text-amber-800 text-xs mt-0.5">{proof.reviewReason}</p>
              </div>
            </div>
          )}

          {/* Sender, Agent & Channel Metadata */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <p className="text-xs text-slate-500">Channel</p>
              <p className="font-medium text-slate-900 mt-0.5 flex items-center gap-1.5">
                {proof.channel === 'telegram' ? (
                  <Send className="w-3.5 h-3.5 text-blue-600" />
                ) : (
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                )}
                {channelLabel}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Named AI Agent</p>
              <p className="font-medium text-slate-900 mt-0.5 truncate">
                {proof.agentName || 'KAGUA DESK AI Agent'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Worker / Sender</p>
              <p className="font-medium text-slate-900 mt-0.5 truncate">
                {proof.workerName || proof.senderName}
              </p>
              {proof.senderHandle && (
                <p className="text-xs font-mono text-slate-500 truncate">{proof.senderHandle}</p>
              )}
            </div>
          </div>

          {/* Raw Text Message */}
          {proof.rawText && (
            <div>
              <p className="text-xs font-medium text-slate-500 mb-1.5">Original Message</p>
              <p className="text-sm text-slate-800 bg-[#F7F8FA] border border-slate-200 rounded-2xl p-3.5 leading-relaxed">
                {proof.rawText}
              </p>
            </div>
          )}

          {/* Voice Transcript */}
          {proof.voiceTranscript && (
            <div>
              <p className="text-xs font-medium text-slate-500 mb-1.5 flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5 text-blue-700" />
                Voice Note Transcript
              </p>
              <p className="text-sm text-slate-800 bg-[#F7F8FA] border border-slate-200 rounded-2xl p-3.5 italic leading-relaxed">
                “{proof.voiceTranscript}”
              </p>
            </div>
          )}

          {/* Receipt / Media Preview */}
          {proof.mediaUrl && (
            <div>
              <p className="text-xs font-medium text-slate-500 mb-1.5 flex items-center gap-1.5">
                <FileImage className="w-3.5 h-3.5 text-slate-600" />
                Attached Proof Photo
              </p>
              {proof.mediaUrl.startsWith('uploaded://') ? (
                <div className="rounded-2xl border border-slate-200 bg-[#F7F8FA] p-4 text-xs text-slate-600">
                  Receipt image verified during chat ingestion ({proof.mediaType || 'image'}).
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-100">
                  <FastImage
                    src={proof.mediaUrl}
                    alt="Receipt or delivery note proof"
                    wrapperClassName="w-full max-h-72"
                    className="w-full max-h-72 object-cover"
                    priority
                  />
                </div>
              )}
            </div>
          )}

          {/* Extracted Summary & Pending Mutation Preview */}
          {proof.pendingMutation && isPending && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-900">
                Extracted Changes Awaiting Your Acceptance
              </p>
              <p className="text-xs text-amber-800 leading-relaxed">
                Online Shop, Inventory, Contacts, and Documents will not update until you tap{' '}
                <span className="font-semibold">Approve &amp; Post</span> below.
              </p>
              <div className="bg-white/90 rounded-xl border border-amber-200/80 p-3 text-xs space-y-1.5 text-slate-800">
                <p className="font-semibold text-slate-900">{proof.pendingMutation.title}</p>
                {proof.pendingMutation.itemName && (
                  <p>
                    Product: <span className="font-semibold">{proof.pendingMutation.itemName}</span>
                    {proof.pendingMutation.itemSku ? ` (${proof.pendingMutation.itemSku})` : ''}
                  </p>
                )}
                {typeof proof.pendingMutation.sellingPrice === 'number' && (
                  <p>
                    Selling Price:{' '}
                    <span className="font-mono font-semibold">
                      {formatMoney(proof.pendingMutation.sellingPrice, proof.pendingMutation.currency)}
                    </span>
                  </p>
                )}
                {typeof proof.pendingMutation.stockQty === 'number' && (
                  <p>
                    Proposed Stock Qty:{' '}
                    <span className="font-mono font-semibold">{proof.pendingMutation.stockQty}</span>
                  </p>
                )}
                {typeof proof.pendingMutation.quantityDelta === 'number' && (
                  <p>
                    Stock Delta:{' '}
                    <span className="font-mono font-semibold">
                      {proof.pendingMutation.quantityDelta >= 0
                        ? `+${proof.pendingMutation.quantityDelta}`
                        : proof.pendingMutation.quantityDelta}
                    </span>
                  </p>
                )}
                {typeof proof.pendingMutation.amount === 'number' && proof.pendingMutation.amount > 0 && (
                  <p>
                    Amount:{' '}
                    <span className="font-mono font-semibold">
                      {formatMoney(proof.pendingMutation.amount, proof.pendingMutation.currency)}
                    </span>
                  </p>
                )}
                {proof.pendingMutation.targetName && proof.pendingMutation.fieldName && (
                  <p>
                    Field Change: <span className="font-semibold">{proof.pendingMutation.targetName}</span> ·{' '}
                    {proof.pendingMutation.fieldName} →{' '}
                    <span className="font-mono font-semibold">{proof.pendingMutation.newValue}</span>
                  </p>
                )}
                {proof.pendingMutation.partyName && (
                  <p>
                    Customer / Supplier:{' '}
                    <span className="font-semibold">{proof.pendingMutation.partyName}</span>
                    {proof.pendingMutation.partyPhone ? ` (${proof.pendingMutation.partyPhone})` : ''}
                  </p>
                )}
                {proof.pendingMutation.toEmail && (
                  <p>
                    Email To: <span className="font-mono">{proof.pendingMutation.toEmail}</span>
                  </p>
                )}
              </div>
            </div>
          )}

          {proof.extractedSummary && (
            <div>
              <p className="text-xs font-medium text-slate-500 mb-1.5">Structured Extraction</p>
              <p className="text-sm font-medium text-slate-900 bg-blue-50/70 border border-blue-200 rounded-2xl p-3.5">
                {proof.extractedSummary}
              </p>
            </div>
          )}

          <div>
            <p className="text-xs font-medium text-slate-500 mb-1.5">KAGUA DESK Confirmation Sent</p>
            <p className="text-xs font-mono text-slate-700 bg-[#F7F8FA] border border-slate-200 rounded-2xl p-3.5 whitespace-pre-wrap">
              {proof.agentReply}
            </p>
          </div>

          {showRejectInput && isPending && (
            <div className="space-y-2 pt-2">
              <label className="block text-xs font-medium text-slate-700">
                Reason for rejecting (optional)
              </label>
              <input
                type="text"
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                placeholder="e.g. Incorrect quantity on receipt"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>
          )}
        </div>

        {/* Bottom Actions */}
        <div className="px-5 py-4 border-t border-slate-200 bg-white pb-safe flex items-center gap-3">
          {isPending ? (
            <>
              {!showRejectInput ? (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setShowRejectInput(true)}
                  className="flex-1 min-h-[44px] rounded-xl border border-red-300 text-red-700 font-semibold text-sm px-4 py-2.5 hover:bg-red-50 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  Reject
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleRejectClick}
                  className="flex-1 min-h-[44px] rounded-xl bg-red-600 text-white font-semibold text-sm px-4 py-2.5 hover:bg-red-700 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {submitting ? 'Rejecting...' : 'Confirm Reject'}
                </button>
              )}
              <button
                type="button"
                disabled={submitting}
                onClick={handleApproveClick}
                className="flex-[1.5] min-h-[44px] rounded-xl bg-[#16A34A] text-white font-semibold text-sm px-4 py-2.5 hover:bg-emerald-700 transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                {submitting ? 'Posting...' : 'Approve & Post'}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[44px] rounded-xl bg-slate-900 text-white font-semibold text-sm px-4 py-2.5 hover:bg-slate-800 transition-colors"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
