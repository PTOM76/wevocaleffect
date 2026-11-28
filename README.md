# WeVocalEffect
WeVocalEffectは、Webブラウザ上で音声にVST/WAM/WeVocalプラグインのエフェクトをかけるツールである。<br />
[wevocal-vstbridge](https://github.com/PTOM76/wevocal-vstbridge)（VSTをWebAssemblyのエミュレーターで動かすライブラリ）の試験用ツールである。

- https://wevocaleffect.pitan76.net/

これ使うよりは https://wevocalstudio.pitan76.net/ か https://wevocalsynth.pitan76.net/ をオススメします。

## できること
- VST2（.dll、32ビットと 64ビット）と VST3（.vst3、64ビット）の Windows版VSTプラグインを開く
- 標準のエフェクト、導入した WeVocal プラグイン、WebAudio Modules（URL）、VST を FX の列に並べる
- プラグイン自身の画面と、つまみの一覧で値を変える
- 音声ファイルをくり返し再生するか、マイクの音を通して聞く。素通しに切り替えて比べる
- 音声ファイルにかけた音をWAVファイルとして書き出す

エミュレーターで動かすため、処理は重く、すべてのVSTプラグインが動作することを保証するものではない。

## 開発
```bash
npm install
npm run dev
```

PevenMUI は `../wevocalsynth/pevenmui`、wevocal-lib（プラグインの仕組みと FX の列の画面。VST は wevocal-vstbridge の写しを含む）は `../wevocalsynth/wevocal-lib` を使用する（vite.config.ts と tsconfig.json）。

## License
This project is licensed under the MIT License. (WeVocal VSTBridge is licensed under the MPL-2.0)
