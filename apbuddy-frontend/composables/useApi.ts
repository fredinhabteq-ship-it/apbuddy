import { useRuntimeConfig } from '#imports'
interface ApiOptions extends RequestInit {
  body?: any;
}

export function useApi() {
  return async <T = any>(endpoint: string, options: ApiOptions = {}) => {
    const config = useRuntimeConfig()
    const isLocal = typeof window !== 'undefined' && ['localhost','127.0.0.1'].includes(window.location.hostname);
    const baseURL = isLocal ? 'http://localhost:8080' : config.public.apiBase;
    const cookies = useCookie('auth_token')
    const authToken = cookies.value

    // Prepare body
    if (options.body && !(options.body instanceof FormData)) {
      options.body = JSON.stringify(options.body)
    }

    // Default headers
    const headers: HeadersInit = {
      'Accept': 'application/json',
      'Authorization': authToken ? `Bearer ${authToken}` : '',
      ...options.headers
    }

    // Only add Content-Type for non-FormData bodies
    if (!(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json'
    }

    try {
      const response = await fetch(`${baseURL}${endpoint}`, {
        ...options,
        headers,
        credentials: 'include'
      })

      if (!response.ok) {
        if (response.status === 401) {
          navigateTo('/auth/login')
          throw new Error('Unauthorized')
        }
        const error = await response.json().catch(() => ({
          message: response.statusText,
          status: response.status
        }))
        throw new Error(error.message || 'API request failed')
      }

      const text = await response.text()
      return text ? JSON.parse(text) as T : null

    } catch (error: any) {
      console.error('API Error:', error)
      throw error
    }
  }
}
