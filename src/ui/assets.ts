declare global {
  interface Window {
    metroImages?: Record<string, string>
  }
}
export function asset(file: string) {
  return window.metroImages?.[file] ?? import.meta.env.BASE_URL + file
}
