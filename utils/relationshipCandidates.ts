import type { RelationshipType } from '@/types'
import type { RelationshipDirection } from '@/utils/relationships/shared'
import {
  compareBirthDates,
  generationMismatch,
  isSameGender,
  type DatedPerson,
  type RelationshipLink
} from '@/utils/relationshipValidation'

/**
 * The generation someone must have to become the parent, spouse or child of a
 * person of `generation`; null when that person's generation is unknown.
 */
export function expectedGeneration(
  direction: RelationshipDirection,
  generation: number | null | undefined
): number | null {
  if (generation == null) return null
  if (direction === 'spouse') return generation
  return direction === 'child' ? generation + 1 : generation - 1
}

/**
 * Members that can be linked to `self` in `direction` without breaking a rule
 * `validateRelationship` checks on saving: not `self`, not already linked, of
 * the matching generation, and not taken:
 * - a spouse is of the other gender, and a woman who has a husband gets no
 *   other one (a man may have several wives);
 * - a biological child has one father and one mother.
 * Members without a generation stay available (saving the link fills it in)
 * but come last; otherwise the given order is kept.
 */
export function relationshipCandidates<T extends DatedPerson>(
  persons: T[],
  self: DatedPerson,
  direction: RelationshipDirection,
  linkedIds: ReadonlySet<string>,
  links: RelationshipLink[],
  childType: RelationshipType = 'biological_child'
): T[] {
  const genderOf = new Map(persons.map((p) => [p.id, p.gender]))
  const married = new Set<string>()
  const parentsOf = new Map<string, Set<string>>()
  for (const { type, person_a, person_b } of links) {
    if (type === 'marriage') married.add(person_a).add(person_b)
    else if (type === 'biological_child')
      parentsOf.set(
        person_b,
        (parentsOf.get(person_b) ?? new Set()).add(person_a)
      )
  }
  const hasHusband = (p: DatedPerson) =>
    p.gender === 'female' && married.has(p.id)
  const parentTaken = (parent: DatedPerson, child: DatedPerson) => {
    if (childType !== 'biological_child') return false
    const parents = [...(parentsOf.get(child.id) ?? [])]
    return (
      parents.length >= 2 ||
      parents.some((id) => isSameGender({ gender: genderOf.get(id) }, parent))
    )
  }

  const fits = (p: T) => {
    if (p.id === self.id || linkedIds.has(p.id)) return false
    if (direction === 'spouse')
      return (
        !isSameGender(self, p) &&
        !hasHusband(self) &&
        !hasHusband(p) &&
        !generationMismatch('marriage', self, p)
      )
    const [parent, child] = direction === 'child' ? [self, p] : [p, self]
    if (generationMismatch('biological_child', parent, child)) return false
    if (parentTaken(parent, child)) return false
    // Saving would refuse a child born before the parent.
    return (compareBirthDates(child, parent) ?? 0) >= 0
  }
  const rank = (p: T) => (p.generation == null ? 1 : 0)
  return persons.filter(fits).sort((a, b) => rank(a) - rank(b))
}
