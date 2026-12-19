/**
 * Text of a day or month field, cut to the two digits either can have.
 * Browsers ignore `maxLength` on number inputs, so `onChange` does it.
 */
export function twoDigits(value: string): string {
  return value.replace(/\D/g, '').slice(0, 2)
}

/** `twoDigits` for fields whose state is a number, or '' when empty. */
export function twoDigitNumber(value: string): number | '' {
  const digits = twoDigits(value)
  return digits ? Number(digits) : ''
}
