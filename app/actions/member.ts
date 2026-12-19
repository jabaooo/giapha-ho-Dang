'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { getServerTranslations } from '@/lib/i18n/server'
import { deleteMember } from '@/utils/deleteMember'
import {
  applyGenerationUpdates,
  buildDescendantGenerationUpdates,
  collectDescendants
} from '@/utils/generationUpdates'
import { fetchAllRows, fetchInChunks } from '@/utils/supabase/fetchAll'
import { getProfile, getSupabase, getUser } from '@/utils/supabase/queries'
import { isUuid } from '@/utils/uuid'
import { PersonNotDeletedError } from '@/utils/writeErrors'

interface DeleteAccess {
  supabase: Awaited<ReturnType<typeof getSupabase>>
  t: Awaited<ReturnType<typeof getServerTranslations>>['t']
}

// Who may delete a member: an active admin or editor. Nothing is queried
// for anyone else.
async function authorizeMemberDelete(
  memberId: string
): Promise<DeleteAccess | { error: string }> {
  const [user, { t }] = await Promise.all([getUser(), getServerTranslations()])

  if (!user) {
    return { error: t('memberDeleteAccessDenied') }
  }

  if (!isUuid(memberId)) {
    return { error: t('invalidProfile') }
  }

  const [profile, supabase] = await Promise.all([getProfile(), getSupabase()])

  if (
    !profile?.is_active ||
    (profile.role !== 'admin' && profile.role !== 'editor')
  ) {
    return {
      error: t('memberDeleteAccessDenied')
    }
  }

  return { supabase, t }
}

/** Deletes the row, then its avatar file; returns the error text, if any. */
async function removeMember({ supabase, t }: DeleteAccess, memberId: string) {
  try {
    await deleteMember(supabase, memberId)
    return null
  } catch (err) {
    if (err instanceof PersonNotDeletedError) {
      return t('memberDeleteAccessDenied')
    }
    console.error('Error deleting person:', err)
    return t('memberDeleteError')
  }
}

/**
 * Deletes a member together with their relationships (`ON DELETE CASCADE`, so
 * one statement does both). The caller has shown what gets unlinked. Returns
 * instead of redirecting, so the tree keeps its view and root.
 */
export async function deleteLinkedMember(
  memberId: string
): Promise<{ success: true } | { error: string }> {
  const access = await authorizeMemberDelete(memberId)
  if ('error' in access) return access

  const error = await removeMember(access, memberId)
  if (error) return { error }

  revalidatePath('/dashboard/members')
  return { success: true }
}

export async function deleteMemberProfile(memberId: string) {
  // 1. Check access
  const access = await authorizeMemberDelete(memberId)
  if ('error' in access) return access
  const { supabase, t } = access

  // 2. Check for existing relationships
  const { data: relationships, error: relationshipError } = await supabase
    .from('relationships')
    .select('id')
    .or(`person_a.eq.${memberId},person_b.eq.${memberId}`)
    .limit(1)

  if (relationshipError) {
    console.error('Error checking relationships:', relationshipError)
    return { error: t('relationshipCheckError') }
  }

  if (relationships && relationships.length > 0) {
    return {
      error: t('memberHasRelationships')
    }
  }

  // 3. Delete the member row, then its avatar file
  const error = await removeMember(access, memberId)
  if (error) return { error }

  // 4. Revalidate and redirect
  revalidatePath('/dashboard/members')
  redirect('/dashboard/members')
}

export async function updateDescendantGenerationsAction(
  personId: string,
  generationDelta: number
) {
  const [user, { t }] = await Promise.all([getUser(), getServerTranslations()])

  if (!user) {
    return { error: t('memberEditAccessDenied') }
  }

  if (!isUuid(personId)) {
    return { error: t('invalidProfile') }
  }

  if (
    generationDelta === 0 ||
    !Number.isInteger(generationDelta) ||
    Math.abs(generationDelta) > 100
  ) {
    return generationDelta === 0
      ? { success: true }
      : { error: t('invalidGenerationDelta') }
  }

  const [profile, supabase] = await Promise.all([getProfile(), getSupabase()])

  if (
    !profile?.is_active ||
    (profile.role !== 'admin' && profile.role !== 'editor')
  ) {
    return {
      error: t('memberEditAccessDenied')
    }
  }

  // 1. Fetch all parent-child relationships
  const { data: relationships, error: relError } = await fetchAllRows<{
    person_a: string
    person_b: string
    type: string
  }>((from, to) =>
    supabase
      .from('relationships')
      .select('person_a, person_b, type')
      .in('type', ['biological_child', 'adopted_child'])
      .order('id')
      .range(from, to)
  )

  if (relError) {
    console.error('Error fetching relationships:', relError)
    return { error: t('relationshipsFetchError') }
  }

  // 2. Find all descendants
  const descendantIds = collectDescendants(relationships, personId)
  if (descendantIds.length === 0) return { success: true }

  // 3. Fetch current generations of descendants
  const { data: persons, error: personsError } = await fetchInChunks<
    string,
    { id: string; generation: number | null }
  >(descendantIds, (ids) =>
    supabase.from('persons').select('id, generation').in('id', ids)
  )

  if (personsError) {
    console.error('Error fetching persons:', personsError)
    return { error: t('generationsFetchError') }
  }

  // 4. Save all new generations at once, in one transaction.
  const result = await applyGenerationUpdates(
    supabase,
    buildDescendantGenerationUpdates(persons, generationDelta)
  )

  if (!result.ok) {
    console.error('Error updating descendant generations:', result.error)
    return {
      error: result.legacy
        ? `${t('descendantGenerationUpdateError')} ${t('generationUpgradeDatabase')}`
        : t('generationTransactionError', { error: result.error })
    }
  }

  if (result.legacy) {
    return { success: true, warning: t('generationUpgradeDatabase') }
  }

  return { success: true }
}
