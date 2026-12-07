/**
 * Modal sheets and dialogs treat any press outside them as "close". Toasts are outside but
 * belong to the action that just happened (Undo, Retry), so pressing one must not dismiss.
 */
export function isToastEvent(e: Event): boolean {
  return e.target instanceof Element && e.target.closest('[data-sonner-toaster]') !== null
}

export function keepOpenForToasts<E extends Event>(handler?: (e: E) => void) {
  return (e: E) => {
    if (isToastEvent(e)) e.preventDefault()
    handler?.(e)
  }
}
