// 起動。設定を読み、言語、テーマ、画面の大きさを PevenProvider に渡す
import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { useColorScheme } from '@mui/material'
import '@fontsource/roboto/400.css'
import '@fontsource/roboto/500.css'
import { PevenProvider, preventPageZoom, setUiScale } from 'pevenmui'
import { createPackageStore } from 'pevenmui/web'
import { loadInstalledPlugins, setPluginStore } from 'wevocal-lib'
import App from './App'
import { app } from './appInfo'
import { i18n } from './i18n'
import { useSettings, type ThemeSetting } from './settings'

preventPageZoom()
// 導入したプラグインの置き場（Cache Storage）を決めて、読む（FX の列が使う）
setPluginStore(createPackageStore({ cache: app.cacheName('plugins') }))
void loadInstalledPlugins()

/** 設定のテーマを反映する（ThemeProvider の内側で呼ぶ） */
function ThemeSync({ theme }: { theme: ThemeSetting }) {
  const { setMode } = useColorScheme()
  useEffect(() => setMode(theme), [theme, setMode])
  return null
}

function Root() {
  const [settings, update] = useSettings()
  useEffect(() => setUiScale(settings.uiScale), [settings.uiScale])
  return (
    <PevenProvider desktopLook app={app} i18n={i18n} lang={i18n.resolve(settings.language)}>
      <ThemeSync theme={settings.theme} />
      <App settings={settings} onSettingsChange={update} />
    </PevenProvider>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
