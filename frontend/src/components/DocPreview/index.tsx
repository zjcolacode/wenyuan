import { useMemo } from 'react'
import { Drawer, Button, Space, Typography, message } from 'antd'
import {
  FileWordOutlined,
  FileMarkdownOutlined,
  CopyOutlined,
  CloseOutlined,
} from '@ant-design/icons'
import ReactMarkdown from 'react-markdown'
import type { Document } from '../../services/documentService'

const { Title, Text } = Typography

export interface DocPreviewProps {
  visible: boolean
  document: Document | null
  onClose: () => void
  onExport?: (format: 'markdown' | 'docx') => void
}

function formatDateTime(t?: string) {
  if (!t) return ''
  const d = new Date(t)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`
}

export default function DocPreview({
  visible,
  document,
  onClose,
  onExport,
}: DocPreviewProps) {
  const [messageApi, contextHolder] = message.useMessage()

  const content = useMemo(() => document?.content || '', [document])

  const handleCopy = async () => {
    if (!content) {
      messageApi.warning('文档内容为空')
      return
    }
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(content)
      } else {
        const textarea = window.document.createElement('textarea')
        textarea.value = content
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        window.document.body.appendChild(textarea)
        textarea.select()
        window.document.execCommand('copy')
        window.document.body.removeChild(textarea)
      }
      messageApi.success('已复制到剪贴板')
    } catch {
      messageApi.error('复制失败')
    }
  }

  return (
    <Drawer
      open={visible}
      onClose={onClose}
      width={760}
      title={
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <Title level={5} style={{ margin: 0 }}>
            {document?.title || '文档预览'}
          </Title>
          {document?.created_at && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              创建时间：{formatDateTime(document.created_at)}
            </Text>
          )}
        </div>
      }
      closeIcon={<CloseOutlined />}
      extra={
        <Space>
          <Button
            icon={<CopyOutlined />}
            onClick={handleCopy}
            disabled={!document}
          >
            复制
          </Button>
          <Button
            icon={<FileMarkdownOutlined />}
            onClick={() => onExport?.('markdown')}
            disabled={!document}
          >
            Markdown
          </Button>
          <Button
            type="primary"
            icon={<FileWordOutlined />}
            onClick={() => onExport?.('docx')}
            disabled={!document}
          >
            导出 Word
          </Button>
        </Space>
      }
      styles={{ body: { padding: 0 } }}
    >
      {contextHolder}
      <div
        style={{
          padding: 24,
          background: '#fafafa',
          minHeight: '100%',
        }}
      >
        <div
          style={{
            background: '#fff',
            padding: '32px 40px',
            borderRadius: 8,
            boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
            lineHeight: 1.8,
            color: '#262626',
          }}
        >
          {content ? (
            <ReactMarkdown>{content}</ReactMarkdown>
          ) : (
            <Text type="secondary">文档内容为空</Text>
          )}
        </div>
      </div>
    </Drawer>
  )
}
