// 設定画面（外枠は PevenMUI の SettingsDialog。WeVocalConverter と同じ形）。プラグインの導入と管理は wevocal-lib の PluginManager（WeVocal Studio と共通）
import { Check, Choice, Group, Row, SettingsDialog as PevenSettingsDialog, type SettingsCategory, type WindowMode } from 'pevenmui'
import { UpdateSection } from 'pevenmui/pwa'
import { PluginManager } from 'wevocal-lib/react'
import { i18n, useT, type MessageKey } from './i18n'
import { DEFAULT_SETTINGS, type LangSetting, type Settings, type ThemeSetting } from './settings'

type Category = 'general' | 'plugins' | 'debug'

/** 画面の大きさの選択肢（倍率） */
const UI_SCALES = [0.9, 1, 1.1, 1.25, 1.5]
/** プラグインのカタログ（WeVocal と同じ） */
export const PLUGIN_REGISTRY = 'https://raw.githubusercontent.com/PTOM76/wevocal-plugin-pkgs/main/data/index.json'

/** 設定の検索の対象: 分類ごとのグループ名、項目名、説明文の訳文キー。項目を足したらここにも足す */
const INDEX: Record<Category, MessageKey[]> = {
  general: ['settings.groupAppearance', 'settings.theme', 'settings.language', 'settings.uiScale', 'settings.uiScaleHelp', 'settings.groupUpdate'],
  plugins: ['settings.cat.plugins', 'plugins.intro'],
  debug: ['settings.groupDebug', 'settings.dialogWindow', 'settings.devUpdates', 'settings.devUpdatesHelp'],
}

interface Props {
  open: boolean
  onClose: () => void
  /** 変わるたびに、別の窓で開いている設定画面を手前に出す */
  focusSignal?: number
  settings: Settings
  onChange: (patch: Partial<Settings>) => void
}

export default function SettingsDialog({ open, onClose, settings, onChange, focusSignal }: Props) {
  const t = useT()
  const lang = i18n.useLang()
  const categories: SettingsCategory<Category>[] = (Object.keys(INDEX) as Category[]).map((c) => ({ id: c, label: t(`settings.cat.${c}`), texts: INDEX[c].map((k) => t(k)) }))
  return (
    <PevenSettingsDialog
      open={open}
      focusSignal={focusSignal}
      onClose={onClose}
      title={t('settings.title')}
      settings={settings}
      defaults={DEFAULT_SETTINGS}
      onChange={onChange}
      categories={categories}
      pages={(draft, set) => ({
        general: (
          <>
            <Group title={t('settings.groupAppearance')}>
              <Row label={t('settings.theme')}>
                <Choice<ThemeSetting>
                  value={draft.theme}
                  onChange={(v) => set({ theme: v })}
                  options={[
                    ['system', t('settings.themeSystem')],
                    ['light', t('settings.themeLight')],
                    ['dark', t('settings.themeDark')],
                  ]}
                />
              </Row>
              <Row label={t('settings.language')}>
                <Choice<LangSetting> value={draft.language} onChange={(v) => set({ language: v })} options={[['auto', t('settings.languageAuto')], ...i18n.options()]} />
              </Row>
              <Row label={t('settings.uiScale')} help={t('settings.uiScaleHelp')}>
                <Choice<string> value={String(draft.uiScale)} onChange={(v) => set({ uiScale: Number(v) })} options={UI_SCALES.map((s): [string, string] => [String(s), `${Math.round(s * 100)}%`])} />
              </Row>
            </Group>
            <Group title={t('settings.groupUpdate')}>
              <UpdateSection />
            </Group>
          </>
        ),
        plugins: <PluginManager t={t} lang={lang} vst registryUrl={PLUGIN_REGISTRY} catalogText={(key) => t(key)} />,
        debug: (
          <Group title={t('settings.groupDebug')}>
            <Row label={t('settings.dialogWindow')}>
              <Choice<WindowMode | 'auto'>
                value={draft.dialogWindow}
                onChange={(v) => set({ dialogWindow: v })}
                options={[
                  ['auto', t('settings.auto')],
                  ['dialog', t('settings.windowDialog')],
                  ['popup', t('settings.windowPopup')],
                  ['tab', t('settings.windowTab')],
                  ['window', t('settings.windowSub')],
                ]}
              />
            </Row>
            <Check checked={draft.devUpdates} onChange={(v) => set({ devUpdates: v })} label={t('settings.devUpdates')} help={t('settings.devUpdatesHelp')} />
          </Group>
        ),
      })}
    />
  )
}
