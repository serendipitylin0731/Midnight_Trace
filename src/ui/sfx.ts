// Short generated UI cues. Audio is unlocked only by a user gesture.
let context: AudioContext | null = null
export function sound(kind: 'select' | 'roll' | 'go' | 'card' | 'scan' | 'end', enabled: boolean) {
  if (!enabled || !window.AudioContext) return
  try {
    context ??= new AudioContext()
    const ctx = context
    if (ctx.state === 'suspended') void ctx.resume()
    const values = {
      select: [710],
      roll: [290, 440, 340, 390, 490],
      go: [390, 590],
      card: [680, 940],
      scan: [930, 740, 1360],
      end: [460, 550, 690],
    }[kind]
    values.forEach((freq, i) => {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain()
      const start = ctx.currentTime + i * (kind === 'roll' ? 0.066 : 0.095)
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, start)
      osc.frequency.exponentialRampToValueAtTime(freq * (kind === 'roll' ? 0.45 : 1.1), start + 0.08)
      gain.gain.setValueAtTime(0.055, start)
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.12)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(start)
      osc.stop(start + 0.13)
    })
  } catch {
    /* play silently when audio is unavailable */
  }
}
