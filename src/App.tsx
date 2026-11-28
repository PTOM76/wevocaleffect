// 画面。VST を開き、つまみと VST 自身の画面を出し、音声ファイルかマイクの音に掛けて鳴らす
import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Slider, Typography } from '@mui/material';
import { faMicrophone, faPlay, faPowerOff, faStop, faWaveSquare } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { AppHeader, FULL_HEIGHT, HeaderIcon, StatusBar, StatusItem, pevenFont, useFilePicker, type MenuGroup } from 'pevenmui';
import { mountVstEditor, type VstEditorHandle } from 'wevocal-vstbridge';
import { encodeWav, loadWasm, Player, readVst, renderWithVst, type VstInfo } from './engine';
import { useT } from './i18n';

const AUDIO_ACCEPT = '.wav,.mp3,.flac,.ogg,.m4a,.aac,.opus,audio/*';

export default function App() {
  const t = useT();
  const player = useRef<Player | null>(null);
  player.current ??= new Player();
  const [vst, setVst] = useState<VstInfo | null>(null);
  const [values, setValues] = useState<number[]>([]);
  const [audio, setAudio] = useState<{ name: string; buffer: AudioBuffer } | null>(null);
  const [playing, setPlaying] = useState<'file' | 'mic' | null>(null);
  const [bypass, setBypass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editorEl = useRef<HTMLDivElement>(null);
  const editor = useRef<VstEditorHandle | null>(null);
  player.current.onError = (m) => setError(t('error.process', { message: m }));

  const openVst = useFilePicker('.dll,.vst3', async (file) => {
    setBusy(true);
    setError(null);
    try {
      const info = await readVst(await file.arrayBuffer(), file.name);
      await player.current!.setVst(info);
      setVst(info);
      setValues(info.params.map((p) => p.value));
    } catch (e) {
      setError(t('error.load', { message: e instanceof Error ? e.message : String(e) }));
    } finally {
      setBusy(false);
    }
  });
  const openAudio = useFilePicker(AUDIO_ACCEPT, async (file) => {
    const buffer = await player.current!.decode(await file.arrayBuffer());
    setAudio({ name: file.name, buffer });
    await player.current!.playBuffer(buffer);
    setPlaying('file');
  });

  // VST 自身の画面（持たない VST は、つまみの一覧だけ）
  useEffect(() => {
    const el = editorEl.current;
    if (!vst || !el) return;
    let alive = true;
    void loadWasm().then((wasm) =>
      mountVstEditor({ el, wasm, dll: vst.dll, key: vst.processor, values: vst.params.map((p) => p.value), onChange: (i, v) => change(i, v, false) }).then((h) => {
        if (alive) editor.current = h;
        else h?.dispose();
      }),
    );
    return () => {
      alive = false;
      editor.current?.dispose();
      editor.current = null;
    };
  }, [vst]);

  /** つまみを変える（画面から来たときは画面へ返さない） */
  const change = (i: number, v: number, toEditor = true) => {
    player.current!.setParam(i, v);
    setValues((old) => {
      const next = [...old];
      next[i] = v;
      if (toEditor) editor.current?.update(next);
      return next;
    });
  };

  const exportWav = async () => {
    if (!audio || !vst) return;
    setBusy(true);
    try {
      const out = await renderWithVst(audio.buffer, vst, values);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(encodeWav(out));
      a.download = `${audio.name.replace(/\.[^.]+$/, '')} ${vst.name}.wav`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } finally {
      setBusy(false);
    }
  };

  const togglePlay = async () => {
    if (playing) {
      player.current!.stop();
      setPlaying(null);
    } else if (audio) {
      await player.current!.playBuffer(audio.buffer);
      setPlaying('file');
    }
  };
  const toggleMic = async () => {
    if (playing === 'mic') {
      player.current!.stop();
      setPlaying(null);
      return;
    }
    try {
      await player.current!.playMic();
      setPlaying('mic');
    } catch {
      setError(t('error.mic'));
    }
  }

  const menus: MenuGroup[] = [
    {
      label: t('menu.file'),
      accessKey: 'F',
      entries: [
        { label: t('menu.openVst'), onClick: openVst.open },
        { label: t('menu.openAudio'), onClick: openAudio.open },
        { label: t('menu.export'), disabled: !audio || !vst || busy, onClick: () => void exportWav() },
      ],
    },
  ];

  return (
    <Box sx={{ height: FULL_HEIGHT, display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      <AppHeader
        icon={<FontAwesomeIcon icon={faWaveSquare} />}
        menus={menus}
        actions={() => (
          <>
            <HeaderIcon title={t(playing === 'file' ? 'action.stop' : 'action.play')} icon={playing === 'file' ? faStop : faPlay} disabled={!audio && playing !== 'file'} onClick={() => void togglePlay()} />
            <HeaderIcon title={t('action.mic')} icon={faMicrophone} onClick={() => void toggleMic()} />
            <HeaderIcon
              title={t('action.bypass')}
              icon={faPowerOff}
              disabled={!vst}
              onClick={() => {
                player.current!.setBypass(!bypass)
                setBypass(!bypass)
              }}
            />
          </>
        )}
      />
      {openVst.input}
      {openAudio.input}
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto', p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
        {error && (
          <Alert severity="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        {!vst && (
          <Box sx={{ m: 'auto', textAlign: 'center', maxWidth: 480 }}>
            <Typography sx={{ fontSize: pevenFont('xl'), mb: 1 }}>{busy ? t('status.loading') : t('empty.title')}</Typography>
            <Typography sx={{ fontSize: pevenFont('base'), color: 'text.secondary' }}>{t('empty.hint')}</Typography>
          </Box>
        )}
        {vst && (
          <>
            <Typography sx={{ fontSize: pevenFont('lg') }}>{vst.name}</Typography>
            <Box ref={editorEl} />
            <Box>
              <Typography sx={{ fontSize: pevenFont('base'), color: 'text.secondary', mb: 1 }}>{t('params.title')}</Typography>
              {vst.params.map((p, i) => (
                <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Typography sx={{ width: 180, flexShrink: 0, fontSize: pevenFont('base'), overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={p.name}>
                    {p.name}
                  </Typography>
                  <Slider size="small" min={0} max={1} step={0.001} value={values[i] ?? p.value} onChange={(_, v) => change(i, v as number)} />
                  <Typography sx={{ width: 48, textAlign: 'right', fontSize: pevenFont('sm'), color: 'text.secondary' }}>{(values[i] ?? p.value).toFixed(3)}</Typography>
                </Box>
              ))}
            </Box>
          </>
        )}
      </Box>
      <StatusBar>
        <StatusItem secondary>{busy ? t('status.loading') : audio ? audio.name : t('status.noAudio')}</StatusItem>
        {vst?.vst3 && playing && <StatusItem secondary>{t('status.waiting')}</StatusItem>}
      </StatusBar>
    </Box>
  );
}
