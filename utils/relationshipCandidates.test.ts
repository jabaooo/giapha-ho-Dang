import { describe, expect, test } from 'bun:test'

import {
  expectedGeneration,
  relationshipCandidates
} from './relationshipCandidates'

const person = (
  id: string,
  generation: number | null,
  gender = 'male',
  birth_year: number | null = null
) => ({ id, generation, gender, birth_year })

const self = person('self', 2, 'male', 1900)
const ids = (list: { id: string }[]) => list.map((p) => p.id)
const none = new Set<string>()

describe('relationshipCandidates', () => {
  const persons = [
    self,
    person('unknown', null, 'female'),
    person('grandfather', 0),
    person('father', 1),
    person('brother', 2),
    person('wife', 2, 'female'),
    person('son', 3),
    person('grandson', 4)
  ]

  test('spouses are of the same generation and the other gender', () => {
    expect(
      ids(relationshipCandidates(persons, self, 'spouse', none, []))
    ).toEqual(['wife', 'unknown'])
  })

  test('parents are one generation up, children one down', () => {
    expect(
      ids(relationshipCandidates(persons, self, 'parent', none, []))
    ).toEqual(['father', 'unknown'])
    expect(
      ids(relationshipCandidates(persons, self, 'child', none, []))
    ).toEqual(['son', 'unknown'])
  })

  test('leaves out members who are already linked', () => {
    const linked = new Set(['wife'])
    expect(
      ids(relationshipCandidates(persons, self, 'spouse', linked, []))
    ).not.toContain('wife')
  })

  test('leaves out a child born before the parent', () => {
    const list = [
      person('older', 3, 'male', 1890),
      person('ok', 3, 'male', 1925)
    ]
    expect(ids(relationshipCandidates(list, self, 'child', none, []))).toEqual([
      'ok'
    ])
  })

  test('an unknown own generation allows everyone else', () => {
    const unknown = person('self', null, 'other')
    expect(
      relationshipCandidates(persons, unknown, 'spouse', none, [])
    ).toHaveLength(persons.length - 1)
  })

  const link = (person_a: string, person_b: string, type: string) => ({
    person_a,
    person_b,
    type
  })

  test('a married woman is taken, a married man may take another wife', () => {
    const links = [link('brother', 'wife', 'marriage')]
    const list = (who: typeof self) =>
      ids(relationshipCandidates(persons, who, 'spouse', none, links))
    expect(list(self)).toEqual(['unknown'])
    expect(list(person('wife', 2, 'female'))).toEqual([])
    expect(list(person('other', 2, 'female'))).toContain('brother')
  })

  test('a biological child has one father and one mother', () => {
    const links = [link('brother', 'son', 'biological_child')]
    const list = (who: typeof self, type?: 'adopted_child') =>
      ids(relationshipCandidates(persons, who, 'child', none, links, type))
    expect(list(self)).not.toContain('son')
    expect(list(person('wife', 2, 'female'))).toContain('son')
    expect(list(self, 'adopted_child')).toContain('son')
  })

  test('someone with a father is offered no second one', () => {
    const links = [link('grandfather', 'self', 'biological_child')]
    expect(
      ids(relationshipCandidates(persons, self, 'parent', none, links))
    ).toEqual(['unknown'])
  })
})

test('expectedGeneration', () => {
  expect(expectedGeneration('spouse', 2)).toBe(2)
  expect(expectedGeneration('parent', 2)).toBe(1)
  expect(expectedGeneration('child', 2)).toBe(3)
  expect(expectedGeneration('child', null)).toBeNull()
})
