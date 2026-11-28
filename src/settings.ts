// アプリの設定（localStorage に保存する）
import { useState } from 'react'
import type { WindowMode } from 'pevenmui'
import { app } from './appInfo'
import type { i18n } from './i18n'

export type ThemeSetting = 'system' | 'light' | 'dark'
export type LangSetting = 'auto' | typeof i18n.Lang

export interface Settings {
  theme: ThemeSetting
  language: LangSetting
  /** 画面の大きさ（倍率。文字や入力欄などをまとめて拡大縮小する） */
  uiScale: number
  /** ダイアログの出し方。auto は PWA かつ Chromium 系ならポップアップ、ほかはダイアログ */
  dialogWindow: WindowMode | 'auto'
  /** 開発版の更新（バージョンが同じでコミットだけ違う版）も知らせる */
  devUpdates: boolean
}

export const DEFAULT_SETTINGS: Settings = { theme: 'system', language: 'auto', uiScale: 1, dialogWindow: 'auto', devUpdates: false }

const KEY = app.key('settings')

export function loadSettings(): Settings {
  try {
    // 古い設定に無い項目は既定値で埋める
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return DEFAULT_SETTINGS
  }
}

/** 設定と、一部を変えて保存する関数 */
export function useSettings() {
  const [settings, setSettings] = useState(loadSettings)
  const update = (patch: Partial<Settings>) =>
    setSettings((s) => {
      const next = { ...s, ...patch }
      try {
        localStorage.setItem(KEY, JSON.stringify(next))
      } catch {
        // 保存できなくても、このセッション中は使う
      }
      return next
    })
  return [settings, update] as const
}
