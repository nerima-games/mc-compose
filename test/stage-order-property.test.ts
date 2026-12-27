import { describe, expect, it } from '@effect/vitest'
import { Result } from 'effect'
import * as fc from 'fast-check'
import { resolveStageOrder, StageId } from '../src/domain/stage-order'

describe('stage order properties', () => {
  it('returns every registered stage exactly once when resolution succeeds', () => {
    const ids = ['a', 'b', 'c', 'd'].map(StageId)
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 0, max: 15 })),
        fc.boolean(),
        (generatedEdges, forceCycle) => {
          const edges = new Set(forceCycle ? [...generatedEdges, 1, 4] : generatedEdges)
          const constraints = ids.map((id, index) => ({
            id,
            after: ids.filter((_, dependency) => edges.has(index * ids.length + dependency)),
          }))
          const result = resolveStageOrder(constraints)
          if (Result.isSuccess(result)) {
            expect(forceCycle).toBe(false)
            expect([...result.success.order].sort()).toStrictEqual([...ids].sort())
          } else {
            expect(result.failure._tag).toBe('StageCycle')
          }
        },
      ),
      { numRuns: 1000 },
    )
  })
})
