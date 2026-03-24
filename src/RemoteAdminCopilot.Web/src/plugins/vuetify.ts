import 'vuetify/styles'
import { createVuetify } from 'vuetify'
import { aliases, mdi } from 'vuetify/iconsets/mdi'

// Farben aus dem INFONEA® Horizon-Design
const horizonColors = {
  headerBg:    '#051738', // dunkles Navy – App-Bar
  sidebarBg:   '#3c3c3e', // dunkles Anthrazit – Navigationsleiste
  sidebarActiveBg: '#49494B',
  accent:      '#1C9FDD', // Infonea-Blau – Buttons, Chips, aktive Elemente
  accentHover: '#1578A7',
  contentBg:   '#F9F9F9', // heller Content-Bereich
  error:       '#C21919',
}

export { horizonColors }

export default createVuetify({
  icons: {
    defaultSet: 'mdi',
    aliases,
    sets: { mdi },
  },
  theme: {
    defaultTheme: 'infonea',
    themes: {
      // Helles Theme für den Haupt-Content-Bereich
      infonea: {
        dark: false,
        colors: {
          primary:    horizonColors.accent,
          secondary:  horizonColors.accentHover,
          background: horizonColors.contentBg,
          surface:    '#FFFFFF',
          error:      horizonColors.error,
          warning:    '#F57C00',
          info:       horizonColors.accent,
          success:    '#388E3C',
        },
      },
      // Dunkles Theme für Navigation Drawer + App-Bar
      infoneaDark: {
        dark: true,
        colors: {
          primary:    horizonColors.accent,
          secondary:  horizonColors.accent,
          background: horizonColors.sidebarBg,
          surface:    horizonColors.sidebarActiveBg,
          error:      '#FF5252',
        },
      },
    },
  },
})
