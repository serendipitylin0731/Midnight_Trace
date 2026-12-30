interface Window {
  nightline?: {
    watchFullscreen: (change: (full: boolean) => void) => () => void
    toggle: () => Promise<boolean>
    minimize: () => Promise<void>
    quit: () => Promise<void>
  }
}
