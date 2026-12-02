export const TOKEN_KEY = 'perfume_tracker_jwt'

export async function api(path, options = {}) {
  const token = sessionStorage.getItem(TOKEN_KEY)
  const headers = { ...options.headers }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let response
  try {
    response = await fetch(`/api${path}`, { ...options, headers })
  } catch {
    throw new Error('Cannot connect to the server. Check Docker Compose.')
  }
  let result = null
  try { result = await response.json() } catch { /* no JSON response */ }
  if (!response.ok) {
    if ((response.status === 401 || response.status === 422) &&
        path !== '/auth/login' && path !== '/auth/signup') {
      sessionStorage.removeItem(TOKEN_KEY)
      window.dispatchEvent(new Event('auth-expired'))
    }
    throw new Error(result?.error || result?.message || `Request failed (${response.status})`)
  }
  return result
}
