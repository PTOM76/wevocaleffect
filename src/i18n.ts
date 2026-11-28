// 多言語化（訳文は lang/ の JSON。キーは en_us.json を正とし、ほかの言語に欠けたキーがあると型エラーになる）
import { createI18n } from 'pevenmui'
import en from './lang/en_us.json'
import ja from './lang/ja_jp.json'

export const i18n = createI18n({ messages: { en_us: en, ja_jp: ja } })
export type MessageKey = typeof i18n.Key
export const { t, useT } = i18n
