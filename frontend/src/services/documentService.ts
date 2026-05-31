import { fetchApi } from './api'

export interface Document {
  id: number
  title: string
  content: string
  doc_type: string
  file_path?: string
  conversation_id?: number
  created_at: string
}

export const documentService = {
  async getDocuments(): Promise<Document[]> {
    return fetchApi('/documents/')
  },

  async getDocument(id: number): Promise<Document> {
    return fetchApi(`/documents/${id}`)
  },

  async saveDocument(data: {
    title: string
    content: string
    doc_type: string
    conversation_id?: number
  }): Promise<Document> {
    return fetchApi('/documents/', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async deleteDocument(id: number): Promise<void> {
    await fetchApi(`/documents/${id}`, { method: 'DELETE' })
  },

  async exportDocument(id: number, format: 'markdown' | 'docx'): Promise<Blob> {
    const response = await fetch(`/api/documents/${id}/export?format=${format}`)
    if (!response.ok) throw new Error('Export failed')
    return response.blob()
  },
}
