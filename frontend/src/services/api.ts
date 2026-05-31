const BASE_URL = '/api'

export async function fetchApi(path: string, options?: RequestInit) {
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  })
  if (!response.ok) throw new Error(`API Error: ${response.status}`)
  return response.json()
}
