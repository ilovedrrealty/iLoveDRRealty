export type AccountType = 'buyer' | 'seller' | 'renter' | 'owner' | 'investor' | 'realtor' | 'professional' | 'property_manager'
export type AccountAccessStatus = 'available' | 'approved' | 'review_required' | 'pending_review' | 'review_rejected' | 'profile_setup' | 'profile_draft' | 'profile_pending_review' | 'profile_rejected' | 'profile_approved' | 'profile_suspended'
export type AccountNextAction = 'browse_properties' | 'submit_seller_interest' | 'submit_rental_interest' | 'open_investment_tools' | 'open_owner_workspace' | 'open_realtor_workspace' | 'submit_access_request' | 'view_access_request' | 'contact_team' | 'create_professional_profile' | 'edit_professional_profile' | 'wait_for_profile_review'
export interface AccountTypeGuidance {
  account_type: AccountType
  access_status: AccountAccessStatus
  next_action: AccountNextAction
  requested_role: 'owner' | 'realtor' | null
  published: boolean
}
export interface AccountOnboardingInfo {
  authorization_role: string
  selected_types: AccountType[]
  permissions_from_selection: false
  types: AccountTypeGuidance[]
}
export interface ProfileUpdate {
  display_name: string
  phone?: string | null
  calendly_url?: string | null
  paypal_email?: string | null
}
export interface UserInfo {
  id: string
  user_code: number | null
  email: string
  role: string
  display_name: string
  phone?: string | null
  avatar_url?: string
  has_password?: boolean
  has_google?: boolean
  calendly_url?: string | null
  paypal_email?: string | null
  signup_interests?: AccountType[]
  account_onboarding?: AccountOnboardingInfo | null
}
