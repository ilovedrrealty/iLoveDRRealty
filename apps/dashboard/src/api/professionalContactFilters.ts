export const professionalContactChannels = ['phone', 'email', 'whatsapp', 'website', 'no_contact'] as const
export type ProfessionalContactChannel = '' | typeof professionalContactChannels[number]
export type ProfessionalContactFilters = { contact_channel?: ProfessionalContactChannel }

/** Empty/omitted means any. Never broaden an unsupported supplied value. */
export function professionalContactParams(value: unknown): { contact_channel?: Exclude<ProfessionalContactChannel, ''> } {
  if (value === undefined || value === '') return {}
  const channel = professionalContactChannels.find(option => option === value)
  if (!channel) throw new Error('Unsupported professional contact filter')
  return { contact_channel: channel }
}

export function professionalContactQuery(values: string[]): { value: ProfessionalContactChannel; invalid: boolean } {
  if (values.length > 1) return { value: '', invalid: true }
  try { return { value: professionalContactParams(values[0]).contact_channel ?? '', invalid: false } }
  catch { return { value: '', invalid: true } }
}
