import { LandingPage, Order, ProductVariant } from '../types';

/**
 * Returns the tracked stock for a specific variant option, or `null` when
 * independent stock tracking is not enabled for that option.
 */
export function getOptionStock(variant: ProductVariant, option: string): number | null {
  if (!variant.optionStocks || !(option in variant.optionStocks)) return null;
  const raw = variant.optionStocks[option];
  if (raw === undefined || raw === null || Number.isNaN(Number(raw))) return null;
  return Math.max(0, Math.floor(Number(raw)));
}

export function isOptionOutOfStock(variant: ProductVariant, option: string): boolean {
  const stock = getOptionStock(variant, option);
  return stock !== null && stock <= 0;
}

export function hasAnyTrackedVariantStock(variants?: ProductVariant[]): boolean {
  if (!variants || variants.length === 0) return false;
  return variants.some(v =>
    v.options.some(opt => getOptionStock(v, opt) !== null)
  );
}

/**
 * Picks the first in-stock option for each variant (falling back to the first option
 * only if every option in that variant is sold out).
 */
export function pickDefaultVariantSelections(
  variants?: ProductVariant[]
): Record<string, string> {
  const init: Record<string, string> = {};
  (variants || []).forEach(v => {
    if (!v.options || v.options.length === 0) return;
    const firstAvailable = v.options.find(opt => !isOptionOutOfStock(v, opt));
    init[v.name] = firstAvailable ?? v.options[0];
  });
  return init;
}

/**
 * Computes the limiting stock across all selected variant options.
 * Returns `null` if none of the selected options have independent stock configured.
 */
export function getSelectedVariantsMaxStock(
  variants: ProductVariant[] | undefined,
  selected: Record<string, string>
): { maxStock: number | null; limitingLabel?: string } {
  if (!variants || variants.length === 0) return { maxStock: null };
  let minStock: number | null = null;
  let limitingLabel: string | undefined;

  for (const v of variants) {
    const picked = selected[v.name] || v.options?.[0];
    if (!picked) continue;
    const optStock = getOptionStock(v, picked);
    if (optStock !== null) {
      if (minStock === null || optStock < minStock) {
        minStock = optStock;
        limitingLabel = `${v.name}: ${picked}`;
      }
    }
  }
  return { maxStock: minStock, limitingLabel };
}

/**
 * Parses variant summaries such as:
 *   "اللون: أسود • المقاس: L"
 *   "اللون: أسود · المقاس: L"
 *   "باقة 1 [اللون: أسود • المقاس: L] (الكمية: 1)"
 *   "المواصفات: اللون: أسود • المقاس: L | كوبون..."
 */
export function parseVariantSelections(variantText?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!variantText || !variantText.trim()) return result;

  let source = variantText.trim();

  // Extract from bracketed variant suffix if present: [اللون: أسود • المقاس: L]
  const bracketMatch = source.match(/\[([^\]]+)\]/);
  if (bracketMatch && bracketMatch[1]) {
    source = bracketMatch[1];
  } else {
    // Extract after "المواصفات:" if present in notes
    const specsMatch = source.match(/المواصفات:\s*([^|]+)/);
    if (specsMatch && specsMatch[1]) {
      source = specsMatch[1];
    }
  }

  const parts = source
    .split(/[•·|]/)
    .map(p => p.trim())
    .filter(Boolean);

  for (const part of parts) {
    const sepIdx = part.indexOf(':');
    if (sepIdx <= 0) continue;
    const key = part.slice(0, sepIdx).trim();
    const val = part
      .slice(sepIdx + 1)
      .replace(/\(الكمية:\s*\d+\)/g, '')
      .trim();
    if (key && val) {
      result[key] = val;
    }
  }
  return result;
}

export function extractOrderVariantText(order: Pick<Order, 'items' | 'bundleLabel' | 'notes'>): string {
  const fromItem = order.items?.[0]?.variantText || '';
  if (fromItem && (fromItem.includes('[') || fromItem.includes(':'))) {
    const parsed = parseVariantSelections(fromItem);
    if (Object.keys(parsed).length > 0) return fromItem;
  }
  if (order.bundleLabel) {
    const parsed = parseVariantSelections(order.bundleLabel);
    if (Object.keys(parsed).length > 0) return order.bundleLabel;
  }
  if (order.notes) {
    const parsed = parseVariantSelections(order.notes);
    if (Object.keys(parsed).length > 0) return order.notes;
  }
  return '';
}

export function extractOrderBundleQty(order: Pick<Order, 'bundleLabel' | 'items'>): number {
  const match = order.bundleLabel?.match(/الكمية:\s*(\d+)/);
  if (match) {
    return Math.max(1, parseInt(match[1], 10) || 1);
  }
  const itemQty = order.items?.reduce((s, it) => s + Math.max(1, Number(it.quantity) || 1), 0);
  return Math.max(1, itemQty || 1);
}

/**
 * Checks whether a landing page has enough per-variant stock for the requested variantLabel & qty.
 */
export function validateVariantStockAvailability(
  page: LandingPage,
  variantLabel: string | undefined,
  qty: number
): { ok: boolean; error?: string } {
  const variants = page.variants || [];
  if (variants.length === 0 || !variantLabel) return { ok: true };

  const selections = parseVariantSelections(variantLabel);
  if (Object.keys(selections).length === 0) return { ok: true };

  for (const v of variants) {
    const chosen = selections[v.name];
    if (!chosen) continue;
    const stock = getOptionStock(v, chosen);
    if (stock === null) continue;
    if (stock <= 0) {
      return {
        ok: false,
        error: `عذراً، الخيار (${v.name}: ${chosen}) نفد من المخزون حالياً. يرجى اختيار خيار آخر.`
      };
    }
    if (stock < qty) {
      return {
        ok: false,
        error: `عذراً، المتبقي من (${v.name}: ${chosen}) هو ${stock} قطع فقط.`
      };
    }
  }
  return { ok: true };
}

/**
 * Adjusts independent per-variant option stocks on a landing page by `delta`
 * (negative to deduct on order placement, positive to restore on cancellation/return).
 */
export function adjustLandingPageVariantStocks(
  page: LandingPage,
  variantText: string | undefined,
  delta: number
): { updatedPage: LandingPage; changed: boolean } {
  if (!page.variants || page.variants.length === 0 || !variantText || delta === 0) {
    return { updatedPage: page, changed: false };
  }

  const selections = parseVariantSelections(variantText);
  if (Object.keys(selections).length === 0) {
    return { updatedPage: page, changed: false };
  }

  let changed = false;
  const nextVariants = page.variants.map(v => {
    const chosen = selections[v.name];
    if (!chosen) return v;
    const current = getOptionStock(v, chosen);
    if (current === null) return v;
    const nextVal = Math.max(0, current + delta);
    if (nextVal === current) return v;
    changed = true;
    return {
      ...v,
      optionStocks: {
        ...(v.optionStocks || {}),
        [chosen]: nextVal
      }
    };
  });

  if (!changed) return { updatedPage: page, changed: false };

  return {
    changed: true,
    updatedPage: {
      ...page,
      variants: nextVariants,
      integrations: {
        ...(page.integrations || {}),
        variants: nextVariants
      },
      updatedAt: new Date().toISOString()
    }
  };
}

export interface LowVariantOptionAlert {
  pageId: string;
  pageTitle: string;
  variantName: string;
  option: string;
  stock: number;
}

export function collectLowVariantStockAlerts(
  pages: LandingPage[],
  threshold = 3
): LowVariantOptionAlert[] {
  const alerts: LowVariantOptionAlert[] = [];
  for (const page of pages) {
    for (const v of page.variants || []) {
      for (const opt of v.options || []) {
        const stock = getOptionStock(v, opt);
        if (stock !== null && stock <= threshold) {
          alerts.push({
            pageId: page.id,
            pageTitle: page.title,
            variantName: v.name,
            option: opt,
            stock
          });
        }
      }
    }
  }
  return alerts.sort((a, b) => a.stock - b.stock);
}
