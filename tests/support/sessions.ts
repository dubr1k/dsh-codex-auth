import { buildForkCreation } from '@deepseek-ai/dsh-session-data'
/** Writable in-memory sessions for synchronous transcript fixtures. */
import { Context } from '@deepseek-ai/cordis'
import { MemorySessionDataService } from '@deepseek-ai/dsh-agent-loop-testkit'
import { buildSessionHeader, SessionLogOffset, type SessionId, type SessionEvent, type SessionHeader, type SessionHeaderMeta, type SessionStore, type Session as SessionView } from '@deepseek-ai/dsh-session'
import Store, { Session } from '@deepseek-ai/dsh-session-store'
import { beforeEach } from 'vitest'

let provider: MemorySessionDataService
beforeEach(async () => {
  const ctx = new Context()
  provider = new MemorySessionDataService(ctx)
  await ctx.plugin(Store)
  return () => ctx.fiber.dispose()
})

export function restore(id: SessionId, events: readonly SessionEvent[], header: SessionHeader, inheritedEventCount: SessionLogOffset, mode: 'detached' | 'create') {
  if (id !== header.id) throw new Error('Session fixture id mismatch')
  const data = provider.replayDecodedLog({ header, events, inheritedEventCount, eventState: 'detached' })
  return Session.fromData(data, { mode: mode === 'create' ? 'create' : 'restore' })
}

export function create(id: SessionId, events: readonly SessionEvent[] = [], options: {meta?: SessionHeaderMeta} = {}) {
  return restore(id, events, buildSessionHeader(id, options.meta), SessionLogOffset(0), 'create')
}

export function publish(store: SessionStore, ...args: Parameters<typeof create>) {
  const session = create(...args)
  store.enter(session)
  store.announce(session)
  return session
}

export async function fork(store: SessionStore, parent: SessionView, id: SessionId) {
  const at = parent.snapshotEvents().at(-1)?.seq
  if (at === undefined) throw new Error('Fork fixture requires a nonempty log')
  const { header, options } = buildForkCreation(parent.readonlyView(), id, { at })
  const data = await provider.create(header, options)
  const child = store.prepare(data, { mode: 'create' })
  store.enter(child)
  store.announce(child)
  return child
}
