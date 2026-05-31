import { fetchApi } from './api'

export interface AppSettings {
  openai_api_key: string
  openai_api_base: string
  openai_model: string
  openai_temperature: number
  openai_max_tokens: number
}

export const settingsService = {
  async getSettings(): Promise<AppSettings> {
    return fetchApi('/settings')
  },

  async updateSettings(data: Partial<AppSettings>): Promise<AppSettings> {
    return fetchApi('/settings', {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  },

  async testConnection(): Promise<{ success: boolean; message: string }> {
    return fetchApi('/settings/test')
  },
}
