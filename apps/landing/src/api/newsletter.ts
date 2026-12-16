const API = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000').replace(/\/+$/, '')
export const NEWSLETTER_ENABLED = process.env.NEXT_PUBLIC_NEWSLETTER_ENABLED === 'true'
export const NEWSLETTER_CONSENT_VERSION = 'property_updates_weekly_v1' as const
// Version-bound purpose and recorded-request copy must not come from mutable CMS/i18n resources.
export const NEWSLETTER_CONSENT_TEXT = Object.freeze({
  en: 'I agree to receive DR property updates and practical guides by email from I Love DR Realty, at most once a week. I can unsubscribe at any time.',
  es: 'Acepto recibir por correo novedades inmobiliarias de la República Dominicana y guías prácticas de I Love DR Realty, como máximo una vez por semana. Puedo cancelar mi suscripción en cualquier momento.',
})
export const NEWSLETTER_RECORDED_TEXT = Object.freeze({
  en: 'Thank you—your request is recorded. If your address needs confirmation, use the link in our email to complete your subscription.',
  es: 'Gracias: tu solicitud quedó registrada. Si tu dirección requiere confirmación, usa el enlace de nuestro correo para completar la suscripción.',
})

export type NewsletterLanguage = 'en' | 'es'
export type NewsletterAction = 'confirm' | 'unsubscribe'
type NewsletterStatus = 'accepted' | 'subscribed' | 'unsubscribed'
type NewsletterErrorCode = 'invalid' | 'rate_limited' | 'unavailable'

export class NewsletterRequestError extends Error {
  constructor(readonly code: NewsletterErrorCode) {
    super(code)
  }
}

const TOKEN = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.[0-9a-f]{64}$/

export function readNewsletterLink(fragment: string): { action: NewsletterAction; token: string } | null {
  if (fragment.length > 300) return null
  const match = /^#(confirm|unsubscribe)=([^#&=?]+)$/.exec(fragment)
  if (!match || !TOKEN.test(match[2])) return null
  return { action: match[1] === 'confirm' ? 'confirm' : 'unsubscribe', token: match[2] }
}

async function request(
  action: 'subscribe' | NewsletterAction,
  body: { email: string; consent: true; language: NewsletterLanguage; consent_version: typeof NEWSLETTER_CONSENT_VERSION } | { token: string },
  httpStatus: 200 | 202,
  expected: NewsletterStatus,
): Promise<void> {
  let response: Response
  try {
    response = await fetch(API + '/newsletter/' + action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      cache: 'no-store',
      body: JSON.stringify(body),
    })
  } catch {
    throw new NewsletterRequestError('unavailable')
  }
  if (response.status === 429) throw new NewsletterRequestError('rate_limited')
  if (response.status === 400 || response.status === 422) throw new NewsletterRequestError('invalid')
  if (response.status !== httpStatus) throw new NewsletterRequestError('unavailable')

  const payload: unknown = await response.json().catch(() => null)
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)
    || Object.keys(payload).length !== 1 || !('status' in payload) || payload.status !== expected) {
    throw new NewsletterRequestError('unavailable')
  }
}

export function subscribeToNewsletter(email: string, language: NewsletterLanguage): Promise<void> {
  if (!NEWSLETTER_ENABLED) return Promise.reject(new NewsletterRequestError('unavailable'))
  return request('subscribe', { email: email.trim(), consent: true, language, consent_version: NEWSLETTER_CONSENT_VERSION }, 202, 'accepted')
}

export async function applyNewsletterAction(action: NewsletterAction, token: string): Promise<void> {
  if (!TOKEN.test(token)) throw new NewsletterRequestError('invalid')
  await request(action, { token }, 200, action === 'confirm' ? 'subscribed' : 'unsubscribed')
}
