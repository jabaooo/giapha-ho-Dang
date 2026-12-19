import { expect, mock, test } from 'bun:test'

import { releaseNumberInputOnWheel } from './numberInputWheel'

const input = (type: string) => {
  const blur = mock(() => {})
  return { el: { tagName: 'INPUT', type, blur } as unknown as Element, blur }
}

test('a wheel over the focused number input takes its focus away', () => {
  const { el, blur } = input('number')
  releaseNumberInputOnWheel({ target: el }, el)
  expect(blur).toHaveBeenCalledTimes(1)
})

test('other inputs and a wheel elsewhere keep the focus', () => {
  const text = input('text')
  releaseNumberInputOnWheel({ target: text.el }, text.el)
  expect(text.blur).not.toHaveBeenCalled()

  const number = input('number')
  releaseNumberInputOnWheel({ target: text.el }, number.el)
  releaseNumberInputOnWheel({ target: number.el }, null)
  expect(number.blur).not.toHaveBeenCalled()
})
