// 画面。FX の列（WeVocal プラグイン、WebAudio Modules、VST）を組み、音声ファイルかマイクの音に掛けて鳴らす。列とプラグインの管理は wevocal-lib の部品
import { useEffect, useRef, useState } from 'react'
import { Alert, Box, Button, DialogContent, Typography } from '@mui/material'
import { faMicrophone, faPlay, faPowerOff, faSliders, faStop, faWaveSquare } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { AppHeader, FULL_HEIGHT, HeaderIcon, StatusBar, StatusItem, WindowDialog, pevenFont, useFilePicker, type MenuGroup } from 'pevenmui'
import { findPlugin, type FxSlot } from 'wevocal-lib'
import { FxChainDialog, PluginManager } from 'wevocal-lib/react'
import { encodeWav, Player, renderWithFx } from './engine'
import { app } from './appInfo'
import { i18n, useT } from './i18n'

const AUDIO_ACCEPT = '.wav,.mp3,.flac,.ogg,.m4a,.aac,.opus,audio/*'
/** プラグインのカタログ（WeVocal と同じ） */
const PLUGIN_REGISTRY = 'https://raw.githubusercontent.com/PTOM76/wevocal-plugin-pkgs/main/data/index.json'
const SLOTS_KEY = app.key('slots')

/** 前回の列（無いか読めなければ空） */
function loadSlots(): FxSlot[] {
  try {
    const v = JSON.parse(localStorage.getItem(SLOTS_KEY) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

export default function App() {
  const t = useT()
  const lang = i18n.useLang()
  const [slots, setSlots] = useState<FxSlot[]>(loadSlots)
  const slotsRef = useRef(slots)
  slotsRef.current = slots
  const player = useRef<Player | null>(null)
  // プラグインが状態を知らせたら、その項目の state に入れる
  player.current ??= new Player(slots, (i, state) => setSlots((old) => old.map((s, k) => (k === i ? { ...s, state } : s))))
  const [audio, setAudio] = useState<{ name: string; buffer: AudioBuffer } | null>(null)
  const [playing, setPlaying] = useState<'file' | 'mic' | null>(null)
  const [bypass, setBypass] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [chainOpen, setChainOpen] = useState(true)
  const [pluginsOpen, setPluginsOpen] = useState(false)

  useEffect(() => {
    player.current!.setSlots(slots)
    try {
      localStorage.setItem(SLOTS_KEY, JSON.stringify(slots))
    } catch {
      // 保存できない環境（プライベートウィンドウなど）では、次に開いたときに空になる
    }
  }, [slots])

  const openAudio = useFilePicker(AUDIO_ACCEPT, async (file) => {
    const buffer = await player.current!.decode(await file.arrayBuffer())
    setAudio({ name: file.name, buffer })
    await player.current!.playBuffer(buffer)
    setPlaying('file')
  })

  const exportWav = async () => {
    if (!audio) return
    setBusy(true)
    try {
      const out = await renderWithFx(audio.buffer, slotsRef.current)
      const a = document.createElement('a')
      a.href = URL.createObjectURL(encodeWav(out))
      a.download = `${audio.name.replace(/\.[^.]+$/, '')} fx.wav`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const togglePlay = async () => {
    if (playing) {
      player.current!.stop()
      setPlaying(null)
    } else if (audio) {
      await player.current!.playBuffer(audio.buffer)
      setPlaying('file')
    }
  }
  const toggleMic = async () => {
    if (playing === 'mic') {
      player.current!.stop()
      setPlaying(null)
      return
    }
    try {
      await player.current!.playMic()
      setPlaying('mic')
    } catch {
      setError(t('error.mic'))
    }
  }

  const menus: MenuGroup[] = [
    {
      label: t('menu.file'),
      accessKey: 'F',
      entries: [
        { label: t('menu.openAudio'), onClick: openAudio.open },
        { label: t('menu.export'), disabled: !audio || busy, onClick: () => void exportWav() },
      ],
    },
    {
      label: t('menu.fx'),
      accessKey: 'X',
      entries: [
        { label: t('menu.chain'), onClick: () => setChainOpen(true) },
        { label: t('menu.plugins'), onClick: () => setPluginsOpen(true) },
      ],
    },
  ]

  const names = slots.map((s) => {
    const p = findPlugin(s.plugin)
    return String(p?.lang?.[lang]?.name ?? p?.lang?.en_us?.name ?? s.plugin)
  })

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
              onClick={() => {
                player.current!.setBypass(!bypass)
                setBypass(!bypass)
              }}
            />
            <HeaderIcon title={t('menu.chain')} icon={faSliders} onClick={() => setChainOpen(true)} />
          </>
        )}
      />
      {openAudio.input}
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto', p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
        {error && (
          <Alert severity="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        <Box sx={{ m: 'auto', textAlign: 'center', maxWidth: 520 }}>
          <Typography sx={{ fontSize: pevenFont('xl'), mb: 1 }}>{slots.length ? names.join(' → ') : t('empty.title')}</Typography>
          <Typography sx={{ fontSize: pevenFont('base'), color: 'text.secondary', mb: 2 }}>{t('empty.hint')}</Typography>
          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
            <Button onClick={() => setChainOpen(true)}>{t('menu.chain')}</Button>
            <Button onClick={openAudio.open}>{t('menu.openAudio')}</Button>
            <Button onClick={() => void toggleMic()}>{t('action.mic')}</Button>
          </Box>
        </Box>
      </Box>
      <StatusBar>
        <StatusItem secondary>{busy ? t('status.exporting') : audio ? audio.name : t('status.noAudio')}</StatusItem>
        {bypass && <StatusItem secondary>{t('action.bypass')}</StatusItem>}
      </StatusBar>
      <FxChainDialog
        t={t}
        lang={lang}
        open={chainOpen}
        name={t('chain.name')}
        slots={slots}
        dev={false}
        onChange={(next) => setSlots(next)}
        playing={playing !== null}
        onTogglePlay={() => void togglePlay()}
        onClose={() => setChainOpen(false)}
      />
      <WindowDialog open={pluginsOpen} onClose={() => setPluginsOpen(false)} title={t('menu.plugins')} name="plugins" width={720} height={560} dialogProps={{ fullWidth: true, maxWidth: 'md' }}>
        <DialogContent>
          <PluginManager t={t} lang={lang} vst registryUrl={PLUGIN_REGISTRY} catalogText={(key) => t(key)} />
        </DialogContent>
      </WindowDialog>
    </Box>
  )
}
