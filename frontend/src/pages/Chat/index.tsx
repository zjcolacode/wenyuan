import { useEffect, useState } from 'react'
import { Button, List, Modal, message as antdMessage, Empty, Tooltip } from 'antd'
import {
  PlusOutlined,
  DeleteOutlined,
  MessageOutlined,
} from '@ant-design/icons'
import ChatPanel from '../../components/ChatPanel'
import { useChatStore, type Conversation } from '../../stores/chatStore'
import { chatService } from '../../services/chatService'

function formatTime(t?: string) {
  if (!t) return ''
  const d = new Date(t)
  if (Number.isNaN(d.getTime())) return ''
  const now = new Date()
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  if (sameDay) {
    return `${d.getHours().toString().padStart(2, '0')}:${d
      .getMinutes()
      .toString()
      .padStart(2, '0')}`
  }
  return `${d.getMonth() + 1}/${d.getDate()}`
}

export default function Chat() {
  const conversations = useChatStore((s) => s.conversations)
  const currentConversationId = useChatStore((s) => s.currentConversationId)
  const setConversations = useChatStore((s) => s.setConversations)
  const setCurrentConversation = useChatStore((s) => s.setCurrentConversation)
  const clearMessages = useChatStore((s) => s.clearMessages)
  const setMessages = useChatStore((s) => s.setMessages)

  const [hoverId, setHoverId] = useState<number | null>(null)

  // 加载对话列表
  const loadConversations = async () => {
    try {
      const data = await chatService.getConversations()
      setConversations(Array.isArray(data) ? (data as Conversation[]) : [])
    } catch (err) {
      console.error('加载对话列表失败', err)
    }
  }

  useEffect(() => {
    loadConversations()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 加载某个对话的消息
  const loadConversationMessages = async (id: number) => {
    try {
      const data = await chatService.getConversation(id)
      const msgs = Array.isArray(data?.messages) ? data.messages : []
      setMessages(
        msgs.map((m: any, idx: number) => ({
          id: `${m.id ?? idx}`,
          role: m.role === 'user' ? 'user' : 'assistant',
          content: m.content ?? '',
          timestamp: m.created_at
            ? new Date(m.created_at).getTime()
            : Date.now(),
        })),
      )
    } catch {
      clearMessages()
    }
  }

  const handleSelectConversation = (id: number) => {
    if (id === currentConversationId) return
    setCurrentConversation(id)
    loadConversationMessages(id)
  }

  const handleNewConversation = async (
    sceneType?: string,
    _initialPrompt?: string,
  ) => {
    try {
      const conv = await chatService.createConversation(undefined, sceneType)
      const newId = conv?.id
      if (typeof newId !== 'number') {
        antdMessage.error('创建对话失败')
        return
      }
      clearMessages()
      setCurrentConversation(newId)
      await loadConversations()
    } catch (err) {
      console.error(err)
      antdMessage.error('创建对话失败')
    }
  }

  const handleDelete = (e: React.MouseEvent, id: number) => {
    e.stopPropagation()
    Modal.confirm({
      title: '删除对话',
      content: '确定要删除该对话吗？此操作不可恢复。',
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await chatService.deleteConversation(id)
          if (id === currentConversationId) {
            setCurrentConversation(null)
            clearMessages()
          }
          await loadConversations()
          antdMessage.success('已删除')
        } catch {
          antdMessage.error('删除失败')
        }
      },
    })
  }

  return (
    <div
      style={{
        display: 'flex',
        height: 'calc(100vh - 112px)',
        background: '#fff',
        borderRadius: 8,
        overflow: 'hidden',
        boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
      }}
    >
      {/* 侧边栏 */}
      <div
        style={{
          width: 260,
          flexShrink: 0,
          borderRight: '1px solid #f0f0f0',
          display: 'flex',
          flexDirection: 'column',
          background: '#fafafa',
        }}
      >
        <div style={{ padding: 16 }}>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            block
            onClick={() => handleNewConversation()}
          >
            新建对话
          </Button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '0 8px 16px' }}>
          {conversations.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                <span style={{ color: '#999', fontSize: 13 }}>
                  暂无对话，点击上方按钮开始
                </span>
              }
              style={{ marginTop: 48 }}
            />
          ) : (
            <List
              dataSource={conversations}
              split={false}
              renderItem={(item) => {
                const active = item.id === currentConversationId
                return (
                  <div
                    onClick={() => handleSelectConversation(item.id)}
                    onMouseEnter={() => setHoverId(item.id)}
                    onMouseLeave={() => setHoverId(null)}
                    style={{
                      padding: '10px 12px',
                      marginBottom: 4,
                      borderRadius: 8,
                      cursor: 'pointer',
                      background: active
                        ? '#e6f4ff'
                        : hoverId === item.id
                          ? '#f0f0f0'
                          : 'transparent',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      transition: 'background 0.2s',
                    }}
                  >
                    <MessageOutlined
                      style={{
                        color: active ? '#1677ff' : '#8c8c8c',
                        flexShrink: 0,
                      }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 13,
                          color: active ? '#1677ff' : '#262626',
                          fontWeight: active ? 500 : 400,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {item.title || '新对话'}
                      </div>
                      <div
                        style={{ fontSize: 11, color: '#999', marginTop: 2 }}
                      >
                        {formatTime(item.updated_at || item.created_at)}
                      </div>
                    </div>
                    {hoverId === item.id && (
                      <Tooltip title="删除">
                        <Button
                          type="text"
                          size="small"
                          icon={<DeleteOutlined />}
                          onClick={(e) => handleDelete(e, item.id)}
                        />
                      </Tooltip>
                    )}
                  </div>
                )
              }}
            />
          )}
        </div>
      </div>

      {/* 主对话区 */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <ChatPanel
          conversationId={currentConversationId}
          onNewConversation={handleNewConversation}
        />
      </div>
    </div>
  )
}
