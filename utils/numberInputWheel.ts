/**
 * Browsers change a focused number input when the wheel turns over it, so
 * scrolling a form silently alters a date. Taking the focus away first keeps
 * the number, and the page scrolls as usual.
 */
export function releaseNumberInputOnWheel(
  event: Pick<WheelEvent, 'target'>,
  activeElement: Element | null
) {
  if (!activeElement || event.target !== activeElement) return
  const input = activeElement as HTMLInputElement
  if (input.tagName === 'INPUT' && input.type === 'number') input.blur()
}
