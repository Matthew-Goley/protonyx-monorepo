import { type CSSProperties, type ReactNode } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useGridMetrics } from '@/hooks/useGridMetrics'
import { WIDGET_REGISTRY, getWidget } from '@/lib/widgetRegistry'
import { GRID_COLUMNS, GRID_GAP, placeWidgets, type LayoutItem } from '@/lib/widgetLayout'
import { cn } from '@/lib/utils'

/*
  Skeleton loading screens: the app's loading treatment (replaced the old
  PageLoader spinner). Each page skeleton mirrors that page's real layout, so
  content lands where its placeholder was instead of the page jumping on load.

  Deliberately static: styling.md §Motion forbids pulsing skeletons, so the
  only motion is the AppShell's 150ms page fade. Placeholders are ordinary
  Panels holding "bones" in the elevated surface tone: pills for lines of text,
  plain blocks for charts and rows.
*/

/** One placeholder shape. Defaults to a pill (a line of text). */
export function Bone({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div className={cn('rounded-full bg-card-hover', className)} style={style} />
}

/** A Panel-shaped placeholder card (same surface, border, radius, padding). */
export function SkeletonPanel({
  className,
  style,
  children,
}: {
  className?: string
  style?: CSSProperties
  children?: ReactNode
}) {
  return (
    <div
      aria-hidden
      className={cn('rounded-lg border border-subtle bg-card p-6', className)}
      style={style}
    >
      {children}
    </div>
  )
}

/** A few lines of text, the last one shorter, like a paragraph's ragged end. */
function Lines({ count, className }: { count: number; className?: string }) {
  return (
    <div className={cn('space-y-3', className)}>
      {Array.from({ length: count }).map((_, i) => (
        <Bone key={i} className="h-3.5" style={{ width: i === count - 1 ? '60%' : '100%' }} />
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Dashboard: the widget grid's exact geometry, from the user's saved layout
// (or the default pack), with a body shape hinting at each widget's content.
// ---------------------------------------------------------------------------

type WidgetShape = 'brief' | 'ring' | 'chart' | 'pie' | 'rows' | 'ladder' | 'actions' | 'metric'

const WIDGET_SHAPE: Record<string, WidgetShape> = {
  'position-actions': 'actions',
  'lens-brief': 'brief',
  'caution-score': 'ring',
  'portfolio-value': 'chart',
  composition: 'pie',
  positions: 'rows',
  'portfolio-momentum': 'ladder',
  'dividend-calendar': 'rows',
  sharpe: 'metric',
  beta: 'metric',
}

function WidgetBody({ shape }: { shape: WidgetShape }) {
  switch (shape) {
    case 'actions':
      return (
        <div className="flex h-full flex-col gap-4">
          <div className="flex-1 rounded-xl bg-card-hover" />
          <div className="flex-1 rounded-xl bg-card-hover" />
        </div>
      )
    case 'brief':
      return <Lines count={4} />
    case 'ring':
      return (
        <div className="flex h-full flex-col items-center justify-center gap-4">
          <div className="aspect-square w-1/2 rounded-full border-[10px] border-card-hover" />
          <Bone className="h-3 w-1/3" />
        </div>
      )
    case 'chart':
      return (
        <div className="flex h-full flex-col">
          <Bone className="h-4 w-1/3" />
          <Bone className="mt-3 h-7 w-1/2" />
          <div className="mt-6 min-h-0 flex-1 bg-card-hover" />
        </div>
      )
    case 'pie':
      return (
        <div className="flex h-full flex-col">
          <Bone className="h-4 w-1/3" />
          <div className="mt-6 flex min-h-0 flex-1 items-center gap-8">
            <div className="aspect-square h-full max-h-48 rounded-full border-[18px] border-card-hover" />
            <Lines count={5} className="flex-1" />
          </div>
        </div>
      )
    case 'rows':
      return (
        <div className="flex h-full flex-col">
          <Bone className="h-4 w-1/3" />
          <div className="mt-6 space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Bone key={i} className="h-3.5 w-full" />
            ))}
          </div>
        </div>
      )
    case 'ladder':
      return (
        <div className="flex h-full flex-col">
          <Bone className="h-4 w-1/2" />
          <div className="mt-6 space-y-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Bone key={i} className="h-3.5 w-2/3" />
            ))}
          </div>
        </div>
      )
    case 'metric':
      return (
        <div className="flex h-full flex-col">
          <Bone className="h-4 w-1/2" />
          <Bone className="mt-4 h-7 w-1/3" />
        </div>
      )
  }
}

export function DashboardSkeleton() {
  const { ref, cellSize } = useGridMetrics()
  const { user } = useAuth()

  // Same placement the real grid uses: the saved {x, y, w} if there is one,
  // otherwise the default first-fit pack. Every widget is lockHeight, so its
  // registry h is its exact height.
  const saved = user?.settings?.layout
  const layout: LayoutItem[] =
    Array.isArray(saved) && saved.length > 0
      ? saved
          .filter((s) => getWidget(s.widgetId))
          .map((s) => {
            const span = getWidget(s.widgetId)!.defaultSpan
            return { widgetId: s.widgetId, x: s.x, y: s.y, w: span.w, h: span.h }
          })
      : placeWidgets(
          WIDGET_REGISTRY.filter((w) => w.defaultVisible).map((w) => ({
            widgetId: w.id,
            w: w.defaultSpan.w,
            h: w.defaultSpan.h,
          })),
          GRID_COLUMNS,
        )

  return (
    <div
      ref={ref}
      aria-busy="true"
      aria-label="Loading dashboard"
      className="grid"
      style={{
        gridTemplateColumns: `repeat(${GRID_COLUMNS}, minmax(0, 1fr))`,
        gridAutoRows: `${cellSize}px`,
        gap: `${GRID_GAP}px`,
      }}
    >
      {cellSize > 0 &&
        layout.map((item) => (
          <SkeletonPanel
            key={item.widgetId}
            className="h-full w-full overflow-hidden"
            style={{
              gridColumn: `${item.x + 1} / span ${item.w}`,
              gridRow: `${item.y + 1} / span ${item.h}`,
            }}
          >
            <WidgetBody shape={WIDGET_SHAPE[item.widgetId] ?? 'rows'} />
          </SkeletonPanel>
        ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Analysis: brief + gauge panel, then the Apply rail beside the Projection Lab.
// ---------------------------------------------------------------------------

export function AnalysisSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading analysis" className="space-y-6">
      <SkeletonPanel className="flex flex-col items-center gap-8 lg:flex-row">
        <Lines count={3} className="w-full flex-1" />
        <div className="shrink-0 border-t border-subtle pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <div className="h-28 w-28 rounded-full border-[10px] border-card-hover" />
        </div>
      </SkeletonPanel>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <SkeletonPanel className="lg:col-span-3">
          <Bone className="h-5 w-1/3" />
          <div className="mt-6 space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-[58px] rounded-md bg-card-hover" />
            ))}
          </div>
        </SkeletonPanel>

        <SkeletonPanel className="lg:col-span-9">
          <div className="flex items-center justify-between gap-4">
            <Bone className="h-5 w-1/4" />
            <Bone className="h-3.5 w-1/4" />
          </div>
          <div className="mt-6 h-[440px] bg-card-hover" />
          <div className="mt-6 flex gap-2 border-t border-subtle pt-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Bone key={i} className="h-7 w-24" />
            ))}
          </div>
        </SkeletonPanel>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Markets / Commodity: identity header, price chart + key stats, about.
// ---------------------------------------------------------------------------

/** The price-chart placeholder on its own (also used while only history loads). */
export function ChartSkeleton({ height }: { height: number }) {
  return (
    <div aria-hidden>
      <div className="flex items-start justify-between">
        <Bone className="h-7 w-1/3" />
        <Bone className="h-14 w-8" />
      </div>
      <div className="mt-3 bg-card-hover" style={{ height }} />
      <div className="mt-2 h-4" />
    </div>
  )
}

export function CommoditySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading instrument">
      <SkeletonPanel className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="w-full max-w-xs space-y-3">
          <Bone className="h-5 w-1/3" />
          <Bone className="h-3.5 w-full" />
        </div>
        <div className="w-full max-w-[220px] space-y-3 md:items-end">
          <Bone className="h-7 w-full" />
          <Bone className="h-3 w-2/3 md:ml-auto" />
        </div>
      </SkeletonPanel>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <SkeletonPanel className="lg:col-span-2">
          <ChartSkeleton height={320} />
        </SkeletonPanel>
        <SkeletonPanel>
          <Bone className="h-3 w-1/3" />
          <div className="mt-6 space-y-4">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="flex justify-between gap-6">
                <Bone className="h-3.5 w-1/3" />
                <Bone className="h-3.5 w-1/4" />
              </div>
            ))}
          </div>
        </SkeletonPanel>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <SkeletonPanel className="lg:col-span-2">
          <Bone className="h-3 w-1/4" />
          <Lines count={4} className="mt-6" />
        </SkeletonPanel>
        <SkeletonPanel>
          <Bone className="h-3 w-1/3" />
          <Lines count={3} className="mt-6" />
        </SkeletonPanel>
      </div>
    </div>
  )
}
