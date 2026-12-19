'use client'

import { useId, useState } from 'react'

import { useI18n } from '@/lib/i18n/useI18n'
import { Person, RelationshipType } from '@/types'
import { formatDisplayDate } from '@/utils/dateHelpers'
import { MAX_NOTE } from '@/utils/limits'
import { isImeComposing, pickerKeyNavigation } from '@/utils/pickerNavigation'
import type { RelationshipDirection } from '@/utils/relationships/shared'

interface AddRelationshipFormProps {
  newRelNote: string
  onNoteChange: (value: string) => void
  personName: string
  direction: RelationshipDirection
  onDirectionChange: (value: RelationshipDirection) => void
  newRelType: RelationshipType
  onTypeChange: (value: RelationshipType) => void
  searchTerm: string
  onSearchTermChange: (value: string) => void
  /** Members that fit, already filtered by `searchTerm`. */
  options: PickerPerson[]
  /** Why nobody is listed, when no text is typed. */
  emptyText: string
  /** The generation the listed members have, when it is known. */
  generation: number | null
  loading: boolean
  selectedTargetId: string | null
  onTargetSelect: (person: PickerPerson) => void
  processing: boolean
  onSave: () => void
  onCancel: () => void
  /** Opens the form that creates a new person; absent when there is none. */
  onCreateNew?: () => void
}

/** The few person fields the relationship picker lists and needs to choose one. */
export type PickerPerson = Pick<
  Person,
  | 'id'
  | 'full_name'
  | 'gender'
  | 'birth_year'
  | 'birth_month'
  | 'birth_day'
  | 'other_names'
  | 'generation'
>

export default function AddRelationshipForm({
  newRelNote,
  onNoteChange,
  personName,
  direction,
  onDirectionChange,
  newRelType,
  onTypeChange,
  searchTerm,
  onSearchTermChange,
  options,
  emptyText,
  generation,
  loading,
  selectedTargetId,
  onTargetSelect,
  processing,
  onSave,
  onCancel,
  onCreateNew
}: AddRelationshipFormProps) {
  const { t } = useI18n()
  const listId = useId()
  const [active, setActive] = useState(0)
  // Escape or a choice hides the list until the text changes again.
  const [dismissed, setDismissed] = useState(false)

  const listOpen = !dismissed && !selectedTargetId && options.length > 0
  const optionId = (i: number) => `${listId}-opt-${i}`

  const choose = (p: PickerPerson) => {
    onTargetSelect(p)
    setDismissed(true)
  }

  const onSearchKeyDown = (e: React.KeyboardEvent) => {
    if (!listOpen || isImeComposing(e)) return
    const result = pickerKeyNavigation(e.key, active, options.length)
    if (!result.handled) return
    e.preventDefault()
    setActive(Math.max(result.active, 0))
    if (result.action === 'close') setDismissed(true)
    else if (result.action === 'select') choose(options[result.active])
  }

  return (
    <div className='mt-4 rounded-xl border border-stone-200 bg-stone-50/50 p-4 sm:p-5'>
      <h4 className='mb-3 text-base font-semibold text-stone-800'>
        {t('addRelationship')}
      </h4>

      <div className='space-y-3'>
        <div>
          <label
            htmlFor='rel-direction'
            className='mb-1 block text-sm font-medium text-stone-600'>
            {t('relationshipRole', { name: personName })}
          </label>
          <select
            id='rel-direction'
            name='rel-direction'
            value={direction}
            onChange={(e) => {
              onDirectionChange(e.target.value as RelationshipDirection)
              setActive(0)
              setDismissed(false)
            }}
            className='block w-full max-w-full rounded-lg border border-stone-300 bg-white p-2 text-sm text-stone-900 transition-colors focus:border-amber-500 focus:ring-amber-500 sm:p-2.5'>
            <option value='spouse'>{t('relationSpouse')}</option>
            <option value='child'>{t('relationChild')}</option>
            <option value='parent'>{t('relationParent')}</option>
          </select>
        </div>

        <div>
          <label
            htmlFor='rel-search'
            className='mb-1 block text-sm font-medium text-stone-600'>
            {t('pickExistingMember')}
          </label>
          <input
            id='rel-search'
            name='rel-search'
            type='text'
            placeholder={t('pickExistingPlaceholder')}
            value={searchTerm}
            role='combobox'
            aria-expanded={listOpen}
            aria-controls={listId}
            aria-autocomplete='list'
            aria-activedescendant={listOpen ? optionId(active) : undefined}
            autoComplete='off'
            onKeyDown={onSearchKeyDown}
            onChange={(e) => {
              onSearchTermChange(e.target.value)
              setActive(0)
              setDismissed(false)
            }}
            onClick={() => setDismissed(false)}
            className='block w-full rounded-lg border border-stone-300 bg-white p-2 text-sm text-stone-900 placeholder-stone-500 transition-colors focus:border-amber-500 focus:ring-amber-500 sm:p-2.5'
          />
          {/* Search Results Dropdown */}
          {listOpen && (
            <div className='mt-2 max-h-62.5 overflow-y-auto rounded-md border border-stone-200 bg-white'>
              <div
                id={`${listId}-label`}
                className='sticky top-0 z-10 border-b border-stone-200 bg-stone-100 px-3 py-1.5 text-sm font-medium text-stone-500'>
                {generation == null
                  ? t('pickerAnyGeneration')
                  : t('pickerGeneration', { n: generation })}
              </div>
              <ul
                id={listId}
                role='listbox'
                aria-labelledby={`${listId}-label`}>
                {options.map((p, i) => (
                  <li
                    key={p.id}
                    id={optionId(i)}
                    role='option'
                    aria-selected={i === active}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => choose(p)}
                    className={`flex cursor-pointer items-center justify-between border-b border-stone-100 px-3 py-2 text-sm last:border-0 hover:bg-amber-50 ${
                      i === active ? 'bg-amber-50' : ''
                    }`}>
                    <div className='flex items-center gap-2'>
                      <span
                        aria-hidden='true'
                        className={`flex size-3 shrink-0 items-center justify-center rounded-full text-sm font-medium text-white ${
                          p.gender === 'male'
                            ? 'bg-sky-500'
                            : p.gender === 'female'
                              ? 'bg-rose-500'
                              : 'bg-stone-400'
                        }`}>
                        {p.gender === 'male'
                          ? '♂'
                          : p.gender === 'female'
                            ? '♀'
                            : '?'}
                      </span>
                      <span className='font-medium text-stone-800'>
                        {p.full_name}
                      </span>
                    </div>
                    <span className='text-right text-sm text-stone-500'>
                      {p.generation == null
                        ? t('lineageBookUnknownGeneration')
                        : t('filterGeneration', { n: p.generation })}
                      {p.birth_year != null &&
                        ` · ${formatDisplayDate(
                          p.birth_year,
                          p.birth_month,
                          p.birth_day,
                          t
                        )}`}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p role='status' aria-live='polite' className='sr-only'>
            {listOpen ? t('pickerResultsCount', { count: options.length }) : ''}
          </p>
          {loading && (
            <p role='status' className='mt-2 text-sm text-stone-500'>
              {t('loadingMember')}
            </p>
          )}
          {!loading && !selectedTargetId && options.length === 0 && (
            <p role='status' className='mt-2 text-sm text-stone-600'>
              {searchTerm.trim() ? t('noSearchResults') : emptyText}
            </p>
          )}
          {selectedTargetId && (
            <p className='mt-1 text-sm text-green-600'>
              {t('selectedPerson', { name: searchTerm })}
            </p>
          )}
        </div>

        {/* Child Type Sub-selection */}
        {direction !== 'spouse' && (
          <div>
            <label
              htmlFor='rel-type'
              className='mb-1 block text-sm font-medium text-stone-600'>
              {t('relationshipDetails')}
            </label>
            <select
              id='rel-type'
              name='rel-type'
              value={newRelType}
              onChange={(e) => onTypeChange(e.target.value as RelationshipType)}
              className='block w-full max-w-full rounded-lg border border-stone-300 bg-white p-2 text-sm text-stone-900 transition-colors focus:border-amber-500 focus:ring-amber-500 sm:p-2.5'>
              <option value='biological_child'>{t('biologicalChild')}</option>
              <option value='adopted_child'>{t('adoptedChild')}</option>
            </select>
          </div>
        )}

        <div>
          <label
            htmlFor='rel-note'
            className='mb-1 block text-sm font-medium text-stone-600'>
            {t('relationshipNote')}
          </label>
          <input
            id='rel-note'
            name='rel-note'
            type='text'
            placeholder={t('relationshipNotePlaceholder')}
            maxLength={MAX_NOTE}
            value={newRelNote}
            onChange={(e) => onNoteChange(e.target.value)}
            className='block w-full rounded-lg border border-stone-300 bg-white p-2 text-sm text-stone-900 placeholder-stone-500 transition-colors focus:border-amber-500 focus:ring-amber-500 sm:p-2.5'
          />
        </div>

        <div className='flex gap-2 pt-2'>
          <button
            onClick={onSave}
            disabled={!selectedTargetId || processing}
            className='flex-1 rounded-md bg-amber-700 py-2 text-sm font-medium text-white transition-colors hover:bg-amber-800 disabled:opacity-50 sm:rounded-lg sm:py-2.5'>
            {processing ? t('saving') : t('save')}
          </button>
          <button
            onClick={onCancel}
            className='rounded-md border border-stone-300 bg-white px-4 py-2 text-sm text-stone-700 transition-colors hover:bg-stone-50 sm:rounded-lg sm:py-2.5'>
            {t('cancel')}
          </button>
        </div>
        {onCreateNew && (
          <button
            type='button'
            onClick={onCreateNew}
            className='text-sm font-medium text-amber-700 underline hover:text-amber-800'>
            {t('createNewMember')}
          </button>
        )}
      </div>
    </div>
  )
}
