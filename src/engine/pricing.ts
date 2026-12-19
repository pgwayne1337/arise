// Preisformel laut Konzept 4.3
export interface PricingConfig {
  kcalFactor: number
  timeFactor: number
  roundingStep: number
}

export const DEFAULT_PRICING: PricingConfig = { kcalFactor: 0.2, timeFactor: 1.5, roundingStep: 5 }

export function autoPrice(kcal: number, prepMinutes: number, cfg = DEFAULT_PRICING): number {
  const raw = kcal * cfg.kcalFactor + prepMinutes * cfg.timeFactor
  return Math.ceil(raw / cfg.roundingStep) * cfg.roundingStep
}

export function itemPrice(
  item: { manual_price: number | null; calories: number | null; prep_time_min: number | null },
  cfg = DEFAULT_PRICING,
): number {
  if (item.manual_price != null) return item.manual_price
  return autoPrice(item.calories ?? 0, item.prep_time_min ?? 0, cfg)
}
