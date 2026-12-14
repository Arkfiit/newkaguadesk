import { useState } from 'react';
import {
  AlertTriangle,
  Minus,
  Package,
  Plus,
  Search,
} from 'lucide-react';
import { formatMoney } from '../lib/currency.ts';
import type { CurrencyCode, Item } from '../types/kagua.ts';

interface StockTabProps {
  defaultCurrency: CurrencyCode;
  items: Item[];
  onAdjustStock: (item: Item, delta: number) => Promise<void>;
  onAddItem: () => void;
  onEditItem: (item: Item) => void;
}

export function StockTab({
  defaultCurrency,
  items,
  onAdjustStock,
  onAddItem,
  onEditItem,
}: StockTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyLowStock, setOnlyLowStock] = useState(false);

  const filtered = items.filter((item) => {
    if (onlyLowStock && item.stockQty > item.reorderLevel) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  const totalUnits = items.reduce((sum, i) => sum + i.stockQty, 0);
  const totalCostValue = items.reduce((sum, i) => sum + i.stockQty * i.costPrice, 0);
  const lowCount = items.filter((i) => i.stockQty <= i.reorderLevel).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Items & Stock
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Catalog inventory, cost & selling prices, and low-stock reorder flags
          </p>
        </div>

        <button
          type="button"
          onClick={onAddItem}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold px-4 py-2.5 hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Item
        </button>
      </div>

      {/* Depot Highlight Card */}
      <div className="surface-card rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
        <div className="md:col-span-4 min-h-[160px] bg-slate-100">
          <img
            src="/src/assets/images/item_cement_bags_1796976176177.jpg"
            alt="Warehouse catalog inventory"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover max-h-52 md:max-h-none"
          />
        </div>
        <div className="md:col-span-8 p-5 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Warehouse Valuation Summary</p>
            <p className="font-display tabular-nums text-2xl font-bold text-slate-900 mt-1">
              {formatMoney(totalCostValue, defaultCurrency)}
            </p>
            <p className="text-sm text-slate-600 mt-1">
              Tracking <span className="font-mono tabular-nums font-semibold">{items.length}</span> active SKUs and{' '}
              <span className="font-mono tabular-nums font-semibold">{totalUnits}</span> units on floor.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 text-xs">
            <span className="font-medium text-amber-700 inline-flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span className="tabular-nums">{lowCount}</span> items need restock
            </span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span className="text-slate-500">
              Single-location MVP (Batches & multi-depot transfers scheduled for v2)
            </span>
          </div>
        </div>
      </div>

      {/* Filter & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-xl self-start">
          <button
            type="button"
            onClick={() => setOnlyLowStock(false)}
            className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              !onlyLowStock ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Items ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setOnlyLowStock(true)}
            className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              onlyLowStock ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Low Stock ({lowCount})
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search SKU, cement, mabati..."
            className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
          />
        </div>
      </div>

      {/* Items List / Desktop Table */}
      <div className="surface-card rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <Package className="w-7 h-7 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-800">No items match this view</p>
          </div>
        ) : (
          <>
            {/* Desktop Inventory Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F4F6F9] text-xs font-semibold text-slate-500">
                    <th className="py-3 px-5">SKU</th>
                    <th className="py-3 px-4">Item</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4 text-right">Cost</th>
                    <th className="py-3 px-4 text-right">Selling Price</th>
                    <th className="py-3 px-4 text-right">Stock Qty</th>
                    <th className="py-3 px-4 text-right">Reorder At</th>
                    <th className="py-3 px-5 text-right">Adjust</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((item) => {
                    const isLow = item.stockQty <= item.reorderLevel;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-5 font-mono text-xs text-slate-500 whitespace-nowrap">
                          {item.sku}
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => onEditItem(item)}
                            className="font-semibold text-slate-900 hover:text-[#1D4ED8] text-left"
                          >
                            {item.name}
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600">{item.category}</td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {formatMoney(item.costPrice, item.currency)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                          {formatMoney(item.sellingPrice, item.currency)}
                        </td>
                        <td
                          className={`py-3.5 px-4 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                            isLow ? 'text-amber-700' : 'text-slate-900'
                          }`}
                        >
                          {isLow && <AlertTriangle className="w-3.5 h-3.5 inline mr-1 -mt-0.5" />}
                          {item.stockQty} {item.unit}s
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-500">
                          {item.reorderLevel}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden">
                            <button
                              type="button"
                              onClick={() => void onAdjustStock(item, -1)}
                              disabled={item.stockQty <= 0}
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                              aria-label={`Decrease stock for ${item.name}`}
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-px h-5 bg-slate-200" />
                            <button
                              type="button"
                              onClick={() => void onAdjustStock(item, 1)}
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-700 hover:bg-slate-100"
                              aria-label={`Increase stock for ${item.name}`}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Rows */}
            <div className="md:hidden divide-y divide-slate-100">
              {filtered.map((item) => {
                const isLow = item.stockQty <= item.reorderLevel;
                return (
                  <div
                    key={item.id}
                    className="p-4 sm:px-5 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <button
                      type="button"
                      onClick={() => onEditItem(item)}
                      className="text-left min-w-0 flex-1"
                    >
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono">{item.sku}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.category}</span>
                        {isLow && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-700 font-semibold inline-flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" />
                              Low Stock
                            </span>
                          </>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-slate-900 mt-1 truncate">
                        {item.name}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                        Sell {formatMoney(item.sellingPrice, item.currency)} · Cost{' '}
                        {formatMoney(item.costPrice, item.currency)} / {item.unit}
                      </p>
                    </button>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="text-left sm:text-right mr-1">
                        <p
                          className={`font-mono tabular-nums text-base font-bold ${
                            isLow ? 'text-amber-700' : 'text-slate-900'
                          }`}
                        >
                          {item.stockQty}{' '}
                          <span className="text-xs font-normal text-slate-500">{item.unit}s</span>
                        </p>
                        <p className="text-[11px] text-slate-400 tabular-nums">
                          Min {item.reorderLevel}
                        </p>
                      </div>

                      <div className="inline-flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden">
                        <button
                          type="button"
                          onClick={() => void onAdjustStock(item, -1)}
                          disabled={item.stockQty <= 0}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors"
                          aria-label={`Decrease stock for ${item.name}`}
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-px h-6 bg-slate-200" />
                        <button
                          type="button"
                          onClick={() => void onAdjustStock(item, 1)}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors"
                          aria-label={`Increase stock for ${item.name}`}
                        >
                          <Plus className="w-4 h-4" />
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
