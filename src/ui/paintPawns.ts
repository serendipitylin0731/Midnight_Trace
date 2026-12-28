import { createContext } from 'react'
import { createAtlas, type Pose } from './pawnAtlas'

type Deliver = (image: ImageBitmap | null) => void

// One painter per active board, retained across chapters of the tutorial.
// At most one frame per mounted board is outstanding. The game keeps moving
// the tile positions while the worker produces the next pose.
export class PawnPainter {
  readonly dpr = window.devicePixelRatio >= 1.7 ? 2 : 1.5
  private worker?: Worker
  private ready?: Promise<void>
  private frames: Deliver[] = []
  private disposed = false
  private fallback?: { atlas: NonNullable<ReturnType<typeof createAtlas>>; canvas: HTMLCanvasElement }
  private timeout = 0
  private async boot() {
    if (typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined') return
    try {
      const entry =
        import.meta.env.MODE === 'standalone'
          ? await import('./pawn.worker?worker&inline')
          : await import('./pawn.worker?worker')
      if (this.disposed) return
      const thread = (this.worker = new entry.default())
      thread.onmessage = ({ data }: MessageEvent<ImageBitmap | null>) => {
        if (!data) return this.stopWorker()
        const deliver = this.frames.shift()
        if (deliver) deliver(data)
        else data.close()
        if (!this.frames.length) clearTimeout(this.timeout)
      }
      thread.onerror = (e) => {
        e.preventDefault()
        this.stopWorker()
      }
      thread.onmessageerror = () => this.stopWorker()
    } catch {
      this.stopWorker()
    }
  }
  private stopWorker() {
    clearTimeout(this.timeout)
    this.worker?.terminate()
    this.worker = undefined
    for (const deliver of this.frames.splice(0)) deliver(null)
  }
  async draw(poses: Pose[]) {
    await (this.ready ??= this.boot())
    if (this.worker && !this.disposed) {
      const bitmap = await new Promise<ImageBitmap | null>((resolve) => {
        if (!this.frames.length) this.timeout = window.setTimeout(() => this.stopWorker(), 3000)
        this.frames.push(resolve)
        try {
          this.worker!.postMessage({ poses, dpr: this.dpr })
        } catch {
          this.stopWorker()
        }
      })
      if (bitmap) return bitmap
    }
    if (this.disposed) return null
    // Browsers without worker WebGL keep the same models and lighting.
    try {
      if (!this.fallback) {
        const canvas = document.createElement('canvas')
        const atlas = createAtlas(canvas, this.dpr)
        if (!atlas) return null
        this.fallback = { canvas, atlas }
      }
      this.fallback.atlas.draw(poses)
      return this.fallback.canvas
    } catch {
      return null
    }
  }
  close() {
    this.disposed = true
    this.stopWorker()
    this.fallback?.atlas.dispose()
    this.fallback = undefined
  }
}
export const SharedPainter = createContext<PawnPainter | null>(null)
