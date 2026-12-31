import client from './axios'
import type { UserInfo } from '../lib/auth'
import { retireProjectCreationBodies } from '../lib/projectCreationContinuity'

export async function getMe(signal?: AbortSignal): Promise<UserInfo> {
  const res = await client.get<UserInfo>('/auth/me', { signal })
  return res.data
}

export async function logout(): Promise<void> {
  retireProjectCreationBodies()
  await client.post('/auth/logout')
}

export async function updateProfile(data: { display_name: string; phone?: string; calendly_url?: string; paypal_email?: string }): Promise<void> {
  await client.put('/auth/me', data)
}

export async function changePassword(current_password: string, new_password: string): Promise<void> {
  await client.put('/auth/password', { current_password, new_password })
}

export async function setPassword(new_password: string): Promise<void> {
  await client.post('/auth/set-password', { new_password })
}

export async function linkGoogle(access_token: string): Promise<void> {
  await client.post('/auth/link-google', { access_token })
}

export async function unlinkGoogle(): Promise<void> {
  await client.delete('/auth/unlink-google')
}

export async function getMyAgent(): Promise<{ realtor_id: string | null; realtor_name: string | null; realtor_email: string | null; realtor_phone: string | null; realtor_calendly_url: string | null }> {
  const res = await client.get<{ realtor_id: string | null; realtor_name: string | null; realtor_email: string | null; realtor_phone: string | null; realtor_calendly_url: string | null }>('/auth/me/agent')
  return res.data
}

export async function deactivateAccount(): Promise<void> {
  await client.put('/auth/me/deactivate')
}

export async function requestAccountDeletion(): Promise<void> {
  await client.post('/auth/me/delete-request')
}

export async function uploadAvatar(file: File): Promise<{ avatar_url: string }> {
  const form = new FormData()
  form.append('file', file)
  const res = await client.post<{ avatar_url: string }>('/auth/avatar', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return res.data
}
