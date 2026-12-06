import { type ClassValue, clsx } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// `inner` is the custom --radius-inner token (src/index.css). Registering it
// tells tailwind-merge that `rounded-inner` belongs to the same group as
// `rounded-md` etc., so a `className="rounded-inner"` passed to a component
// with a default radius (e.g. Button) replaces it instead of both classes
// landing on the element with the winner decided by CSS order.
const twMerge = extendTailwindMerge({
  extend: { theme: { radius: ['inner'] } },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
