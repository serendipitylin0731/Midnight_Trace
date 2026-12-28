declare global {
  interface Window {
    metroImages?: Record<string, string>
  }
}
const revisions: Record<string, string> = import.meta.env?.METRO_PORTRAITS ?? {}
export function asset(file: string) {
  const embedded = window.metroImages?.[file]
  if (!embedded) {
    const revision = revisions[file.replace(/^faces\//, '')]
    return import.meta.env.BASE_URL + file + (revision ? '?v=' + revision : '')
  }
  if (!/^data:(?:image\/webp|audio\/mpeg);base64,/.test(embedded) || !URL.createObjectURL) return embedded
  // The offline build ships one copy of each image. Reuse a short blob URL
  // in every portrait style, even when all 50 tiles are mounted together.
  const encoded = embedded.slice(embedded.indexOf(',') + 1)
  const native = (Uint8Array as typeof Uint8Array & { fromBase64?: (s: string) => Uint8Array<ArrayBuffer> })
    .fromBase64
  let bytes: Uint8Array<ArrayBuffer>
  if (native) bytes = native(encoded)
  else {
    const raw = atob(encoded)
    bytes = new Uint8Array(raw.length)
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  }
  const url = URL.createObjectURL(new Blob([bytes], { type: embedded.slice(5, embedded.indexOf(';')) }))
  // Object URLs live for the lifetime of this page, as do the portraits.
  window.metroImages![file] = url
  return url
}
