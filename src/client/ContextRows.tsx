/** Per-profile Codex budgets in the composer model menu and account settings. */
import { useState, useSyncExternalStore } from 'react'
import { IconCheckOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
import type { ModelDirectory } from '@deepseek-ai/dsh-client-ui-model-selection/client'
import type { PropsRuntime, PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { CodexCapabilitySettingsProps } from './CodexCapabilitySettings.tsx'
import { contextModels, contextOptions, displayedWindow } from '../context-options.ts'
import { useScope } from './useScope.ts'
import css from './ContextRows.module.css'

type Injected = { scope: CodexCapabilitySettingsProps['llmScope'], directory: ModelDirectory }
type Menu = Injected & PropsLocale<'settings.codexAuth'>
const provider = 'openai-codex'

function useCatalog({ store }: ModelDirectory) {
  const state = useSyncExternalStore(fn => store.subscribe(fn), () => store.getSnapshot())
  return {
    active: state.current?.provider === provider ? state.current.model : '',
    models: state.groups.find(group => group.id === provider)?.models ?? [],
  }
}

export function ContextMenu({ scope, directory, locked, openPane, t }: Menu & PropsRuntime<'conversation.input.model.options'>) {
  const { active, models } = useCatalog(directory)
  const { value } = useScope(scope)
  if (!models.some(model => contextOptions(model.id).length)) return null
  return <button type="button" className={css.entry} role="menuitem" data-model-menu-pane="codex-context"
    disabled={locked} onClick={() => openPane({ key: 'codex-context', title: t('contextMenu') })}>
    {t('contextMenu')}<span>{value && contextOptions(active).length ? displayedWindow(active, value) / 1000 + 'K' : ''} ›</span>
  </button>
}

export function ContextPane({ scope, directory, locked, t, dismiss, reportFailure }: Menu & PropsRuntime<'conversation.input.model.pane'>) {
  const { active, models } = useCatalog(directory)
  const select = async (model: string) => {
    if (model === active) return dismiss()
    try {
      const result = await directory.select({ provider, model })
      if (result.ok) dismiss()
      else reportFailure(result.error.message)
    } catch { reportFailure(t('writeFailed')) }
  }
  return <ContextRows scope={scope} t={t} active={active} locked={locked}
    visible={models.map(model => model.id)} select={select} />
}

export function ContextRows({ scope, t, active, locked, visible, select }: Pick<Injected, 'scope'> & {
  t: CodexCapabilitySettingsProps['t']
  active?: string
  locked?: boolean
  visible?: string[]
  select?: (id: string) => Promise<void>
}) {
  const { value, writable, status } = useScope(scope)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  if (!value) return <p role="status">{t(status === 'loading' ? 'settingsLoading' : 'settingsUnavailable')}</p>
  const choices = value.contextWindows ?? {}
  const save = async (next: Record<string, number>) => {
    setFailed(false)
    setSaving(true)
    try { setFailed(await scope.set('contextWindows', next) === false) }
    catch { setFailed(true) }
    finally { setSaving(false) }
  }
  const ids = contextModels.filter(id => !value.excludedModelIds?.includes(id) && (!visible || visible.includes(id)))
  const focusId = ids.find(id => id === active) ?? ids[0]
  const busy = saving || locked
  return <div className={css.list} aria-busy={saving}>
    {ids.map(id => {
      const label = id.replace('gpt', 'GPT').replace(/-([a-z])/, (_, letter: string) => ' ' + letter.toUpperCase())
      const window = displayedWindow(id, value)
      const current = id === active
      return <div className={css.row} key={id} role="group" aria-label={label} data-current={current}>
        {select ? <button type="button" className={css.name} aria-current={current} disabled={busy}
          autoFocus={id === focusId}
          onClick={() => void select(id)}>{label}{current && <IconCheckOutlineRegular aria-hidden="true" />}</button> : <span>{label}</span>}
        <div className={css.sizes}>
          {contextOptions(id).map(size => <button type="button" key={size} aria-pressed={window === size}
            disabled={!writable || busy} onClick={() => void save({ ...choices, [id]: size })}>{size / 1000}K</button>)}
        </div>
      </div>
    })}
    {failed && <p role="alert">{t('writeFailed')}</p>}
    {Object.keys(choices).length > 0 && <button className={css.reset} type="button" disabled={!writable || busy}
      onClick={() => void save({})}>{t('contextReset')}</button>}
  </div>
}
