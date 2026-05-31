import { fetchApi } from './api'

export interface KnowledgeFile {
  id: number
  filename: string
  file_size: number
  chunk_count: number
  status: 'processing' | 'ready' | 'error'
  created_at: string
}

export const knowledgeService = {
  async getFiles(): Promise<KnowledgeFile[]> {
    return fetchApi('/knowledge/files')
  },

  async uploadFile(file: File): Promise<KnowledgeFile> {
    const formData = new FormData()
    formData.append('file', file)
    const response = await fetch('/api/knowledge/upload', {
      method: 'POST',
      body: formData,
    })
    if (!response.ok) throw new Error('Upload failed')
    return response.json()
  },

  async deleteFile(id: number): Promise<void> {
    await fetchApi(`/knowledge/files/${id}`, { method: 'DELETE' })
  },
}
