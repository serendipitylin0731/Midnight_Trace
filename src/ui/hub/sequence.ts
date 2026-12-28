// Wait for the motion the player can actually see, including delayed arrival
// rings. Ambient trains, LEDs, button hovers and paused boards never gate input.
export function afterAction(root: HTMLElement, complete: () => void, rideMs = 0) {
  let active = true
  let frame = 0
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const start = performance.now()
  let checked = false
  function check() {
    if (!active || !root.isConnected) return
    if (!reduced && !checked) {
      const animation = root.getAnimations({ subtree: true }).filter((a) => {
        if (!a.effect || a.playState !== 'running') return false
        const time = a.effect.getComputedTiming()
        if (!Number.isFinite(time.endTime) || Number(time.endTime) > 3500) return false
        const owner = (a.effect as KeyframeEffect).target
        if (!owner || owner.closest('.coach-mask')) return false
        if (a instanceof CSSAnimation && ['key-glint', 'coach-in'].includes(a.animationName)) return false
        return (
          owner.matches(
            '.dialog,.panel,.handover,.camera-layer,.announcement,.pulse-stamp,.move-light,.name-tag',
          ) ||
          !!owner.closest(
            '.die-pod,.toss,.pulse-anchor,.move-light,.item-detail,.skill-launch,.scan-receipt,.station-story,.blind-room',
          )
        )
      })
      checked = true
      if (animation.length) {
        Promise.allSettled(animation.map((a) => a.finished)).then(() => {
          if (active) frame = requestAnimationFrame(check)
        })
        return
      }
    }
    // Mesh motion is tied to the renderer's clock, not a CSS animation.
    if ((!reduced && performance.now() - start < rideMs) || root.querySelector('.pawn-stage[data-pending]')) {
      frame = requestAnimationFrame(check)
      return
    }
    complete()
  }
  frame = requestAnimationFrame(check)
  return () => {
    active = false
    cancelAnimationFrame(frame)
  }
}
