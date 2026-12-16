const viteEnv = import.meta.env.VITE_ENV ?? 'development'

const API_BASE =
(
  viteEnv === 'development'
    ? (import.meta.env.VITE_API_DEV_BASE_URL ?? '')
    : (import.meta.env.VITE_API_PROD_BASE_URL ?? '')
).replace(/\/$/, '')

// Shared promise prevents simultaneous refresh requests.
let refreshPromise: Promise<boolean> | null = null

async function refreshAccessToken(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const response = await fetch(
          `${API_BASE}/api/v1/auth/refresh`,
          {
            method: 'POST',
            credentials: 'include',
          },
        )

        return response.ok
      } catch {
        return false
      } finally {
        refreshPromise = null
      }
    })()
  }

  return refreshPromise
}

function isAuthEndpoint(path: string): boolean {
  return [
    '/auth/login',
    '/auth/signup',
    '/auth/refresh',
    '/auth/logout',
  ].some((endpoint) => path.includes(endpoint))
}

function getErrorMessage(body: any): string {
  if (Array.isArray(body?.detail)) {
    return body.detail
      .map((d: any) => {
        const field = Array.isArray(d.loc) ? d.loc[d.loc.length - 1] : ''
        return field ? `${field}: ${d.msg}` : d.msg
      })
      .join('; ')
  }
  return (
    body?.detail ??
    body?.error?.message ??
    body?.message ??
    'Something went wrong. Please try again.'
  )
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  retry = true,
): Promise<T> {
  const headers = new Headers(init.headers)

  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  })

  // Access token may have expired.
  if (
    response.status === 401 &&
    retry &&
    !isAuthEndpoint(path)
  ) {
    const refreshed = await refreshAccessToken()

    if (refreshed) {
      // Retry the original request only once.
      return apiRequest<T>(path, init, false)
    }

    // Tell AuthContext that the session has expired.
    window.dispatchEvent(new Event('auth:session-expired'))
  }

  if (response.status === 204) {
    return undefined as T
  }

  const body = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(getErrorMessage(body))
  }

  return body as T
}


// Fetch a file (with the session cookie) and save it in the browser.
export async function downloadFile(path: string, fallbackName: string): Promise<void> {
  let response = await fetch(`${API_BASE}${path}`, { credentials: 'include' })
  if (response.status === 401 && (await refreshAccessToken())) {
    response = await fetch(`${API_BASE}${path}`, { credentials: 'include' })
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(getErrorMessage(body))
  }
  const name =
    /filename="([^"]+)"/.exec(response.headers.get('Content-Disposition') ?? '')?.[1] ?? fallbackName
  const url = URL.createObjectURL(await response.blob())
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}
