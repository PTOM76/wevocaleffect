// 音の処理。FX の列（wevocal-lib の createFxChain。WeVocal プラグイン、WebAudio Modules、VST）を、音声ファイルかマイクの音に掛けて鳴らす。書き出しは OfflineAudioContext で同じ列を通す
import { createFxChain, preloadFx, type FxChain, type FxSlot, type HostInfo } from 'wevocal-lib'

/** テンポを持たないアプリなので、テンポに合わせるプラグイン（ディレイなど）には 120 を渡す */
const HOST: HostInfo = { bpm: () => 120 }

/** 再生（音声ファイルかマイク → FX の列 → スピーカー） */
export class Player {
  readonly ctx = new AudioContext()
  private input = this.ctx.createGain()
  private chain: FxChain
  private source: AudioBufferSourceNode | MediaStreamAudioSourceNode | null = null
  private stream: MediaStream | null = null
  private bypassed = false

  /** onState: プラグインが状態を保存したいとき（何番目の項目か、base64） */
  constructor(slots: FxSlot[], onState: (index: number, state: string) => void) {
    this.chain = createFxChain(this.ctx, [], HOST, { onState })
    this.chain.output.connect(this.ctx.destination)
    this.setSlots(slots)
    this.route()
  }

  /** 列を変える（同じ並びなら値だけ、変わったら作り直す） */
  setSlots(slots: FxSlot[]) {
    void preloadFx(this.ctx, slots).then(() => this.chain.update(slots))
  }

  setBypass(on: boolean) {
    this.bypassed = on
    this.route()
  }

  private route() {
    this.input.disconnect()
    this.input.connect(this.bypassed ? this.ctx.destination : this.chain.input)
  }

  /** 音声ファイルをくり返し鳴らす */
  async playBuffer(buffer: AudioBuffer) {
    this.stop()
    await this.ctx.resume()
    const s = this.ctx.createBufferSource()
    s.buffer = buffer
    s.loop = true
    s.connect(this.input)
    s.start()
    this.source = s
  }

  /** マイクの音を通す */
  async playMic() {
    this.stop()
    await this.ctx.resume()
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
    const s = this.ctx.createMediaStreamSource(this.stream)
    s.connect(this.input)
    this.source = s
  }

  stop() {
    if (this.source instanceof AudioBufferSourceNode) this.source.stop()
    this.source?.disconnect()
    this.source = null
    this.stream?.getTracks().forEach((tr) => tr.stop())
    this.stream = null
  }

  decode(data: ArrayBuffer) {
    return this.ctx.decodeAudioData(data)
  }
}

/** 音声に FX の列を掛けた音を作る（余韻のため tail 秒を足す） */
export async function renderWithFx(buffer: AudioBuffer, slots: FxSlot[], tail = 2): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.ceil((buffer.duration + tail) * buffer.sampleRate), buffer.sampleRate)
  await preloadFx(ctx, slots)
  const chain = createFxChain(ctx, slots, HOST)
  const s = ctx.createBufferSource()
  s.buffer = buffer
  s.connect(chain.input)
  chain.output.connect(ctx.destination)
  s.start()
  const out = await ctx.startRendering()
  chain.dispose()
  return out
}

/** 16 ビットの WAV にする */
export function encodeWav(b: AudioBuffer): Blob {
  const ch = b.numberOfChannels
  const n = b.length
  const out = new DataView(new ArrayBuffer(44 + n * ch * 2))
  const str = (at: number, s: string) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)))
  str(0, 'RIFF')
  out.setUint32(4, 36 + n * ch * 2, true)
  str(8, 'WAVEfmt ')
  out.setUint32(16, 16, true)
  out.setUint16(20, 1, true)
  out.setUint16(22, ch, true)
  out.setUint32(24, b.sampleRate, true)
  out.setUint32(28, b.sampleRate * ch * 2, true)
  out.setUint16(32, ch * 2, true)
  out.setUint16(34, 16, true)
  str(36, 'data')
  out.setUint32(40, n * ch * 2, true)
  const data = Array.from({ length: ch }, (_, c) => b.getChannelData(c))
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) out.setInt16(44 + (i * ch + c) * 2, Math.max(-1, Math.min(1, data[c][i])) * 0x7fff, true)
  return new Blob([out.buffer], { type: 'audio/wav' })
}
