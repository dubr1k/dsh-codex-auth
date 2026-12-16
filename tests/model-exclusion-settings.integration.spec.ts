/** Real, temporary profile edits through Settings Forms, Config Editor and Loader. */
import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'
import { modelExclusionProfileFixture as profileFixture } from './support/model-exclusion-profile.ts'

vi.mock('../src/env-proxy.ts', () => ({ installEnvHttpProxy: vi.fn() }))

it('persists per-profile exclusions, updates the live catalog without remounting, and restores at restart', async () => {
  const first = profileFixture('first')
  const second = profileFixture('second')
  const ctx = await first.start()
  const other = await second.start()
  const entry = [...ctx.loader.entries()].find(entry => entry.options.id === 'llm-codex-auth')!
  const fiber = entry.fiber
  const all = await ctx.llm.listModels('openai-codex')
  expect(all.some(model => model.id === 'gpt-6-sol')).toBe(true)
  expect(all.some(model => model.id === 'gpt-6-luna')).toBe(true)
  const otherBefore = readFileSync(second.profile.patchPath, 'utf8')
  expect(ctx.settings.describe().find(row => row.ns === 'llm-codex-auth')?.value).toEqual({
    contextWindows: {}, longContextEnabled: false, fastModeEnabled: false, excludedModelIds: [],
  })
  const changed = vi.fn()
  ctx.on('llm/adapters-updated', changed)
  await ctx.settings.update('llm-codex-auth', { excludedModelIds: ['gpt-6-sol', 'unknown', 'gpt-6-sol'] })
  expect(entry.fiber).toBe(fiber)
  expect(changed).toHaveBeenCalled()
  expect(await ctx.llm.listModels('openai-codex')).toEqual(all.filter(model => model.id !== 'gpt-6-sol'))
  expect(ctx.agentDefaultModel.currentSelection()).toEqual({ provider: 'openai-codex', model: 'gpt-6-sol' })
  await expect(ctx.llm.resolveModelInfo('openai-codex', 'gpt-6-sol')).rejects.toMatchObject({ code: 'UNKNOWN_MODEL' })
  const saved = readFileSync(first.profile.patchPath, 'utf8')
  expect(saved).toContain('excludedModelIds:')
  expect(saved).toContain('gpt-6-sol')
  expect(saved).toContain('unknown')
  expect(readFileSync(second.profile.patchPath, 'utf8')).toBe(otherBefore)
  expect(await other.llm.listModels('openai-codex')).toEqual(all)
  const beforeInvalid = saved
  await expect(ctx.settings.update('llm-codex-auth', { excludedModelIds: 'gpt-6-sol' })).rejects.toThrow()
  expect(readFileSync(first.profile.patchPath, 'utf8')).toBe(beforeInvalid)
  await ctx.fiber.dispose()
  const restored = await first.start()
  expect(await restored.llm.listModels('openai-codex')).toEqual(all.filter(model => model.id !== 'gpt-6-sol'))
  await restored.settings.update('llm-codex-auth', { excludedModelIds: all.map(model => model.id) })
  expect(await restored.llm.listModels('openai-codex')).toEqual([])
  expect(restored.agentDefaultModel.currentSelection().model).toBe('gpt-6-sol')
  await restored.settings.update('llm-codex-auth', { excludedModelIds: [], longContextEnabled: true })
  expect(await restored.llm.listModels('openai-codex')).toEqual(all)
  expect((await restored.llm.resolveModelInfo('openai-codex', 'gpt-6-luna')).context?.contextWindow).toBe(872_000)
  expect(await other.llm.listModels('openai-codex')).toEqual(all)
}, 15_000)

it('persists Fast mode per profile without remounting the adapter or changing the model catalog', async () => {
  const first = profileFixture('fast-first')
  const second = profileFixture('fast-second')
  const ctx = await first.start()
  const other = await second.start()
  const entry = [...ctx.loader.entries()].find(entry => entry.options.id === 'llm-codex-auth')!
  const fiber = entry.fiber
  const catalog = await ctx.llm.listModels('openai-codex')
  await ctx.settings.update('llm-codex-auth', { fastModeEnabled: true })
  expect(entry.fiber).toBe(fiber)
  expect(readFileSync(first.profile.patchPath, 'utf8')).toContain('fastModeEnabled: true')
  expect(await ctx.llm.listModels('openai-codex')).toEqual(catalog)
  expect(other.settings.describe().find(row => row.ns === 'llm-codex-auth')?.value).toMatchObject({ fastModeEnabled: false })
  await ctx.fiber.dispose()
  const restored = await first.start()
  expect(restored.settings.describe().find(row => row.ns === 'llm-codex-auth')?.value).toMatchObject({ fastModeEnabled: true })
  await restored.settings.update('llm-codex-auth', { fastModeEnabled: false })
  expect(readFileSync(first.profile.patchPath, 'utf8')).toContain('fastModeEnabled: false')
}, 15_000)

it('resolves independent budgets live, after restart and after reset', async () => {
  const profile = profileFixture('windows')
  const ctx = await profile.start()
  const resolve = async (id: string) => (await ctx.llm.resolveModelInfo('openai-codex', id)).context?.contextWindow
  expect(await resolve('gpt-6.3-astra')).toBe(272_000)
  const contextWindows = { 'gpt-6.3-astra': 512_000, 'gpt-6.2-sol': 272_000, 'gpt-6-luna': 500_000 }
  await ctx.settings.update('llm-codex-auth', { contextWindows, longContextEnabled: true })
  expect(await resolve('gpt-6.3-astra')).toBe(512_000)
  expect(await resolve('gpt-6.2-sol')).toBe(272_000)
  expect(await resolve('gpt-6-luna')).toBe(872_000)
  await ctx.fiber.dispose()
  const next = await profile.start()
  expect((await next.llm.resolveModelInfo('openai-codex', 'gpt-6.3-astra')).context?.contextWindow).toBe(512_000)
  await next.settings.mutate('llm-codex-auth', [{ op: 'set', path: ['contextWindows'], value: {} }])
  expect((await next.llm.resolveModelInfo('openai-codex', 'gpt-6.3-astra')).context?.contextWindow).toBe(272_000)
}, 15_000)
