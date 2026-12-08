declare global {
  interface Window {
    umami?: { track: (name: string, data?: Record<string, string | number | boolean>) => void }
  }
}

export const track = (name: string, data?: Record<string, string | number | boolean>) => window.umami?.track(name, data)
