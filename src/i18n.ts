// 多言語化（訳文は lang/ の JSON。キーは en_us.json を正とする）
import { createI18n } from 'pevenmui';
import en from './lang/en_us.json';
import ja from './lang/ja_jp.json';

export const i18n = createI18n({ messages: { en_us: en, ja_jp: ja } });
export const { t, useT } = i18n;
