'use client'

import { AlertTriangle } from 'lucide-react'
import { useEffect, useId, useState } from 'react'

import { deleteLinkedMember } from '@/app/actions/member'
import { useUser } from '@/components/UserProvider'
import { useModalA11y } from '@/hooks/useModalA11y'
import { useI18n } from '@/lib/i18n/useI18n'
import type { Person } from '@/types'
import { countMemberLinks, type MemberLinks } from '@/utils/memberLinks'
import { memberSearchCache } from '@/utils/memberSearchCache'

interface DeleteMemberDialogProps {
  person: Pick<Person, 'id' | 'full_name'>
  onCancel: () => void
  onDeleted: () => void
}

export default function DeleteMemberDialog({
  person,
  onCancel,
  onDeleted
}: DeleteMemberDialogProps) {
  const { t } = useI18n()
  const { supabase } = useUser()
  const titleId = useId()
  const bodyId = useId()
  // Deleting stays disabled until the user can see what it would unlink.
  const [links, setLinks] = useState<MemberLinks | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const cancel = () => {
    if (!isDeleting) onCancel()
  }
  const dialogRef = useModalA11y(cancel)

  useEffect(() => {
    let cancelled = false
    countMemberLinks(supabase, person.id).then(
      (result) => {
        if (!cancelled) setLinks(result)
      },
      (err: unknown) => {
        console.error('Error checking relationships:', err)
        if (!cancelled) setError(t('relationshipCheckError'))
      }
    )
    return () => {
      cancelled = true
    }
  }, [supabase, person.id, t])

  const handleDelete = async () => {
    setIsDeleting(true)
    setError(null)
    try {
      const result = await deleteLinkedMember(person.id)
      if ('error' in result) {
        setError(result.error)
        return
      }
      memberSearchCache.clear()
      onDeleted()
    } catch (err) {
      console.error('Delete failed:', err)
      setError(t('deleteProfileError'))
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      role='alertdialog'
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      className='items-center justify-center p-4 outline-none open:flex'>
      <div
        className='absolute inset-0 cursor-pointer bg-stone-900/40 backdrop-blur-sm'
        onClick={cancel}
      />
      <div className='relative z-10 w-full max-w-md rounded-2xl border border-stone-200/60 bg-white p-6'>
        <div className='flex items-start gap-4'>
          <div className='mt-1 shrink-0 rounded-full bg-red-100 p-3 text-red-600'>
            <AlertTriangle className='size-6' aria-hidden='true' />
          </div>
          <div className='min-w-0'>
            <h3
              id={titleId}
              className='text-lg font-semibold wrap-break-word text-stone-800'>
              {t('deleteMemberTitle', { name: person.full_name })}
            </h3>
            <div
              id={bodyId}
              aria-live='polite'
              className='mt-2 space-y-2 text-sm text-stone-600'>
              <p>{t('deleteMemberBody')}</p>
              {links && links.total > 0 && (
                <p>{t('deleteMemberLinks', { count: links.total })}</p>
              )}
              {links && links.children > 0 && (
                <p className='font-medium text-red-700'>
                  {t('deleteMemberChildren', { count: links.children })}
                </p>
              )}
            </div>
            {error && (
              <p role='alert' className='mt-3 text-sm text-red-600'>
                {error}
              </p>
            )}
          </div>
        </div>
        <div className='mt-6 flex justify-end gap-3'>
          <button
            type='button'
            onClick={cancel}
            disabled={isDeleting}
            className='btn disabled:cursor-not-allowed disabled:opacity-50'
            data-autofocus>
            {t('cancel')}
          </button>
          <button
            type='button'
            onClick={handleDelete}
            disabled={isDeleting || !links}
            className='inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-red-100 px-4 py-4 text-sm font-medium text-red-800 transition-colors duration-300 hover:bg-red-200 disabled:cursor-not-allowed disabled:opacity-50'>
            {isDeleting ? t('deletingProfile') : t('deleteProfile')}
          </button>
        </div>
      </div>
    </dialog>
  )
}
