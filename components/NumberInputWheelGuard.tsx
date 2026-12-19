'use client'

import { useEffect } from 'react'

import { releaseNumberInputOnWheel } from '@/utils/numberInputWheel'

/** Keeps the mouse wheel from changing number inputs, on every page. */
export default function NumberInputWheelGuard() {
  useEffect(() => {
    const onWheel = (event: WheelEvent) =>
      releaseNumberInputOnWheel(event, document.activeElement)
    const options = { capture: true, passive: true }
    document.addEventListener('wheel', onWheel, options)
    return () => document.removeEventListener('wheel', onWheel, options)
  }, [])
  return null
}
