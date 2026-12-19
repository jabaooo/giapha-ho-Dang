'use client'

import { useEffect, useMemo, useState } from 'react'

import AddRelationshipForm, {
  PickerPerson
} from '@/components/relationship/AddRelationshipForm'
import RelationshipErrorBanner from '@/components/relationship/RelationshipErrorBanner'
import { useI18n } from '@/lib/i18n/useI18n'
import { Person, RelationshipType } from '@/types'
import { PERSON_PICKER_COLUMNS } from '@/utils/personColumns'
import {
  expectedGeneration,
  relationshipCandidates
} from '@/utils/relationshipCandidates'
import { addRelationshipWithTargetSync } from '@/utils/relationshipMutations'
import type { RelationshipDirection } from '@/utils/relationships/shared'
import {
  isMarriedWoman,
  RELATIONSHIP_WARNING_KEYS,
  relationshipErrorKey,
  RelationshipValidationError,
  RelationshipWarningError,
  type RelationshipLink
} from '@/utils/relationshipValidation'
import { searchPersons } from '@/utils/search'
import { createClient } from '@/utils/supabase/client'
import { fetchAllRows } from '@/utils/supabase/fetchAll'
import { PersonNotUpdatedError } from '@/utils/writeErrors'

interface AddRelationshipSectionProps {
  person: Person
  /** The relationship chosen when the form opens. */
  initialDirection: RelationshipDirection
  /** Members who already are a parent, spouse or child of `person`. */
  linkedIds: ReadonlySet<string>
  onClose: () => void
  /** Called after saving; `warning` is set when only part of it succeeded. */
  onSaved: (warning?: string) => void
  /** Opens the form that creates a new child or spouse instead. */
  onCreateNew: (direction: 'child' | 'spouse') => void
}

// Mounted only while open, so every opening starts empty.
export default function AddRelationshipSection({
  person,
  initialDirection,
  linkedIds,
  onClose,
  onSaved,
  onCreateNew
}: AddRelationshipSectionProps) {
  const { t } = useI18n()
  const supabase = createClient()
  const personId = person.id

  const [newRelType, setNewRelType] =
    useState<RelationshipType>('biological_child')
  const [direction, setDirection] =
    useState<RelationshipDirection>(initialDirection)
  const [newRelNote, setNewRelNote] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [allPersons, setAllPersons] = useState<PickerPerson[] | null>(null)
  const [links, setLinks] = useState<RelationshipLink[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null)
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // A link that only looks wrong: shown with a button to add it anyway.
  const [pendingWarning, setPendingWarning] = useState<string | null>(null)

  const showError = (message: string) => {
    setError(message)
    setTimeout(() => setError(null), 5000)
  }

  // The name list loads once per opening; typing filters it locally so
  // "nguyen van duc" finds "Nguyễn Văn Đức" (the database has no unaccent).
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoadError(null)
      const [all, allLinks] = await Promise.all([
        fetchAllRows<PickerPerson>((from, to) =>
          supabase
            .from('persons')
            .select(PERSON_PICKER_COLUMNS)
            .order('full_name')
            .order('id')
            .range(from, to)
        ),
        // Who is already married or has a father and mother
        fetchAllRows<RelationshipLink>((from, to) =>
          supabase
            .from('relationships')
            .select('person_a, person_b, type')
            .in('type', ['marriage', 'biological_child'])
            .order('id')
            .range(from, to)
        )
      ])
      if (cancelled) return
      const failure = all.error ?? allLinks.error
      if (failure) {
        setLoadError(failure.message)
        return
      }
      setLinks(allLinks.data)
      setAllPersons(all.data)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [supabase, reloadKey])

  // The loaded row of the person: the prop may predate a generation that an
  // earlier link filled in.
  const self = allPersons?.find((p) => p.id === personId) ?? person
  const candidates = useMemo(
    () =>
      relationshipCandidates(
        allPersons ?? [],
        self,
        direction,
        linkedIds,
        links,
        newRelType
      ),
    [allPersons, self, direction, linkedIds, links, newRelType]
  )
  // She can get no other husband, neither picked nor newly created.
  const hasHusband = direction === 'spouse' && isMarriedWoman(self, links)
  const options = useMemo(
    () =>
      searchTerm.trim()
        ? searchPersons(candidates, searchTerm, candidates.length)
        : candidates,
    [candidates, searchTerm]
  )

  const handleTargetSelect = (p: PickerPerson) => {
    setSelectedTargetId(p.id)
    setSearchTerm(p.full_name)
  }

  // The list depends on the relationship, so a choice made for another one
  // no longer holds; typed text that chose nobody is kept.
  const clearChoice = () => {
    if (selectedTargetId) setSearchTerm('')
    setSelectedTargetId(null)
    setPendingWarning(null)
    setError(null)
  }
  const handleDirectionChange = (value: RelationshipDirection) => {
    setDirection(value)
    clearChoice()
  }
  const handleTypeChange = (value: RelationshipType) => {
    setNewRelType(value)
    clearChoice()
  }

  const handleSave = async (acceptWarnings = false) => {
    if (!selectedTargetId) return
    setProcessing(true)
    setError(null)
    setPendingWarning(null)

    try {
      const { targetUpdateError } = await addRelationshipWithTargetSync(
        supabase,
        {
          personId,
          selectedTargetId,
          direction,
          relType: newRelType,
          note: newRelNote,
          person: { ...person, generation: self.generation },
          acceptWarnings
        }
      )

      onClose()
      onSaved(
        targetUpdateError
          ? t('relationshipSavedTargetNotUpdated', {
              error:
                targetUpdateError instanceof PersonNotUpdatedError
                  ? t('personNotUpdatedShort')
                  : targetUpdateError
            })
          : undefined
      )
    } catch (err: unknown) {
      if (err instanceof RelationshipWarningError) {
        setPendingWarning(t(RELATIONSHIP_WARNING_KEYS[err.issue]))
        return
      }
      if (err instanceof RelationshipValidationError) {
        showError(t(relationshipErrorKey(err.code)))
        return
      }
      const e = err as Error
      showError(t('relationshipAddError', { error: e.message }))
    } finally {
      setProcessing(false)
    }
  }

  return (
    <>
      {loadError && (
        <RelationshipErrorBanner
          error={t('relationshipSearchLoadError', { error: loadError })}
          onDismiss={() => setReloadKey((k) => k + 1)}
        />
      )}
      {error && (
        <RelationshipErrorBanner
          error={error}
          onDismiss={() => setError(null)}
        />
      )}
      {pendingWarning && (
        <div className='flex items-center justify-between gap-3'>
          <div className='min-w-0 flex-1'>
            <RelationshipErrorBanner
              tone='warning'
              error={pendingWarning}
              onDismiss={() => setPendingWarning(null)}
            />
          </div>
          <button
            type='button'
            onClick={() => handleSave(true)}
            disabled={processing}
            className='btn mt-4 shrink-0'>
            {t('continueAction')}
          </button>
        </div>
      )}
      <AddRelationshipForm
        newRelNote={newRelNote}
        onNoteChange={setNewRelNote}
        personName={person.full_name}
        direction={direction}
        onDirectionChange={handleDirectionChange}
        newRelType={newRelType}
        onTypeChange={handleTypeChange}
        searchTerm={searchTerm}
        onSearchTermChange={(value) => {
          setSearchTerm(value)
          // The text no longer names the chosen person.
          setSelectedTargetId(null)
          setPendingWarning(null)
        }}
        options={options}
        emptyText={t(
          hasHusband ? 'relationshipWifeAlreadyMarried' : 'pickerNoCandidates'
        )}
        generation={expectedGeneration(direction, self.generation)}
        loading={allPersons === null}
        selectedTargetId={selectedTargetId}
        onTargetSelect={handleTargetSelect}
        processing={processing}
        onSave={() => handleSave()}
        onCancel={onClose}
        onCreateNew={
          direction === 'parent' || hasHusband
            ? undefined
            : () => onCreateNew(direction)
        }
      />
    </>
  )
}
