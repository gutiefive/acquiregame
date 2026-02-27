/**
 * Classic Acquire stock pricing: size 2-41
 * Price = size * 100 (e.g. size 2 = $200, size 11 = $1100)
 */

export const SAFE_CHAIN_THRESHOLD = 11;

export function getStockPrice(chainSize: number): number {
  if (chainSize < 1) return 0;
  if (chainSize === 1) return 100; // Founded chain
  if (chainSize > 41) return 4100;
  return chainSize * 100;
}

export function isSafeChain(chainSize: number): boolean {
  return chainSize >= SAFE_CHAIN_THRESHOLD;
}

/**
 * Classic Acquire majority/minority bonuses (per defunct chain).
 * Majority = 10x stock price, Minority = 5x stock price.
 */
export function getMajorityBonus(stockPrice: number): number {
  return stockPrice * 10;
}

export function getMinorityBonus(stockPrice: number): number {
  return stockPrice * 5;
}
