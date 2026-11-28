// ヘルプの「ライセンス情報」に出す、使っている部品の一覧。部品を足したら、ここにも足す
import type { LicenseEntry } from 'pevenmui'
import { REPOSITORY_URL } from './links'
import { t } from './i18n'

export const licenseEntries = (): LicenseEntry[] => [
  { name: 'WeVocalEffect', license: 'MIT', url: REPOSITORY_URL, note: t('licenses.app') },
  { name: 'PevenMUI', license: 'MIT', url: 'https://github.com/PTOM76/pevenmui', note: t('licenses.ui') },
  { name: 'WeVocalLib', license: 'MIT', url: 'https://github.com/PTOM76/wevocal-lib', note: t('licenses.audio') },
  { name: 'wevocal-vstbridge', license: 'MPL-2.0', url: 'https://github.com/PTOM76/wevocal-vstbridge', note: t('licenses.vst') },
  { name: 'React', license: 'MIT', url: 'https://github.com/facebook/react', note: t('licenses.ui') },
  { name: 'MUI (Material UI)', license: 'MIT', url: 'https://github.com/mui/material-ui', note: t('licenses.ui') },
  { name: 'Emotion', license: 'MIT', url: 'https://github.com/emotion-js/emotion', note: t('licenses.style') },
  { name: 'Dockview', license: 'MIT', url: 'https://github.com/dockview/dockview', note: t('licenses.ui') },
  { name: 'Font Awesome Free', license: 'CC BY 4.0 / MIT', url: 'https://fontawesome.com/license/free', note: t('licenses.icons') },
  { name: 'Roboto', license: 'OFL-1.1', url: 'https://fontsource.org/fonts/roboto', note: t('licenses.font') },
  { name: 'lamejs', license: 'LGPL-3.0', url: 'https://github.com/nicktindall/lamejs', note: t('licenses.mp3') },
  { name: 'WebAudio Modules SDK', license: 'MIT', url: 'https://github.com/webaudiomodules/sdk', note: t('licenses.wam') },
  { name: 'Workbox', license: 'MIT', url: 'https://github.com/GoogleChrome/workbox', note: t('licenses.pwa') },
]
