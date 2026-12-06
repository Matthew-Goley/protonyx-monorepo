/*
  Placement for EquityChart's live-value tag: the pill that sits beside the
  latest point. It must stay inside the plot and should cross as little of the
  chart's lines as possible (the equity line, and more softly the ruler guide
  lines), while only ever nudging a short way from its home position.

  Pure geometry, no React: scores a small grid of candidate positions around
  home and keeps the cheapest. Cost = pixel columns where the equity line passes
  through the (padded) pill + a fixed charge per guide line crossed + a small
  charge per pixel moved, so the pill only moves when moving actually clears a
  line, and never covers the latest-point dot.
*/

export interface PlotRect {
  x: number
  y: number
  width: number
  height: number
}

export interface TagPlacement {
  /** Center of the latest-point dot. */
  dotX: number
  dotY: number
  /** Top-left of the pill. */
  left: number
  top: number
}

/** The dot is drawn this far inside the right edge so it is not half-clipped. */
const DOT_INSET = 4
/** Home gap between the dot's center and the pill's right edge. */
const HOME_GAP = 10
/** Clearance kept around the pill when testing for a line (stroke + air). */
const LINE_PAD = 3
/** Cost of crossing one ruler guide line, in "line columns". */
const GUIDE_COST = 8
/** Cost per pixel moved from home. The farthest allowed move costs about six
 *  hit columns, so the pill only travels when that clears real overlap. */
const MOVE_COST_X = 0.08
const MOVE_COST_Y = 0.06
/** How far the pill may wander from home: small tweaks only. */
const SHIFTS_X = [14, 7, 0, -6, -12, -18, -24, -30, -36]
const STEP_Y = 4
const MAX_Y = 48

/**
 * @param xs  pixel x of every data point, ascending (evenly spaced)
 * @param ys  pixel y of every data point
 * @param guides  pixel x of each ruler guide line
 * @param w,h  the pill's measured size
 */
export function placeLiveTag(
  xs: number[],
  ys: number[],
  guides: number[],
  plot: PlotRect,
  w: number,
  h: number,
): TagPlacement | null {
  const n = Math.min(xs.length, ys.length)
  if (n < 2) return null

  const x0 = xs[0]
  const xN = xs[n - 1]
  const span = xN - x0
  const dotX = Math.min(xN, plot.x + plot.width) - DOT_INSET
  const dotY = ys[n - 1]

  // Line y at an arbitrary pixel column (linear between the evenly spaced points;
  // the monotone curve recharts draws stays within LINE_PAD of this).
  const yAt = (c: number): number => {
    if (span <= 0) return ys[n - 1]
    const t = Math.max(0, Math.min(n - 1, ((c - x0) / span) * (n - 1)))
    const i = Math.min(n - 2, Math.floor(t))
    const f = t - i
    return ys[i] + (ys[i + 1] - ys[i]) * f
  }

  const minLeft = plot.x + 2
  const maxLeft = plot.x + plot.width - w - 2
  const minTop = plot.y + 1
  const maxTop = plot.y + plot.height - h - 1
  if (maxLeft < minLeft || maxTop < minTop) return null

  const homeLeft = dotX - HOME_GAP - w
  const homeTop = dotY - h / 2

  let best: { left: number; top: number; cost: number } | null = null

  for (const dx of SHIFTS_X) {
    for (let dy = -MAX_Y; dy <= MAX_Y; dy += STEP_Y) {
      const left = Math.max(minLeft, Math.min(maxLeft, homeLeft + dx))
      const top = Math.max(minTop, Math.min(maxTop, homeTop + dy))
      const right = left + w
      const bottom = top + h

      let cost = Math.abs(left - homeLeft) * MOVE_COST_X + Math.abs(top - homeTop) * MOVE_COST_Y

      // Never cover the dot.
      if (
        right + LINE_PAD > dotX - 5 &&
        left - LINE_PAD < dotX + 5 &&
        bottom + LINE_PAD > dotY - 5 &&
        top - LINE_PAD < dotY + 5
      ) {
        continue
      }

      // Equity line: one unit per pixel column where its segment passes through.
      const yLo = top - LINE_PAD
      const yHi = bottom + LINE_PAD
      for (let c = Math.floor(left - LINE_PAD); c < Math.ceil(right + LINE_PAD); c++) {
        const a = yAt(c)
        const b = yAt(c + 1)
        if (Math.max(a, b) >= yLo && Math.min(a, b) <= yHi) cost += 1
      }

      // Ruler guide lines (faint, so cheaper than the equity line overall).
      for (const g of guides) {
        if (g >= left - 1 && g <= right + 1) cost += GUIDE_COST
      }

      if (!best || cost < best.cost) best = { left, top, cost }
    }
  }

  if (!best) {
    // Everything collided with the dot (a tiny plot): fall back to home, clamped.
    best = {
      left: Math.max(minLeft, Math.min(maxLeft, homeLeft)),
      top: Math.max(minTop, Math.min(maxTop, homeTop)),
      cost: 0,
    }
  }
  return { dotX, dotY, left: best.left, top: best.top }
}
