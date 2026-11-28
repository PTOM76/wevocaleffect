// 画面。FX の列（WeVocal プラグイン、WebAudio Modules、VST）を組み、音声ファイルかマイクの音に掛けて鳴らす。並びと形は WeVocalConverter と同じ（メニュー、操作の帯、設定、ヘルプ）
import { useEffect, useRef, useState } from 'react'
import { Alert, Box, Button, Link, Paper, Snackbar, Stack, Typography } from '@mui/material'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faDownload, faFileArrowUp, faFolderOpen, faMicrophone, faPlay, faSliders, faStop } from '@fortawesome/free-solid-svg-icons'
import { AboutDialog, AppHeader, LicensesDialog, ShortcutsDialog, FULL_HEIGHT, WindowModeContext, autoWindowMode, pevenFont, useFilePicker, useFilesDrop, useMobileLayout, type MenuGroup } from 'pevenmui'
import { UpdatePrompt, checkForUpdate, formatBuild, promptUpdate } from 'pevenmui/pwa'
import { AUDIO_ACCEPT, downloadBlob, findPlugin, type FxSlot } from 'wevocal-lib'
import { FxChainDialog } from 'wevocal-lib/react'
import { encodeWav, Player, renderWithFx } from './engine'
import { app } from './appInfo'
import { i18n, useT } from './i18n'
import { licenseEntries } from './licenses'
import { openExternal, REPOSITORY_URL, USER_GUIDE_URL } from './links'
import SettingsDialog from './SettingsDialog'
import type { Settings } from './settings'

/** 今動いている版（バージョンとコミット） */
const APP_BUILD = formatBuild(__APP_VERSION__, __APP_COMMIT__)
const SLOTS_KEY = app.key('slots')

/** アプリのアイコン（public/icon.svg）。GitHub Pages ではサブパスで配信されるため BASE_URL から組み立てる */
const AppIcon = ({ size }: { size: number }) => <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" width={size} height={size} style={{ display: 'block' }} />

/** 前回の列（無いか読めなければ空） */
function loadSlots(): FxSlot[] {
  try {
    const v = JSON.parse(localStorage.getItem(SLOTS_KEY) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

export default function App({ settings, onSettingsChange }: { settings: Settings; onSettingsChange: (patch: Partial<Settings>) => void }) {
  const t = useT()
  const lang = i18n.useLang()
  const mobile = useMobileLayout()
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
  const [toast, setToast] = useState<string | null>(null)
  const [chainOpen, setChainOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  // 設定を開いたまま、もう一度「設定」を押したら、別の窓で開いている設定画面を手前に出す
  const [settingsFocus, setSettingsFocus] = useState(0)
  const openSettings = () => {
    setSettingsOpen(true)
    setSettingsFocus((n) => n + 1)
  }
  const [aboutOpen, setAboutOpen] = useState(false)
  const [licensesOpen, setLicensesOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)

  useEffect(() => {
    player.current!.setSlots(slots)
    try {
      localStorage.setItem(SLOTS_KEY, JSON.stringify(slots))
    } catch {
      // 保存できない環境（プライベートウィンドウなど）では、次に開いたときに空になる
    }
  }, [slots])

  const openFile = async (file: File) => {
    try {
      const buffer = await player.current!.decode(await file.arrayBuffer())
      setAudio({ name: file.name, buffer })
      await player.current!.playBuffer(buffer)
      setPlaying('file')
    } catch {
      setError(t('error.decode', { name: file.name }))
    }
  }
  const picker = useFilePicker(AUDIO_ACCEPT, (f) => void openFile(f), t('file.audioType'))
  // ページのどこにドロップしても開く
  useFilesDrop((files) => files[0] && void openFile(files[0]))

  const exportWav = async () => {
    if (!audio) return
    setBusy(true)
    try {
      const out = await renderWithFx(audio.buffer, slotsRef.current)
      downloadBlob(encodeWav(out), `${audio.name.replace(/\.[^.]+$/, '')}_fx.wav`)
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
  const toggleBypass = () => {
    player.current!.setBypass(!bypass)
    setBypass(!bypass)
  }

  // Ctrl+O で開く、Space で再生と停止（入力欄やダイアログでは効かせない）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]') || (e.target as HTMLElement | null)?.closest('input, textarea, select')) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault()
        picker.open()
      } else if (e.key === ' ' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault()
        void togglePlay()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // 新しい版があれば、右下の通知（UpdatePrompt）からそのまま更新できる。ここでは結果だけを知らせる
  const checkUpdate = () =>
    void checkForUpdate().then((r) => {
      if (r.kind === 'found') return promptUpdate(r.build)
      setToast(t(`update.${r.kind}`))
    })

  const fxEntries = [
    { label: t('menu.chain'), onClick: () => setChainOpen(true) },
    { label: t('menu.bypass'), checked: bypass, onClick: toggleBypass },
  ]
  // WeVocalSynth と同じ並び。設定はファイルに、更新の確認はヘルプに置く
  const menus: MenuGroup[] = [
    {
      label: t('menu.file'),
      accessKey: 'F',
      entries: [
        { label: t('menu.openAudio'), shortcut: 'Ctrl+O', onClick: picker.open },
        { divider: true },
        { label: t('menu.export'), disabled: !audio || busy, onClick: () => void exportWav() },
        { divider: true },
        { label: t('menu.settings'), onClick: openSettings },
      ],
    },
    { label: t('menu.fx'), accessKey: 'X', entries: fxEntries },
    {
      label: t('menu.help'),
      accessKey: 'H',
      entries: [
        { label: t('menu.userGuide'), onClick: () => openExternal(USER_GUIDE_URL) },
        { label: t('menu.shortcuts'), onClick: () => setShortcutsOpen(true) },
        { divider: true },
        { label: t('menu.checkUpdate'), onClick: checkUpdate },
        { label: t('menu.licenses'), onClick: () => setLicensesOpen(true) },
        { label: t('menu.about'), onClick: () => setAboutOpen(true) },
      ],
    },
  ]
  // スマホの ⋮ は WeVocalSynth と同じく、設定をヘルプに置き、ショートカット一覧は出さない
  const mobileMenus: MenuGroup[] = [
    {
      label: t('menu.file'),
      entries: [
        { label: t('menu.openAudio'), onClick: picker.open },
        { label: t('menu.export'), disabled: !audio || busy, onClick: () => void exportWav() },
      ],
    },
    { label: t('menu.fx'), entries: fxEntries },
    {
      label: t('menu.help'),
      entries: [
        { label: t('menu.settings'), onClick: openSettings },
        { label: t('menu.userGuide'), onClick: () => openExternal(USER_GUIDE_URL) },
        { label: t('menu.checkUpdate'), onClick: checkUpdate },
        { label: t('menu.licenses'), onClick: () => setLicensesOpen(true) },
        { label: t('menu.about'), onClick: () => setAboutOpen(true) },
      ],
    },
  ]

  const names = slots.map((s) => {
    const p = findPlugin(s.plugin)
    return String(p?.lang?.[lang]?.name ?? p?.lang?.en_us?.name ?? s.plugin)
  })

  return (
    <WindowModeContext.Provider value={settings.dialogWindow === 'auto' ? autoWindowMode() : settings.dialogWindow}>
      <Box sx={{ height: FULL_HEIGHT, display: 'flex', flexDirection: 'column', overflow: 'hidden', bgcolor: 'background.default' }}>
        <AppHeader title="WeVocalEffect" icon={<AppIcon size={16} />} menus={mobile ? mobileMenus : menus} />
        {picker.input}

        {/* 操作の帯: FX の列と、再生、マイク、素通し、書き出し */}
        <Paper square elevation={0} sx={{ px: 2, py: 1, display: 'flex', alignItems: 'center', columnGap: 2, rowGap: 1, flexWrap: 'wrap', borderBottom: 1, borderColor: 'divider' }}>
          <Button size="small" startIcon={<FontAwesomeIcon icon={faSliders} />} onClick={() => setChainOpen(true)}>
            {t('menu.chain')}
          </Button>
          <Typography sx={{ fontSize: pevenFont('base'), color: 'text.secondary', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{slots.length ? names.join(' → ') : t('chain.empty')}</Typography>
          <Box sx={{ display: 'flex', gap: 1, ml: mobile ? 0 : 'auto' }}>
            <Button size="small" variant={playing === 'file' ? 'outlined' : 'text'} disabled={!audio} startIcon={<FontAwesomeIcon icon={playing === 'file' ? faStop : faPlay} />} onClick={() => void togglePlay()}>
              {t(playing === 'file' ? 'action.stop' : 'action.play')}
            </Button>
            <Button size="small" variant={playing === 'mic' ? 'outlined' : 'text'} startIcon={<FontAwesomeIcon icon={faMicrophone} />} onClick={() => void toggleMic()}>
              {t('action.mic')}
            </Button>
            <Button size="small" variant={bypass ? 'outlined' : 'text'} onClick={toggleBypass}>
              {t('menu.bypass')}
            </Button>
            <Button size="small" disabled={!audio || busy} startIcon={<FontAwesomeIcon icon={faDownload} />} onClick={() => void exportWav()}>
              {t('action.export')}
            </Button>
          </Box>
        </Paper>

        <Box component="main" sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {error && (
            <Alert severity="error" className="selectable" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          {audio || playing === 'mic' ? (
            <Stack spacing={1} sx={{ flex: 1, alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
              <Typography sx={{ fontSize: pevenFont('lg') }}>{playing === 'mic' ? t('action.mic') : audio!.name}</Typography>
              <Typography variant="body2" color="text.secondary">
                {bypass ? t('status.bypass') : playing ? t('status.playing') : t('status.stopped')}
              </Typography>
            </Stack>
          ) : (
            // ファイルを開く前の画面（WeVocalSynth の EmptyState と同じ形）
            <Stack spacing={2} sx={{ flex: 1, alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
              <Box sx={{ color: 'text.secondary', fontSize: 40 }}>
                <FontAwesomeIcon icon={faFileArrowUp} />
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 520 }}>
                {t('empty.hint')}
              </Typography>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button variant="contained" startIcon={<FontAwesomeIcon icon={faFolderOpen} />} onClick={picker.open}>
                  {t('empty.choose')}
                </Button>
                <Button startIcon={<FontAwesomeIcon icon={faMicrophone} />} onClick={() => void toggleMic()}>
                  {t('action.mic')}
                </Button>
              </Box>
            </Stack>
          )}
        </Box>
      </Box>

      <FxChainDialog t={t} lang={lang} open={chainOpen} name={t('chain.name')} slots={slots} onChange={(next) => setSlots(next)} playing={playing !== null} onTogglePlay={() => void togglePlay()} onClose={() => setChainOpen(false)} />
      <SettingsDialog open={settingsOpen} focusSignal={settingsFocus} onClose={() => setSettingsOpen(false)} settings={settings} onChange={onSettingsChange} />
      <LicensesDialog open={licensesOpen} onClose={() => setLicensesOpen(false)} title={t('menu.licenses')} intro={t('licenses.intro')} entries={licenseEntries()} />
      <AboutDialog
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        icon={<AppIcon size={56} />}
        name="WeVocalEffect"
        rows={[
          [t('about.version'), <span className="selectable">{APP_BUILD}</span>],
          [t('about.author'), app.author],
          [
            'GitHub',
            <Link className="selectable" href={REPOSITORY_URL} target="_blank" rel="noopener noreferrer">
              {REPOSITORY_URL.replace('https://', '')}
            </Link>,
          ],
          [t('about.license'), t('about.licenseText')],
        ]}
      />
      <ShortcutsDialog
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
        title={t('menu.shortcuts')}
        rows={[
          ['Ctrl+O', t('shortcuts.open')],
          ['Space', t('shortcuts.play')],
          [t('shortcuts.drop'), t('shortcuts.dropDesc')],
          ['Alt / F10', t('shortcuts.menu')],
        ]}
      />
      <UpdatePrompt build={APP_BUILD} devUpdates={settings.devUpdates} />
      <Snackbar open={!!toast} autoHideDuration={3000} onClose={() => setToast(null)} message={toast} />
    </WindowModeContext.Provider>
  )
}
