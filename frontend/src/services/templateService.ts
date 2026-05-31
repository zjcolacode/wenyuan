import { fetchApi } from './api'

export interface Template {
  id: number
  name: string
  scene_type: string
  content: string
  description?: string
  created_at: string
  updated_at?: string
}

export const templateService = {
  async getTemplates(sceneType?: string): Promise<Template[]> {
    const query = sceneType ? `?scene_type=${encodeURIComponent(sceneType)}` : ''
    return fetchApi(`/templates/${query}`)
  },

  async getTemplate(id: number): Promise<Template> {
    return fetchApi(`/templates/${id}`)
  },

  async createTemplate(data: Partial<Template>): Promise<Template> {
    return fetchApi('/templates/', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async updateTemplate(id: number, data: Partial<Template>): Promise<Template> {
    return fetchApi(`/templates/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  },

  async deleteTemplate(id: number): Promise<void> {
    await fetchApi(`/templates/${id}`, { method: 'DELETE' })
  },

  async initDefaultTemplates(): Promise<void> {
    await fetchApi('/templates/init', { method: 'POST' })
  },
}
