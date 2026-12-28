import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Filter,
  Headphones,
  Layers,
  MapPin,
  Search,
  ShoppingBag
} from 'lucide-react';
import { formatDZD } from '../../../data/wilayas';
import {
  AlgeriaRegionId,
  CallCenterAgentRow,
  formatCompactDZD,
  formatPct,
  PageAnalyticsRow,
  RegionAnalyticsRow,
  WilayaAdvice,
  WilayaAnalyticsRow
} from './analyticsEngine';

type ExplorerTab = 'wilayas' | 'pages' | 'agents';
type WilayaSortKey = 'profit' | 'retour' | 'orders' | 'delivery' | 'revenue';
type PageSortKey = 'profit' | 'retour' | 'orders' | 'revenue';

interface Props {
  wilayaRows: WilayaAnalyticsRow[];
  regionRows: RegionAnalyticsRow[];
  pageRows: PageAnalyticsRow[];
  callCenterRows: CallCenterAgentRow[];
  draftPageAdSpend: Record<string, number>;
  setDraftPageAdSpend: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  selectedPageFilterId: string;
  onSelectPageFilter: (pageId: string) => void;
}

export const WilayaProductExplorer: React.FC<Props> = ({
  wilayaRows,
  regionRows,
  pageRows,
  callCenterRows,
  draftPageAdSpend,
  setDraftPageAdSpend,
  selectedPageFilterId,
  onSelectPageFilter
}) => {
  const [activeTab, setActiveTab] = useState<ExplorerTab>('wilayas');
  const [wilayaSort, setWilayaSort] = useState<WilayaSortKey>('profit');
  const [pageSort, setPageSort] = useState<PageSortKey>('profit');
  const [selectedRegion, setSelectedRegion] = useState<AlgeriaRegionId | 'all'>('all');
  const [adviceFilter, setAdviceFilter] = useState<WilayaAdvice | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedExcluded, setCopiedExcluded] = useState(false);

  const excludeWilayas = useMemo(
    () => wilayaRows.filter(w => w.adAdvice === 'exclude'),
    [wilayaRows]
  );

  const filteredWilayas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...wilayaRows]
      .filter(w => {
        if (selectedRegion !== 'all' && w.regionId !== selectedRegion) return false;
        if (adviceFilter !== 'all' && w.adAdvice !== adviceFilter) return false;
        if (q && !w.name.toLowerCase().includes(q) && !w.code.includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (wilayaSort === 'profit') return b.netProfit - a.netProfit;
        if (wilayaSort === 'retour') {
          return b.stats.retourRate - a.stats.retourRate || b.stats.retourCount - a.stats.retourCount;
        }
        if (wilayaSort === 'delivery') {
          return (
            b.stats.deliveryRate - a.stats.deliveryRate ||
            b.stats.deliveredCount - a.stats.deliveredCount
          );
        }
        if (wilayaSort === 'revenue') return b.stats.productRevenue - a.stats.productRevenue;
        return b.stats.total - a.stats.total;
      });
  }, [wilayaRows, selectedRegion, adviceFilter, searchQuery, wilayaSort]);

  const sortedPages = useMemo(() => {
    return [...pageRows].sort((a, b) => {
      if (pageSort === 'profit') return b.netProfit - a.netProfit;
      if (pageSort === 'retour') {
        return b.stats.retourRate - a.stats.retourRate || b.stats.retourCount - a.stats.retourCount;
      }
      if (pageSort === 'revenue') return b.stats.productRevenue - a.stats.productRevenue;
      return b.stats.total - a.stats.total;
    });
  }, [pageRows, pageSort]);

  const handleCopyExcludedWilayas = async () => {
    if (excludeWilayas.length === 0) return;
    const text = excludeWilayas.map(w => `${w.code} - ${w.name}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedExcluded(true);
      setTimeout(() => setCopiedExcluded(false), 2500);
    } catch {
      // Clipboard may be blocked in non-HTTPS contexts
    }
  };

  return (
    <div
      id="overview-wilaya-explorer"
      className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-5"
    >
      {/* Top Tabs Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('wilayas')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'wilayas'
                ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>خريطة وتحليل الولايات ({wilayaRows.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('pages')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'pages'
                ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>ربحية المنتجات ({pageRows.length})</span>
          </button>

          {callCenterRows.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('agents')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'agents'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>فريق التأكيد ({callCenterRows.length})</span>
            </button>
          )}
        </div>

        {activeTab === 'wilayas' && excludeWilayas.length > 0 && (
          <button
            type="button"
            onClick={handleCopyExcludedWilayas}
            className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {copiedExcluded ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>تم نسخ {excludeWilayas.length} ولاية للاستبعاد</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>نسخ ولايات الاستبعاد للإعلانات ({excludeWilayas.length})</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* TAB 1: WILAYAS + 5 ALGERIA REGIONS */}
      {activeTab === 'wilayas' && (
        <div className="space-y-4">
          {/* 5 Interactive Regional Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {regionRows.map(region => {
              const isSelected = selectedRegion === region.id;
              const isHighRisk = region.confirmedTotal >= 2 && region.retourRate >= 25;
              return (
                <button
                  key={region.id}
                  type="button"
                  onClick={() =>
                    setSelectedRegion(prev => (prev === region.id ? 'all' : region.id))
                  }
                  className={`p-3 rounded-xl border text-right transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-500 shadow-xs'
                      : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200/80 dark:border-slate-700/60 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-black text-slate-900 dark:text-white truncate">
                      {region.label}
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 tabular-nums">
                      {region.ordersCount}
                    </span>
                  </div>

                  {/* Mini split bar: delivery vs retour */}
                  <div className="mt-2 h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-700 overflow-hidden flex">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-500"
                      style={{ width: `${Math.min(100, region.deliveryRate)}%` }}
                    />
                    <div
                      className="h-full bg-rose-500 transition-all duration-500"
                      style={{ width: `${Math.min(100 - region.deliveryRate, region.retourRate)}%` }}
                    />
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[10px] tabular-nums">
                    <span className={isHighRisk ? 'text-rose-600 dark:text-rose-400 font-bold' : 'text-slate-500 dark:text-slate-400'}>
                      توصيل {formatPct(region.deliveryRate)}
                    </span>
                    <span
                      className={`font-black ${
                        region.netProfit > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : region.netProfit < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-400'
                      }`}
                    >
                      {formatCompactDZD(region.netProfit)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Search + Risk Filter + Sort Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="ابحث برقم أو اسم الولاية..."
                  className="pr-8 pl-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs w-48 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 text-[11px]">
                {(
                  [
                    { id: 'all', label: 'الكل' },
                    { id: 'scale', label: 'رابحة للتوسع' },
                    { id: 'watch', label: 'مراقبة' },
                    { id: 'exclude', label: 'استبعاد' }
                  ] as const
                ).map(f => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setAdviceFilter(f.id)}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                      adviceFilter === f.id
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-500 font-semibold">ترتيب:</span>
              {(
                [
                  { id: 'profit', label: 'الربح' },
                  { id: 'retour', label: 'المرتجع' },
                  { id: 'orders', label: 'الطلبات' },
                  { id: 'delivery', label: 'التوصيل' },
                  { id: 'revenue', label: 'المبيعات' }
                ] as const
              ).map(s => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setWilayaSort(s.id)}
                  className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer transition-colors ${
                    wilayaSort === s.id
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Wilayas Visual Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="pb-3 pl-3 font-semibold">الولاية</th>
                  <th className="pb-3 px-3 font-semibold">حالة الطلبات</th>
                  <th className="pb-3 px-3 font-semibold">نسبة التوصيل</th>
                  <th className="pb-3 px-3 font-semibold">نسبة المرتجع</th>
                  <th className="pb-3 px-3 font-semibold">المبيعات المحصلة</th>
                  <th className="pb-3 px-3 font-semibold">التوصية</th>
                  <th className="pb-3 pr-3 font-semibold text-left">صافي الربح</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredWilayas.map(w => (
                  <tr
                    key={w.id}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                      w.adAdvice === 'exclude' ? 'bg-rose-50/30 dark:bg-rose-950/10' : ''
                    }`}
                  >
                    <td className="py-3.5 pl-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      <span className="inline-block ml-1.5 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px]">
                        {w.code}
                      </span>
                      {w.name}
                    </td>
                    <td className="py-3.5 px-3 tabular-nums whitespace-nowrap">
                      <span className="font-black text-slate-900 dark:text-white">
                        {w.stats.total}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1.5">
                        ({w.stats.confirmedTotal} مؤكد · {w.stats.deliveredCount} مسلّم ·{' '}
                        {w.stats.retourCount} مرتجع)
                      </span>
                    </td>
                    <td className="py-3.5 px-3 tabular-nums">
                      <div className="flex items-center gap-2 min-w-[112px]">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${Math.min(100, w.stats.deliveryRate)}%` }}
                          />
                        </div>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400 w-10 text-left shrink-0">
                          {formatPct(w.stats.deliveryRate)}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 tabular-nums">
                      <div className="flex items-center gap-2 min-w-[112px]">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              w.stats.retourRate >= 25
                                ? 'bg-rose-500'
                                : w.stats.retourRate >= 15
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.min(100, w.stats.retourRate)}%` }}
                          />
                        </div>
                        <span
                          className={`font-bold w-10 text-left shrink-0 ${
                            w.stats.retourRate >= 25
                              ? 'text-rose-600 dark:text-rose-400'
                              : w.stats.retourRate >= 15
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {formatPct(w.stats.retourRate)}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 font-bold tabular-nums whitespace-nowrap">
                      {formatDZD(w.stats.productRevenue)}
                      {w.retourLoss > 0 && (
                        <div className="text-[10px] font-semibold text-rose-500">
                          مرتجع -{formatDZD(w.retourLoss)}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      {w.adAdvice === 'exclude' && (
                        <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-black">
                          استبعاد من الإعلان
                        </span>
                      )}
                      {w.adAdvice === 'watch' && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                          مراقبة المرتجع
                        </span>
                      )}
                      {w.adAdvice === 'scale' && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                          رابحة · توسّع
                        </span>
                      )}
                      {w.adAdvice === 'neutral' && (
                        <span className="text-[10px] text-slate-400">مستقرة</span>
                      )}
                    </td>
                    <td
                      className={`py-3.5 pr-3 font-black text-left tabular-nums whitespace-nowrap ${
                        w.netProfit >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {formatDZD(w.netProfit)}
                    </td>
                  </tr>
                ))}

                {filteredWilayas.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      لا توجد ولايات مطابقة للفلاتر الحالية في هذه الفترة
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCTS / LANDING PAGES */}
      {activeTab === 'pages' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-500 dark:text-slate-400">
              يمكنك إدخال ميزانية إعلانات كل منتج مباشرة، أو النقر على أيقونة التصفية لعرض كامل اللوحة لمنتج محدد.
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-500 font-semibold">ترتيب:</span>
              {(
                [
                  { id: 'profit', label: 'الربح' },
                  { id: 'retour', label: 'المرتجع' },
                  { id: 'orders', label: 'الطلبات' },
                  { id: 'revenue', label: 'المبيعات' }
                ] as const
              ).map(s => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setPageSort(s.id)}
                  className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                    pageSort === s.id
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="pb-3 pl-3 font-semibold">صفحة الهبوط / المنتج</th>
                  <th className="pb-3 px-3 font-semibold">الطلبات</th>
                  <th className="pb-3 px-3 font-semibold">التأكيد / التوصيل</th>
                  <th className="pb-3 px-3 font-semibold">المرتجع</th>
                  <th className="pb-3 px-3 font-semibold">الإيراد والتكلفة</th>
                  <th className="pb-3 px-3 font-semibold">مصاريف الإعلان (دج)</th>
                  <th className="pb-3 pr-3 font-semibold text-left">الربح الصافي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sortedPages.map(row => {
                  const isFocused = selectedPageFilterId === row.id;
                  return (
                    <tr
                      key={row.id}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                        isFocused ? 'bg-emerald-50/40 dark:bg-emerald-950/20' : ''
                      }`}
                    >
                      <td className="py-3.5 pl-3">
                        <div className="flex items-center gap-2.5">
                          {row.image ? (
                            <img
                              src={row.image}
                              alt={row.title}
                              className="w-10 h-10 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                              <ShoppingBag className="w-4 h-4 text-slate-400" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-900 dark:text-white truncate max-w-[180px]">
                                {row.title}
                              </span>
                              {row.id !== '__unlinked__' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSelectPageFilter(isFocused ? 'all' : row.id)
                                  }
                                  title={
                                    isFocused
                                      ? 'إلغاء تصفية اللوحة'
                                      : 'تصفية كامل النظرة العامة لهذا المنتج'
                                  }
                                  className={`p-1 rounded-md transition-colors cursor-pointer ${
                                    isFocused
                                      ? 'bg-emerald-600 text-white'
                                      : 'text-slate-400 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  <Filter className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 tabular-nums flex items-center gap-2 mt-0.5">
                              <span>
                                {row.stats.deliveredCount} مسلّم · {row.stats.retourCount} مرتجع
                              </span>
                              {row.stock !== null && row.stock <= 5 && (
                                <span className="text-rose-500 font-bold">
                                  مخزون: {row.stock}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 font-black tabular-nums text-slate-900 dark:text-white">
                        {row.stats.total}
                      </td>
                      <td className="py-3.5 px-3 tabular-nums">
                        <div className="space-y-1 min-w-[116px]">
                          <div className="flex items-center justify-between gap-2 text-[10px]">
                            <span className="text-sky-600 dark:text-sky-400 font-bold">
                              تأكيد {formatPct(row.stats.confirmationRate)}
                            </span>
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                              توصيل {formatPct(row.stats.deliveryRate)}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full"
                              style={{ width: `${Math.min(100, row.stats.deliveryRate)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 tabular-nums">
                        <span
                          className={`px-2 py-0.5 rounded-md font-bold ${
                            row.stats.retourRate >= 25
                              ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                              : row.stats.retourRate >= 15
                                ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                                : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {formatPct(row.stats.retourRate)}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 tabular-nums whitespace-nowrap">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {formatDZD(row.stats.productRevenue)}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          تكلفة: {formatDZD(row.stats.cogs)}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        {row.id !== '__unlinked__' ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min="0"
                              value={draftPageAdSpend[row.id] ?? ''}
                              onChange={e => {
                                const val =
                                  e.target.value === ''
                                    ? 0
                                    : Math.max(0, Number(e.target.value) || 0);
                                setDraftPageAdSpend(prev => ({ ...prev, [row.id]: val }));
                              }}
                              placeholder="0"
                              className="w-24 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-bold"
                            />
                            {row.roas > 0 && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 tabular-nums">
                                {row.roas.toFixed(1)}x
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3.5 pr-3 text-left tabular-nums whitespace-nowrap">
                        <div
                          className={`font-black ${
                            row.netProfit >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatDZD(row.netProfit)}
                        </div>
                        {row.stats.productRevenue > 0 && (
                          <div className="text-[10px] text-slate-400">
                            هامش {formatPct(row.marginPct)}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {sortedPages.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      لا توجد صفحات هبوط أو طلبات في هذه الفترة
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: CALL CENTER AGENTS LEADERBOARD */}
      {activeTab === 'agents' && callCenterRows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="pb-3 pl-3 font-semibold">موظف التأكيد</th>
                <th className="pb-3 px-3 font-semibold">الطلبات المسندة</th>
                <th className="pb-3 px-3 font-semibold">مؤكد / مسلّم</th>
                <th className="pb-3 px-3 font-semibold">نسبة التأكيد</th>
                <th className="pb-3 px-3 font-semibold">نسبة التوصيل</th>
                <th className="pb-3 pr-3 font-semibold text-left">المبيعات المحصلة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {callCenterRows.map(agent => (
                <tr key={agent.agentKey} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3.5 pl-3 font-bold text-slate-900 dark:text-white">
                    {agent.agentName}
                  </td>
                  <td className="py-3.5 px-3 font-bold tabular-nums">{agent.assignedCount}</td>
                  <td className="py-3.5 px-3 tabular-nums text-slate-600 dark:text-slate-300">
                    {agent.confirmedCount} مؤكد · {agent.deliveredCount} مسلّم
                  </td>
                  <td className="py-3.5 px-3 tabular-nums">
                    <div className="flex items-center gap-2 min-w-[112px]">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-sky-500 rounded-full"
                          style={{ width: `${Math.min(100, agent.confirmationRate)}%` }}
                        />
                      </div>
                      <span className="font-bold text-sky-600 dark:text-sky-400 shrink-0">
                        {formatPct(agent.confirmationRate)}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-3 font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatPct(agent.deliveryRate)}
                  </td>
                  <td className="py-3.5 pr-3 font-black text-left tabular-nums text-slate-900 dark:text-white">
                    {formatDZD(agent.revenue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
