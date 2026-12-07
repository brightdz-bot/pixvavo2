import React, { useState } from 'react';
import {
  LandingPageBandKey,
  LandingPageDeliveryMode,
  LandingPageHeroBlockKey,
  LandingPageLayoutStyle,
  LandingPageOrderFieldKey,
  LandingPageOrderFormConfig,
  LandingPageSectionKey,
  LandingPageSectionVisibility,
  LandingPageTextAlign,
  LandingPageTextAlignKey,
  LandingPageTextAlignments
} from '../../types';
import {
  LANDING_PAGE_SECTIONS,
  SECTION_GROUP_LABELS,
  ORDER_FORM_FIELDS,
  DEFAULT_ORDER_FIELD_ORDER,
  DELIVERY_MODE_OPTIONS,
  HERO_BLOCKS,
  DEFAULT_HERO_BLOCK_ORDER,
  PAGE_BANDS,
  TEXT_ALIGNMENT_TARGETS,
  countVisibleSections,
  countVisibleOrderFields,
  buildAllVisibleSectionVisibility,
  buildMinimalSectionVisibility,
  getDefaultPageBandOrder,
  resolveTextAlign
} from '../../data/landingTemplates';
import {
  Eye,
  EyeOff,
  Sliders,
  AlertTriangle,
  ClipboardList,
  MoveVertical,
  ArrowUp,
  ArrowDown,
  AlignRight,
  AlignCenter,
  AlignLeft,
  RotateCcw,
  Truck,
  Home,
  Building2
} from 'lucide-react';

interface Props {
  layoutStyle: LandingPageLayoutStyle;
  visibility?: LandingPageSectionVisibility;
  orderFormConfig?: LandingPageOrderFormConfig;
  heroElementOrder?: LandingPageHeroBlockKey[];
  pageSectionOrder?: LandingPageBandKey[];
  textAlignments?: LandingPageTextAlignments;
  onChangeVisibility: (next: LandingPageSectionVisibility) => void;
  onChangeOrderFormConfig: (next: LandingPageOrderFormConfig) => void;
  onChangeHeroElementOrder: (next: LandingPageHeroBlockKey[]) => void;
  onChangePageSectionOrder: (next: LandingPageBandKey[]) => void;
  onChangeTextAlignments: (next: LandingPageTextAlignments) => void;
}

type PanelTab = 'sections' | 'formFields' | 'positioning';

const GROUPS: Array<'hero' | 'conversion' | 'trust'> = ['hero', 'conversion', 'trust'];

function moveItem<T>(list: T[], index: number, delta: -1 | 1): T[] {
  const nextIndex = index + delta;
  if (nextIndex < 0 || nextIndex >= list.length) return list;
  const copy = [...list];
  const [item] = copy.splice(index, 1);
  copy.splice(nextIndex, 0, item);
  return copy;
}

export const LandingSectionVisibilityPanel: React.FC<Props> = ({
  layoutStyle,
  visibility,
  orderFormConfig,
  heroElementOrder,
  pageSectionOrder,
  textAlignments,
  onChangeVisibility,
  onChangeOrderFormConfig,
  onChangeHeroElementOrder,
  onChangePageSectionOrder,
  onChangeTextAlignments
}) => {
  const [activeTab, setActiveTab] = useState<PanelTab>('sections');

  // ── Visibility helpers ────────────────────────────────────────────
  const visibleCount = countVisibleSections(visibility);
  const totalCount = LANDING_PAGE_SECTIONS.length;
  const isOrderFormHidden = visibility?.orderForm === false;

  const isVisible = (key: LandingPageSectionKey): boolean =>
    !visibility || visibility[key] !== false;

  const toggleSection = (key: LandingPageSectionKey) => {
    const current = isVisible(key);
    onChangeVisibility({
      ...(visibility || {}),
      [key]: !current
    });
  };

  // ── Order Form Fields & Delivery Mode helpers ─────────────────────
  const resolvedFields: Record<LandingPageOrderFieldKey, boolean> = {
    fullName: orderFormConfig?.fields?.fullName !== false,
    phone: orderFormConfig?.fields?.phone !== false,
    wilaya: orderFormConfig?.fields?.wilaya !== false,
    commune: orderFormConfig?.fields?.commune !== false,
    deliveryType: orderFormConfig?.fields?.deliveryType !== false
  };

  const resolvedFieldOrder: LandingPageOrderFieldKey[] = (() => {
    const raw = Array.isArray(orderFormConfig?.fieldOrder) ? orderFormConfig.fieldOrder : [];
    const out: LandingPageOrderFieldKey[] = [];
    for (const k of raw) {
      if (DEFAULT_ORDER_FIELD_ORDER.includes(k) && !out.includes(k)) out.push(k);
    }
    for (const k of DEFAULT_ORDER_FIELD_ORDER) {
      if (!out.includes(k)) out.push(k);
    }
    return out;
  })();

  const deliveryMode: LandingPageDeliveryMode =
    orderFormConfig?.deliveryMode === 'home_only' || orderFormConfig?.deliveryMode === 'stop_only'
      ? orderFormConfig.deliveryMode
      : 'both';

  const visibleFieldsCount = countVisibleOrderFields(orderFormConfig);

  const toggleOrderField = (key: LandingPageOrderFieldKey) => {
    onChangeOrderFormConfig({
      ...orderFormConfig,
      fields: {
        ...resolvedFields,
        [key]: !resolvedFields[key]
      },
      fieldOrder: resolvedFieldOrder,
      deliveryMode
    });
  };

  const setDeliveryMode = (mode: LandingPageDeliveryMode) => {
    onChangeOrderFormConfig({
      ...orderFormConfig,
      fields: resolvedFields,
      fieldOrder: resolvedFieldOrder,
      deliveryMode: mode
    });
  };

  const moveOrderField = (index: number, delta: -1 | 1) => {
    onChangeOrderFormConfig({
      ...orderFormConfig,
      fields: resolvedFields,
      fieldOrder: moveItem(resolvedFieldOrder, index, delta),
      deliveryMode
    });
  };

  const resetOrderFormConfig = () => {
    onChangeOrderFormConfig({
      fields: {
        fullName: true,
        phone: true,
        wilaya: true,
        commune: true,
        deliveryType: true
      },
      fieldOrder: [...DEFAULT_ORDER_FIELD_ORDER],
      deliveryMode: 'both'
    });
  };

  // ── Hero Blocks, Page Bands & Text Alignment helpers ──────────────
  const resolvedHeroOrder: LandingPageHeroBlockKey[] = (() => {
    const raw = Array.isArray(heroElementOrder) ? heroElementOrder : [];
    const out: LandingPageHeroBlockKey[] = [];
    for (const k of raw) {
      if (DEFAULT_HERO_BLOCK_ORDER.includes(k) && !out.includes(k)) out.push(k);
    }
    for (const k of DEFAULT_HERO_BLOCK_ORDER) {
      if (!out.includes(k)) out.push(k);
    }
    return out;
  })();

  const defaultBands = getDefaultPageBandOrder(layoutStyle);
  const resolvedBandOrder: LandingPageBandKey[] = (() => {
    const raw = Array.isArray(pageSectionOrder) ? pageSectionOrder : [];
    const out: LandingPageBandKey[] = [];
    for (const k of raw) {
      if (defaultBands.includes(k) && !out.includes(k)) out.push(k);
    }
    for (const k of defaultBands) {
      if (!out.includes(k)) out.push(k);
    }
    return out;
  })();

  const setSingleAlignment = (key: LandingPageTextAlignKey, align: LandingPageTextAlign) => {
    onChangeTextAlignments({
      ...(textAlignments || {}),
      [key]: align
    });
  };

  const setAllAlignments = (align: LandingPageTextAlign) => {
    const next: LandingPageTextAlignments = {};
    for (const t of TEXT_ALIGNMENT_TARGETS) {
      next[t.key] = align;
    }
    onChangeTextAlignments(next);
  };

  const resetAllPositions = () => {
    onChangeHeroElementOrder([...DEFAULT_HERO_BLOCK_ORDER]);
    onChangePageSectionOrder([...defaultBands]);
    onChangeTextAlignments({});
  };

  return (
    <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
      {/* Header + 3-Tab Segmented Switcher */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2 text-slate-900 dark:text-white">
              <Sliders className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>تخصيص مربعات الصفحة، حقول الاستمارة ومكان الكتابات</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              تحكم كامل في الإظهار والإخفاء، نوع التوصيل، وترتيب ومحاذاة أي كتابة — ينعكس فوراً في المعاينة وصفحة الزبون.
            </p>
          </div>
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
            {visibleCount}/{totalCount} مربع · {visibleFieldsCount}/5 حقول
          </div>
        </div>

        <div
          role="tablist"
          aria-label="أقسام تخصيص صفحة الهبوط"
          className="grid grid-cols-1 sm:grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/70"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'sections'}
            onClick={() => setActiveTab('sections')}
            className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'sections'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <span>مربعات الصفحة ({visibleCount})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'formFields'}
            onClick={() => setActiveTab('formFields')}
            className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'formFields'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5 shrink-0" />
            <span>حقول الاستمارة والتوصيل</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'positioning'}
            onClick={() => setActiveTab('positioning')}
            className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'positioning'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <MoveVertical className="w-3.5 h-3.5 shrink-0" />
            <span>مكان وترتيب الكتابات</span>
          </button>
        </div>
      </div>

      {/* ── TAB 1: PAGE BLOCK VISIBILITY ─────────────────────────────────────── */}
      {activeTab === 'sections' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
              اضغط على أي مربع لإبقائه ظاهراً أو إخفائه من صفحة الهبوط
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChangeVisibility(buildAllVisibleSectionVisibility())}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-emerald-500 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors whitespace-nowrap"
              >
                إظهار الكل
              </button>
              <button
                type="button"
                onClick={() => onChangeVisibility(buildMinimalSectionVisibility())}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-emerald-500 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors whitespace-nowrap"
              >
                الأساسي فقط
              </button>
            </div>
          </div>

          {isOrderFormHidden && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                لقد أخفيت «استمارة الطلب المباشر» — ستظهر الصفحة للزبون كصفحة عرض تعريفي فقط بدون استقبال طلبات حتى تعيد تفعيلها.
              </span>
            </div>
          )}

          <div className="space-y-4">
            {GROUPS.map(groupKey => {
              const groupItems = LANDING_PAGE_SECTIONS.filter(s => s.group === groupKey);
              return (
                <div key={groupKey} className="space-y-2">
                  <div className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400">
                    {SECTION_GROUP_LABELS[groupKey]}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {groupItems.map(sec => {
                      const active = isVisible(sec.key);
                      return (
                        <button
                          key={sec.key}
                          type="button"
                          role="switch"
                          aria-checked={active}
                          onClick={() => toggleSection(sec.key)}
                          className={`p-3 rounded-xl border text-right flex items-center justify-between gap-3 transition-all cursor-pointer ${
                            active
                              ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/70'
                              : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/70 opacity-75 hover:opacity-100'
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {sec.label}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug line-clamp-1">
                              {sec.description}
                            </div>
                          </div>

                          <span
                            className={`text-[11px] font-bold flex items-center gap-1 shrink-0 whitespace-nowrap ${
                              active
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {active ? (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                <span>ظاهر</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                <span>مخفي</span>
                              </>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── TAB 2: ORDER FORM FIELDS & DELIVERY OPTIONS ──────────────────────── */}
      {activeTab === 'formFields' && (
        <div className="space-y-5">
          {/* Delivery Destination Mode */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-emerald-600" />
                <span>خيارات مكان التوصيل المتاحة للزبون</span>
              </div>
              <button
                type="button"
                onClick={resetOrderFormConfig}
                className="text-[11px] font-bold text-slate-500 hover:text-emerald-600 flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                <span>إعادة الافتراضي</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {DELIVERY_MODE_OPTIONS.map(opt => {
                const isPicked = deliveryMode === opt.id;
                const Icon = opt.id === 'home_only' ? Home : opt.id === 'stop_only' ? Building2 : Truck;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDeliveryMode(opt.id)}
                    className={`p-3 rounded-xl border text-right space-y-1 transition-all cursor-pointer ${
                      isPicked
                        ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-500 text-slate-900 dark:text-white'
                        : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold flex items-center gap-1.5">
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${isPicked ? 'text-emerald-600' : 'text-slate-400'}`} />
                        <span>{opt.label}</span>
                      </span>
                      {isPicked && (
                        <span className="text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          مُفعّل
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      {opt.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Individual Field Show/Hide + Reorder */}
          <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                  إظهار وإخفاء وترتيب حقول الاستمارة
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  أخفِ أي حقل لا تحتاجه، واستخدم الأسهم لتغيير ترتيب ظهور الحقول داخل الاستمارة.
                </p>
              </div>
            </div>

            {!resolvedFields.phone && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  تنبيه: قمت بإخفاء حقل «رقم الهاتف» — سيتم تسجيل الطلبات بدون رقم اتصال للزبون.
                </span>
              </div>
            )}

            {!resolvedFields.wilaya && resolvedFields.commune && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium">
                ملاحظة: عند إخفاء «الولاية» مع إبقاء «البلدية»، ستظهر خانة البلدية كحقل كتابة حر ليتمكن الزبون من إدخال منطقته مباشرة.
              </div>
            )}

            <div className="space-y-2">
              {resolvedFieldOrder.map((fieldKey, idx) => {
                const def = ORDER_FORM_FIELDS.find(f => f.key === fieldKey);
                if (!def) return null;
                const active = resolvedFields[fieldKey];
                return (
                  <div
                    key={fieldKey}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                      active
                        ? 'bg-emerald-50/35 dark:bg-emerald-950/15 border-emerald-200 dark:border-emerald-800/70'
                        : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/70 opacity-75'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex flex-col gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveOrderField(idx, -1)}
                          aria-label={`رفع حقل ${def.label}`}
                          className="p-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-emerald-500 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === resolvedFieldOrder.length - 1}
                          onClick={() => moveOrderField(idx, 1)}
                          aria-label={`إنزال حقل ${def.label}`}
                          className="p-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-emerald-500 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {idx + 1}. {def.label}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {fieldKey === 'deliveryType' && active
                            ? `الحالي: ${DELIVERY_MODE_OPTIONS.find(o => o.id === deliveryMode)?.label}`
                            : def.description}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={active}
                      onClick={() => toggleOrderField(fieldKey)}
                      className={`px-3 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-500'
                          : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-500'
                      }`}
                    >
                      {active ? (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>ظاهر</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>مخفي</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 3: TEXT ALIGNMENT & BLOCK POSITIONING ────────────────────────── */}
      {activeTab === 'positioning' && (
        <div className="space-y-5">
          {/* Quick Reset & Bulk Alignment */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 ml-1">
                محاذاة كل الكتابات دفعة واحدة:
              </span>
              {(
                [
                  { id: 'right', label: 'يمين', icon: AlignRight },
                  { id: 'center', label: 'وسط', icon: AlignCenter },
                  { id: 'left', label: 'يسار', icon: AlignLeft }
                ] as const
              ).map(opt => {
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAllAlignments(opt.id)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-emerald-500 text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={resetAllPositions}
              className="text-[11px] font-bold text-slate-500 hover:text-emerald-600 flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span>إعادة الترتيب والمحاذاة للستايل</span>
            </button>
          </div>

          {/* 1. Per-Text Alignment Controls */}
          <div className="space-y-2">
            <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
              تغيير مكان ومحاذاة أي كتابة (يمين / وسط / يسار)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {TEXT_ALIGNMENT_TARGETS.map(target => {
                const fallback: LandingPageTextAlign =
                  layoutStyle === 'visual_story' &&
                  (target.key === 'heroTitle' ||
                    target.key === 'heroDescription' ||
                    target.key === 'heroMeta')
                    ? 'center'
                    : target.defaultAlign;
                const current = resolveTextAlign(textAlignments, target.key, fallback);
                return (
                  <div
                    key={target.key}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                      {target.label}
                    </span>
                    <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-900 shrink-0">
                      {(
                        [
                          { id: 'right', title: 'يمين', icon: AlignRight },
                          { id: 'center', title: 'وسط', icon: AlignCenter },
                          { id: 'left', title: 'يسار', icon: AlignLeft }
                        ] as const
                      ).map(btn => {
                        const Icon = btn.icon;
                        const active = current === btn.id;
                        return (
                          <button
                            key={btn.id}
                            type="button"
                            title={btn.title}
                            aria-label={`${target.label}: ${btn.title}`}
                            onClick={() => setSingleAlignment(target.key, btn.id)}
                            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                              active
                                ? 'bg-emerald-600 text-white shadow-sm'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2. Hero Text & Offer Blocks Vertical Order */}
          <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                تغيير مكان كتابات وعناصر المنتج (أعلى / أسفل)
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                انقل العنوان أو الوصف أو النجوم أو الباقات لأعلى أو لأسفل حسب الترتيب الذي يبيع منتجك بشكل أفضل.
              </p>
            </div>

            <div className="space-y-1.5">
              {resolvedHeroOrder.map((blockKey, idx) => {
                const def = HERO_BLOCKS.find(b => b.key === blockKey);
                if (!def) return null;
                return (
                  <div
                    key={blockKey}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/60 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {idx + 1}. {def.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {def.description}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onChangeHeroElementOrder(moveItem(resolvedHeroOrder, idx, -1))}
                        aria-label={`نقل ${def.label} للأعلى`}
                        className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-emerald-500 text-slate-700 dark:text-slate-200 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed flex items-center gap-1 text-[11px] font-bold"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                        <span>أعلى</span>
                      </button>
                      <button
                        type="button"
                        disabled={idx === resolvedHeroOrder.length - 1}
                        onClick={() => onChangeHeroElementOrder(moveItem(resolvedHeroOrder, idx, 1))}
                        aria-label={`نقل ${def.label} للأسفل`}
                        className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-emerald-500 text-slate-700 dark:text-slate-200 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed flex items-center gap-1 text-[11px] font-bold"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                        <span>أسفل</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3. Major Page Bands Order */}
          <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                ترتيب أقسام الصفحة الكبرى
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                اختر أي قسم يظهر أولاً (مثلاً وضع الصور التعريفية أو آراء الزبائن قبل أو بعد استمارة الطلب).
              </p>
            </div>

            <div className="space-y-1.5">
              {resolvedBandOrder.map((bandKey, idx) => {
                const def = PAGE_BANDS.find(b => b.key === bandKey);
                if (!def) return null;
                return (
                  <div
                    key={bandKey}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/60 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {idx + 1}. {def.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {def.description}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onChangePageSectionOrder(moveItem(resolvedBandOrder, idx, -1))}
                        aria-label={`نقل ${def.label} للأعلى`}
                        className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-emerald-500 text-slate-700 dark:text-slate-200 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed flex items-center gap-1 text-[11px] font-bold"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                        <span>أعلى</span>
                      </button>
                      <button
                        type="button"
                        disabled={idx === resolvedBandOrder.length - 1}
                        onClick={() => onChangePageSectionOrder(moveItem(resolvedBandOrder, idx, 1))}
                        aria-label={`نقل ${def.label} للأسفل`}
                        className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-emerald-500 text-slate-700 dark:text-slate-200 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed flex items-center gap-1 text-[11px] font-bold"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                        <span>أسفل</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
