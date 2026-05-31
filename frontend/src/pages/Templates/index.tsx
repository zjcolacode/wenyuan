import { useEffect, useState } from 'react'
import {
  Button,
  Modal,
  Form,
  Input,
  Select,
  Tabs,
  Space,
  message as antdMessage,
  Typography,
} from 'antd'
import { PlusOutlined, ThunderboltOutlined } from '@ant-design/icons'
import TemplateList, {
  SCENE_LABELS,
} from '../../components/TemplateList'
import {
  templateService,
  type Template,
} from '../../services/templateService'

const { Title, Paragraph } = Typography
const { TextArea } = Input

const SCENE_OPTIONS = [
  { value: 'document', label: '公文' },
  { value: 'contract', label: '合同' },
  { value: 'meeting', label: '会议' },
  { value: 'email', label: '邮件' },
  { value: 'report', label: '报告' },
]

interface FormValues {
  name: string
  scene_type: string
  description?: string
  content: string
}

export default function Templates() {
  const [templates, setTemplates] = useState<Template[]>([])
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<string>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingTpl, setEditingTpl] = useState<Template | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [initing, setIniting] = useState(false)
  const [form] = Form.useForm<FormValues>()

  const loadTemplates = async (sceneType?: string) => {
    setLoading(true)
    try {
      const data = await templateService.getTemplates(sceneType)
      setTemplates(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('加载模板失败', err)
      antdMessage.error('加载模板失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadTemplates(activeTab === 'all' ? undefined : activeTab)
  }, [activeTab])

  const openCreateModal = () => {
    setEditingTpl(null)
    form.resetFields()
    form.setFieldsValue({
      scene_type: activeTab !== 'all' ? activeTab : 'document',
    })
    setModalOpen(true)
  }

  const openEditModal = (tpl: Template) => {
    setEditingTpl(tpl)
    form.setFieldsValue({
      name: tpl.name,
      scene_type: tpl.scene_type,
      description: tpl.description,
      content: tpl.content,
    })
    setModalOpen(true)
  }

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields()
      setSubmitting(true)
      if (editingTpl) {
        await templateService.updateTemplate(editingTpl.id, values)
        antdMessage.success('模板已更新')
      } else {
        await templateService.createTemplate(values)
        antdMessage.success('模板已创建')
      }
      setModalOpen(false)
      await loadTemplates(activeTab === 'all' ? undefined : activeTab)
    } catch (err: any) {
      if (err?.errorFields) return // form validation
      console.error(err)
      antdMessage.error('保存失败')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = (id: number) => {
    Modal.confirm({
      title: '删除模板',
      content: '确定要删除该模板吗？此操作不可恢复。',
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await templateService.deleteTemplate(id)
          antdMessage.success('已删除')
          await loadTemplates(activeTab === 'all' ? undefined : activeTab)
        } catch {
          antdMessage.error('删除失败')
        }
      },
    })
  }

  const handleSelect = (tpl: Template) => {
    openEditModal(tpl)
  }

  const handleInitDefaults = async () => {
    setIniting(true)
    try {
      await templateService.initDefaultTemplates()
      antdMessage.success('默认模板已初始化')
      await loadTemplates(activeTab === 'all' ? undefined : activeTab)
    } catch {
      antdMessage.error('初始化失败')
    } finally {
      setIniting(false)
    }
  }

  const tabItems = [
    { key: 'all', label: '全部' },
    ...SCENE_OPTIONS.map((s) => ({
      key: s.value,
      label: SCENE_LABELS[s.value] || s.label,
    })),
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
            模板管理
          </Title>
          <Paragraph type="secondary" style={{ margin: '4px 0 0' }}>
            管理各类文档模板，加速日常公文撰写
          </Paragraph>
        </div>
        <Space>
          <Button
            icon={<ThunderboltOutlined />}
            loading={initing}
            onClick={handleInitDefaults}
          >
            初始化默认模板
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={openCreateModal}
          >
            新建模板
          </Button>
        </Space>
      </div>

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={tabItems}
        style={{ marginBottom: 8 }}
      />

      <TemplateList
        templates={templates}
        loading={loading}
        onSelect={handleSelect}
        onEdit={openEditModal}
        onDelete={handleDelete}
      />

      <Modal
        title={editingTpl ? '编辑模板' : '新建模板'}
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        confirmLoading={submitting}
        width={680}
        destroyOnClose
        okText="保存"
        cancelText="取消"
      >
        <Form
          form={form}
          layout="vertical"
          preserve={false}
          initialValues={{ scene_type: 'document' }}
        >
          <Form.Item
            name="name"
            label="模板名称"
            rules={[{ required: true, message: '请输入模板名称' }]}
          >
            <Input placeholder="例如：项目周报模板" maxLength={64} />
          </Form.Item>
          <Form.Item
            name="scene_type"
            label="场景类型"
            rules={[{ required: true, message: '请选择场景类型' }]}
          >
            <Select options={SCENE_OPTIONS} placeholder="请选择场景类型" />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input placeholder="一句话描述模板用途" maxLength={128} />
          </Form.Item>
          <Form.Item
            name="content"
            label="模板内容"
            rules={[{ required: true, message: '请输入模板内容' }]}
          >
            <TextArea
              rows={10}
              placeholder="在此输入 Markdown 模板内容，可使用 {字段} 作为占位符"
              showCount
              maxLength={5000}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
