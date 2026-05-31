import { fetchApi } from './api'

export const chatService = {
  // 获取对话列表
  async getConversations(): Promise<any[]> {
    return fetchApi('/chat/conversations')
  },

  // 创建新对话
  async createConversation(title?: string, sceneType?: string): Promise<any> {
    return fetchApi('/chat/conversations', {
      method: 'POST',
      body: JSON.stringify({ title, scene_type: sceneType }),
    })
  },

  // 获取对话详情
  async getConversation(id: number): Promise<any> {
    return fetchApi(`/chat/conversations/${id}`)
  },

  // 删除对话
  async deleteConversation(id: number): Promise<void> {
    await fetchApi(`/chat/conversations/${id}`, { method: 'DELETE' })
  },

  // 创建WebSocket连接
  createWebSocket(conversationId: number): WebSocket {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const host = window.location.host
    return new WebSocket(`${protocol}//${host}/ws/chat/ws/${conversationId}`)
  },
}
