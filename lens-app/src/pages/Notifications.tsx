import { useRef } from 'react'
import { Bell } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { PageHeader } from '@/components/layout/PageHeader'
import { useNotifications, useMarkShownRead } from '@/hooks/useNotifications'
import { timeAgo } from '@/lib/timeAgo'
import { cn } from '@/lib/utils'

/*
  Full notification feed. The same glass surface as the TopBar popover (Panel
  tones at 80% over a backdrop blur, so the tick grid shows through), scaled up
  to fill the page. Not subscription-gated: notifications are account events
  (e.g. the earned-Pro grant), relevant before a user ever pays.

  Opening the page marks the shown unread rows read, like opening the popover.
  Those rows keep their unread styling for the rest of the visit (ids captured
  the first time the data arrives), otherwise the post-mark refetch would flip
  them to read the instant the page loads and the reader could never tell what
  was new.
*/
export function Notifications() {
  const { data: notifications = [], isLoading, isError } = useNotifications()
  useMarkShownRead(true, notifications)

  const newOnArrival = useRef<Set<number> | null>(null)
  if (newOnArrival.current === null && !isLoading && !isError) {
    newOnArrival.current = new Set(notifications.filter((n) => !n.is_read).map((n) => n.id))
  }
  const isNew = (id: number, isRead: boolean) => !isRead || !!newOnArrival.current?.has(id)
  const newCount = notifications.filter((n) => isNew(n.id, n.is_read)).length

  return (
    <AppShell>
      <PageHeader title="Notifications" breadcrumb="Lens Arc / Notifications" />

      <section className="flex min-h-[calc(100vh-14rem)] flex-col overflow-hidden rounded-xl border border-subtle bg-surface/80 shadow-lg shadow-black/40 backdrop-blur-md">
        <div className="flex items-center justify-between border-b border-subtle px-6 py-4">
          <h2 className="text-xl font-semibold text-primary">Notifications</h2>
          {newCount > 0 && <span className="text-[13px] text-accent-teal">{newCount} new</span>}
        </div>

        {isLoading ? (
          <p className="flex flex-1 items-center justify-center text-sm text-secondary opacity-60">
            Loading notifications...
          </p>
        ) : isError ? (
          <p className="flex flex-1 items-center justify-center text-sm text-accent-red">
            Couldn't load notifications.
          </p>
        ) : notifications.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
            <Bell size={28} className="text-muted" />
            <p className="text-sm text-secondary">No notifications yet.</p>
          </div>
        ) : (
          <ul>
            {notifications.map((n) => {
              const fresh = isNew(n.id, n.is_read)
              return (
                <li
                  key={n.id}
                  className="flex gap-4 border-b border-subtle px-6 py-5 last:border-b-0"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'mt-2 h-2 w-2 shrink-0 rounded-full',
                      fresh ? 'bg-accent-teal' : 'bg-transparent',
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        'block text-sm leading-relaxed',
                        fresh ? 'text-primary' : 'text-secondary',
                      )}
                    >
                      {n.message}
                    </span>
                    <span className="mt-1.5 block text-xs text-secondary">
                      {timeAgo(n.created_at)}
                    </span>
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </AppShell>
  )
}
