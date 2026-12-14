import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  FileCheck2,
  FileSpreadsheet,
  Mail,
  Plus,
  Printer,
  Receipt,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { formatMoney, makeSafeId } from '../lib/currency.ts';
import {
  CURRENCY_OPTIONS,
  type BusinessDocument,
  type BusinessProfile,
  type CurrencyCode,
  type DocumentLineItem,
  type Item,
  type Party,
  type PaymentMethod,
} from '../types/kagua.ts';

interface InvoicesReceiptsTabProps {
  business: BusinessProfile;
  documents: BusinessDocument[];
  items: Item[];
  parties: Party[];
  onOpenNewDocument: (docType: 'invoice' | 'receipt') => void;
  onInspectDocument: (doc: BusinessDocument) => void;
  onRecordPayment: (doc: BusinessDocument, method: PaymentMethod) => Promise<void>;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  'MTN MoMo',
  'Airtel Money',
  'Cash',
  'Bank Transfer',
  'Credit',
];

export function InvoicesReceiptsTab({
  business,
  documents,
  onOpenNewDocument,
  onInspectDocument,
  onRecordPayment,
}: InvoicesReceiptsTabProps) {
  const [filter, setFilter] = useState<'all' | 'invoice' | 'receipt' | 'outstanding'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const defaultCurrency = business.defaultCurrency;

  const stats = useMemo(() => {
    const invoices = documents.filter((d) => d.docType === 'invoice');
    const receipts = documents.filter((d) => d.docType === 'receipt');
    const totalInvoiced = invoices.reduce((s, d) => s + d.totalAmount, 0);
    const totalCollected = documents.reduce((s, d) => s + d.paidAmount, 0);
    const totalOutstanding = invoices.reduce(
      (s, d) => s + Math.max(0, d.totalAmount - d.paidAmount),
      0,
    );
    return {
      invoicesCount: invoices.length,
      receiptsCount: receipts.length,
      totalInvoiced,
      totalCollected,
      totalOutstanding,
    };
  }, [documents]);

  const filteredDocs = useMemo(() => {
    return documents.filter((doc) => {
      if (filter === 'invoice' && doc.docType !== 'invoice') return false;
      if (filter === 'receipt' && doc.docType !== 'receipt') return false;
      if (filter === 'outstanding' && (doc.docType !== 'invoice' || doc.status === 'paid')) {
        return false;
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        doc.docNumber.toLowerCase().includes(q) ||
        doc.customerName.toLowerCase().includes(q) ||
        doc.summary.toLowerCase().includes(q)
      );
    });
  }, [documents, filter, searchQuery]);

  const statusMeta = (doc: BusinessDocument) => {
    if (doc.status === 'paid') {
      return {
        label: 'Paid',
        textClass: 'text-emerald-700',
        bgClass: 'bg-emerald-50 text-emerald-800',
      };
    }
    if (doc.status === 'partial') {
      return {
        label: 'Partial',
        textClass: 'text-amber-700',
        bgClass: 'bg-amber-50 text-amber-800',
      };
    }
    if (doc.status === 'overdue') {
      return {
        label: 'Overdue',
        textClass: 'text-red-700',
        bgClass: 'bg-red-50 text-red-800',
      };
    }
    return {
      label: 'Unpaid',
      textClass: 'text-slate-700',
      bgClass: 'bg-slate-100 text-slate-700',
    };
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-[26px] font-bold text-slate-900 tracking-tight">
            Invoices & Receipts
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Official customer invoices, payment receipts, printable A4 slips, and WhatsApp sharing
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => onOpenNewDocument('receipt')}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm font-semibold px-4 py-2 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Receipt className="w-4 h-4 text-emerald-600" strokeWidth={1.75} />
            Issue Receipt
          </button>
          <button
            type="button"
            onClick={() => onOpenNewDocument('invoice')}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold px-4 py-2 hover:bg-blue-800 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} />
            New Invoice
          </button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="surface-card rounded-2xl p-4 sm:p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="text-xs font-semibold text-slate-500">Total Invoiced</span>
            <p className="font-display tabular-nums text-xl sm:text-2xl font-bold text-slate-900 mt-2">
              {formatMoney(stats.totalInvoiced, defaultCurrency)}
            </p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {stats.invoicesCount} customer {stats.invoicesCount === 1 ? 'invoice' : 'invoices'}
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-blue-50 text-[#1D4ED8] flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-5 h-5" strokeWidth={1.75} />
          </span>
        </div>

        <div className="surface-card rounded-2xl p-4 sm:p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="text-xs font-semibold text-slate-500">Collected Receipts</span>
            <p className="font-display tabular-nums text-xl sm:text-2xl font-bold text-emerald-700 mt-2">
              {formatMoney(stats.totalCollected, defaultCurrency)}
            </p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {stats.receiptsCount} official {stats.receiptsCount === 1 ? 'receipt' : 'receipts'}
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <FileCheck2 className="w-5 h-5" strokeWidth={1.75} />
          </span>
        </div>

        <div className="surface-card rounded-2xl p-4 sm:p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="text-xs font-semibold text-slate-500">Balance Receivable</span>
            <p className="font-display tabular-nums text-xl sm:text-2xl font-bold text-amber-700 mt-2">
              {formatMoney(stats.totalOutstanding, defaultCurrency)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Awaiting customer settlement
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" strokeWidth={1.75} />
          </span>
        </div>
      </div>

      {/* Filter & Search Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 bg-slate-200/75 rounded-xl overflow-x-auto max-w-full">
          {(
            [
              { id: 'all', label: 'All Docs' },
              { id: 'invoice', label: 'Invoices' },
              { id: 'receipt', label: 'Receipts' },
              { id: 'outstanding', label: 'Unpaid / Partial' },
            ] as const
          ).map((tab) => {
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
            placeholder="Search INV#, receipt, customer..."
            className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
          />
        </div>
      </div>

      {/* Document List */}
      <div className="surface-card rounded-2xl overflow-hidden">
        {filteredDocs.length === 0 ? (
          <div className="p-10 text-center">
            <FileSpreadsheet className="w-8 h-8 text-slate-400 mx-auto mb-2" strokeWidth={1.5} />
            <p className="text-sm font-semibold text-slate-800">No invoices or receipts found</p>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Create a printable invoice or issue an instant customer payment receipt.
            </p>
            <button
              type="button"
              onClick={() => onOpenNewDocument('invoice')}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold px-4 py-2"
            >
              <Plus className="w-4 h-4" />
              Create Invoice
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F4F6F9] text-xs font-semibold text-slate-500">
                    <th className="py-3 px-5">Doc #</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Items Summary</th>
                    <th className="py-3 px-4">Date / Due</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4 text-right">Balance</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredDocs.map((doc) => {
                    const balance = Math.max(0, doc.totalAmount - doc.paidAmount);
                    const meta = statusMeta(doc);
                    const isInvoice = doc.docType === 'invoice';
                    return (
                      <tr
                        key={doc.id}
                        onClick={() => onInspectDocument(doc)}
                        className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-5 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                          {doc.docNumber}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`text-xs font-semibold capitalize ${
                              isInvoice ? 'text-[#1D4ED8]' : 'text-emerald-700'
                            }`}
                          >
                            {doc.docType}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-slate-900">{doc.customerName}</p>
                          {doc.customerPhone && (
                            <p className="text-[11px] font-mono text-slate-500">{doc.customerPhone}</p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 max-w-xs truncate">
                          {doc.summary}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                          <p>{doc.issueDate}</p>
                          {doc.dueDate && doc.status !== 'paid' && (
                            <p className="text-[11px] text-amber-700">Due {doc.dueDate}</p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                          {formatMoney(doc.totalAmount, doc.currency)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs font-semibold text-slate-700 whitespace-nowrap">
                          {balance > 0 ? formatMoney(balance, doc.currency) : '—'}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${meta.bgClass}`}>
                            {meta.label}
                          </span>
                        </td>
                        <td
                          className="py-3.5 px-5 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            {isInvoice && doc.status !== 'paid' && (
                              <button
                                type="button"
                                onClick={() => void onRecordPayment(doc, doc.paymentMethod || 'MTN MoMo')}
                                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                              >
                                Mark Paid
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onInspectDocument(doc)}
                              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              View
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Clean Airy Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredDocs.map((doc) => {
                const balance = Math.max(0, doc.totalAmount - doc.paidAmount);
                const meta = statusMeta(doc);
                const isInvoice = doc.docType === 'invoice';
                return (
                  <div
                    key={doc.id}
                    className="p-4 hover:bg-slate-50/70 transition-colors space-y-3"
                  >
                    <button
                      type="button"
                      onClick={() => onInspectDocument(doc)}
                      className="w-full text-left flex items-start gap-3"
                    >
                      <span
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          isInvoice
                            ? 'bg-blue-50 text-[#1D4ED8]'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {isInvoice ? (
                          <FileSpreadsheet className="w-5 h-5" strokeWidth={1.75} />
                        ) : (
                          <Receipt className="w-5 h-5" strokeWidth={1.75} />
                        )}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-600">
                            {doc.docNumber}
                          </span>
                          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${meta.bgClass}`}>
                            {meta.label}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-slate-900 mt-1 truncate">
                          {doc.customerName}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{doc.summary}</p>
                      </div>
                    </button>

                    <div className="flex items-center justify-between gap-3 pt-1 pl-[52px]">
                      <div>
                        <p className="font-mono tabular-nums text-sm font-bold text-slate-900">
                          {formatMoney(doc.totalAmount, doc.currency)}
                        </p>
                        {balance > 0 ? (
                          <p className="font-mono tabular-nums text-[11px] text-amber-700 font-medium">
                            Due {formatMoney(balance, doc.currency)}
                          </p>
                        ) : (
                          <p className="text-[11px] text-slate-400">
                            {doc.paymentMethod} · {doc.issueDate}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isInvoice && doc.status !== 'paid' && (
                          <button
                            type="button"
                            onClick={() => void onRecordPayment(doc, doc.paymentMethod || 'MTN MoMo')}
                            className="min-h-[40px] px-3 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 whitespace-nowrap"
                          >
                            Mark Paid
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onInspectDocument(doc)}
                          className="min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                        >
                          Open
                        </button>
                      </div>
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

export function DocumentFormSheet({
  initialDocType,
  defaultCurrency,
  items,
  parties,
  onClose,
  onSubmit,
}: {
  initialDocType: 'invoice' | 'receipt';
  defaultCurrency: CurrencyCode;
  items: Item[];
  parties: Party[];
  onClose: () => void;
  onSubmit: (data: {
    docType: 'invoice' | 'receipt';
    customerName: string;
    customerPhone?: string;
    customerEmail?: string;
    lineItems: DocumentLineItem[];
    taxRate: number;
    currency: CurrencyCode;
    paymentMethod: PaymentMethod;
    dueDays: number;
    paidImmediately: boolean;
    notes?: string;
  }) => Promise<void>;
}) {
  const [docType, setDocType] = useState<'invoice' | 'receipt'>(initialDocType);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('MTN MoMo');
  const [taxRate, setTaxRate] = useState<number>(0);
  const [dueDays, setDueDays] = useState('14');
  const [paidImmediately, setPaidImmediately] = useState(initialDocType === 'receipt');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<Array<{ id: string; description: string; quantity: string; unitPrice: string }>>([
    { id: makeSafeId('li'), description: '', quantity: '1', unitPrice: '' },
  ]);
  const [saving, setSaving] = useState(false);

  const handleSelectCustomer = (nameVal: string) => {
    setCustomerName(nameVal);
    const match = parties.find((p) => p.name.toLowerCase() === nameVal.toLowerCase());
    if (match?.phone && !customerPhone) {
      setCustomerPhone(match.phone);
    }
  };

  const handleCatalogPick = (idx: number, itemId: string) => {
    const found = items.find((i) => i.id === itemId);
    if (!found) return;
    setLines((prev) =>
      prev.map((line, i) =>
        i === idx
          ? {
              ...line,
              description: `${found.name} (${found.unit})`,
              unitPrice: String(found.sellingPrice),
            }
          : line,
      ),
    );
    setCurrency(found.currency);
  };

  const computedLines: DocumentLineItem[] = lines
    .map((l) => {
      const qty = Math.max(1, Number(l.quantity) || 1);
      const price = Math.max(0, Number(l.unitPrice) || 0);
      return {
        id: l.id,
        description: l.description.trim(),
        quantity: qty,
        unitPrice: price,
        total: qty * price,
      };
    })
    .filter((l) => l.description.length > 0 && l.total > 0);

  const subtotal = computedLines.reduce((s, l) => s + l.total, 0);
  const taxAmount = Math.round(subtotal * (taxRate / 100));
  const totalAmount = subtotal + taxAmount;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || computedLines.length === 0) return;
    setSaving(true);
    try {
      await onSubmit({
        docType,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim() || undefined,
        customerEmail: customerEmail.trim() || undefined,
        lineItems: computedLines,
        taxRate,
        currency,
        paymentMethod,
        dueDays: Math.max(1, Number(dueDays) || 14),
        paidImmediately: docType === 'receipt' ? true : paidImmediately,
        notes: notes.trim() || undefined,
      });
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
      aria-label="Create Invoice or Receipt"
    >
      <div className="w-full md:max-w-2xl bg-white rounded-t-3xl md:rounded-3xl border border-slate-200 shadow-xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="md:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900">
              {docType === 'invoice' ? 'New Customer Invoice' : 'Issue Official Receipt'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Itemized billing with automatic totals, VAT calculation & print export
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            aria-label="Close document modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 pb-safe">
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
            {(['invoice', 'receipt'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setDocType(t);
                  if (t === 'receipt') setPaidImmediately(true);
                }}
                className={`min-h-[40px] rounded-lg text-xs font-semibold capitalize transition-colors ${
                  docType === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {t === 'invoice' ? 'Customer Invoice' : 'Payment Receipt'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Customer *</label>
              <input
                type="text"
                required
                list="doc-customer-suggestions"
                value={customerName}
                onChange={(e) => handleSelectCustomer(e.target.value)}
                placeholder="e.g. Mukono Builders Ltd"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
              />
              <datalist id="doc-customer-suggestions">
                {parties.filter((p) => p.type === 'customer').map((p) => (
                  <option key={p.id} value={p.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Phone (WhatsApp)
              </label>
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+256 772 ..."
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Customer Email (Optional)
              </label>
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="accounts@customer.co.ug"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm bg-white font-mono"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">Line Items *</label>
              <button
                type="button"
                onClick={() =>
                  setLines((prev) => [
                    ...prev,
                    { id: makeSafeId('li'), description: '', quantity: '1', unitPrice: '' },
                  ])
                }
                className="text-xs font-semibold text-[#1D4ED8] hover:underline inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Line
              </button>
            </div>

            <div className="space-y-2.5">
              {lines.map((line, idx) => (
                <div
                  key={line.id}
                  className="rounded-xl border border-slate-200 bg-[#F4F6F9] p-3 space-y-2"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="sm:col-span-5">
                      <select
                        value=""
                        onChange={(e) => handleCatalogPick(idx, e.target.value)}
                        className="w-full min-h-[40px] rounded-lg border border-slate-200 px-2.5 text-xs bg-white text-slate-600"
                      >
                        <option value="">Pick from Stock Catalog...</option>
                        {items.map((it) => (
                          <option key={it.id} value={it.id}>
                            {it.name} ({formatMoney(it.sellingPrice, it.currency)})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-7">
                      <input
                        type="text"
                        required
                        value={line.description}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((l, i) => (i === idx ? { ...l, description: e.target.value } : l)),
                          )
                        }
                        placeholder="Item or service description"
                        className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 text-sm"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="w-24">
                      <input
                        type="number"
                        min="1"
                        required
                        value={line.quantity}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((l, i) => (i === idx ? { ...l, quantity: e.target.value } : l)),
                          )
                        }
                        placeholder="Qty"
                        className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-mono tabular-nums"
                      />
                    </div>
                    <div className="flex-1">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        required
                        value={line.unitPrice}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((l, i) => (i === idx ? { ...l, unitPrice: e.target.value } : l)),
                          )
                        }
                        placeholder="Unit price"
                        className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 text-sm font-mono tabular-nums"
                      />
                    </div>
                    <span className="font-mono tabular-nums text-xs font-bold text-slate-800 min-w-[92px] text-right">
                      {formatMoney(
                        (Math.max(1, Number(line.quantity) || 1)) * (Math.max(0, Number(line.unitPrice) || 0)),
                        currency,
                      )}
                    </span>
                    {lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                        className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600"
                        aria-label="Remove line"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm bg-white"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">VAT / Tax</label>
              <select
                value={taxRate}
                onChange={(e) => setTaxRate(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm bg-white font-mono"
              >
                <option value={0}>0% (No VAT)</option>
                <option value={18}>18% (Uganda VAT)</option>
                <option value={16}>16% (Kenya VAT)</option>
              </select>
            </div>
            {docType === 'invoice' && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Due In (Days)</label>
                <input
                  type="number"
                  min="1"
                  value={dueDays}
                  onChange={(e) => setDueDays(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm font-mono tabular-nums"
                />
              </div>
            )}
          </div>

          {docType === 'invoice' && (
            <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={paidImmediately}
                onChange={(e) => setPaidImmediately(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#1D4ED8]"
              />
              Mark invoice as paid immediately and post to Sales ledger
            </label>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Notes / Terms</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Pay via MTN MoMo Merchant Code or Bank EFT"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
            />
          </div>

          <div className="rounded-2xl bg-[#F4F6F9] border border-slate-200 p-4 space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatMoney(subtotal, currency)}</span>
            </div>
            {taxRate > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>VAT ({taxRate}%)</span>
                <span className="font-mono tabular-nums">{formatMoney(taxAmount, currency)}</span>
              </div>
            )}
            <div className="flex justify-between font-display text-base font-bold text-slate-900 pt-1.5 border-t border-slate-200">
              <span>Total</span>
              <span className="font-mono tabular-nums">{formatMoney(totalAmount, currency)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving || computedLines.length === 0 || !customerName.trim()}
            className="w-full min-h-[48px] rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50"
          >
            {saving
              ? 'Generating Document...'
              : docType === 'invoice'
                ? 'Save & Preview Invoice'
                : 'Issue & Preview Receipt'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function DocumentPreviewSheet({
  business,
  doc,
  onClose,
  onRecordPayment,
  onSendEmail,
}: {
  business: BusinessProfile;
  doc: BusinessDocument | null;
  onClose: () => void;
  onRecordPayment: (doc: BusinessDocument, method: PaymentMethod) => Promise<void>;
  onSendEmail: (doc: BusinessDocument, email: string) => Promise<void>;
}) {
  const [payMethod, setPayMethod] = useState<PaymentMethod>(doc?.paymentMethod ?? 'MTN MoMo');
  const [emailInput, setEmailInput] = useState(doc?.customerEmail ?? '');
  const [copied, setCopied] = useState(false);
  const [processing, setProcessing] = useState(false);

  if (!doc) return null;

  const balance = Math.max(0, doc.totalAmount - doc.paidAmount);
  const isInvoice = doc.docType === 'invoice';

  const whatsappText = [
    `*${business.name}* — ${isInvoice ? 'INVOICE' : 'OFFICIAL RECEIPT'} ${doc.docNumber}`,
    `Customer: ${doc.customerName}`,
    `Date: ${doc.issueDate}${doc.dueDate && doc.status !== 'paid' ? ` | Due: ${doc.dueDate}` : ''}`,
    `Items:`,
    ...doc.lineItems.map(
      (l) => `• ${l.description} x${l.quantity} = ${formatMoney(l.total, doc.currency)}`,
    ),
    doc.taxRate > 0 ? `VAT (${doc.taxRate}%): ${formatMoney(doc.taxAmount, doc.currency)}` : '',
    `Total: ${formatMoney(doc.totalAmount, doc.currency)}`,
    `Paid: ${formatMoney(doc.paidAmount, doc.currency)} (${doc.paymentMethod})`,
    balance > 0 ? `Balance Due: ${formatMoney(balance, doc.currency)}` : 'Status: PAID IN FULL',
    doc.notes ? `Note: ${doc.notes}` : '',
    `Issued via KAGUA DESK`,
  ]
    .filter(Boolean)
    .join('\n');

  const handleCopyWhatsApp = () => {
    void navigator.clipboard?.writeText(whatsappText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={`${doc.docNumber} Preview`}
    >
      <div className="print-document-sheet w-full md:max-w-2xl bg-white rounded-t-3xl md:rounded-3xl border border-slate-200 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Top Action Bar (Hidden in Print) */}
        <div className="no-print px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-[#F4F6F9]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-100 inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5 text-[#1D4ED8]" />
              Print / PDF
            </button>
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-100 inline-flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5 text-emerald-600" />
              {copied ? 'Copied!' : 'Copy WhatsApp'}
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/60"
            aria-label="Close document preview"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable Document Sheet */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <div className="flex items-center gap-3">
                {business.logoUrl ? (
                  <img
                    src={business.logoUrl}
                    alt={`${business.name} logo`}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-xl bg-white border border-slate-200 object-contain p-1 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-[#1D4ED8] text-white font-display font-extrabold text-xs flex items-center justify-center shrink-0">
                    {business.name.slice(0, 2).toUpperCase() || 'KD'}
                  </div>
                )}
                <div>
                  <h2 className="font-display text-lg font-extrabold text-slate-900">
                    {business.name}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {business.city}, {business.country}
                    {business.whatsappHandle ? ` · WhatsApp ${business.whatsappHandle}` : ''}
                  </p>
                </div>
              </div>
            </div>

            <div className="sm:text-right">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {isInvoice ? 'Official Invoice' : 'Payment Receipt'}
              </p>
              <p className="font-mono text-lg font-bold text-slate-900 mt-0.5">{doc.docNumber}</p>
              <p className="text-xs font-semibold mt-1 text-emerald-700 capitalize">
                Status: {doc.status}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="rounded-xl bg-[#F4F6F9] p-3.5">
              <p className="font-semibold text-slate-500 uppercase tracking-wider text-[10px]">
                Billed To
              </p>
              <p className="text-sm font-bold text-slate-900 mt-1">{doc.customerName}</p>
              {doc.customerPhone && (
                <p className="font-mono text-slate-600 mt-0.5">{doc.customerPhone}</p>
              )}
              {doc.customerEmail && <p className="text-slate-600 mt-0.5">{doc.customerEmail}</p>}
            </div>

            <div className="rounded-xl bg-[#F4F6F9] p-3.5 space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Issue Date</span>
                <span className="font-mono font-semibold text-slate-800">{doc.issueDate}</span>
              </div>
              {doc.dueDate && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Due Date</span>
                  <span className="font-mono font-semibold text-slate-800">{doc.dueDate}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Channel</span>
                <span className="font-semibold text-slate-800">{doc.paymentMethod}</span>
              </div>
              {doc.agentName && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Prepared By</span>
                  <span className="font-semibold text-slate-800">{doc.agentName}</span>
                </div>
              )}
            </div>
          </div>

          {/* Line Items Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F4F6F9] border-b border-slate-200 text-slate-500 font-semibold">
                  <th className="py-2.5 px-4">Item Description</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-right">Unit Price</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {doc.lineItems.map((line) => (
                  <tr key={line.id}>
                    <td className="py-3 px-4 font-medium text-slate-900">{line.description}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                      {line.quantity}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                      {formatMoney(line.unitPrice, doc.currency)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatMoney(line.total, doc.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals Box */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="text-xs text-slate-500 max-w-sm">
              {doc.notes && (
                <p>
                  <span className="font-semibold text-slate-700">Notes: </span>
                  {doc.notes}
                </p>
              )}
              <p className="mt-1">Generated via KAGUA DESK Business Operations.</p>
            </div>

            <div className="w-full sm:w-64 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatMoney(doc.subtotal, doc.currency)}</span>
              </div>
              {doc.taxRate > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>VAT ({doc.taxRate}%)</span>
                  <span className="font-mono tabular-nums">{formatMoney(doc.taxAmount, doc.currency)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-slate-900 pt-1.5 border-t border-slate-200">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatMoney(doc.totalAmount, doc.currency)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Paid</span>
                <span className="font-mono tabular-nums">{formatMoney(doc.paidAmount, doc.currency)}</span>
              </div>
              {balance > 0 && (
                <div className="flex justify-between text-amber-700 font-bold pt-1 border-t border-slate-100">
                  <span>Balance Due</span>
                  <span className="font-mono tabular-nums">{formatMoney(balance, doc.currency)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Interactive Settlement & Email Controls (Hidden in Print) */}
          <div className="no-print pt-4 border-t border-slate-200 space-y-3">
            {isInvoice && doc.status !== 'paid' && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-emerald-950">Settle Balance & Issue Receipt</p>
                  <p className="text-[11px] text-emerald-800 mt-0.5">
                    Records {formatMoney(balance, doc.currency)} into Sales ledger and generates an official receipt.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="min-h-[40px] rounded-xl border border-emerald-300 bg-white px-2.5 text-xs font-semibold text-slate-800"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={processing}
                    onClick={async () => {
                      setProcessing(true);
                      try {
                        await onRecordPayment(doc, payMethod);
                        onClose();
                      } finally {
                        setProcessing(false);
                      }
                    }}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Record Payment
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="Send to customer email (e.g. accounts@builder.co.ug)"
                className="flex-1 min-h-[42px] rounded-xl border border-slate-200 px-3.5 text-xs"
              />
              <button
                type="button"
                disabled={processing || !emailInput.trim()}
                onClick={async () => {
                  if (!emailInput.trim()) return;
                  setProcessing(true);
                  try {
                    await onSendEmail(doc, emailInput.trim());
                  } finally {
                    setProcessing(false);
                  }
                }}
                className="min-h-[42px] px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Mail className="w-3.5 h-3.5" />
                Email {isInvoice ? 'Invoice' : 'Receipt'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
