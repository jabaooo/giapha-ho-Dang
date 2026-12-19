import type { SupabaseClient } from '@supabase/supabase-js'

import type { Relationship } from '@/types'

export interface MemberLinks {
  /** Every relationship of the member: parents, spouses and children. */
  total: number
  children: number
}

/** Counts the relationships that deleting a member would remove. */
export async function countMemberLinks(
  supabase: SupabaseClient,
  memberId: string
): Promise<MemberLinks> {
  const { data, error } = await supabase
    .from('relationships')
    .select('type, person_a')
    .or(`person_a.eq.${memberId},person_b.eq.${memberId}`)
  if (error) throw error

  const rows = (data ?? []) as Pick<Relationship, 'type' | 'person_a'>[]
  return {
    total: rows.length,
    // person_a is the parent of a child relationship
    children: rows.filter(
      (r) => r.type !== 'marriage' && r.person_a === memberId
    ).length
  }
}
