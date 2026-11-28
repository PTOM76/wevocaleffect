# WeVocal Effect

VST を 1 つ読み込み、マイクや音声ファイルに掛けるブラウザのアプリ。[wevocal-vstbridge](https://github.com/PTOM76/wevocal-vstbridge)（Windows の VST を WebAssembly のエミュレーターで動かすライブラリ）の試験用で、画面は [PevenMUI](https://github.com/PTOM76/pevenmui) で作る。

## できること

- VST2（.dll、32 ビットと 64 ビット）と VST3（.vst3、64 ビット）の Windows 版を開く
- VST 自身の画面と、つまみの一覧で値を変える
- 音声ファイルをくり返し再生するか、マイクの音を通して聞く。素通しに切り替えて比べる
- 音声ファイルに掛けた音を WAV で書き出す

エミュレーターで動かすため、処理は重い。動かない VST もある。

## 開発

```bash
npm install
npm run dev
```

PevenMUI は `../wevocalsynth/pevenmui`、wevocal-vstbridge は `../wevocal-vstbridge` を使用する（vite.config.ts と tsconfig.json）。wevocal-vstbridge は `web/` に wasm を用意しておく（wevocal-vstbridge で `./build-wasm.sh` と `node scripts/export-to-lib.mjs`）。

## ライセンス

MIT
