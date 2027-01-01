import type { AccountType, AccountTypeGuidance, UserInfo } from './auth'

export const ACCOUNT_TYPES: readonly AccountType[] = ['buyer', 'seller', 'renter', 'owner', 'investor', 'realtor', 'professional', 'property_manager']
const selfService = { buyer: 'browse_properties', seller: 'submit_seller_interest', renter: 'submit_rental_interest', investor: 'open_investment_tools' } as const
const profileActions = { profile_setup: 'create_professional_profile', profile_draft: 'edit_professional_profile', profile_pending_review: 'wait_for_profile_review', profile_rejected: 'edit_professional_profile', profile_approved: 'edit_professional_profile', profile_suspended: 'contact_team' } as const
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const own = (value: object, key: string) => Object.prototype.hasOwnProperty.call(value, key)

function compatible(row: AccountTypeGuidance, role: string): boolean {
  if (own(selfService, row.account_type)) return row.access_status === 'available' && row.next_action === selfService[row.account_type as keyof typeof selfService] && row.requested_role === null && !row.published
  if (row.account_type === 'owner' || row.account_type === 'realtor') {
    if (row.requested_role !== row.account_type || row.published) return false
    if (row.access_status === 'approved') return (role === row.account_type || role === 'admin') && row.next_action === `open_${row.account_type}_workspace`
    if (!['review_required', 'pending_review', 'review_rejected'].includes(row.access_status)) return false
    if (row.next_action === 'submit_access_request') return role === 'buyer' && row.access_status === 'review_required'
    return row.next_action === 'view_access_request' || row.next_action === 'contact_team'
  }
  if (row.published && (row.access_status === 'profile_setup' || row.access_status === 'profile_suspended')) return false
  return row.requested_role === null && own(profileActions, row.access_status)
    && row.next_action === profileActions[row.access_status as keyof typeof profileActions]
}
/** This projection gives navigation advice only. The trusted role still controls every workspace. */
export function accountGuidance(user: UserInfo): { state: 'ready' | 'legacy' | 'unavailable'; cards: AccountTypeGuidance[] } {
  const value: unknown = user.account_onboarding
  if (value === undefined || value === null) return { state: 'legacy', cards: [] }
  if (!record(value) || value.authorization_role !== user.role || value.permissions_from_selection !== false
    || !Array.isArray(value.selected_types) || !Array.isArray(value.types) || value.selected_types.length > 8
    || value.types.length !== value.selected_types.length || new Set(value.selected_types).size !== value.selected_types.length
    || value.selected_types.some(type => !ACCOUNT_TYPES.includes(type))) return { state: 'unavailable', cards: [] }
  const cards: AccountTypeGuidance[] = []
  for (let index = 0; index < value.selected_types.length; index++) {
    const candidate: unknown = value.types[index]
    if (!record(candidate) || candidate.account_type !== value.selected_types[index] || typeof candidate.access_status !== 'string'
      || typeof candidate.next_action !== 'string' || typeof candidate.published !== 'boolean'
      || ![null, 'owner', 'realtor'].includes(candidate.requested_role as null | string)) return { state: 'unavailable', cards: [] }
    const row = candidate as unknown as AccountTypeGuidance
    if (!compatible(row, user.role)) return { state: 'unavailable', cards: [] }
    cards.push(row)
  }
  return { state: 'ready', cards }
}
/** Full authoritative reads clear absent additive hints, without inventing any profile-field values. */
export function authoritativeAccountSnapshot(user: UserInfo): UserInfo {
  return { ...user, account_onboarding: user.account_onboarding ?? null, signup_interests: user.signup_interests ?? undefined }
}
export function onboardingDestination(row: AccountTypeGuidance, user: UserInfo, landing: string): string | null {
  if (!ACCOUNT_TYPES.includes(row.account_type) || !compatible(row, user.role)) return null
  const publicPath = (path: string) => landing.replace(/\/$/, '') + path
  switch (row.next_action) {
    case 'browse_properties': return publicPath('/search')
    case 'submit_seller_interest': return publicPath('/contact?type=sell')
    case 'submit_rental_interest': return publicPath('/contact?type=rent')
    case 'open_investment_tools': return '/calculator'
    case 'open_owner_workspace': return user.role === 'admin' ? '/?workspace=owner' : '/'
    case 'open_realtor_workspace': return user.role === 'admin' ? '/?workspace=realtor' : '/'
    case 'submit_access_request': return '/upgrade?requested_role=' + row.requested_role
    case 'view_access_request': return '/upgrade'
    case 'create_professional_profile':
    case 'edit_professional_profile':
    case 'wait_for_profile_review': return '/professional-profile'
    case 'contact_team': return publicPath('/contact')
    default: return null
  }
}
