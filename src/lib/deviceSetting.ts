import { useSyncExternalStore } from 'react'

const EVENT = 'arise-device-setting'

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener(EVENT, cb)
    window.removeEventListener('storage', cb)
  }
}

export function readDeviceSetting(key: string, fallback: () => boolean): boolean {
  const v = localStorage.getItem(key)
  if (v === 'on') return true
  if (v === 'off') return false
  return fallback()
}

/** Ein/Aus-Schalter, der nur auf diesem Gerät gespeichert wird */
export function useDeviceSetting(key: string, fallback: () => boolean = () => true): [boolean, (on: boolean) => void] {
  const value = useSyncExternalStore(subscribe, () => readDeviceSetting(key, fallback), () => true)
  const set = (on: boolean) => {
    localStorage.setItem(key, on ? 'on' : 'off')
    window.dispatchEvent(new Event(EVENT))
  }
  return [value, set]
}
