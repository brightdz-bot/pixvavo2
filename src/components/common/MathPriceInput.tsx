import React, { useState, useEffect, useMemo } from 'react';
import { Calculator } from 'lucide-react';
import { evaluateMathExpression, isPlainNumericText } from '../../utils/mathExpression';
import { formatDZD } from '../../data/wilayas';

export interface MathPriceInputProps {
  value: number | undefined | null;
  onValueChange: (nextValue: number | undefined) => void;
  allowEmpty?: boolean;
  min?: number;
  required?: boolean;
  placeholder?: string;
  className?: string;
  title?: string;
  /** Optional raw draft change callback (useful when parent tracks string drafts before save) */
  onDraftChange?: (rawText: string) => void;
}

/**
 * Smart price input with built-in safe arithmetic calculator.
 * - Accepts plain numbers or math formulas like `1900*2`, `(1900*3)-15%`, `2500+400`, `3800÷2`.
 * - Previews the calculated result live beneath the field while typing an expression.
 * - Commits the rounded result on Enter, `=`, clicking the preview badge, or blur.
 */
export const MathPriceInput: React.FC<MathPriceInputProps> = ({
  value,
  onValueChange,
  allowEmpty = false,
  min = 0,
  required = false,
  placeholder,
  className = '',
  title = 'يمكنك كتابة عملية حسابية مباشرة مثل 1900*2 أو 3800-15%',
  onDraftChange
}) => {
  const formatExternal = (val: number | undefined | null): string => {
    if (val === undefined || val === null || Number.isNaN(val)) return '';
    return String(val);
  };

  const [draft, setDraft] = useState<string>(() => formatExternal(value));
  const [isFocused, setIsFocused] = useState(false);

  // Sync external value changes only when the user isn't actively editing a formula
  useEffect(() => {
    if (!isFocused) {
      setDraft(formatExternal(value));
    }
  }, [value, isFocused]);

  const evalResult = useMemo(() => evaluateMathExpression(draft), [draft]);

  const commitValue = (rawText: string): boolean => {
    const trimmed = rawText.trim();
    if (!trimmed) {
      if (allowEmpty) {
        setDraft('');
        onDraftChange?.('');
        onValueChange(undefined);
        return true;
      }
      const fallback = Math.max(min, value ?? 0);
      const fallbackStr = String(fallback);
      setDraft(fallbackStr);
      onDraftChange?.(fallbackStr);
      onValueChange(fallback);
      return false;
    }

    const res = evaluateMathExpression(trimmed);
    if (res.ok) {
      const rounded = Math.max(min, Math.round(res.value));
      const nextStr = String(rounded);
      setDraft(nextStr);
      onDraftChange?.(nextStr);
      onValueChange(rounded);
      return true;
    }

    // Invalid expression on blur -> safely restore last valid numeric value
    const restored = formatExternal(value);
    setDraft(restored);
    onDraftChange?.(restored);
    return false;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextText = e.target.value;

    // If user finishes an expression with '=', evaluate immediately!
    if (nextText.endsWith('=') && nextText.length > 1) {
      const candidate = nextText.slice(0, -1);
      const res = evaluateMathExpression(candidate);
      if (res.ok) {
        const rounded = Math.max(min, Math.round(res.value));
        const nextStr = String(rounded);
        setDraft(nextStr);
        onDraftChange?.(nextStr);
        onValueChange(rounded);
        return;
      }
    }

    setDraft(nextText);
    onDraftChange?.(nextText);

    const trimmed = nextText.trim();
    if (!trimmed) {
      if (allowEmpty) {
        onValueChange(undefined);
      }
      return;
    }

    // For plain direct numbers, keep parent state & live profit margins updating on every keystroke
    if (isPlainNumericText(trimmed)) {
      const res = evaluateMathExpression(trimmed);
      if (res.ok) {
        onValueChange(Math.max(min, Math.round(res.value)));
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      if (evalResult.ok && evalResult.isExpression) {
        e.preventDefault();
        commitValue(draft);
      } else if (!isPlainNumericText(draft) && draft.trim() !== '') {
        // Prevent accidental form submit while formula is invalid/incomplete
        e.preventDefault();
      }
    } else if (e.key === 'Escape') {
      const restored = formatExternal(value);
      setDraft(restored);
      onDraftChange?.(restored);
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    commitValue(draft);
  };

  const showLivePreview = evalResult.ok && evalResult.isExpression;
  const showErrorHint =
    !evalResult.ok &&
    (evalResult.error === 'div_zero' || evalResult.error === 'invalid') &&
    draft.trim().length > 0;

  const previewRounded = showLivePreview ? Math.max(min, Math.round(evalResult.value)) : null;

  return (
    <div className="relative w-full">
      <div className="relative flex items-center">
        <input
          type="text"
          inputMode="text"
          dir="ltr"
          required={required}
          value={draft}
          onChange={handleChange}
          onFocus={() => setIsFocused(true)}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          title={title}
          autoComplete="off"
          spellCheck={false}
          className={`${className} pr-7`}
        />
        <Calculator
          aria-hidden="true"
          className={`w-3.5 h-3.5 absolute right-2 pointer-events-none transition-colors ${
            showLivePreview
              ? 'text-emerald-600 dark:text-emerald-400'
              : isFocused
              ? 'text-slate-500 dark:text-slate-400'
              : 'text-slate-300 dark:text-slate-600'
          }`}
        />
      </div>

      {showLivePreview && previewRounded !== null && (
        <button
          type="button"
          onMouseDown={e => {
            e.preventDefault();
            commitValue(draft);
          }}
          dir="rtl"
          className="mt-1 w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer"
        >
          <span className="tabular-nums">= {formatDZD(previewRounded)}</span>
          <span className="text-[9px] font-semibold opacity-75">Enter للتطبيق</span>
        </button>
      )}

      {showErrorHint && (
        <p
          dir="rtl"
          className="mt-1 text-[10px] font-semibold text-amber-600 dark:text-amber-400"
        >
          {evalResult.error === 'div_zero'
            ? 'لا يمكن القسمة على صفر'
            : 'صيغة حسابية غير صحيحة'}
        </p>
      )}
    </div>
  );
};
