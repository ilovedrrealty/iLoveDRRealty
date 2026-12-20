import { createInstance, type i18n } from 'i18next'

import enCommon from './locales/en/common.json'
import esCommon from './locales/es/common.json'
import enLanding from './locales/en/landing.json'
import esLanding from './locales/es/landing.json'
import enHomeShowcase from './locales/en/home_showcase.json'
import esHomeShowcase from './locales/es/home_showcase.json'
import enAuth from './locales/en/auth.json'
import esAuth from './locales/es/auth.json'
import enFooter from './locales/en/footer.json'
import esFooter from './locales/es/footer.json'
import enSearch from './locales/en/search.json'
import esSearch from './locales/es/search.json'
import enBuying from './locales/en/buying.json'
import esBuying from './locales/es/buying.json'
import enSelling from './locales/en/selling.json'
import esSelling from './locales/es/selling.json'
import enContact from './locales/en/contact.json'
import esContact from './locales/es/contact.json'
import enBlog from './locales/en/blog.json'
import esBlog from './locales/es/blog.json'
import enTeam from './locales/en/team.json'
import esTeam from './locales/es/team.json'
import enCalculator from './locales/en/calculator.json'
import esCalculator from './locales/es/calculator.json'
import enPropertyDeal from './locales/en/property_deal.json'
import esPropertyDeal from './locales/es/property_deal.json'
import enNotFound from './locales/en/not_found.json'
import esNotFound from './locales/es/not_found.json'
import enVerify from './locales/en/verify.json'
import esVerify from './locales/es/verify.json'
import enPropertyDetail from './locales/en/property_detail.json'
import esPropertyDetail from './locales/es/property_detail.json'
import enLeadCapture from './locales/en/lead_capture.json'
import esLeadCapture from './locales/es/lead_capture.json'
import enGetStarted from './locales/en/get_started.json'
import esGetStarted from './locales/es/get_started.json'
import enRentals from './locales/en/rentals.json'
import esRentals from './locales/es/rentals.json'
import enProfessionals from './locales/en/professionals.json'
import esProfessionals from './locales/es/professionals.json'
import enTracking from './locales/en/tracking.json'
import esTracking from './locales/es/tracking.json'
import enViewingRequest from './locales/en/viewing_request.json'
import esViewingRequest from './locales/es/viewing_request.json'
import enPublicAssistant from './locales/en/public_assistant.json'
import esPublicAssistant from './locales/es/public_assistant.json'

export type LandingLocale = 'en' | 'es'
export type LandingTranslations = Partial<Record<LandingLocale, Record<string, Record<string, string>>>>

const resources = {
    en: {
      common: enCommon,
      landing: enLanding,
      home_showcase: enHomeShowcase,
      auth: enAuth,
      footer: enFooter,
      search: enSearch,
      buying: enBuying,
      selling: enSelling,
      contact: enContact,
      blog: enBlog,
      team: enTeam,
      calculator: enCalculator,
      property_deal: enPropertyDeal,
      not_found: enNotFound,
      verify: enVerify,
      property_detail: enPropertyDetail,
      lead_capture: enLeadCapture,
      rentals: enRentals,
      get_started: enGetStarted,
      professionals: enProfessionals,
      tracking: enTracking,
      viewing_request: enViewingRequest,
      public_assistant: enPublicAssistant,
    },
    es: {
      common: esCommon,
      landing: esLanding,
      home_showcase: esHomeShowcase,
      auth: esAuth,
      footer: esFooter,
      search: esSearch,
      buying: esBuying,
      selling: esSelling,
      contact: esContact,
      blog: esBlog,
      team: esTeam,
      calculator: esCalculator,
      property_deal: esPropertyDeal,
      not_found: esNotFound,
      verify: esVerify,
      property_detail: esPropertyDetail,
      lead_capture: esLeadCapture,
      rentals: esRentals,
      get_started: esGetStarted,
      professionals: esProfessionals,
      tracking: esTracking,
      viewing_request: esViewingRequest,
      public_assistant: esPublicAssistant,
    },
  }

/** Each mounted provider owns its resource store; SSR requests never share language or CMS copy. */
export function createLandingI18n(locale: LandingLocale, translations: LandingTranslations = {}): i18n {
  const instance = createInstance()
  void instance.init({
    resources: structuredClone(resources),
    lng: locale,
    fallbackLng: 'en',
    supportedLngs: ['en', 'es'],
    initAsync: false,
    ns: ['common', 'landing', 'home_showcase', 'auth', 'footer', 'search', 'buying', 'selling', 'contact', 'blog', 'team', 'calculator', 'property_deal', 'not_found', 'verify', 'property_detail', 'lead_capture', 'rentals', 'get_started', 'professionals', 'viewing_request', 'public_assistant'],
    defaultNS: 'common',
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  })
  for (const language of ['en', 'es'] as const) {
    for (const [namespace, entries] of Object.entries(translations?.[language] ?? {})) {
      if (!Object.prototype.hasOwnProperty.call(resources[language], namespace)) continue
      for (const [path, text] of Object.entries(entries ?? {})) {
        if (typeof text !== 'string' || !path || path.split('.').some(part => ['__proto__', 'constructor', 'prototype'].includes(part))) continue
        instance.addResource(language, namespace, path, text)
      }
    }
  }
  return instance
}
