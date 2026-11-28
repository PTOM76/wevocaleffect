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
// PevenMUI（画面の部品）は WeVocalSynth の中のもの、wevocal-vstbridge（VST のエミュレーター）は隣のリポジトリ
const pevenmui = local('pevenmui', '../wevocalsynth/pevenmui', 'src/index.ts')
const vstbridge = local('wevocal-vstbridge', '../wevocal-vstbridge', 'web/api.ts')

export default defineConfig({
  resolve: {
    alias: [
      { find: /^pevenmui$/, replacement: resolve(pevenmui, 'src/index.ts') },
      { find: /^pevenmui\/web$/, replacement: resolve(pevenmui, 'src/web/index.ts') },
      { find: /^wevocal-vstbridge\/wasm/, replacement: resolve(vstbridge, 'web/vstbridge_bg.wasm') },
      { find: /^wevocal-vstbridge$/, replacement: resolve(vstbridge, 'web/api.ts') },
    ],
    // 外にある pevenmui から読み込む React、MUI も、このアプリと同じものにする（2 つになると動かない）
    dedupe: ['react', 'react-dom', '@mui/material', '@emotion/react', '@emotion/styled', '@fortawesome/react-fontawesome'],
  },
  server: {
    fs: { allow: [root, pevenmui, vstbridge] },
  },
  worker: { format: 'es' },
  plugins: [react()],
})
