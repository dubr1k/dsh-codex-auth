import * as sessionFixture from './support/sessions.ts'
import { Context } from '@deepseek-ai/cordis'
import SessionStore from '@deepseek-ai/dsh-session-store'
import { SessionId } from '@deepseek-ai/dsh-session'
import { expect, it } from 'vitest'
import { saveSessionFastMode, sessionFastMode, sessionFastModeView } from '../src/codex-session-fast-mode.ts'

it('preserves only this session preference through JSON restore and fork without adding model history', async () => {
  const ctx = new Context()
  const store = new SessionStore(ctx)
  try {
    const first = sessionFixture.publish(store, SessionId('fast-source'))
    const second = sessionFixture.publish(store, SessionId('fast-unrelated'))
    expect(sessionFastModeView(first, true)).toEqual({ enabled: true, source: 'profile' })
    saveSessionFastMode(first, false)
    saveSessionFastMode(first, false)
    expect(first.snapshotEvents()).toHaveLength(1)
    expect(sessionFastMode(first)).toBe(false)
    expect(sessionFastMode(second)).toBeUndefined()
    const restored = sessionFixture.create(SessionId('fast-restored'), JSON.parse(JSON.stringify(first.snapshotEvents())))
    expect(sessionFastModeView(restored, true)).toEqual({ enabled: false, source: 'session' })
    expect(restored.deriveMessages()).toEqual([])
    const child = await sessionFixture.fork(store, first, SessionId('fast-fork'))
    expect(sessionFastMode(child)).toBe(false)
    saveSessionFastMode(child, true)
    expect(sessionFastMode(child)).toBe(true)
    expect(sessionFastMode(first)).toBe(false)
  } finally { await ctx.fiber.dispose() }
})
