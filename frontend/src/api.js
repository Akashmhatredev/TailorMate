import axios from 'axios'
import { session } from './session'

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' })

api.interceptors.request.use((config) => {
  if (session.token) config.headers.Authorization = `Bearer ${session.token}`
  return config
})

export function errorMessage(error) {
  if (!error?.response) return 'Cannot reach the server. Check your connection and try again.'
  return error.response.data?.error || 'Something went wrong. Please try again.'
}

export default api
