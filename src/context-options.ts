/** Local budgets within the Codex OAuth limits of the Pi 1.10 catalog. */
export const contextModels = [
  'gpt-6.3-astra', 'gpt-6.2-sol', 'gpt-6.2-astra', 'gpt-6.1-sol', 'gpt-6.1-terra',
  'gpt-6-luna', 'gpt-6-sol', 'gpt-6-astra', 'gpt-5.6-sol', 'gpt-5.6-luna', 'gpt-5.6-terra',
] as const

const largeBase = new Set(['gpt-6.2-sol', 'gpt-6.1-sol', 'gpt-6.1-terra'])
const known = new Set<string>(contextModels)

/** The middle preset is the native 500K budget where available. */
export function contextOptions(id: string): readonly number[] {
  return !known.has(id) ? [] : [272_000, largeBase.has(id) ? 500_000 : 512_000, 872_000]
}

/** Keep the legacy switch scoped to the same models when migrating profiles. */
export function inheritsLong(id: string): boolean {
  return known.has(id) && id !== 'gpt-6.3-astra' && id !== 'gpt-6.1-terra'
}

/** Ignore unsupported saved choices, including settings for other catalogs. */
export function contextOverride(id: string, settings: { contextWindows?: Record<string, number>, longContextEnabled: boolean }): number | undefined {
  const size = settings.contextWindows?.[id]
  if (size !== undefined && contextOptions(id).includes(size)) return size
  return settings.longContextEnabled && inheritsLong(id) ? 872_000 : undefined
}

/** Effective budget for the installed Pi descriptors. */
export function displayedWindow(id: string, settings: Parameters<typeof contextOverride>[1]): number {
  return contextOverride(id, settings) ?? (largeBase.has(id) ? 500_000 : 272_000)
}
