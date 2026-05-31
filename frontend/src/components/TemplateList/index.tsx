import { Card, Tag, Row, Col, Empty, Spin, Button, Space, Typography } from 'antd'
import { EditOutlined, DeleteOutlined } from '@ant-design/icons'
import type { Template } from '../../services/templateService'

const { Paragraph, Text } = Typography

export interface TemplateListProps {
  templates: Template[]
  loading?: boolean
  onSelect?: (template: Template) => void
  onEdit?: (template: Template) => void
  onDelete?: (id: number) => void
}

export const SCENE_COLORS: Record<string, string> = {
  document: 'blue',
  contract: 'green',
  meeting: 'purple',
  email: 'orange',
  report: 'cyan',
}

export const SCENE_LABELS: Record<string, string> = {
  document: '公文',
  contract: '合同',
  meeting: '会议',
  email: '邮件',
  report: '报告',
}

export default function TemplateList({
  templates,
  loading,
  onSelect,
  onEdit,
  onDelete,
}: TemplateListProps) {
  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 64 }}>
        <Spin size="large" tip="加载中..." />
      </div>
    )
  }

  if (!templates || templates.length === 0) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description="暂无模板，点击右上角按钮新建或初始化默认模板"
        style={{ padding: 48 }}
      />
    )
  }

  return (
    <Row gutter={[16, 16]}>
      {templates.map((tpl) => {
        const color = SCENE_COLORS[tpl.scene_type] || 'default'
        const label = SCENE_LABELS[tpl.scene_type] || tpl.scene_type
        return (
          <Col key={tpl.id} xs={24} sm={12} md={8} lg={6}>
            <Card
              hoverable
              onClick={() => onSelect?.(tpl)}
              styles={{ body: { padding: 16 } }}
              style={{ height: '100%' }}
              actions={[
                <Button
                  key="edit"
                  type="text"
                  icon={<EditOutlined />}
                  onClick={(e) => {
                    e.stopPropagation()
                    onEdit?.(tpl)
                  }}
                >
                  编辑
                </Button>,
                <Button
                  key="delete"
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={(e) => {
                    e.stopPropagation()
                    onDelete?.(tpl.id)
                  }}
                >
                  删除
                </Button>,
              ]}
            >
              <Space direction="vertical" size={8} style={{ width: '100%' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Text
                    strong
                    style={{ fontSize: 15, flex: 1, minWidth: 0 }}
                    ellipsis={{ tooltip: tpl.name }}
                  >
                    {tpl.name}
                  </Text>
                  <Tag color={color} style={{ marginRight: 0 }}>
                    {label}
                  </Tag>
                </div>
                <Paragraph
                  type="secondary"
                  style={{
                    margin: 0,
                    fontSize: 12,
                    minHeight: 40,
                  }}
                  ellipsis={{ rows: 2, tooltip: tpl.description }}
                >
                  {tpl.description || '暂无描述'}
                </Paragraph>
              </Space>
            </Card>
          </Col>
        )
      })}
    </Row>
  )
}
