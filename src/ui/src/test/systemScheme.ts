import { vi } from 'vitest'

// jsdom has no matchMedia; this stands in for the system's light/dark
// preference and lets a test change it. Call restore() afterwards.
export function stubSystemScheme(initiallyDark: boolean) {
  let dark = initiallyDark
  const events = new EventTarget()
  const original = window.matchMedia
  window.matchMedia = vi.fn(
    (media: string) =>
      // Only the members the app reads are provided.
      ({
        media,
        get matches() {
          return media === '(prefers-color-scheme: dark)' && dark
        },
        addEventListener: events.addEventListener.bind(events),
        removeEventListener: events.removeEventListener.bind(events),
      }) as unknown as MediaQueryList,
  )
  return {
    setDark(next: boolean): void {
      dark = next
      events.dispatchEvent(new Event('change'))
    },
    restore(): void {
      window.matchMedia = original
    },
  }
}
