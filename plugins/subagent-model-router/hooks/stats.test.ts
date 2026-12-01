import { expect, test } from 'claude-code/testing'
import { cost, runCost } from './stats'

// Dollars to whole micro-dollars, so float noise cannot fail a comparison.
const micro = (value: number | undefined) => (value === undefined ? undefined : Math.round(value * 1_000_000))

const usage = (input: number, output: number, cacheRead = 0, cacheWrite = 0) => ({
  input_tokens: input,
  output_tokens: output,
  cache_read_input_tokens: cacheRead,
  cache_creation_input_tokens: cacheWrite,
})

test('a request is priced at list price per million tokens', async () => {
  expect(micro(cost('opus', usage(1_000_000, 1_000_000)))).toBe(micro(24))
  expect(micro(cost('sonnet', usage(0, 0, 1_000_000, 1_000_000)))).toBe(micro(2.6))
})

test('a haiku prompt over 100K tokens uses the long-prompt card', async () => {
  expect(micro(cost('haiku', usage(50_000, 0)))).toBe(micro(0.005))
  expect(micro(cost('haiku', usage(200_000, 0)))).toBe(micro(0.1))
})

test('summed run counts never pick the long-prompt card', async () => {
  expect(micro(runCost('haiku', [], usage(200_000, 0)))).toBe(micro(0.02))
  expect(micro(runCost('haiku', [usage(200_000, 0)], usage(200_000, 0)))).toBe(micro(0.1))
  expect(runCost('haiku', [], undefined)).toBeUndefined()
})
