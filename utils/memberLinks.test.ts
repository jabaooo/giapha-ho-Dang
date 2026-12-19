import { describe, expect, test } from 'bun:test'

import { fakeSupabase } from '@/utils/testing/fakeSupabase'

import { countMemberLinks } from './memberLinks'

describe('countMemberLinks', () => {
  test('counts children apart from parents and spouses', async () => {
    const { client } = fakeSupabase(() => ({
      data: [
        { type: 'biological_child', person_a: 'father' },
        { type: 'marriage', person_a: 'p1' },
        { type: 'biological_child', person_a: 'p1' },
        { type: 'adopted_child', person_a: 'p1' }
      ]
    }))
    expect(await countMemberLinks(client, 'p1')).toEqual({
      total: 4,
      children: 2
    })
  })

  test('throws when the relationships cannot be read', async () => {
    const { client } = fakeSupabase(() => ({ error: { message: 'down' } }))
    await expect(countMemberLinks(client, 'p1')).rejects.toBeDefined()
  })
})
