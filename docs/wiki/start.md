# WeVocalEffect
WeVocalEffect は、Web ブラウザ上で、音声に VST、WebAudio Modules、WeVocal プラグインのエフェクトを掛けるツールである。<br />
インストールは不要。音声はサーバーへ送らず、処理はすべてブラウザ内で行う。

- アプリ: https://wevocaleffect.pitan76.net/
- ソースコード: https://github.com/PTOM76/wevocaleffect

<img src="../images/main.png" alt="パソコンの画面" width="600">

## はじめに
1. [アプリ](https://wevocaleffect.pitan76.net/)を開き、「FX の列」→「追加」から FX を選ぶ
2. 音声ファイルを画面にドラッグ＆ドロップする（または「音声ファイルを選ぶ」）。マイクの音に掛けるときは「マイク」を押す
3. つまみを動かして音を調整し、「書き出す」で WAV として保存する

詳しくは [基本の流れ](basics.md) を参照。言葉の意味は [用語](glossary.md) にまとめている。

## できること
| 分類 | 機能 |
| --- | --- |
| FX の列 | 標準のエフェクト、導入した WeVocal プラグイン、WebAudio Modules、VST を並べて掛ける。プリセット |
| 入力 | 音声ファイルのくり返し再生、マイク、素通しとの比べ |
| VST | Windows 版の VST2（32、64 ビット）と VST3（64 ビット）をエミュレーターで動かす（試験的な機能） |
| 書き出し | FX を掛けた音を WAV で保存する |
| その他 | オフラインでの使用（PWA）、テーマ、言語 |
