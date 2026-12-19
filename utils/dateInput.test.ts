import { expect, test } from 'bun:test'

import { twoDigitNumber, twoDigits } from './dateInput'

test('keeps at most two digits', () => {
  expect(twoDigits('5')).toBe('5')
  expect(twoDigits('12')).toBe('12')
  expect(twoDigits('123')).toBe('12')
  expect(twoDigits('')).toBe('')
})

test('drops signs, decimals and exponents', () => {
  expect(twoDigits('-5')).toBe('5')
  expect(twoDigits('1e5')).toBe('15')
})

test('gives a number, or an empty string for an empty field', () => {
  expect(twoDigitNumber('123')).toBe(12)
  expect(twoDigitNumber('07')).toBe(7)
  expect(twoDigitNumber('')).toBe('')
})
