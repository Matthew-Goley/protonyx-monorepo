/** Relative age for a notification row: "Just now", "4h ago", "3d ago", then an
 *  absolute date past a week. Hardcodes en-US like the rest of the app's date
 *  formatting (Profile, EquityChart); the `date_format` user setting is stored
 *  but not yet consumed anywhere. Shared by the TopBar notification popover and
 *  the /notifications page. */
export function timeAgo(iso: string): string {
  const then = new Date(iso)
  const seconds = Math.floor((Date.now() - then.getTime()) / 1000)
  if (!Number.isFinite(seconds) || seconds < 60) return 'Just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return then.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
