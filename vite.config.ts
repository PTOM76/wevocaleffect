import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const root = dirname(fileURLToPath(import.meta.url))

/** submodule（`name/`）の場所。隣のフォルダーにあればそちらを使い（両方を直しながら開発できるように）、なければ自分の submodule */
function local(name: string, near: string, entry: string) {
  const side = resolve(root, near)
  return existsSync(resolve(side, entry)) ? side : resolve(root, name)
}
// PevenMUI（画面の部品）と wevocal-lib（プラグインの仕組みと FX の列の画面）は WeVocalSynth の中のもの
const pevenmui = local('pevenmui', '../wevocalsynth/pevenmui', 'src/index.ts')
const wevocalLib = local('wevocal-lib', '../wevocalsynth/wevocal-lib', 'web/src/index.ts')

export default defineConfig({
  // GitHub Pages では /<リポジトリ名>/ に置く（ワークフローが渡す）
  base: process.env.BASE_PATH ?? '/',
  resolve: {
    alias: [
      { find: /^pevenmui$/, replacement: resolve(pevenmui, 'src/index.ts') },
      { find: /^pevenmui\/web$/, replacement: resolve(pevenmui, 'src/web/index.ts') },
      { find: /^pevenmui\/debug$/, replacement: resolve(pevenmui, 'src/debug/index.ts') },
      { find: /^wevocal-lib\/react$/, replacement: resolve(wevocalLib, 'web/src/react/index.ts') },
      { find: /^wevocal-lib$/, replacement: resolve(wevocalLib, 'web/src/index.ts') },
    ],
    // 外にある pevenmui から読み込む React、MUI も、このアプリと同じものにする（2 つになると動かない）
    dedupe: ['react', 'react-dom', '@mui/material', '@emotion/react', '@emotion/styled', '@fortawesome/react-fontawesome'],
  },
  server: {
    fs: { allow: [root, pevenmui, wevocalLib] },
  },
  worker: { format: 'es' },
  plugins: [react()],
})
