import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileSearch,
  Plus,
  Search,
  XCircle,
} from 'lucide-react';
import { formatMoney, formatRelativeTime } from '../lib/currency.ts';
import type {
  CurrencyCode,
  LedgerTransaction,
  ProofLog,
} from '../types/kagua.ts';

interface LedgerTabProps {
  defaultCurrency: CurrencyCode;
  transactions: LedgerTransaction[];
  proofLogs: ProofLog[];
  onInspectProof: (proof: ProofLog) => void;
  onAddTransaction: (kind: 'sale' | 'purchase' | 'expense') => void;
}

type KindFilter = 'all' | 'sale' | 'purchase' | 'expense';

export function LedgerTab({
  defaultCurrency,
  transactions,
  proofLogs,
  onInspectProof,
  onAddTransaction,
}: LedgerTabProps) {
  const [filter, setFilter] = useState<KindFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = transactions.filter((tx) => {
    if (filter !== 'all' && tx.kind !== filter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      tx.title.toLowerCase().includes(q) ||
      (tx.partyName && tx.partyName.toLowerCase().includes(q)) ||
      tx.paymentMethod.toLowerCase().includes(q)
    );
  });

  const filteredTotal = filtered
    .filter((t) => t.status !== 'rejected')
    .reduce((sum, t) => sum + t.amount, 0);

  const filterTabs: Array<{ id: KindFilter; label: string }> = [
    { id: 'all', label: 'All Entries' },
    { id: 'sale', label: 'Sales' },
    { id: 'purchase', label: 'Purchases' },
    { id: 'expense', label: 'Expenses' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Sales, Purchases & Expenses
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Every chat and manual entry with linked proof and payment channels
          </p>
        </div>

        <button
          type="button"
          onClick={() => onAddTransaction(filter === 'purchase' ? 'purchase' : filter === 'expense' ? 'expense' : 'sale')}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold px-4 py-2.5 hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          New {filter === 'purchase' ? 'Purchase' : filter === 'expense' ? 'Expense' : 'Sale'}
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-xl overflow-x-auto max-w-full">
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search item, customer, MoMo..."
            className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
          />
        </div>
      </div>

      {/* Ledger List */}
      <div className="surface-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200/80 flex items-center justify-between text-xs text-slate-500">
          <span className="tabular-nums">{filtered.length} records</span>
          <span className="font-mono tabular-nums font-semibold text-slate-800">
            Subtotal: {formatMoney(filteredTotal, defaultCurrency)}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-800">No matching ledger entries</p>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Try clearing your filter or log a new transaction.
            </p>
            <button
              type="button"
              onClick={() => onAddTransaction('sale')}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-slate-900 text-white text-xs font-semibold px-4 py-2"
            >
              <Plus className="w-4 h-4" />
              Log First Entry
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Business Data Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F4F6F9] text-xs font-semibold text-slate-500">
                    <th className="py-3 px-5">Type / Channel</th>
                    <th className="py-3 px-4">Agent · Worker</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4">Party</th>
                    <th className="py-3 px-4">Payment</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Proof</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((tx) => {
                    const linkedProof = tx.proofId
                      ? proofLogs.find((p) => p.id === tx.proofId)
                      : undefined;
                    const isSale = tx.kind === 'sale';
                    const isExpense = tx.kind === 'expense';
                    const kindLabel = isSale ? 'Sale' : isExpense ? 'Expense' : 'Purchase';
                    const channelLabel =
                      tx.channel === 'whatsapp'
                        ? 'WhatsApp'
                        : tx.channel === 'telegram'
                          ? 'Telegram'
                          : 'Manual';

                    return (
                      <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-5 align-top whitespace-nowrap">
                          <span
                            className={`font-semibold text-xs ${
                              isSale
                                ? 'text-emerald-700'
                                : isExpense
                                  ? 'text-red-700'
                                  : 'text-blue-700'
                            }`}
                          >
                            {kindLabel}
                          </span>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {channelLabel} · {formatRelativeTime(tx.occurredAt)}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 align-top text-xs text-slate-600">
                          <p className="font-medium text-slate-800 truncate max-w-[160px]">
                            {tx.agentName || (tx.channel === 'manual' ? 'Owner Desk' : 'AI Agent')}
                          </p>
                          {tx.workerName && (
                            <p className="text-[11px] text-slate-500 truncate max-w-[160px]">
                              {tx.workerName}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 align-top font-semibold text-slate-900 max-w-xs">
                          <p className="truncate">{tx.title}</p>
                        </td>
                        <td className="py-3.5 px-4 align-top text-xs text-slate-600 max-w-[160px]">
                          <p className="truncate">{tx.partyName || '—'}</p>
                        </td>
                        <td className="py-3.5 px-4 align-top text-xs text-slate-700 whitespace-nowrap">
                          {tx.paymentMethod}
                        </td>
                        <td
                          className={`py-3.5 px-4 align-top text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                            tx.status === 'rejected'
                              ? 'text-slate-400 line-through'
                              : isSale
                                ? 'text-emerald-700'
                                : 'text-slate-900'
                          }`}
                        >
                          {isSale ? '+' : '-'} {formatMoney(tx.amount, tx.currency)}
                        </td>
                        <td className="py-3.5 px-4 align-top whitespace-nowrap text-xs">
                          {tx.status === 'pending_review' && (
                            <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                              <Clock className="w-3.5 h-3.5" />
                              Pending Review
                            </span>
                          )}
                          {tx.status === 'posted' && (
                            <span className="inline-flex items-center gap-1 text-slate-600">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              Posted
                            </span>
                          )}
                          {tx.status === 'rejected' && (
                            <span className="inline-flex items-center gap-1 text-red-700">
                              <XCircle className="w-3.5 h-3.5" />
                              Rejected
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-5 align-top text-right whitespace-nowrap">
                          {linkedProof ? (
                            <button
                              type="button"
                              onClick={() => onInspectProof(linkedProof)}
                              className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1.5"
                            >
                              <FileSearch className="w-3.5 h-3.5 text-[#1D4ED8]" />
                              Proof
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Rows */}
            <div className="md:hidden divide-y divide-slate-100">
              {filtered.map((tx) => {
                const linkedProof = tx.proofId
                  ? proofLogs.find((p) => p.id === tx.proofId)
                  : undefined;

                const isSale = tx.kind === 'sale';
                const isExpense = tx.kind === 'expense';
                const kindLabel = isSale ? 'Sale' : isExpense ? 'Expense' : 'Purchase';
                const channelLabel =
                  tx.channel === 'whatsapp'
                    ? 'WhatsApp'
                    : tx.channel === 'telegram'
                      ? 'Telegram'
                      : 'Manual';

                return (
                  <div
                    key={tx.id}
                    className="px-5 py-4 hover:bg-slate-50/80 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                        <span
                          className={`font-semibold ${
                            isSale
                              ? 'text-emerald-700'
                              : isExpense
                                ? 'text-red-700'
                                : 'text-blue-700'
                          }`}
                        >
                          {kindLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{tx.paymentMethod}</span>
                        <span aria-hidden="true">·</span>
                        <span>{tx.agentName || channelLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelativeTime(tx.occurredAt)}</span>
                      </div>

                      <p className="text-sm font-semibold text-slate-900 mt-1 truncate">
                        {tx.title}
                      </p>
                      {(tx.partyName || tx.workerName) && (
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {[tx.partyName, tx.workerName ? `Staff: ${tx.workerName}` : '']
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                      <div className="text-left sm:text-right">
                        <p
                          className={`font-mono tabular-nums text-sm font-bold ${
                            tx.status === 'rejected'
                              ? 'text-slate-400 line-through'
                              : isSale
                                ? 'text-emerald-700'
                                : 'text-slate-900'
                          }`}
                        >
                          {isSale ? '+' : '-'} {formatMoney(tx.amount, tx.currency)}
                        </p>
                        <div className="mt-0.5 flex items-center sm:justify-end gap-1.5 text-xs">
                          {tx.status === 'pending_review' && (
                            <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                              <Clock className="w-3 h-3" />
                              Pending Review
                            </span>
                          )}
                          {tx.status === 'posted' && (
                            <span className="inline-flex items-center gap-1 text-slate-500">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              Posted
                            </span>
                          )}
                          {tx.status === 'rejected' && (
                            <span className="inline-flex items-center gap-1 text-red-700">
                              <XCircle className="w-3 h-3" />
                              Rejected
                            </span>
                          )}
                        </div>
                      </div>

                      {linkedProof && (
                        <button
                          type="button"
                          onClick={() => onInspectProof(linkedProof)}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <FileSearch className="w-3.5 h-3.5 text-[#1D4ED8]" />
                          Proof
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
