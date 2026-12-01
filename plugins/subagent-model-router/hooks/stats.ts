// Tiers, list prices and the session report. Pure: no `$`, no I/O.

/** Cheapest first. */
export const TIERS = ['haiku', 'sonnet', 'opus', 'fable'] as const
export type Tier = (typeof TIERS)[number]

export const rank = (tier: Tier): number => TIERS.indexOf(tier)

export const isTier = (value: unknown): value is Tier => TIERS.some(tier => tier === value)

/** The tier a model id or alias belongs to (`claude-opus-5-5[1m]` → opus). */
export const tierOf = (model: string): Tier | undefined => {
  const lower = model.toLowerCase()

  return TIERS.find(tier => lower.includes(tier))
}

export type Usage = {
  input_tokens: number
  output_tokens: number
  cache_read_input_tokens: number
  cache_creation_input_tokens: number
}

type Card = { input: number; output: number; cacheRead: number; cacheWrite: number }

// USD per million tokens, Anthropic list prices checked 2026-12-01. Cache writes at the
// 5-minute rate (1.25x input). Haiku 5.5 has a second card for prompts over 100K tokens.
export const PRICE_DATE = '2026-12-01'
const PRICES: Record<Tier, { small: Card; large?: Card }> = {
  haiku: {
    small: { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
    large: { input: 0.5, output: 2.5, cacheRead: 0.05, cacheWrite: 0.625 },
  },
  sonnet: { small: { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 } },
  opus: { small: { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 } },
  fable: { small: { input: 8, output: 40, cacheRead: 0.2, cacheWrite: 10 } },
}

const LARGE_PROMPT = 100_000

const promptTokens = (usage: Usage): number =>
  usage.input_tokens + usage.cache_read_input_tokens + usage.cache_creation_input_tokens

/**
 * What requests cost on a tier at list price. `isOneRequest` is false for a run's summed
 * counts, which are not one prompt and so never pick the long-prompt card.
 */
export const cost = (tier: Tier, usage: Usage, isOneRequest = true): number => {
  const card = PRICES[tier]
  const price = isOneRequest && card.large !== undefined && promptTokens(usage) > LARGE_PROMPT ? card.large : card.small

  return (
    (usage.input_tokens * price.input +
      usage.output_tokens * price.output +
      usage.cache_read_input_tokens * price.cacheRead +
      usage.cache_creation_input_tokens * price.cacheWrite) /
    1_000_000
  )
}

/** A run's cost on a tier: request by request when the steps were seen, else from the summed counts. */
export const runCost = (tier: Tier, steps: readonly Usage[], summed: Usage | undefined): number | undefined => {
  if (steps.length > 0) return steps.reduce((total, step) => total + cost(tier, step), 0)

  return summed === undefined ? undefined : cost(tier, summed, false)
}

/** 'moved' (cheaper), 'upgraded' (approved), 'kept' (main model), 'declined' (upgrade turned down or off). */
export type Outcome = 'moved' | 'upgraded' | 'kept' | 'declined'

export type Pick = {
  description: string
  subagentType: string
  /** The parent's tier: what the subagent would have run on. */
  main: Tier
  /** The tier it runs on. */
  ran: Tier
  outcome: Outcome
  reason: string
  /** Set once the run ends: the run priced on `main` and on `ran`. */
  costOnMain?: number
  costOnRan?: number
}

/** Every classifier call this session, how many gave no usable answer, and what they all cost. */
export type ClassifierSpend = { calls: number; failed: number; cost: number }

const money = (value: number): string => `${value < 0 ? '-' : ''}$${Math.abs(value).toFixed(4)}`

const describe = (pick: Pick): string => {
  const route = pick.ran === pick.main ? `kept ${pick.main}` : `${pick.main} → ${pick.ran}`
  const what = pick.outcome === 'declined' ? `${route} (upgrade declined)` : route
  const priced =
    pick.costOnMain === undefined || pick.costOnRan === undefined
      ? 'running'
      : `${money(pick.costOnRan)} instead of ${money(pick.costOnMain)}`

  return `- ${pick.subagentType} "${pick.description}": ${what}, ${priced}. ${pick.reason}`
}

/** The /subagent-router report for this session. */
export const summarize = (picks: readonly Pick[], classifier: ClassifierSpend, recent = 10): string => {
  if (classifier.calls === 0) return 'Subagent model router: no subagents routed in this session yet.'

  const finished = picks.filter(pick => pick.costOnMain !== undefined && pick.costOnRan !== undefined)
  const saved = finished.reduce((total, pick) => total + (pick.costOnMain ?? 0) - (pick.costOnRan ?? 0), 0)
  const count = (outcome: Outcome) => picks.filter(pick => pick.outcome === outcome).length
  const failed = classifier.failed > 0 ? ` (${classifier.failed} gave no usable answer)` : ''

  return [
    `Subagent model router, this session: ${picks.length} routed, ${count('moved')} moved cheaper, ${count('kept')} kept, ${count('upgraded')} upgraded, ${count('declined')} upgrades declined.`,
    `Estimated saving on ${finished.length} finished runs: ${money(saved)}; ${classifier.calls} classifier calls${failed}: ${money(classifier.cost)}; net: ${money(saved - classifier.cost)}.`,
    `Estimate only: each run's own tokens priced on both models at list price (${PRICE_DATE}); a different model may use a different number of tokens.`,
    ...(picks.length > 0 ? ['', `Last ${Math.min(recent, picks.length)}:`, ...picks.slice(-recent).map(describe)] : []),
  ].join('\n')
}
