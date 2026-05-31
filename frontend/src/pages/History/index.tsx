import { useEffect, useMemo, useState } from 'react'
import {
  Button,
  Table,
  Tag,
  Input,
  Select,
  Space,
  Modal,
  Dropdown,
  Tooltip,
  Empty,
  Typography,
  message as antdMessage,
} from 'antd'
import type { TableProps, MenuProps } from 'antd'
import {
  EyeOutlined,
  DeleteOutlined,
  DownloadOutlined,
  SearchOutlined,
  ReloadOutlined,
} from '@ant-design/icons'
import DocPreview from '../../components/DocPreview'
import {
  documentService,
  type Document,
} from '../../services/documentService'
import {
  SCENE_COLORS,
  SCENE_LABELS,
} from '../../components/TemplateList'

const { Title, Paragraph } = Typography

const TYPE_OPTIONS = [
  { value: 'all', label: '全部类型' },
  { value: 'document', label: '公文' },
  { value: 'contract', label: '合同' },
  { value: 'meeting', label: '会议' },
  { value: 'email', label: '邮件' },
  { value: 'report', label: '报告' },
]

function formatDateTime(t?: string) {
  if (!t) return ''
  const d = new Date(t)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = window.document.createElement('a')
  a.href = url
  a.download = filename
  window.document.body.appendChild(a)
  a.click()
  window.document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export default function History() {
  const [documents, setDocuments] = useState<Document[]>([])
  const [loading, setLoading] = useState(false)
  const [searchText, setSearchText] = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [previewDoc, setPreviewDoc] = useState<Document | null>(null)
  const [previewVisible, setPreviewVisible] = useState(false)

  const loadDocuments = async () => {
    setLoading(true)
    try {
      const data = await documentService.getDocuments()
      setDocuments(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('加载文档失败', err)
      antdMessage.error('加载文档失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDocuments()
  }, [])

  const filtered = useMemo(() => {
    return documents.filter((d) => {
      if (typeFilter !== 'all' && d.doc_type !== typeFilter) return false
      if (
        searchText &&
        !d.title.toLowerCase().includes(searchText.toLowerCase())
      )
        return false
      return true
    })
  }, [documents, typeFilter, searchText])

  const handlePreview = async (doc: Document) => {
    // 如果列表项缺少完整内容，则拉取详情
    try {
      if (!doc.content) {
        const full = await documentService.getDocument(doc.id)
        setPreviewDoc(full)
      } else {
        setPreviewDoc(doc)
      }
      setPreviewVisible(true)
    } catch {
      antdMessage.error('加载文档详情失败')
    }
  }

  const handleExport = async (
    doc: Document,
    format: 'markdown' | 'docx',
  ) => {
    try {
      const blob = await documentService.exportDocument(doc.id, format)
      const ext = format === 'markdown' ? 'md' : 'docx'
      downloadBlob(blob, `${doc.title}.${ext}`)
      antdMessage.success('导出成功')
    } catch {
      antdMessage.error('导出失败')
    }
  }

  const handleDelete = (doc: Document) => {
    Modal.confirm({
      title: '删除文档',
      content: `确定要删除「${doc.title}」吗？此操作不可恢复。`,
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await documentService.deleteDocument(doc.id)
          antdMessage.success('已删除')
          if (previewDoc?.id === doc.id) {
            setPreviewVisible(false)
            setPreviewDoc(null)
          }
          await loadDocuments()
        } catch {
          antdMessage.error('删除失败')
        }
      },
    })
  }

  const columns: TableProps<Document>['columns'] = [
    {
      title: '标题',
      dataIndex: 'title',
      key: 'title',
      ellipsis: true,
      render: (text: string, record) => (
        <a onClick={() => handlePreview(record)}>{text || '(无标题)'}</a>
      ),
    },
    {
      title: '类型',
      dataIndex: 'doc_type',
      key: 'doc_type',
      width: 120,
      render: (type: string) => {
        const color = SCENE_COLORS[type] || 'default'
        const label = SCENE_LABELS[type] || type || '-'
        return <Tag color={color}>{label}</Tag>
      },
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 180,
      render: (t: string) => formatDateTime(t),
    },
    {
      title: '操作',
      key: 'actions',
      width: 220,
      render: (_, record) => {
        const exportMenu: MenuProps['items'] = [
          {
            key: 'markdown',
            label: '导出 Markdown',
            onClick: () => handleExport(record, 'markdown'),
          },
          {
            key: 'docx',
            label: '导出 Word',
            onClick: () => handleExport(record, 'docx'),
          },
        ]
        return (
          <Space size="small">
            <Tooltip title="预览">
              <Button
                type="text"
                icon={<EyeOutlined />}
                onClick={() => handlePreview(record)}
              >
                预览
              </Button>
            </Tooltip>
            <Dropdown menu={{ items: exportMenu }} trigger={['click']}>
              <Button type="text" icon={<DownloadOutlined />}>
                导出
              </Button>
            </Dropdown>
            <Tooltip title="删除">
              <Button
                type="text"
                danger
                icon={<DeleteOutlined />}
                onClick={() => handleDelete(record)}
              />
            </Tooltip>
          </Space>
        )
      },
    },
  ]

  return (
    <div
      style={{
        background: '#fff',
        padding: 24,
        borderRadius: 8,
        minHeight: 'calc(100vh - 112px)',
        boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginBottom: 16,
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <Title level={3} style={{ margin: 0 }}>
            历史记录
          </Title>
          <Paragraph type="secondary" style={{ margin: '4px 0 0' }}>
            查看、导出、管理历史生成的所有文档
          </Paragraph>
        </div>
        <Space wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="按标题搜索"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{ width: 220 }}
          />
          <Select
            value={typeFilter}
            onChange={setTypeFilter}
            options={TYPE_OPTIONS}
            style={{ width: 140 }}
          />
          <Button icon={<ReloadOutlined />} onClick={loadDocuments}>
            刷新
          </Button>
        </Space>
      </div>

      <Table<Document>
        rowKey="id"
        columns={columns}
        dataSource={filtered}
        loading={loading}
        rowClassName={(_, index) =>
          index % 2 === 1 ? 'history-row-striped' : ''
        }
        pagination={{
          pageSize: 10,
          showSizeChanger: true,
          showTotal: (total) => `共 ${total} 条`,
        }}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="暂无历史文档"
            />
          ),
        }}
      />

      <style>{`
        .history-row-striped > td {
          background: #fafafa;
        }
      `}</style>

      <DocPreview
        visible={previewVisible}
        document={previewDoc}
        onClose={() => setPreviewVisible(false)}
        onExport={(format) => previewDoc && handleExport(previewDoc, format)}
      />
    </div>
  )
}
