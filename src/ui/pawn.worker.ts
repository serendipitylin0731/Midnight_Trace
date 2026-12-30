import { createAtlas, type Pose } from './pawnAtlas'

let canvas: OffscreenCanvas
let atlas: ReturnType<typeof createAtlas>
self.onmessage = ({ data }: MessageEvent<{ poses: Pose[]; dpr: number; warmup?: boolean }>) => {
  try {
    if (!atlas) {
      canvas = new OffscreenCanvas(1, 1)
      atlas = createAtlas(canvas, data.dpr)
    }
    if (!atlas) throw Error('Offscreen WebGL unavailable')
    atlas.draw(data.poses)
    if (data.warmup) return
    const strip = canvas.transferToImageBitmap()
    self.postMessage(strip, { transfer: [strip] })
  } catch {
    self.postMessage(null)
  }
}
