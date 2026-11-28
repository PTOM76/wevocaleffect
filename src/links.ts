// 外部へのリンク。移転したらここだけを変える（WeVocalSynth の src/links.ts と同じ形）

export const REPOSITORY_URL = 'https://github.com/PTOM76/wevocaleffect'

/** リンクをブラウザの新しいタブで開く（アプリの画面はそのまま残す） */
export const openExternal = (url: string) => window.open(url, '_blank', 'noopener,noreferrer')
