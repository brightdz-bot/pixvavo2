import React, { useState, useEffect } from 'react';
import { LandingPageLayoutStyle } from '../../types';
import {
  LANDING_PAGE_TEMPLATES,
  LandingPageTemplateDefinition
} from '../../data/landingTemplates';
import { X, Check, ArrowLeft, LayoutTemplate, Palette } from 'lucide-react';

interface Props {
  isOpen: boolean;
  mode: 'create' | 'switch';
  currentStyle?: LandingPageLayoutStyle;
  onClose: () => void;
  onConfirm: (style: LandingPageLayoutStyle, applyDefaultPalette: boolean) => void;
}

const TemplateWireframePreview: React.FC<{ tpl: LandingPageTemplateDefinition }> = ({ tpl }) => {
  const t = tpl.defaultTheme;
  const mutedBar = t.isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.16)';
  const subtleBar = t.isDark ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.08)';

  return (
    <div
      className="w-full h-40 rounded-xl overflow-hidden border flex flex-col select-none"
      style={{
        backgroundColor: t.bgColor,
        borderColor: t.borderColor
      }}
    >
      {/* Mini Announcement + Header */}
      <div className="h-2.5 w-full shrink-0" style={{ backgroundColor: t.primaryHoverColor }} />
      <div
        className="h-5 px-2.5 flex items-center justify-between border-b shrink-0"
        style={{ backgroundColor: t.surfaceColor, borderColor: t.borderColor }}
      >
        <div className="flex items-center gap-1">
          <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: t.primaryColor }} />
          <div className="w-10 h-1.5 rounded-full" style={{ backgroundColor: mutedBar }} />
        </div>
        <div className="w-8 h-2.5 rounded-full" style={{ backgroundColor: t.primaryColor }} />
      </div>

      {/* Layout-Specific Architectural Wireframe */}
      {tpl.id === 'classic' && (
        <div className="flex-1 p-2.5 flex flex-col gap-2">
          <div className="grid grid-cols-12 gap-2 flex-1">
            <div className="col-span-6 flex flex-col gap-1">
              <div
                className="flex-1 rounded-md border"
                style={{ backgroundColor: t.softTintColor, borderColor: t.borderColor }}
              />
              <div className="flex justify-center gap-1">
                {[0, 1, 2].map(i => (
                  <div
                    key={i}
                    className="w-3.5 h-2 rounded-xs"
                    style={{
                      backgroundColor: i === 0 ? t.primaryColor : subtleBar
                    }}
                  />
                ))}
              </div>
            </div>
            <div className="col-span-6 flex flex-col justify-between gap-1">
              <div className="space-y-1">
                <div className="w-4/5 h-2 rounded-full" style={{ backgroundColor: mutedBar }} />
                <div className="w-3/5 h-1.5 rounded-full" style={{ backgroundColor: subtleBar }} />
              </div>
              <div className="space-y-1">
                <div
                  className="h-3.5 rounded-sm border"
                  style={{ backgroundColor: t.softTintColor, borderColor: t.primaryColor }}
                />
                <div
                  className="h-3 rounded-sm border"
                  style={{ backgroundColor: t.surfaceColor, borderColor: t.borderColor }}
                />
              </div>
              <div className="h-3.5 rounded-sm" style={{ backgroundColor: t.primaryColor }} />
            </div>
          </div>
          <div
            className="h-5 rounded-md border mx-4 flex items-center justify-between px-2"
            style={{ backgroundColor: t.surfaceColor, borderColor: t.borderColor }}
          >
            <div className="w-12 h-1.5 rounded-full" style={{ backgroundColor: mutedBar }} />
            <div className="w-8 h-2.5 rounded-xs" style={{ backgroundColor: t.primaryColor }} />
          </div>
        </div>
      )}

      {tpl.id === 'editorial_luxury' && (
        <div className="flex-1 p-2.5 flex flex-col gap-2">
          <div className="grid grid-cols-12 gap-2 flex-1">
            {/* Vertical thumbnails + tall editorial portrait */}
            <div className="col-span-7 flex gap-1.5">
              <div className="w-3 flex flex-col gap-1">
                {[0, 1, 2].map(i => (
                  <div
                    key={i}
                    className="h-4 rounded-[2px] border"
                    style={{
                      backgroundColor: t.surfaceColor,
                      borderColor: i === 0 ? t.primaryColor : t.borderColor
                    }}
                  />
                ))}
              </div>
              <div
                className="flex-1 rounded-[2px] border"
                style={{ backgroundColor: t.softTintColor, borderColor: t.borderColor }}
              />
            </div>
            {/* Refined editorial right rail */}
            <div className="col-span-5 flex flex-col justify-between py-0.5">
              <div className="space-y-1">
                <div className="w-8 h-1 rounded-full" style={{ backgroundColor: t.primaryColor }} />
                <div className="w-full h-2 rounded-xs" style={{ backgroundColor: mutedBar }} />
                <div className="w-2/3 h-1.5 rounded-xs" style={{ backgroundColor: subtleBar }} />
              </div>
              <div className="space-y-1 border-t pt-1" style={{ borderColor: t.borderColor }}>
                <div className="h-2.5 border-b" style={{ borderColor: t.primaryColor }} />
                <div className="h-2.5 border-b" style={{ borderColor: t.borderColor }} />
              </div>
              <div className="h-3.5 rounded-full" style={{ backgroundColor: t.primaryColor }} />
            </div>
          </div>
          {/* Split bottom band */}
          <div className="grid grid-cols-2 gap-1.5 h-5">
            <div
              className="rounded-[2px] border"
              style={{ backgroundColor: t.surfaceColor, borderColor: t.borderColor }}
            />
            <div
              className="rounded-[2px] border"
              style={{ backgroundColor: t.softTintColor, borderColor: t.borderColor }}
            />
          </div>
        </div>
      )}

      {tpl.id === 'direct_split' && (
        <div className="flex-1 p-2.5 grid grid-cols-12 gap-2">
          {/* Sticky visual column */}
          <div className="col-span-5 flex flex-col gap-1.5">
            <div
              className="flex-1 rounded-lg border"
              style={{ backgroundColor: t.softTintColor, borderColor: t.borderColor }}
            />
            <div className="grid grid-cols-3 gap-1 h-4">
              {[0, 1, 2].map(i => (
                <div
                  key={i}
                  className="rounded-sm border"
                  style={{
                    backgroundColor: t.surfaceColor,
                    borderColor: i === 0 ? t.primaryColor : t.borderColor
                  }}
                />
              ))}
            </div>
          </div>
          {/* Direct COD Form & Offers right above the fold */}
          <div
            className="col-span-7 rounded-lg border p-2 flex flex-col justify-between gap-1"
            style={{ backgroundColor: t.surfaceColor, borderColor: t.primaryColor }}
          >
            <div className="flex items-center justify-between">
              <div className="w-14 h-2 rounded-full" style={{ backgroundColor: mutedBar }} />
              <div className="w-8 h-2 rounded-full" style={{ backgroundColor: t.primaryColor }} />
            </div>
            <div className="grid grid-cols-2 gap-1">
              <div
                className="h-3 rounded-sm border"
                style={{ backgroundColor: t.softTintColor, borderColor: t.primaryColor }}
              />
              <div
                className="h-3 rounded-sm border"
                style={{ backgroundColor: t.bgColor, borderColor: t.borderColor }}
              />
            </div>
            <div className="space-y-1">
              <div className="h-2.5 rounded-sm" style={{ backgroundColor: subtleBar }} />
              <div className="h-2.5 rounded-sm" style={{ backgroundColor: subtleBar }} />
            </div>
            <div className="h-4 rounded-md" style={{ backgroundColor: t.primaryColor }} />
          </div>
        </div>
      )}

      {tpl.id === 'visual_story' && (
        <div className="flex-1 p-2.5 flex flex-col gap-1.5">
          {/* Wide cinematic hero banner */}
          <div
            className="h-14 rounded-lg border px-2.5 py-2 flex items-center justify-between gap-2"
            style={{ backgroundColor: t.softTintColor, borderColor: t.borderColor }}
          >
            <div className="space-y-1 flex-1">
              <div className="w-16 h-2 rounded-full" style={{ backgroundColor: mutedBar }} />
              <div className="w-10 h-2.5 rounded-full" style={{ backgroundColor: t.primaryColor }} />
            </div>
            <div
              className="w-14 h-10 rounded-md border shrink-0"
              style={{ backgroundColor: t.surfaceColor, borderColor: t.borderColor }}
            />
          </div>
          {/* Full-bleed story blocks before checkout */}
          <div className="grid grid-cols-3 gap-1.5 h-6">
            {[0, 1, 2].map(i => (
              <div
                key={i}
                className="rounded-sm border"
                style={{ backgroundColor: t.surfaceColor, borderColor: t.borderColor }}
              />
            ))}
          </div>
          {/* Focused closing checkout bar */}
          <div
            className="flex-1 rounded-md border px-2 flex items-center justify-between"
            style={{ backgroundColor: t.surfaceColor, borderColor: t.primaryColor }}
          >
            <div className="w-16 h-1.5 rounded-full" style={{ backgroundColor: mutedBar }} />
            <div className="w-12 h-3 rounded-sm" style={{ backgroundColor: t.primaryColor }} />
          </div>
        </div>
      )}
    </div>
  );
};

export const LandingTemplatePickerModal: React.FC<Props> = ({
  isOpen,
  mode,
  currentStyle = 'classic',
  onClose,
  onConfirm
}) => {
  const [selectedStyle, setSelectedStyle] = useState<LandingPageLayoutStyle>(currentStyle);
  const [applyDefaultPalette, setApplyDefaultPalette] = useState<boolean>(mode === 'create');

  useEffect(() => {
    if (isOpen) {
      setSelectedStyle(currentStyle);
      setApplyDefaultPalette(mode === 'create');
    }
  }, [isOpen, currentStyle, mode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeTemplate =
    LANDING_PAGE_TEMPLATES.find(t => t.id === selectedStyle) || LANDING_PAGE_TEMPLATES[0];

  return (
    <div
      dir="rtl"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center shrink-0">
              <LayoutTemplate className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {mode === 'create'
                  ? 'اختر ستايل صفحة الهبوط الجديدة'
                  : 'تبديل ستايل وتخطيط صفحة الهبوط'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                اختر الشكل المعماري المناسب لمنتجك، ثم خصّص جميع الإعدادات وأظهر أو أخفِ أي مربع كما تشاء.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4 Template Cards Grid */}
        <div className="p-5 overflow-y-auto flex-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {LANDING_PAGE_TEMPLATES.map(tpl => {
              const isSelected = selectedStyle === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedStyle(tpl.id)}
                  aria-pressed={isSelected}
                  className={`text-right rounded-2xl border p-4 transition-all cursor-pointer flex flex-col gap-3.5 ${
                    isSelected
                      ? 'border-emerald-500 ring-2 ring-emerald-500/25 bg-emerald-50/30 dark:bg-emerald-950/15'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <TemplateWireframePreview tpl={tpl} />

                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                          {tpl.name}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          · {tpl.tagline}
                        </span>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                          isSelected
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {tpl.description}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="truncate">{tpl.bestFor}</span>
                    <div className="flex items-center gap-1 shrink-0" title="ألوان الستايل الافتراضية">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-slate-300 dark:border-slate-600"
                        style={{ backgroundColor: tpl.defaultTheme.bgColor }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-slate-300 dark:border-slate-600"
                        style={{ backgroundColor: tpl.defaultTheme.primaryColor }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={applyDefaultPalette}
              onChange={e => setApplyDefaultPalette(e.target.checked)}
              className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
            />
            <Palette className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>تطبيق ألوان وخطوط ستايل «{activeTemplate.name}» الافتراضية</span>
          </label>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={() => onConfirm(selectedStyle, applyDefaultPalette)}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md flex items-center gap-2 cursor-pointer"
            >
              <span>
                {mode === 'create'
                  ? `متابعة للإعدادات (${activeTemplate.name})`
                  : `تطبيق ستايل (${activeTemplate.name})`}
              </span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
