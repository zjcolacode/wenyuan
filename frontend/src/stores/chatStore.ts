import { create } from 'zustand'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: number
  isStreaming?: boolean
}

export interface Conversation {
  id: number
  title: string
  scene_type?: string
  created_at: string
  updated_at: string
}

interface ChatState {
  // 对话列表
  conversations: Conversation[]
  currentConversationId: number | null

  // 消息
  messages: ChatMessage[]
  isLoading: boolean

  // Actions
  setConversations: (conversations: Conversation[]) => void
  setCurrentConversation: (id: number | null) => void
  addMessage: (message: ChatMessage) => void
  updateLastMessage: (content: string) => void
  appendToLastMessage: (chunk: string) => void
  finalizeLastMessage: () => void
  setMessages: (messages: ChatMessage[]) => void
  setLoading: (loading: boolean) => void
  clearMessages: () => void
}

export const useChatStore = create<ChatState>((set) => ({
  conversations: [],
  currentConversationId: null,
  messages: [],
  isLoading: false,

  setConversations: (conversations) => set({ conversations }),
  setCurrentConversation: (id) => set({ currentConversationId: id }),
  addMessage: (message) =>
    set((state) => ({ messages: [...state.messages, message] })),
  updateLastMessage: (content) =>
    set((state) => {
      const messages = [...state.messages]
      if (messages.length > 0) {
        messages[messages.length - 1] = {
          ...messages[messages.length - 1],
          content,
          isStreaming: false,
        }
      }
      return { messages }
    }),
  appendToLastMessage: (chunk) =>
    set((state) => {
      const messages = [...state.messages]
      if (messages.length > 0) {
        const last = messages[messages.length - 1]
        messages[messages.length - 1] = {
          ...last,
          content: last.content + chunk,
          isStreaming: true,
        }
      }
      return { messages }
    }),
  finalizeLastMessage: () =>
    set((state) => {
      const messages = [...state.messages]
      if (messages.length > 0) {
        messages[messages.length - 1] = {
          ...messages[messages.length - 1],
          isStreaming: false,
        }
      }
      return { messages }
    }),
  setMessages: (messages) => set({ messages }),
  setLoading: (loading) => set({ isLoading: loading }),
  clearMessages: () => set({ messages: [] }),
}))
