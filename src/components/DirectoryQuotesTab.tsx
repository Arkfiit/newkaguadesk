import { useState } from 'react';
import {
  ArrowRight,
  FileText,
  Phone,
  Plus,
  Users,
} from 'lucide-react';
import { formatMoney } from '../lib/currency.ts';
import type { CurrencyCode, Party, Quotation } from '../types/kagua.ts';

interface DirectoryQuotesTabProps {
  defaultCurrency: CurrencyCode;
  parties: Party[];
  quotations: Quotation[];
  onAddParty: (type: 'customer' | 'supplier') => void;
  onEditParty: (party: Party) => void;
  onAddQuotation: () => void;
  onConvertQuotationToSale: (quote: Quotation) => Promise<void>;
  onConvertQuotationToInvoice: (quote: Quotation) => Promise<void>;
}

export function DirectoryQuotesTab({
  defaultCurrency,
  parties,
  quotations,
  onAddParty,
  onEditParty,
  onAddQuotation,
  onConvertQuotationToSale,
  onConvertQuotationToInvoice,
}: DirectoryQuotesTabProps) {
  const [section, setSection] = useState<'parties' | 'quotations'>('parties');
  const [partyFilter, setPartyFilter] = useState<'all' | 'customer' | 'supplier'>('all');

  const visibleParties = parties.filter((p) =>
    partyFilter === 'all' ? true : p.type === partyFilter,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            {section === 'parties' ? 'Customers & Suppliers' : 'Quotations'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {section === 'parties'
              ? 'Balances, credit notes, and WhatsApp/Telegram contacts'
              : 'Prepare customer price quotes and convert accepted quotes into sales'}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {section === 'parties' ? (
            <button
              type="button"
              onClick={() => onAddParty(partyFilter === 'supplier' ? 'supplier' : 'customer')}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold px-4 py-2.5 hover:bg-blue-800 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add Contact
            </button>
          ) : (
            <button
              type="button"
              onClick={onAddQuotation}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold px-4 py-2.5 hover:bg-blue-800 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              New Quotation
            </button>
          )}
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-xl">
          <button
            type="button"
            onClick={() => setSection('parties')}
            className={`min-h-[36px] px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
              section === 'parties' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Directory ({parties.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('quotations')}
            className={`min-h-[36px] px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
              section === 'quotations' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Quotations ({quotations.length})
          </button>
        </div>

        {section === 'parties' && (
          <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-xl">
            {(['all', 'customer', 'supplier'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setPartyFilter(t)}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors capitalize whitespace-nowrap ${
                  partyFilter === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t === 'all' ? 'All' : `${t}s`}
              </button>
            ))}
          </div>
        )}
      </div>

      {section === 'parties' ? (
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F4F6F9] text-xs font-semibold text-slate-500">
                  <th className="py-3 px-5">Name</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">Channel Handle</th>
                  <th className="py-3 px-4">Notes</th>
                  <th className="py-3 px-5 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {visibleParties.map((party) => {
                  const owesUs = party.balance > 0;
                  const weOwe = party.balance < 0;
                  return (
                    <tr
                      key={party.id}
                      onClick={() => onEditParty(party)}
                      className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-5 font-semibold text-slate-900">{party.name}</td>
                      <td className="py-3.5 px-4 capitalize text-xs font-semibold text-slate-600">
                        {party.type}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {party.phone || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">{party.channelHandle || '—'}</td>
                      <td className="py-3.5 px-4 text-xs text-slate-500 max-w-xs truncate">
                        {party.notes || '—'}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <span
                          className={`font-mono tabular-nums font-bold ${
                            owesUs ? 'text-emerald-700' : weOwe ? 'text-amber-700' : 'text-slate-500'
                          }`}
                        >
                          {formatMoney(Math.abs(party.balance), party.currency || defaultCurrency)}
                        </span>
                        <p className="text-[11px] text-slate-500">
                          {owesUs ? 'Receivable' : weOwe ? 'Payable' : 'Settled'}
                        </p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="md:hidden divide-y divide-slate-100">
            {visibleParties.map((party) => {
              const owesUs = party.balance > 0;
              const weOwe = party.balance < 0;
              return (
                <button
                  key={party.id}
                  type="button"
                  onClick={() => onEditParty(party)}
                  className="w-full text-left px-5 py-4 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-700 capitalize">{party.type}</span>
                      {party.phone && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Phone className="w-3 h-3" />
                            {party.phone}
                          </span>
                        </>
                      )}
                      {party.channelHandle && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{party.channelHandle}</span>
                        </>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-slate-900 mt-1 truncate">
                      {party.name}
                    </p>
                    {party.notes && (
                      <p className="text-xs text-slate-500 mt-0.5 truncate">{party.notes}</p>
                    )}
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <p
                      className={`font-mono tabular-nums text-sm font-bold ${
                        owesUs
                          ? 'text-emerald-700'
                          : weOwe
                            ? 'text-amber-700'
                            : 'text-slate-500'
                      }`}
                    >
                      {formatMoney(Math.abs(party.balance), party.currency || defaultCurrency)}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {owesUs ? 'Receivable' : weOwe ? 'Payable' : 'Settled'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F4F6F9] text-xs font-semibold text-slate-500">
                  <th className="py-3 px-5">Quote #</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Summary</th>
                  <th className="py-3 px-4">Valid Until</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {quotations.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-5 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                      {q.quoteNumber}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">{q.customerName}</td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 max-w-sm">{q.summary}</td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {q.validUntil}
                    </td>
                    <td className="py-3.5 px-4 capitalize text-xs font-semibold text-[#1D4ED8]">
                      {q.status}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                      {formatMoney(q.totalAmount, q.currency)}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      {q.status !== 'accepted' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void onConvertQuotationToInvoice(q)}
                            className="min-h-[36px] inline-flex items-center gap-1 rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-1 text-xs font-semibold text-[#1D4ED8] hover:bg-blue-100"
                          >
                            Invoice
                          </button>
                          <button
                            type="button"
                            onClick={() => void onConvertQuotationToSale(q)}
                            className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                          >
                            Sale
                            <ArrowRight className="w-3.5 h-3.5 text-[#1D4ED8]" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs font-medium text-emerald-700">Converted</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden divide-y divide-slate-100">
            {quotations.map((q) => (
              <div
                key={q.id}
                className="px-5 py-4 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-700">{q.quoteNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span>Valid until {q.validUntil}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize font-medium text-[#1D4ED8]">{q.status}</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 mt-1 truncate">
                    {q.customerName}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">{q.summary}</p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <p className="font-mono tabular-nums text-sm font-bold text-slate-900">
                    {formatMoney(q.totalAmount, q.currency)}
                  </p>

                  {q.status !== 'accepted' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void onConvertQuotationToInvoice(q)}
                        className="min-h-[40px] inline-flex items-center gap-1 rounded-xl bg-blue-50 border border-blue-200 px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-blue-100 transition-colors whitespace-nowrap"
                      >
                        To Invoice
                      </button>
                      <button
                        type="button"
                        onClick={() => void onConvertQuotationToSale(q)}
                        className="min-h-[40px] inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap"
                      >
                        To Sale
                        <ArrowRight className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
