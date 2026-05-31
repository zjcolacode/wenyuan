import { useEffect, useState } from 'react'
import {
  Tabs,
  Form,
  Input,
  Select,
  Slider,
  InputNumber,
  Button,
  Space,
  Alert,
  Typography,
  Upload,
  Table,
  Tag,
  Modal,
  message as antdMessage,
  Empty,
} from 'antd'
import type { UploadProps } from 'antd'
import {
  InboxOutlined,
  DeleteOutlined,
  ExperimentOutlined,
  SaveOutlined,
  ReloadOutlined,
} from '@ant-design/icons'
import {
  settingsService,
  type AppSettings,
} from '../../services/settingsService'
import {
  knowledgeService,
  type KnowledgeFile,
} from '../../services/knowledgeService'

const { Title, Paragraph, Text } = Typography
const { Dragger } = Upload

const MODEL_OPTIONS = [
  { value: 'gpt-3.5-turbo', label: 'gpt-3.5-turbo' },
  { value: 'gpt-4', label: 'gpt-4' },
  { value: 'gpt-4-turbo', label: 'gpt-4-turbo' },
  { value: 'deepseek-chat', label: 'deepseek-chat' },
  { value: 'qwen-turbo', label: 'qwen-turbo' },
  { value: 'qwen-plus', label: 'qwen-plus' },
]

const DEFAULT_SETTINGS: AppSettings = {
  openai_api_key: '',
  openai_api_base: 'https://api.openai.com/v1',
  openai_model: 'gpt-3.5-turbo',
  openai_temperature: 0.7,
  openai_max_tokens: 2000,
}

function formatFileSize(size: number): string {
  if (!size && size !== 0) return '-'
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / 1024 / 1024).toFixed(2)} MB`
}

function formatTime(t?: string): string {
  if (!t) return '-'
  try {
    const d = new Date(t)
    if (Number.isNaN(d.getTime())) return t
    return d.toLocaleString('zh-CN', { hour12: false })
  } catch {
    return t
  }
}

const STATUS_MAP: Record<
  KnowledgeFile['status'],
  { color: string; label: string }
> = {
  processing: { color: 'orange', label: '处理中' },
  ready: { color: 'green', label: '就绪' },
  error: { color: 'red', label: '错误' },
}

function ModelSettings() {
  const [form] = Form.useForm<AppSettings>()
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<{
    success: boolean
    message: string
  } | null>(null)

  const loadSettings = async () => {
    setLoading(true)
    try {
      const data = await settingsService.getSettings()
      form.setFieldsValue({ ...DEFAULT_SETTINGS, ...data })
    } catch (err) {
      console.error('加载设置失败', err)
      antdMessage.warning('加载设置失败，已显示默认配置')
      form.setFieldsValue(DEFAULT_SETTINGS)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSettings()
  }, [])

  const handleSave = async () => {
    try {
      const values = await form.validateFields()
      setSaving(true)
      await settingsService.updateSettings(values)
      antdMessage.success('设置已保存')
    } catch (err: any) {
      if (err?.errorFields) return
      console.error(err)
      antdMessage.error('保存失败，请检查后端服务')
    } finally {
      setSaving(false)
    }
  }

  const handleTest = async () => {
    setTesting(true)
    setTestResult(null)
    try {
      const res = await settingsService.testConnection()
      setTestResult(res)
    } catch (err) {
      console.error(err)
      setTestResult({
        success: false,
        message: '连接失败，请检查 API Key 与服务地址',
      })
    } finally {
      setTesting(false)
    }
  }

  return (
    <div style={{ maxWidth: 640 }}>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 24 }}
        message="文渊支持任意 OpenAI 兼容接口"
        description="可接入 OpenAI、通义千问 (Qwen)、DeepSeek 等。修改 API Base URL 与模型名即可切换厂商。"
      />

      <Form
        form={form}
        layout="vertical"
        disabled={loading}
        initialValues={DEFAULT_SETTINGS}
      >
        <Form.Item
          name="openai_api_key"
          label="API Key"
          rules={[{ required: true, message: '请填写 API Key' }]}
        >
          <Input.Password
            placeholder="sk-..."
            autoComplete="off"
            visibilityToggle
          />
        </Form.Item>

        <Form.Item
          name="openai_api_base"
          label="API Base URL"
          rules={[{ required: true, message: '请填写 API Base URL' }]}
        >
          <Input placeholder="https://api.openai.com/v1" />
        </Form.Item>

        <Form.Item
          name="openai_model"
          label="模型"
          rules={[{ required: true, message: '请选择模型' }]}
        >
          <Select options={MODEL_OPTIONS} showSearch placeholder="选择模型" />
        </Form.Item>

        <Form.Item
          name="openai_temperature"
          label={
            <Space>
              <span>Temperature</span>
              <Form.Item
                noStyle
                shouldUpdate={(p, c) =>
                  p.openai_temperature !== c.openai_temperature
                }
              >
                {({ getFieldValue }) => (
                  <Text type="secondary">
                    当前: {getFieldValue('openai_temperature') ?? 0.7}
                  </Text>
                )}
              </Form.Item>
            </Space>
          }
          tooltip="数值越小回答越稳定，越大越发散"
        >
          <Slider min={0} max={2} step={0.1} />
        </Form.Item>

        <Form.Item
          name="openai_max_tokens"
          label="Max Tokens"
          tooltip="单次响应的最大 token 数"
          rules={[{ required: true, message: '请填写 Max Tokens' }]}
        >
          <InputNumber
            min={100}
            max={8000}
            step={100}
            style={{ width: 200 }}
          />
        </Form.Item>

        {testResult && (
          <Alert
            style={{ marginBottom: 16 }}
            type={testResult.success ? 'success' : 'error'}
            showIcon
            message={testResult.success ? '连接成功' : '连接失败'}
            description={testResult.message}
            closable
            onClose={() => setTestResult(null)}
          />
        )}

        <Form.Item>
          <Space>
            <Button
              type="primary"
              icon={<SaveOutlined />}
              loading={saving}
              onClick={handleSave}
            >
              保存设置
            </Button>
            <Button
              icon={<ExperimentOutlined />}
              loading={testing}
              onClick={handleTest}
            >
              测试连接
            </Button>
            <Button icon={<ReloadOutlined />} onClick={loadSettings}>
              重置
            </Button>
          </Space>
        </Form.Item>
      </Form>
    </div>
  )
}

function KnowledgeSettings() {
  const [files, setFiles] = useState<KnowledgeFile[]>([])
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)

  const loadFiles = async () => {
    setLoading(true)
    try {
      const data = await knowledgeService.getFiles()
      setFiles(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('加载知识库失败', err)
      antdMessage.warning('加载知识库失败，请检查后端服务')
      setFiles([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadFiles()
  }, [])

  const handleDelete = (file: KnowledgeFile) => {
    Modal.confirm({
      title: '删除知识库文件',
      content: `确定要删除「${file.filename}」吗？此操作不可恢复。`,
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await knowledgeService.deleteFile(file.id)
          antdMessage.success('已删除')
          await loadFiles()
        } catch {
          antdMessage.error('删除失败')
        }
      },
    })
  }

  const uploadProps: UploadProps = {
    name: 'file',
    multiple: false,
    showUploadList: false,
    accept: '.txt,.pdf,.docx,.md',
    customRequest: async ({ file, onSuccess, onError }) => {
      setUploading(true)
      try {
        await knowledgeService.uploadFile(file as File)
        onSuccess?.({}, new XMLHttpRequest())
        antdMessage.success(`${(file as File).name} 上传成功`)
        await loadFiles()
      } catch (err) {
        console.error(err)
        onError?.(err as Error)
        antdMessage.error('上传失败，请稍后重试')
      } finally {
        setUploading(false)
      }
    },
    beforeUpload: (file) => {
      const allow = ['.txt', '.pdf', '.docx', '.md']
      const ext = `.${file.name.split('.').pop()?.toLowerCase()}`
      if (!allow.includes(ext)) {
        antdMessage.error('仅支持 .txt / .pdf / .docx / .md 格式')
        return Upload.LIST_IGNORE
      }
      return true
    },
  }

  const columns = [
    {
      title: '文件名',
      dataIndex: 'filename',
      key: 'filename',
      ellipsis: true,
    },
    {
      title: '大小',
      dataIndex: 'file_size',
      key: 'file_size',
      width: 110,
      render: (v: number) => formatFileSize(v),
    },
    {
      title: '分块数',
      dataIndex: 'chunk_count',
      key: 'chunk_count',
      width: 100,
      render: (v: number) => v ?? '-',
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (s: KnowledgeFile['status']) => {
        const conf = STATUS_MAP[s] || { color: 'default', label: s }
        return <Tag color={conf.color}>{conf.label}</Tag>
      },
    },
    {
      title: '上传时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 180,
      render: (t: string) => formatTime(t),
    },
    {
      title: '操作',
      key: 'action',
      width: 90,
      render: (_: unknown, record: KnowledgeFile) => (
        <Button
          type="link"
          danger
          icon={<DeleteOutlined />}
          onClick={() => handleDelete(record)}
        >
          删除
        </Button>
      ),
    },
  ]

  return (
    <div>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="上传公司文档到知识库，文渊将基于知识库内容回答相关问题"
      />

      <Dragger {...uploadProps} disabled={uploading} style={{ marginBottom: 24 }}>
        <p className="ant-upload-drag-icon">
          <InboxOutlined />
        </p>
        <p className="ant-upload-text">
          {uploading ? '正在上传…' : '点击或拖拽文件到此区域上传'}
        </p>
        <p className="ant-upload-hint">
          支持 .txt / .pdf / .docx / .md 格式，单文件大小建议 ≤ 20MB
        </p>
      </Dragger>

      <Table<KnowledgeFile>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={files}
        pagination={files.length > 10 ? { pageSize: 10 } : false}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="暂无知识库文件，上传文档后可启用知识问答功能"
            />
          ),
        }}
      />
    </div>
  )
}

export default function Settings() {
  const tabItems = [
    {
      key: 'model',
      label: 'AI 模型配置',
      children: <ModelSettings />,
    },
    {
      key: 'knowledge',
      label: '知识库管理',
      children: <KnowledgeSettings />,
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
      <div style={{ marginBottom: 16 }}>
        <Title level={3} style={{ margin: 0 }}>
          设置
        </Title>
        <Paragraph type="secondary" style={{ margin: '4px 0 0' }}>
          配置 AI 模型与知识库，定制属于你的文渊
        </Paragraph>
      </div>

      <Tabs defaultActiveKey="model" items={tabItems} />
    </div>
  )
}
