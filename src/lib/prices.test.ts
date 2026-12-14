import { describe, expect, it } from 'vitest'
import fixture from '@/data/openrouter.fixture.json'
import { PROVIDERS, isHealthy, normalizeModels, roundPrice } from '@/lib/prices'
import type { ProviderDetails } from '@/types/util'

const models = normalizeModels(fixture)

function rows(count: number): ProviderDetails[] {
  return Array.from({ length: count }, (_, index) => ({
    name: 'OpenAI' as const,
    model: `model-${index}`,
    price: {
      inputCostInDollarsPerMillionTokens: 1,
      outputCostInDollarsPerMillionTokens: 1,
    },
  }))
}

function find(name: string, model: string) {
  return models.find((entry) => entry.name === name && entry.model === model)
}

describe('normalizeModels', () => {
  it('keeps only the nine supported providers', () => {
    expect(models.some((entry) => entry.model.includes('Mistral'))).toBe(false)
  })

  it('drops colon variants', () => {
    expect(models.filter((entry) => entry.name === 'OpenAI')).toHaveLength(2)
  })

  it('drops models that cannot emit text', () => {
    expect(models.some((entry) => entry.model.includes('Gemini Image'))).toBe(false)
  })

  it('drops zero-priced models', () => {
    expect(
      models.every(
        (entry) =>
          entry.price.inputCostInDollarsPerMillionTokens > 0 &&
          entry.price.outputCostInDollarsPerMillionTokens > 0,
      ),
    ).toBe(true)
    expect(models.some((entry) => entry.model.startsWith('GPT Free'))).toBe(false)
    expect(models.some((entry) => entry.model.startsWith('GPT Zero'))).toBe(false)
  })

  it('converts per-token to per-million', () => {
    expect(find('OpenAI', 'GPT-6.3 Astra (<= 272K)')?.price).toEqual({
      inputCostInDollarsPerMillionTokens: 8,
      outputCostInDollarsPerMillionTokens: 40,
    })
  })

  it('rounds to four decimals', () => {
    expect(find('Google', 'Gemini 3.8 Flash')?.price).toEqual({
      inputCostInDollarsPerMillionTokens: 0.825,
      outputCostInDollarsPerMillionTokens: 3.3,
    })
  })

  it('strips the brand prefix', () => {
    expect(models.some((entry) => entry.model === 'Grok 4.7')).toBe(true)
    expect(models.some((entry) => entry.model.includes('SpaceXSI'))).toBe(false)
  })

  it('keeps a name with no brand prefix', () => {
    expect(models.some((entry) => entry.model === 'Gemini 3.8 Flash')).toBe(true)
  })

  it('splits token tiers into labelled rows', () => {
    expect(find('MiniMax', 'MiniMax M4 (<= 200K)')?.price).toEqual({
      inputCostInDollarsPerMillionTokens: 0.8,
      outputCostInDollarsPerMillionTokens: 4,
    })
    expect(find('MiniMax', 'MiniMax M4 (> 200K)')?.price).toEqual({
      inputCostInDollarsPerMillionTokens: 1.6,
      outputCostInDollarsPerMillionTokens: 8,
    })
  })

  it('emits every tier sorted ascending', () => {
    expect(
      models.filter((entry) => entry.name === 'Z.ai').map((entry) => entry.model),
    ).toEqual([
      'GLM 5.4 Tiers (<= 100K)',
      'GLM 5.4 Tiers (> 100K)',
      'GLM 5.4 Tiers (> 500K)',
    ])
  })

  it('ignores time-window overrides', () => {
    const grok = models.filter((entry) => entry.model.startsWith('Grok 4.7'))
    expect(grok).toHaveLength(1)
    expect(grok[0].price).toEqual({
      inputCostInDollarsPerMillionTokens: 2,
      outputCostInDollarsPerMillionTokens: 10,
    })
  })

  it('keeps provider display order and sorts models within it', () => {
    const order = [...new Set(models.map((entry) => entry.name))]
    const expected = PROVIDERS.map((provider) => provider.label).filter((label) =>
      order.includes(label),
    )
    expect(order).toEqual(expected)

    const openai = models.filter((entry) => entry.name === 'OpenAI').map((entry) => entry.model)
    expect(openai).toEqual([...openai].sort())
  })
})

describe('roundPrice', () => {
  it('trims float noise to four decimals', () => {
    expect(roundPrice(1.4249999999999998)).toBe(1.425)
  })
})

describe('isHealthy', () => {
  it('is false below twenty rows', () => {
    expect(isHealthy(rows(19))).toBe(false)
  })

  it('is true at twenty rows', () => {
    expect(isHealthy(rows(20))).toBe(true)
  })
})
