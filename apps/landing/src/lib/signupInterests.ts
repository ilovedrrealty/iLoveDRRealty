/** Onboarding preferences never grant an authorization role. */
export const signupInterests = ['buyer', 'seller', 'renter', 'owner', 'investor', 'realtor', 'professional', 'property_manager'] as const
export type SignupInterest = typeof signupInterests[number]
export function selectedSignupInterests(value: readonly string[]): SignupInterest[] {
  if (value.length < 1 || value.length > signupInterests.length || new Set(value).size !== value.length
    || value.some(item => !signupInterests.includes(item as SignupInterest))) throw new Error('Choose supported account interests')
  return signupInterests.filter(item => value.includes(item))
}
