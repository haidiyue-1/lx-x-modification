const fs = require('fs')
const path = require('path')
const { createThemeColors } = require('./utils')

const defaultThemes = [
  {
    id: 'editorial',
    name: '暖陶晨光',
    isDark: false,
    config: {
      primary: '#D94B32',
      font: '#191815',
      'c-app-background': '#F3F0E9',
      'c-main-background': '#F3F0E9',
      'c-content-background': '#F3F0E9',
      'c-border-background': '#E1DACB',
      'c-surface': '#ECE7DD',
      'c-surface-elevated': '#FAF7F0',
      'c-surface-border': 'rgba(25,24,21,0.08)',
      'bg-image': '',
      'bg-image-position': 'center',
      'bg-image-size': 'cover',

      'c-badge-primary': 'var(c-primary)',
      'c-badge-secondary': '#3F899B',
      'c-liked': '#D94B32',

      'c-app-bar': '#F3F0E9',
      'c-app-bar-font': '#191815',
      'c-music-bar': '#FAF7F0',
      'c-music-bar-font': '#191815',
      'c-backdrop': '#E9E4DA',
      'c-input-background': '#E4DED3',
    },
    dark: {
      primary: '#FF7650',
      font: '#F5F2EB',
      'c-app-background': 'rgba(0, 0, 0, 0)',
      'c-main-background': '#101419',
      'c-content-background': '#101419',
      'c-border-background': '#232A33',
      'c-surface': '#171D24',
      'c-surface-elevated': '#202730',
      'c-surface-border': 'rgba(245,242,235,0.12)',
      'bg-image': '',
      'bg-image-position': 'center',
      'bg-image-size': 'cover',

      'c-badge-primary': 'var(c-primary)',
      'c-badge-secondary': '#54A5B8',
      'c-liked': '#FF7650',

      'c-app-bar': '#101419',
      'c-app-bar-font': '#F5F2EB',
      'c-music-bar': '#1A2027',
      'c-music-bar-font': '#F8F5EE',
      'c-backdrop': '#171C22',
      'c-input-background': '#20262E',
    },
  },
  {
    id: 'green',
    name: '绿意盎然',
    isDark: false,
    config: {
      primary: 'rgb(77, 175, 124)',
      font: 'rgb(33, 33, 33)',
      'c-app-background': 'var(c-primary-light-600-alpha-700)',
      'c-main-background': 'rgba(255, 255, 255, 1)',
      'bg-image': '',
      'bg-image-position': 'center',
      'bg-image-size': 'cover',

      'c-badge-primary': 'var(c-primary)',
      'c-badge-secondary': '#4baed5',
      'c-liked': '#ef4444',
    },
  },
  {
    id: 'abyss',
    name: '深海荧光',
    isDark: true,
    config: {
      primary: 'rgb(82, 234, 115)',
      font: 'rgb(238, 248, 242)',
      'c-app-background': 'rgba(0, 0, 0, 0)',
      'c-main-background': 'rgba(5, 30, 38, 0.55)',
      'c-content-background': 'rgba(6, 34, 42, 0.5)',
      'c-border-background': 'rgba(82, 234, 115, 0.16)',
      'c-surface': 'rgba(12, 48, 56, 0.66)',
      'c-surface-elevated': 'rgba(17, 60, 68, 0.82)',
      'c-surface-border': 'rgba(82, 234, 115, 0.2)',
      'bg-image': 'abyss.png',
      'bg-image-position': 'center',
      'bg-image-size': 'cover',

      'c-badge-primary': '#52EA73',
      'c-badge-secondary': '#FD5AF6',
      'c-liked': '#FD5AF6',

      'c-app-bar': 'rgba(5, 26, 33, 0.9)',
      'c-app-bar-font': '#EEF8F2',
      'c-music-bar': 'rgba(13, 52, 60, 0.92)',
      'c-music-bar-font': '#EEF8F2',
      'c-backdrop': '#042029',
      'c-input-background': 'rgba(13, 52, 60, 0.8)',
    },
  },
]

const themes = defaultThemes.map(
  ({ config: { primary, font, ...extInfo }, dark, ...themeInfo }) => {
    const theme = {
      ...themeInfo,
      isCustom: false,
      config: {
        themeColors: createThemeColors(primary, font, themeInfo.isDark),
        extInfo,
      },
    }
    if (dark) {
      const { primary: darkPrimary, font: darkFont, ...darkExtInfo } = dark
      theme.darkConfig = {
        themeColors: createThemeColors(darkPrimary, darkFont, true),
        extInfo: darkExtInfo,
      }
    }
    return theme
  }
)

fs.writeFileSync(
  path.join(__dirname, 'themes.ts'),
  `//! 此文件由 createThemes.js 生成\n\nexport default ${JSON.stringify(themes, null, 2)} as const`
)
