import axios from 'axios'
import client from './axios'
import { viewingReceipt, ViewingRequestError, type ViewingPayload, type ViewingReceipt } from '../lib/viewingRequest'
import { trackFormConversion } from '../lib/gtag'
export async function submitViewingRequest(id: string, payload: ViewingPayload): Promise<ViewingReceipt> {
  try {
    const response = await client.post('/leads/viewing-request', { ...payload, submission_id: id })
    const receipt = viewingReceipt(response.data)
    try { trackFormConversion(response.data) } catch { /* measurement cannot replace a saved receipt */ }
    return receipt
  } catch (error) {
    if (error instanceof ViewingRequestError) throw error
    if (axios.isAxiosError(error)) {
      const status = error.response?.status
      if (status === 401 || status === 403) throw new ViewingRequestError('access')
      if (status === 422 && error.response?.data?.safe_to_edit === true) throw new ViewingRequestError('invalid', true)
      if (status === 409) throw new ViewingRequestError('locked')
    }
    throw new ViewingRequestError('unknown')
  }
}

export async function viewingIdentity(): Promise<{ id: string } | null> {
  try {
    const response = await client.get('/auth/me', { headers: { 'Cache-Control': 'no-cache' } })
    const id = response.data?.id
    if (typeof id !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) throw new ViewingRequestError('access')
    return { id }
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) return null
    if (axios.isAxiosError(error) && error.response?.status === 403) throw new ViewingRequestError('access')
    throw error instanceof ViewingRequestError ? error : new ViewingRequestError('unavailable')
  }
}
