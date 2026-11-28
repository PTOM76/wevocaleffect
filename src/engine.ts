// 音の処理。VST を AudioWorklet で動かし（wevocal-vstbridge）、音声ファイルかマイクの音を通して鳴らす。書き出しは OfflineAudioContext で同じ処理を通す
import { createVstSnapshot, initSync, JsVst, vstProcessorSource } from 'wevocal-vstbridge';
import wasmUrl from 'wevocal-vstbridge/wasm?url';

/** 読み込んだ VST（名前とつまみは、読み込んだときに 1 度だけ調べる） */
export interface VstInfo {
  name: string;
  dll: ArrayBuffer;
  vst3: boolean;
  params: { name: string; value: number }[];
  /** processor の名前（読み込むたびに変える。同じ名前は registerProcessor できない） */
  processor: string;
  source: string;
}

let wasm: Promise<ArrayBuffer> | null = null;
/** エミュレーターの wasm（バイト列）。画面のスレッドでも使えるように一度だけ初期化する */
export function loadWasm(): Promise<ArrayBuffer> {
  wasm ??= fetch(wasmUrl)
    .then((r) => r.arrayBuffer())
    .then((b) => {
      initSync({ module: b });
      return b;
    });
  return wasm;
}

let serial = 0;

/** DLL を読み込み、名前とつまみを調べる（大きい DLL は数秒〜数十秒かかる） */
export async function readVst(dll: ArrayBuffer, fileName: string): Promise<VstInfo> {
  await loadWasm();
  const v = new JsVst(new Uint8Array(dll));
  try {
    const params = Array.from({ length: v.numParams }, (_, i) => ({ name: v.paramName(i), value: v.getParam(i) }));
    const processor = `wevocaleffect-${++serial}`;
    const ids = params.map((_, i) => `p${i}`);
    return {
      name: v.name() || fileName.replace(/\.(dll|vst3)$/i, ''),
      dll,
      vst3: v.isVst3,
      params,
      processor,
      source: vstProcessorSource(processor, processor, ids, params.map((p) => p.value)),
    };
  } finally {
    v.free();
  }
}

/** processor を AudioContext に登録する（同じ AudioContext に同じものは 1 度だけ） */
const added = new WeakMap<BaseAudioContext, Set<string>>()
async function addProcessor(ctx: BaseAudioContext, info: VstInfo) {
  const set = added.get(ctx) ?? new Set();
  added.set(ctx, set);
  if (set.has(info.processor)) return;
  const url = URL.createObjectURL(new Blob([info.source], { type: 'text/javascript' }));
  try {
    await ctx.audioWorklet.addModule(url);
  } finally {
    URL.revokeObjectURL(url);
  }
  set.add(info.processor);
}

/** VST の AudioWorkletNode を作る。offline なら最初の処理で読み込みを済ませる。再生の VST3 は、読み込みの済んだ写しができるまで素通しで待つ */
async function vstNode(ctx: BaseAudioContext, info: VstInfo, values: number[], onError: (message: string) => void): Promise<AudioWorkletNode> {
  await addProcessor(ctx, info);
  const offline = !(ctx instanceof AudioContext);
  const bytes = await loadWasm();
  const waitSnap = !offline && info.vst3;
  const node = new AudioWorkletNode(ctx, info.processor, {
    numberOfInputs: 1,
    numberOfOutputs: 1,
    outputChannelCount: [2],
    parameterData: Object.fromEntries(values.map((v, i) => [`p${i}`, v])),
    processorOptions: { wasm: bytes, dll: info.dll, snap: null, waitSnap, offline },
  });
  node.port.onmessage = (e) => {
    if (e.data?.__wevocalError) onError(String(e.data.__wevocalError));
    if (e.data?.__wevocalWantSnap) void createVstSnapshot(bytes, info.dll, info.name).then((s) => node.port.postMessage({ __wevocalSnap: s }));
  }
  if (waitSnap) void createVstSnapshot(bytes, info.dll, info.name).then((s) => node.port.postMessage({ __wevocalSnap: s }));
  return node;
}

/** 再生（音声ファイルかマイク → VST → スピーカー） */
export class Player {
  readonly ctx = new AudioContext();
  private node: AudioWorkletNode | null = null;
  private input = this.ctx.createGain();
  private source: AudioBufferSourceNode | MediaStreamAudioSourceNode | null = null;
  private stream: MediaStream | null = null;
  private bypassed = false;
  onError: (message: string) => void = () => {};

  constructor() {
    this.input.connect(this.ctx.destination);
  }

  /** VST を差し替える（null で外す） */
  async setVst(info: VstInfo | null) {
    this.node?.port.postMessage({ __wevocalDispose: true });
    this.node?.disconnect();
    this.node = info ? await vstNode(this.ctx, info, info.params.map((p) => p.value), (m) => this.onError(m)) : null;
    this.route();
  }

  setParam(index: number, value: number) {
    this.node?.parameters.get(`p${index}`)?.setValueAtTime(value, this.ctx.currentTime);
  }

  setBypass(on: boolean) {
    this.bypassed = on;
    this.route();
  }

  private route() {
    this.input.disconnect();
    if (this.node && !this.bypassed) {
      this.input.connect(this.node);
      this.node.connect(this.ctx.destination);
    } else this.input.connect(this.ctx.destination);
  }

  /** 音声ファイルをくり返し鳴らす */
  async playBuffer(buffer: AudioBuffer) {
    this.stop();
    await this.ctx.resume();
    const s = this.ctx.createBufferSource();
    s.buffer = buffer;
    s.loop = true;
    s.connect(this.input);
    s.start();
    this.source = s;
  }

  /** マイクの音を通す */
  async playMic() {
    this.stop();
    await this.ctx.resume();
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const s = this.ctx.createMediaStreamSource(this.stream);
    s.connect(this.input);
    this.source = s;
  }

  stop() {
    if (this.source instanceof AudioBufferSourceNode) this.source.stop();
    this.source?.disconnect();
    this.source = null;
    this.stream?.getTracks().forEach((tr) => tr.stop());
    this.stream = null;
  }

  decode(data: ArrayBuffer) {
    return this.ctx.decodeAudioData(data);
  }
}

/** 音声に VST を掛けた音を作る（余韻のため tail 秒を足す） */
export async function renderWithVst(buffer: AudioBuffer, info: VstInfo, values: number[], tail = 2): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.ceil((buffer.duration + tail) * buffer.sampleRate), buffer.sampleRate);
  const node = await vstNode(ctx, info, values, () => {});
  const s = ctx.createBufferSource();
  s.buffer = buffer;
  s.connect(node).connect(ctx.destination);
  s.start();
  return ctx.startRendering();
}

/** 16 ビットの WAV にする */
export function encodeWav(b: AudioBuffer): Blob {
  const ch = b.numberOfChannels;
  const n = b.length;
  const out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const str = (at: number, s: string) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  out.setUint32(4, 36 + n * ch * 2, true);
  str(8, 'WAVEfmt ');
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, ch, true);
  out.setUint32(24, b.sampleRate, true);
  out.setUint32(28, b.sampleRate * ch * 2, true);
  out.setUint16(32, ch * 2, true);
  out.setUint16(34, 16, true);
  str(36, 'data');
  out.setUint32(40, n * ch * 2, true);
  const data = Array.from({ length: ch }, (_, c) => b.getChannelData(c));
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) out.setInt16(44 + (i * ch + c) * 2, Math.max(-1, Math.min(1, data[c][i])) * 0x7fff, true);
  return new Blob([out.buffer], { type: 'audio/wav' });
}
