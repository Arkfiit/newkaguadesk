import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Film,
  Link2,
  Pencil,
  PlayCircle,
  Plus,
  QrCode,
  Search,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import type {
  BusinessProfile,
  BusinessResource,
  Item,
  ResourceKind,
} from '../types/kagua.ts';
import { FastImage } from './FastImage.tsx';
import { OptimizedImageUpload } from './OptimizedImageUpload.tsx';

interface ResourcesTabProps {
  business: BusinessProfile;
  items: Item[];
  resources: BusinessResource[];
  onSaveResource: (resource: BusinessResource, isNew: boolean) => Promise<void> | void;
  onDeleteResource: (resourceId: string) => Promise<void> | void;
  onTestInAgentLab: (promptText: string) => void;
}

type ResourceFilter = 'all' | 'product_video' | 'store_video' | 'payment' | 'document_link';

const RESOURCE_KIND_LABELS: Record<ResourceKind, string> = {
  product_video: 'Product Video Link',
  store_video: 'Store & Warehouse Video',
  payment_qr: 'Payment QR / Machine',
  payment_link: 'Online Payment Link',
  document_link: 'Price List / Company Link',
};

function kindCategoryLabel(kind: ResourceKind): string {
  switch (kind) {
    case 'product_video':
      return 'Product Video';
    case 'store_video':
      return 'Store Video';
    case 'payment_qr':
      return 'Payment QR / Machine';
    case 'payment_link':
      return 'Payment Link';
    case 'document_link':
      return 'Doc / Price List';
  }
}

export function ResourcesTab({
  business,
  items,
  resources,
  onSaveResource,
  onDeleteResource,
  onTestInAgentLab,
}: ResourcesTabProps) {
  const [filter, setFilter] = useState<ResourceFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrModalResource, setQrModalResource] = useState<BusinessResource | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  // Add / Edit modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingResource, setEditingResource] = useState<BusinessResource | null>(null);
  const [kind, setKind] = useState<ResourceKind>('product_video');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [linkedItemId, setLinkedItemId] = useState('');
  const [paymentCode, setPaymentCode] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [shareWithCustomers, setShareWithCustomers] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const filteredResources = useMemo(() => {
    return resources.filter((res) => {
      if (filter === 'product_video' && res.kind !== 'product_video') return false;
      if (filter === 'store_video' && res.kind !== 'store_video') return false;
      if (filter === 'payment' && res.kind !== 'payment_qr' && res.kind !== 'payment_link') {
        return false;
      }
      if (filter === 'document_link' && res.kind !== 'document_link') return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        res.title.toLowerCase().includes(q) ||
        (res.description || '').toLowerCase().includes(q) ||
        (res.linkedItemName || '').toLowerCase().includes(q) ||
        (res.paymentDetails || '').toLowerCase().includes(q) ||
        (res.url || '').toLowerCase().includes(q)
      );
    });
  }, [resources, filter, searchQuery]);

  const counts = useMemo(() => {
    const productVideos = resources.filter((r) => r.kind === 'product_video').length;
    const storeVideos = resources.filter((r) => r.kind === 'store_video').length;
    const paymentItems = resources.filter(
      (r) => r.kind === 'payment_qr' || r.kind === 'payment_link',
    ).length;
    const sharedCount = resources.filter((r) => r.shareWithCustomers).length;
    return { productVideos, storeVideos, paymentItems, sharedCount };
  }, [resources]);

  useEffect(() => {
    if (!qrModalResource) {
      setQrDataUrl(null);
      return;
    }
    const payload =
      qrModalResource.url?.trim() ||
      qrModalResource.paymentDetails?.trim() ||
      `${business.name} - ${qrModalResource.title}`;
    void QRCode.toDataURL(payload, {
      width: 320,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((dataUrl) => setQrDataUrl(dataUrl))
      .catch(() => setQrDataUrl(null));
  }, [qrModalResource, business.name]);

  const openCreateModal = (defaultKind: ResourceKind = 'product_video') => {
    setEditingResource(null);
    setKind(defaultKind);
    setTitle('');
    setUrl('');
    setDescription('');
    setLinkedItemId('');
    setPaymentCode('');
    setImageUrl('');
    setShareWithCustomers(true);
    setFormError(null);
    setEditorOpen(true);
  };

  const openEditModal = (res: BusinessResource) => {
    setEditingResource(res);
    setKind(res.kind);
    setTitle(res.title);
    setUrl(res.url || '');
    setDescription(res.description || '');
    setLinkedItemId(res.linkedItemId || '');
    setPaymentCode(res.paymentDetails || '');
    setImageUrl(res.imageUrl || '');
    setShareWithCustomers(res.shareWithCustomers);
    setFormError(null);
    setEditorOpen(true);
  };

  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Enter a clear resource title.');
      return;
    }
    if ((kind === 'product_video' || kind === 'store_video' || kind === 'payment_link' || kind === 'document_link') && !url.trim() && !paymentCode.trim()) {
      setFormError('Add a video or resource URL so agents and customers can open it.');
      return;
    }
    if (kind === 'payment_qr' && !paymentCode.trim() && !url.trim() && !imageUrl.trim()) {
      setFormError('Add a merchant/paybill code, payment link, or QR/machine photo.');
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      const matchedItem = items.find((i) => i.id === linkedItemId);
      const nowIso = new Date().toISOString();
      const nextResource: BusinessResource = {
        id: editingResource?.id ?? `res_${Date.now()}`,
        ownerId: editingResource?.ownerId ?? business.ownerId,
        kind,
        title: title.trim(),
        url: url.trim() || undefined,
        description: description.trim() || undefined,
        linkedItemId: matchedItem?.id || undefined,
        linkedItemName: matchedItem?.name || undefined,
        paymentDetails: paymentCode.trim() || undefined,
        imageUrl: imageUrl.trim() || undefined,
        shareWithCustomers,
        createdAtIso: editingResource?.createdAtIso ?? nowIso,
      };
      await onSaveResource(nextResource, !editingResource);
      setEditorOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save resource.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleShare = async (res: BusinessResource) => {
    await onSaveResource(
      {
        ...res,
        shareWithCustomers: !res.shareWithCustomers,
      },
      false,
    );
  };

  const handleCopy = (id: string, value: string) => {
    void navigator.clipboard?.writeText(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  const renderKindIcon = (resourceKind: ResourceKind) => {
    if (resourceKind === 'product_video') return <PlayCircle className="w-4 h-4 text-[#1D4ED8]" />;
    if (resourceKind === 'store_video') return <Film className="w-4 h-4 text-[#1D4ED8]" />;
    if (resourceKind === 'payment_qr') return <QrCode className="w-4 h-4 text-emerald-700" />;
    if (resourceKind === 'payment_link') return <Link2 className="w-4 h-4 text-emerald-700" />;
    return <FileText className="w-4 h-4 text-slate-700" />;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Resources — {business.name}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Store product video clips, warehouse walkthroughs, and payment QRs or POS machine details so your Shop &amp; Sales AI agents can share them with customers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openCreateModal('payment_qr')}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <QrCode className="w-4 h-4 text-emerald-700" />
            Add Payment QR
          </button>
          <button
            type="button"
            onClick={() => openCreateModal('product_video')}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-blue-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Resource
          </button>
        </div>
      </div>

      {/* Flat Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">Product Videos</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1">
            {counts.productVideos}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Linked to catalog items</p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">Store Videos</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1">
            {counts.storeVideos}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Back-room &amp; showroom tours</p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">Payment QRs &amp; Machines</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1">
            {counts.paymentItems}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">MoMo, Paybill &amp; POS links</p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">Shared with Shop Bot</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-emerald-700 mt-1">
            {counts.sharedCount}
            <span className="text-sm font-normal text-slate-400"> / {resources.length}</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Customer-ready resources</p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="surface-card rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `All (${resources.length})` },
              { id: 'product_video', label: 'Product Videos' },
              { id: 'store_video', label: 'Store Videos' },
              { id: 'payment', label: 'Payment QR & Machines' },
              { id: 'document_link', label: 'Docs & Price Lists' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-[#1D4ED8] text-white'
                  : 'bg-[#F4F6F9] text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search videos, products, or codes..."
            className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
          />
        </div>
      </div>

      {/* Resource List */}
      {filteredResources.length === 0 ? (
        <div className="surface-card rounded-2xl p-10 text-center space-y-3">
          <Video className="w-9 h-9 text-slate-400 mx-auto" />
          <div>
            <p className="font-display text-base font-bold text-slate-900">
              {resources.length === 0 ? 'No resources saved yet' : 'No matching resources'}
            </p>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              Add recorded back-room product videos, warehouse clips, or payment QR codes and POS machine instructions so your AI agents can pull them during chats.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openCreateModal('product_video')}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-blue-800 inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Add First Resource
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredResources.map((res) => {
            const copyTarget = res.url || res.paymentDetails || res.title;
            const isPayment = res.kind === 'payment_qr' || res.kind === 'payment_link';

            return (
              <article
                key={res.id}
                className="surface-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  {res.imageUrl ? (
                    <FastImage
                      src={res.imageUrl}
                      alt={res.title}
                      wrapperClassName="w-16 h-16 rounded-xl border border-slate-200 bg-white shrink-0"
                      className="w-16 h-16 object-cover"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl border border-slate-200 bg-[#F4F6F9] flex items-center justify-center shrink-0">
                      {renderKindIcon(res.kind)}
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-[11px] font-medium text-slate-500">
                      {kindCategoryLabel(res.kind)}
                      {res.linkedItemName ? ` · ${res.linkedItemName}` : ''}
                      {' · '}
                      <span className={res.shareWithCustomers ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                        {res.shareWithCustomers ? 'Shared with Shop Agent' : 'Staff Only'}
                      </span>
                    </p>
                    <h2 className="font-display text-base font-bold text-slate-900 leading-snug">
                      {res.title}
                    </h2>
                    {res.paymentDetails && (
                      <p className="text-xs font-mono tabular-nums font-semibold text-slate-900 break-all">
                        {res.paymentDetails}
                      </p>
                    )}
                    {res.description && (
                      <p className="text-xs text-slate-600 leading-relaxed">{res.description}</p>
                    )}
                    {res.url && (
                      <a
                        href={res.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline break-all pt-0.5"
                      >
                        <span className="truncate max-w-[260px] sm:max-w-[320px]">{res.url}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    )}
                  </div>
                </div>

                {/* Actions Row */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={res.shareWithCustomers}
                      onChange={() => void handleToggleShare(res)}
                      className="w-4 h-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                    />
                    Shop Agent can share
                  </label>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {isPayment && (
                      <button
                        type="button"
                        onClick={() => setQrModalResource(res)}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <QrCode className="w-3.5 h-3.5 text-emerald-700" />
                        View QR
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onTestInAgentLab(
                          res.linkedItemName
                            ? `Send the ${res.linkedItemName} video and details from ${res.title}.`
                            : `Share ${res.title} with the customer.`,
                        )
                      }
                      className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#1D4ED8] hover:bg-blue-50 inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Test Pull
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(res.id, copyTarget)}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      {copiedId === res.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(res)}
                      aria-label={`Edit ${res.title}`}
                      className="min-h-[34px] min-w-[34px] rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 inline-flex items-center justify-center"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteResource(res.id)}
                      aria-label={`Delete ${res.title}`}
                      className="min-h-[34px] min-w-[34px] rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50 inline-flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Resource Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {editingResource ? 'Update Resource' : 'Add Business Resource'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Videos, payment QRs, POS machine details, and links pulled by AI agents
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500"
                aria-label="Close resource modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveSubmit(e)} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Resource Type
                </label>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as ResourceKind)}
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                >
                  {(Object.keys(RESOURCE_KIND_LABELS) as ResourceKind[]).map((k) => (
                    <option key={k} value={k}>
                      {RESOURCE_KIND_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    kind === 'payment_qr'
                      ? 'e.g., MTN MoMo Merchant QR & Counter POS'
                      : kind === 'product_video'
                        ? 'e.g., Tororo Cement Yard & Fresh Stock Video'
                        : 'e.g., Main Hardware Showroom Tour'
                  }
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  required
                />
              </div>

              {(kind === 'product_video' || kind === 'document_link') && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Attach to Store Product (Optional)
                  </label>
                  <select
                    value={linkedItemId}
                    onChange={(e) => setLinkedItemId(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  >
                    <option value="">General store resource (all products)</option>
                    {items.map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.name} ({it.sku})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  {kind === 'payment_qr'
                    ? 'Payment Checkout URL (Optional)'
                    : 'Video or Document URL'}
                </label>
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://youtube.com/... or https://drive.google.com/..."
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>

              {(kind === 'payment_qr' || kind === 'payment_link') && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Merchant Code / Paybill / Payment Machine Details
                  </label>
                  <input
                    type="text"
                    value={paymentCode}
                    onChange={(e) => setPaymentCode(e.target.value)}
                    placeholder="e.g., MTN MoMo Merchant 449201 · Kagua Hardware Ltd"
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>
              )}

              <OptimizedImageUpload
                label={
                  kind === 'payment_qr'
                    ? 'Upload QR Sticker or Payment Machine Photo (Optional)'
                    : 'Upload Thumbnail or Cover Photo (Optional)'
                }
                helperText="Compressed automatically for fast Telegram & WhatsApp delivery. If empty on Payment QR, a scannable QR is generated from your code or URL."
                value={imageUrl}
                onChange={setImageUrl}
                preset="logo"
              />

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Notes / Instructions for AI Agents
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what is shown in the back-store video or how customers should pay with this code."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-[#F7F8FA] p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shareWithCustomers}
                  onChange={(e) => setShareWithCustomers(e.target.checked)}
                  className="w-4 h-4 mt-0.5 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                />
                <span className="text-xs text-slate-700 leading-relaxed">
                  <strong className="font-semibold text-slate-900 block">
                    Allow Shop &amp; Sales AI agents to share with customers
                  </strong>
                  Uncheck this for internal staff SOPs or supplier sheets that only workers should access.
                </span>
              </label>

              {formError && (
                <p className="text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {formError}
                </p>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingResource ? 'Save Changes' : 'Save Resource'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment QR / Machine Viewer Modal */}
      {qrModalResource && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-sm p-5 space-y-4 shadow-xl text-center">
            <div className="flex items-center justify-between gap-2 text-left">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">
                  {kindCategoryLabel(qrModalResource.kind)}
                </p>
                <h3 className="font-display text-base font-bold text-slate-900 truncate">
                  {qrModalResource.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setQrModalResource(null)}
                className="min-w-[34px] min-h-[34px] rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500"
                aria-label="Close QR viewer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {qrModalResource.imageUrl ? (
              <FastImage
                src={qrModalResource.imageUrl}
                alt={qrModalResource.title}
                wrapperClassName="w-60 h-60 mx-auto rounded-2xl border border-slate-200 bg-white"
                className="w-full h-full object-contain p-2"
                priority
              />
            ) : qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`${qrModalResource.title} QR code`}
                className="w-56 h-56 mx-auto rounded-2xl border border-slate-200 p-2 bg-white"
              />
            ) : (
              <div className="w-56 h-56 mx-auto rounded-2xl border border-slate-200 bg-[#F4F6F9] flex items-center justify-center text-xs text-slate-500">
                Generating QR...
              </div>
            )}

            {qrModalResource.paymentDetails && (
              <p className="text-xs font-mono font-bold text-slate-900 bg-[#F4F6F9] border border-slate-200 rounded-xl px-3 py-2 break-all">
                {qrModalResource.paymentDetails}
              </p>
            )}

            <div className="flex items-center justify-center gap-2">
              {(qrModalResource.imageUrl || qrDataUrl) && (
                <a
                  href={qrModalResource.imageUrl || qrDataUrl || '#'}
                  download={`${qrModalResource.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_qr.png`}
                  className="min-h-[38px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download QR
                </a>
              )}
              {qrModalResource.url && (
                <a
                  href={qrModalResource.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-blue-800 inline-flex items-center gap-1.5"
                >
                  Open Link
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
