from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc
from typing import List, Optional
from app.core.database import get_db
from app.models.models import Template
from app.schemas.schemas import TemplateCreate, TemplateResponse

router = APIRouter()


# 预置默认模板
DEFAULT_TEMPLATES = [
    {
        "name": "通用通知模板",
        "scene_type": "document",
        "content": "关于{事项}的通知\n\n各部门：\n\n{正文内容}\n\n特此通知。\n\n{单位名称}\n{日期}",
        "description": "适用于公司内部通知",
    },
    {
        "name": "工作周报模板",
        "scene_type": "report",
        "content": "# 工作周报\n\n## 本周完成\n- \n\n## 进行中\n- \n\n## 下周计划\n- \n\n## 问题与建议\n- ",
        "description": "每周工作汇报",
    },
    {
        "name": "会议纪要模板",
        "scene_type": "meeting",
        "content": "# 会议纪要\n\n**会议主题**：\n**会议时间**：\n**会议地点**：\n**参会人员**：\n\n## 议题讨论\n\n## 决议事项\n\n## 待办跟进\n| 事项 | 负责人 | 截止日期 |",
        "description": "标准会议纪要格式",
    },
    {
        "name": "商务邮件模板",
        "scene_type": "email",
        "content": "主题：{邮件主题}\n\n{称呼}：\n\n{正文}\n\n此致\n敬礼\n\n{署名}\n{日期}",
        "description": "正式商务邮件",
    },
    {
        "name": "服务合同模板",
        "scene_type": "contract",
        "content": "# 服务合同\n\n甲方：\n乙方：\n\n## 第一条 服务内容\n\n## 第二条 服务期限\n\n## 第三条 服务费用\n\n## 第四条 双方权利义务\n\n## 第五条 违约责任\n\n## 第六条 争议解决",
        "description": "通用服务合同",
    },
]


@router.get("/", response_model=List[TemplateResponse])
async def list_templates(
    scene_type: Optional[str] = Query(None, description="按场景类型筛选"),
    db: Session = Depends(get_db),
):
    """获取模板列表，支持按 scene_type 筛选"""
    query = db.query(Template)
    if scene_type:
        query = query.filter(Template.scene_type == scene_type)
    return query.order_by(desc(Template.updated_at)).all()


@router.post("/", response_model=TemplateResponse)
async def create_template(data: TemplateCreate, db: Session = Depends(get_db)):
    """创建模板"""
    tpl = Template(
        name=data.name,
        scene_type=data.scene_type,
        content=data.content,
        description=data.description,
    )
    db.add(tpl)
    db.commit()
    db.refresh(tpl)
    return tpl


@router.get("/{template_id}", response_model=TemplateResponse)
async def get_template(template_id: int, db: Session = Depends(get_db)):
    """获取模板详情"""
    tpl = db.query(Template).filter(Template.id == template_id).first()
    if not tpl:
        raise HTTPException(status_code=404, detail="模板不存在")
    return tpl


@router.put("/{template_id}", response_model=TemplateResponse)
async def update_template(
    template_id: int,
    data: TemplateCreate,
    db: Session = Depends(get_db),
):
    """更新模板"""
    tpl = db.query(Template).filter(Template.id == template_id).first()
    if not tpl:
        raise HTTPException(status_code=404, detail="模板不存在")
    tpl.name = data.name
    tpl.scene_type = data.scene_type
    tpl.content = data.content
    tpl.description = data.description
    db.commit()
    db.refresh(tpl)
    return tpl


@router.delete("/{template_id}")
async def delete_template(template_id: int, db: Session = Depends(get_db)):
    """删除模板"""
    tpl = db.query(Template).filter(Template.id == template_id).first()
    if not tpl:
        raise HTTPException(status_code=404, detail="模板不存在")
    db.delete(tpl)
    db.commit()
    return {"success": True, "id": template_id}


@router.post("/init")
async def init_default_templates(db: Session = Depends(get_db)):
    """初始化默认模板（按 name 去重）"""
    created = []
    skipped = []
    for item in DEFAULT_TEMPLATES:
        exists = db.query(Template).filter(Template.name == item["name"]).first()
        if exists:
            skipped.append(item["name"])
            continue
        tpl = Template(**item)
        db.add(tpl)
        created.append(item["name"])
    db.commit()
    return {
        "success": True,
        "created": created,
        "skipped": skipped,
        "total": len(DEFAULT_TEMPLATES),
    }
