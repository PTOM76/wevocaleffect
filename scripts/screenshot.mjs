// docs の画面の画像（docs/images/main.png、1800×1200）を撮る。ヘッドレスの Chrome で開発サーバーを開き、標準のエフェクトの列と、作った音（実在の曲を使わない）を開いた状態にする
// WeVocal Studio の scripts/screenshots/（隣のリポジトリ）の道具を使う。使い方: node scripts/screenshot.mjs
import { spawn } from 'node:child_process'
import { launch, sleep } from '../../wevocalstudio/scripts/screenshots/cdp.mjs'
import { dropMelody } from '../../wevocalstudio/scripts/screenshots/app.mjs'

const PORT = 5240
const BASE = `http://localhost:${PORT}/`
// 標準のエフェクトの列（コンプ → リバーブ）
const slots = [
  { plugin: 'wevocal.compressor', version: '1.0.0', on: true, values: {} },
  { plugin: 'wevocal.reverb', version: '1.0.0', on: true, values: { type: 1, size: 0.6, damp: 0.4, mix: 0.3, predelay: 20 } },
]
const vite = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { shell: true, stdio: 'ignore' })
try {
  for (let i = 0; !(await fetch(BASE).then((r) => r.ok, () => false)); i++) {
    if (i > 200) throw new Error('開発サーバーが起動しない')
    await sleep(300)
  }
  const b = await launch({ width: 900, height: 600, scale: 2 })
  await b.call('Page.addScriptToEvaluateOnNewDocument', {
    source: `localStorage.setItem('wevocaleffect.settings', JSON.stringify({ theme: 'light', language: 'ja_jp', dialogWindow: 'dialog' })); localStorage.setItem('wevocaleffect.slots', ${JSON.stringify(JSON.stringify(slots))})`,
  })
  await b.call('Page.navigate', { url: BASE })
  await sleep(5000)
  await b.evaluate(dropMelody())
  await sleep(2000)
  // FX の列を開き、リバーブを選ぶ
  await b.evaluate(`[...document.querySelectorAll('button')].find((e) => e.textContent.trim() === 'FX の列')?.click()`)
  await sleep(1500)
  await b.evaluate(`[...document.querySelectorAll('[role=dialog] *')].find((e) => e.childElementCount === 0 && e.textContent.trim() === 'WevReverb')?.click()`)
  await sleep(1000)
  await b.shot('docs/images/main.png')
} finally {
  spawn('taskkill', ['/pid', String(vite.pid), '/T', '/F'])
}
process.exit(0)
