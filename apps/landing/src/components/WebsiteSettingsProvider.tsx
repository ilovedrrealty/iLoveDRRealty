'use client'

import { createContext, startTransition, useContext, useEffect, useState } from 'react'
import { useLandingCopy } from './I18nProvider'
import client from '../api/axios'
import { emptyWebsiteSettings, type WebsiteSettings, type WebsiteSettingsResponse } from '../../../../packages/website-settings/src'

const WebsiteContext = createContext<WebsiteSettings>(emptyWebsiteSettings())
export default function WebsiteSettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<WebsiteSettings>(emptyWebsiteSettings)
  const updateCopy = useLandingCopy()
  useEffect(() => {
    let cancelled = false
    let version = -1
    let loading = false
    const refresh = async () => {
      if ((document.hidden && version >= 0) || loading) return
      loading = true
      try {
        const response = await client.get<WebsiteSettingsResponse>('/site/settings')
        if (cancelled || response.data.version === version) return
        const defaults = emptyWebsiteSettings()
        const next = { ...defaults, ...response.data.settings,
          gallery: { ...defaults.gallery, ...response.data.settings.gallery },
        }
        version = response.data.version
        startTransition(() => {
          updateCopy(next.translations)
          setSettings(next)
        })
      } catch { /* Built-in content remains available if settings cannot load. */ }
      finally { loading = false }
    }
    void refresh()
    const timer = window.setInterval(() => { void refresh() }, 60_000)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      cancelled = true
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [updateCopy])
  return <WebsiteContext.Provider value={settings}>{children}</WebsiteContext.Provider>
}

export const useWebsiteSettings = () => useContext(WebsiteContext)
export function useWebsiteImage(key: string, fallback: string) {
  return useWebsiteSettings().images[key] || fallback
}
