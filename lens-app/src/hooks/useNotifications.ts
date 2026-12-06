import { useEffect, useMemo, useRef } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { notificationsApi, type Notification } from '@/api/notifications'
import { useAuth } from '@/contexts/AuthContext'

/**
 * The user's notification feed, read from the Fastify /notifications endpoint
 * (Postgres-backed, per user). Same shape as usePositions: keyed
 * ['notifications'], enabled only when authenticated, 5-minute staleTime.
 *
 * Deliberately NOT polled. Notifications are written by rare server-side events
 * (today only the waitlist Pro grant at signup), so an interval would spend
 * requests against the global 20/60s rate limit for nothing. The feed refreshes
 * on mount, on window focus once stale, and after a mark-read invalidation.
 */
export function useNotifications() {
  const { isAuthenticated } = useAuth()

  return useQuery<Notification[]>({
    queryKey: ['notifications'],
    queryFn: notificationsApi.getNotifications,
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  })
}

/**
 * Marks a specific set of notifications read, then invalidates ['notifications']
 * so the unread indicator clears. The rows stay in the list, they just render as
 * read, so invalidating cannot make anything disappear out from under the user.
 */
export function useMarkNotificationsRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (ids: number[]) => notificationsApi.markRead(ids),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

/**
 * Marks the unread rows a surface is showing as read, once per "view". Used by
 * the TopBar popover (active while it is open) and the /notifications page
 * (active while mounted).
 *
 * The ref guards it to one request per view (StrictMode's double-invoke
 * included). Depending on the unread list means a view that starts before the
 * query resolves still marks the rows once they arrive, and the post-mark
 * refetch drives the list to empty, so the effect settles instead of looping.
 * Only the ids actually displayed are sent, so a notification arriving between
 * the fetch and this call is never marked read unseen.
 */
export function useMarkShownRead(active: boolean, notifications: Notification[]) {
  const markRead = useMarkNotificationsRead()
  const marked = useRef(false)
  const unreadIds = useMemo(
    () => notifications.filter((n) => !n.is_read).map((n) => n.id),
    [notifications],
  )

  useEffect(() => {
    if (!active) {
      marked.current = false
      return
    }
    if (marked.current || unreadIds.length === 0) return
    marked.current = true
    markRead.mutate(unreadIds)
    // markRead is a stable react-query mutation object; re-running on it would
    // just re-fire the request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, unreadIds])
}
