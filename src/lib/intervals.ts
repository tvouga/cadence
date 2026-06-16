export interface Span {
  startMin: number
  endMin: number
}

/** Merge overlapping/adjacent spans into a clean, sorted list. */
export function mergeSpans(spans: Span[]): Span[] {
  if (spans.length <= 1) return [...spans]
  const sorted = [...spans].sort((a, b) => a.startMin - b.startMin)
  const out: Span[] = [{ ...sorted[0] }]
  for (let i = 1; i < sorted.length; i++) {
    const last = out[out.length - 1]
    const s = sorted[i]
    if (s.startMin <= last.endMin) last.endMin = Math.max(last.endMin, s.endMin)
    else out.push({ ...s })
  }
  return out
}

/**
 * Subtract `busy` from `bands`, returning the free remainder. Slivers shorter
 * than `minLen` minutes are dropped (nobody books a 5-minute gap).
 */
export function subtractSpans(
  bands: Span[],
  busy: Span[],
  minLen = 15,
): Span[] {
  const merged = mergeSpans(busy)
  const result: Span[] = []
  for (const band of bands) {
    let cursor = band.startMin
    for (const b of merged) {
      if (b.endMin <= cursor || b.startMin >= band.endMin) continue
      if (b.startMin > cursor) {
        result.push({ startMin: cursor, endMin: Math.min(b.startMin, band.endMin) })
      }
      cursor = Math.max(cursor, b.endMin)
      if (cursor >= band.endMin) break
    }
    if (cursor < band.endMin) result.push({ startMin: cursor, endMin: band.endMin })
  }
  return result.filter((s) => s.endMin - s.startMin >= minLen)
}
