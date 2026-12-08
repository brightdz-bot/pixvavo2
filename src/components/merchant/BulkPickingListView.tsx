import React, { useMemo } from 'react';
import { Order, Store } from '../../types';
import { formatDZD } from '../../data/wilayas';
import { extractOrderBundleQty, extractOrderVariantText, parseVariantSelections } from '../../utils/variantStock';
import { PackageCheck } from 'lucide-react';

interface Props {
  store: Store;
  orders: Order[];
}

interface AggregatedPickRow {
  key: string;
  productTitle: string;
  variantSummary: string;
  totalPieces: number;
  orderNumbers: string[];
}

export const BulkPickingListView: React.FC<Props> = ({ store, orders }) => {
  const { pickSummary, totalPieces, totalCod, homeCount, stopCount } = useMemo(() => {
    const map = new Map<string, AggregatedPickRow>();
    let pieces = 0;
    let cod = 0;
    let home = 0;
    let stop = 0;

    for (const ord of orders) {
      cod += Number(ord.total || 0);
      if (ord.deliveryType === 'stop') stop += 1;
      else home += 1;

      const qty = extractOrderBundleQty(ord);
      pieces += qty;

      const productTitle =
        ord.items?.[0]?.title?.trim() ||
        ord.bundleLabel?.replace(/\[[^\]]+\]/g, '').replace(/\(الكمية:\s*\d+\)/g, '').trim() ||
        'منتج';

      const rawVar = extractOrderVariantText(ord);
      const parsedVars = parseVariantSelections(rawVar);
      const variantEntries = Object.entries(parsedVars);
      const variantSummary =
        variantEntries.length > 0
          ? variantEntries.map(([k, v]) => `${k}: ${v}`).join(' • ')
          : 'قياسي (بدون متغير)';

      const key = `${productTitle.toLowerCase()}__${variantSummary.toLowerCase()}`;
      const existing = map.get(key);
      if (existing) {
        existing.totalPieces += qty;
        existing.orderNumbers.push(ord.orderNumber);
      } else {
        map.set(key, {
          key,
          productTitle,
          variantSummary,
          totalPieces: qty,
          orderNumbers: [ord.orderNumber]
        });
      }
    }

    const sorted = Array.from(map.values()).sort((a, b) => b.totalPieces - a.totalPieces);
    return {
      pickSummary: sorted,
      totalPieces: pieces,
      totalCod: cod,
      homeCount: home,
      stopCount: stop
    };
  }, [orders]);

  return (
    <div className="space-y-5 text-xs text-slate-900 bg-white">
      {/* Picking Sheet Header */}
      <div className="border-2 border-slate-900 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <PackageCheck className="w-5 h-5 text-slate-900" />
            <h1 className="text-base font-black">
              ورقة تحضير وتغليف الطرود (Picking &amp; Packing List)
            </h1>
          </div>
          <p className="text-[11px] text-slate-600 mt-0.5">
            {store.name} · تاريخ التجهيز: {new Date().toLocaleString('ar-DZ')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 tabular-nums">
          <div className="px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-center">
            <div className="text-[10px] text-slate-500 font-bold">عدد الطرود</div>
            <div className="text-sm font-black">{orders.length}</div>
          </div>
          <div className="px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-center">
            <div className="text-[10px] text-slate-500 font-bold">إجمالي القطع</div>
            <div className="text-sm font-black">{totalPieces}</div>
          </div>
          <div className="px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-center">
            <div className="text-[10px] text-slate-500 font-bold">منزل / مكتب</div>
            <div className="text-sm font-black">
              {homeCount} / {stopCount}
            </div>
          </div>
          <div className="px-3 py-1.5 rounded-lg border-2 border-slate-900 bg-slate-900 text-white text-center">
            <div className="text-[10px] opacity-80 font-bold">إجمالي COD</div>
            <div className="text-sm font-black">{formatDZD(totalCod)}</div>
          </div>
        </div>
      </div>

      {/* Section 1: Aggregated SKU / Variant Pick Summary */}
      <div className="space-y-2">
        <h2 className="text-sm font-black text-slate-900 border-b border-slate-300 pb-1.5">
          1. ملخص الكميات المطلوب إخراجها من المخزن (حسب المنتج والمقاس/اللون)
        </h2>
        <div className="overflow-x-auto border border-slate-300 rounded-xl">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-[11px] font-black text-slate-700">
                <th className="py-2 px-3 w-10 text-center">تم</th>
                <th className="py-2 px-3">المنتج</th>
                <th className="py-2 px-3">المقاس / اللون / المواصفات</th>
                <th className="py-2 px-3 text-center">الكمية المطلوبة</th>
                <th className="py-2 px-3">أرقام الطلبات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {pickSummary.map(row => (
                <tr key={row.key}>
                  <td className="py-2.5 px-3 text-center">
                    <span className="inline-block w-4 h-4 border-2 border-slate-800 rounded-xs align-middle" />
                  </td>
                  <td className="py-2.5 px-3 font-bold text-slate-900">{row.productTitle}</td>
                  <td className="py-2.5 px-3 font-semibold text-slate-700">{row.variantSummary}</td>
                  <td className="py-2.5 px-3 text-center">
                    <span className="inline-block px-2.5 py-0.5 rounded border border-slate-900 font-black text-sm tabular-nums">
                      {row.totalPieces}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[10px] text-slate-600">
                    {row.orderNumbers.map(n => `#${n}`).join('، ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 2: Per-Order Packing Checklist */}
      <div className="space-y-2">
        <h2 className="text-sm font-black text-slate-900 border-b border-slate-300 pb-1.5">
          2. قائمة تجهيز وتغليف كل طرد ({orders.length} طلب)
        </h2>
        <div className="overflow-x-auto border border-slate-300 rounded-xl">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-[11px] font-black text-slate-700">
                <th className="py-2 px-2.5 w-9 text-center">غُلّف</th>
                <th className="py-2 px-2.5">الطلب</th>
                <th className="py-2 px-2.5">الزبون والهاتف</th>
                <th className="py-2 px-2.5">الوجهة والتوصيل</th>
                <th className="py-2 px-2.5">محتوى الطرد</th>
                <th className="py-2 px-2.5 text-left">COD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {orders.map(ord => (
                <tr key={ord.id} className="break-inside-avoid">
                  <td className="py-2 px-2.5 text-center">
                    <span className="inline-block w-4 h-4 border-2 border-slate-800 rounded-xs align-middle" />
                  </td>
                  <td className="py-2 px-2.5 font-mono font-black whitespace-nowrap">
                    <div>#{ord.orderNumber}</div>
                    {ord.trackingCode && (
                      <div className="text-[10px] font-normal text-slate-500">{ord.trackingCode}</div>
                    )}
                  </td>
                  <td className="py-2 px-2.5">
                    <div className="font-bold">{ord.customerName}</div>
                    <div className="font-mono text-[11px] text-slate-600" dir="ltr">
                      {ord.customerPhone}
                    </div>
                  </td>
                  <td className="py-2 px-2.5">
                    <div className="font-bold">
                      ({ord.wilayaId}) {ord.wilayaName}
                      {ord.commune ? ` - ${ord.commune}` : ''}
                    </div>
                    <div className="text-[10px] font-bold text-slate-600">
                      {ord.deliveryType === 'stop' ? 'مكتب الشحن (Stop Desk)' : 'توصيل للمنزل'}
                    </div>
                  </td>
                  <td className="py-2 px-2.5 font-semibold text-slate-800">
                    {ord.bundleLabel || ord.items.map(it => it.title).join(' + ')}
                  </td>
                  <td className="py-2 px-2.5 font-black text-left whitespace-nowrap tabular-nums">
                    {formatDZD(ord.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sign-off Footer */}
      <div className="grid grid-cols-3 gap-4 pt-3 text-[11px] text-slate-600 border-t border-dashed border-slate-300">
        <div>مسؤول التجهيز: ..........................</div>
        <div>مسؤول المراجعة: ..........................</div>
        <div>سائق شركة الشحن: ..........................</div>
      </div>
    </div>
  );
};
