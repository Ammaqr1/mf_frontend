type ApiSuccess<T> = {
  success: true
  data: T
}

type ApiFailure = {
  success: false
  error: {
    code: string
    message: string
  }
}


const viteEnv = import.meta.env.VITE_ENV ?? 'development'
const API_BASE =
  viteEnv === 'development'
    ? (import.meta.env.VITE_API_DEV_BASE_URL ?? '')
    : (import.meta.env.VITE_API_PROD_BASE_URL ?? '')


export const ACCESS_TOKEN_KEY = 'fxfolio_access_token'
export const REFRESH_TOKEN_KEY = 'fxfolio_refresh_token'


export function getAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_KEY)
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  auth = false,
): Promise<T> {
  const headers = new Headers(init.headers)
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json')
  }
  if (auth) {
    const token = getAccessToken()
    if (!token) {
      throw new Error('You must be signed in')
    }
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  })

  const body = (await response.json()) as ApiSuccess<T> | ApiFailure

  if (!response.ok || !body.success) {
    const message =
      !body.success && body.error?.message
        ? body.error.message
        : 'Something went wrong. Please try again.'
    throw new Error(message)
  }

  return body.data
}
