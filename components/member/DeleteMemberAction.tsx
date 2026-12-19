'use client'

import { Trash2 } from 'lucide-react'
import { useState } from 'react'

import DeleteMemberDialog from '@/components/member/DeleteMemberDialog'
import { useI18n } from '@/lib/i18n/useI18n'
import type { Person } from '@/types'

/** Delete button of the member dialog; asks for confirmation first. */
export default function DeleteMemberAction({
  person,
  onDeleted
}: {
  person: Pick<Person, 'id' | 'full_name'>
  onDeleted: () => void
}) {
  const { t } = useI18n()
  const [isConfirming, setIsConfirming] = useState(false)

  return (
    <>
      <button
        type='button'
        onClick={() => setIsConfirming(true)}
        title={t('deleteProfile')}
        aria-label={t('deleteProfile')}
        className='flex size-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-800 transition-colors hover:bg-red-200'>
        <Trash2 className='size-4' aria-hidden='true' />
      </button>
      {isConfirming && (
        <DeleteMemberDialog
          person={person}
          onCancel={() => setIsConfirming(false)}
          onDeleted={() => {
            setIsConfirming(false)
            onDeleted()
          }}
        />
      )}
    </>
  )
}
