import { useEffect, useRef, useState } from 'react'
import { Avatar, Button, Input, Spin } from 'antd'
import {
  UserOutlined,
  RobotOutlined,
  SendOutlined,
  FileTextOutlined,
  AuditOutlined,
  TeamOutlined,
  MailOutlined,
  BarChartOutlined,
  BookOutlined,
} from '@ant-design/icons'
import ReactMarkdown from 'react-markdown'
import { useChatStore, type ChatMessage } from '../../stores/chatStore'
import { chatService } from '../../services/chatService'

const { TextArea } = Input

interface ChatPanelProps {
  conversationId: number | null
  onNewConversation?: (sceneType?: string, prompt?: string) => void
}

const sceneCards = [
  {
    key: 'document',
    title: '公文写作',
    desc: '通知、报告、函件、请示',
    icon: <FileTextOutlined />,
    prompt: '我需要起草一份',
  },
  {
    key: 'contract',
    title: '合同起草',
    desc: '劳动合同、服务合同等',
    icon: <AuditOutlined />,
    prompt: '请帮我起草一份合同：',
  },
  {
    key: 'meeting',
    title: '会议纪要',
    desc: '整理会议内容',
    icon: <TeamOutlined />,
    prompt: '请根据以下会议内容整理纪要：',
  },
  {
    key: 'email',
    title: '邮件撰写',
    desc: '商务邮件',
    icon: <MailOutlined />,
    prompt: '请帮我撰写一封商务邮件：',
  },
  {
    key: 'report',
    title: '工作报告',
    desc: '周报月报总结',
    icon: <BarChartOutlined />,
    prompt: '请帮我撰写一份工作报告：',
  },
  {
    key: 'qa',
    title: '知识问答',
    desc: '公司知识查询',
    icon: <BookOutlined />,
    prompt: '我想了解：',
  },
]

function genId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export default function ChatPanel({
  conversationId,
  onNewConversation,
}: ChatPanelProps) {
  const messages = useChatStore((s) => s.messages)
  const isLoading = useChatStore((s) => s.isLoading)
  const addMessage = useChatStore((s) => s.addMessage)
  const appendToLastMessage = useChatStore((s) => s.appendToLastMessage)
  const finalizeLastMessage = useChatStore((s) => s.finalizeLastMessage)
  const setLoading = useChatStore((s) => s.setLoading)

  const [input, setInput] = useState('')
  const wsRef = useRef<WebSocket | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  // WebSocket 连接管理
  useEffect(() => {
    if (conversationId == null) {
      if (wsRef.current) {
        wsRef.current.close()
        wsRef.current = null
      }
      return
    }

    const ws = chatService.createWebSocket(conversationId)
    wsRef.current = ws

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        if (data.type === 'token' && typeof data.content === 'string') {
          appendToLastMessage(data.content)
        } else if (data.type === 'done') {
          finalizeLastMessage()
          setLoading(false)
        } else if (data.type === 'error') {
          appendToLastMessage(`\n\n[出错] ${data.message ?? '未知错误'}`)
          finalizeLastMessage()
          setLoading(false)
        } else if (typeof data.content === 'string') {
          appendToLastMessage(data.content)
        }
      } catch {
        // 兼容纯文本流
        appendToLastMessage(event.data)
      }
    }

    ws.onerror = () => {
      setLoading(false)
    }

    ws.onclose = () => {
      setLoading(false)
    }

    return () => {
      ws.close()
      wsRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId])

  // 自动滚动到底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = () => {
    const content = input.trim()
    if (!content || isLoading) return

    if (conversationId == null) {
      // 没有对话，先创建
      onNewConversation?.(undefined, content)
      return
    }

    // 添加用户消息
    addMessage({
      id: genId(),
      role: 'user',
      content,
      timestamp: Date.now(),
    })

    // 占位 AI 消息
    addMessage({
      id: genId(),
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
      isStreaming: true,
    })

    setLoading(true)
    setInput('')

    // 通过 WebSocket 发送
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'message', content }))
    } else if (ws && ws.readyState === WebSocket.CONNECTING) {
      ws.addEventListener(
        'open',
        () => ws.send(JSON.stringify({ type: 'message', content })),
        { once: true },
      )
    } else {
      // 连接异常
      appendToLastMessage('[连接未建立，请稍后重试]')
      finalizeLastMessage()
      setLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleSceneClick = (sceneKey: string, prompt: string) => {
    setInput(prompt)
    onNewConversation?.(sceneKey, undefined)
  }

  const showEmpty = messages.length === 0

  return (
    <div className="flex flex-col h-full bg-white">
      {/* 消息列表区 */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto"
        style={{ padding: '24px 32px' }}
      >
        {showEmpty ? (
          <EmptyState onSceneClick={handleSceneClick} />
        ) : (
          <div className="flex flex-col gap-4 max-w-4xl mx-auto">
            {messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} />
            ))}
            {isLoading &&
              messages[messages.length - 1]?.role === 'assistant' &&
              !messages[messages.length - 1]?.content && (
                <div className="flex items-center gap-3 pl-12">
                  <Spin size="small" />
                  <span className="text-gray-400 text-sm">
                    文渊正在思考...
                  </span>
                </div>
              )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* 输入区 */}
      <div
        style={{
          borderTop: '1px solid #f0f0f0',
          padding: '16px 32px',
          background: '#fff',
          boxShadow: '0 -2px 8px rgba(0,0,0,0.04)',
        }}
      >
        <div className="max-w-4xl mx-auto">
          <div className="flex items-end gap-2">
            <TextArea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="输入您的需求，Enter 发送，Shift+Enter 换行"
              autoSize={{ minRows: 1, maxRows: 6 }}
              disabled={isLoading}
              style={{ resize: 'none', borderRadius: 8 }}
            />
            <Button
              type="primary"
              icon={<SendOutlined />}
              onClick={handleSend}
              loading={isLoading}
              disabled={!input.trim()}
              style={{ height: 40 }}
            >
              发送
            </Button>
          </div>
          <div className="text-xs text-gray-400 mt-2 text-center">
            文渊数字员工 · 由 AI 驱动，输出内容请人工核验
          </div>
        </div>
      </div>
    </div>
  )
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user'
  return (
    <div
      className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
    >
      <Avatar
        icon={isUser ? <UserOutlined /> : <RobotOutlined />}
        style={{
          backgroundColor: isUser ? '#1677ff' : '#52c41a',
          flexShrink: 0,
        }}
      />
      <div
        className="rounded-lg px-4 py-3"
        style={{
          maxWidth: '70%',
          background: isUser ? '#1677ff' : '#f5f5f5',
          color: isUser ? '#fff' : '#262626',
          wordBreak: 'break-word',
        }}
      >
        {isUser ? (
          <div style={{ whiteSpace: 'pre-wrap' }}>{message.content}</div>
        ) : (
          <div className="markdown-body">
            <ReactMarkdown>{message.content || ''}</ReactMarkdown>
            {message.isStreaming && (
              <span
                style={{
                  display: 'inline-block',
                  width: 8,
                  height: 16,
                  background: '#1677ff',
                  marginLeft: 2,
                  verticalAlign: 'text-bottom',
                  animation: 'wenyuan-blink 1s step-end infinite',
                }}
              />
            )}
          </div>
        )}
      </div>
      <style>{`
        @keyframes wenyuan-blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
        .markdown-body p { margin: 0 0 8px 0; }
        .markdown-body p:last-child { margin-bottom: 0; }
        .markdown-body pre {
          background: #1f2937;
          color: #e5e7eb;
          padding: 12px;
          border-radius: 6px;
          overflow-x: auto;
        }
        .markdown-body code {
          background: rgba(0,0,0,0.06);
          padding: 2px 4px;
          border-radius: 3px;
          font-size: 0.9em;
        }
        .markdown-body pre code {
          background: transparent;
          padding: 0;
        }
        .markdown-body ul, .markdown-body ol {
          padding-left: 20px;
          margin: 8px 0;
        }
        .markdown-body h1, .markdown-body h2, .markdown-body h3 {
          margin: 12px 0 8px 0;
          font-weight: 600;
        }
      `}</style>
    </div>
  )
}

function EmptyState({
  onSceneClick,
}: {
  onSceneClick: (sceneKey: string, prompt: string) => void
}) {
  return (
    <div className="max-w-4xl mx-auto flex flex-col items-center justify-center h-full">
      <div className="text-center mb-8 mt-12">
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: 16,
            background: 'linear-gradient(135deg, #1677ff 0%, #69b1ff 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 16px',
            boxShadow: '0 6px 16px rgba(22,119,255,0.25)',
          }}
        >
          <RobotOutlined style={{ fontSize: 32, color: '#fff' }} />
        </div>
        <h2 className="text-2xl font-semibold text-gray-800">
          您好，我是文渊
        </h2>
        <p className="text-gray-500 mt-2">
          您的企业文员数字员工，可协助公文写作、合同起草、会议纪要等工作
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 w-full">
        {sceneCards.map((card) => (
          <div
            key={card.key}
            onClick={() => onSceneClick(card.key, card.prompt)}
            className="cursor-pointer transition-all"
            style={{
              padding: 16,
              border: '1px solid #f0f0f0',
              borderRadius: 12,
              background: '#fafafa',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = '#1677ff'
              e.currentTarget.style.background = '#fff'
              e.currentTarget.style.boxShadow =
                '0 4px 12px rgba(22,119,255,0.12)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = '#f0f0f0'
              e.currentTarget.style.background = '#fafafa'
              e.currentTarget.style.boxShadow = 'none'
            }}
          >
            <div
              style={{
                fontSize: 22,
                color: '#1677ff',
                marginBottom: 8,
              }}
            >
              {card.icon}
            </div>
            <div className="font-medium text-gray-800">{card.title}</div>
            <div className="text-xs text-gray-500 mt-1">{card.desc}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

