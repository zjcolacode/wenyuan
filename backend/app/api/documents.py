from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from sqlalchemy import desc
from typing import List, Optional
from pydantic import BaseModel
import os

from app.core.database import get_db
from app.models.models import Document, Conversation, Message
from app.schemas.schemas import DocumentResponse
from app.services.doc_generator import doc_generator

router = APIRouter()


class DocumentCreate(BaseModel):
    title: str
    content: str
    doc_type: str = "document"
    conversation_id: Optional[int] = None


@router.get("/", response_model=List[DocumentResponse])
async def list_documents(
    skip: int = 0,
    limit: int = 50,
    doc_type: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """文档列表"""
    query = db.query(Document)
    if doc_type:
        query = query.filter(Document.doc_type == doc_type)
    return query.order_by(desc(Document.created_at)).offset(skip).limit(limit).all()


@router.get("/{document_id}", response_model=DocumentResponse)
async def get_document(document_id: int, db: Session = Depends(get_db)):
    """文档详情"""
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="文档不存在")
    return doc


@router.post("/", response_model=DocumentResponse)
async def create_document(data: DocumentCreate, db: Session = Depends(get_db)):
    """保存文档（可关联到对话）"""
    # 如指定 conversation_id 但未提供 content，可尝试从最后一条 assistant 消息提取
    content = data.content
    if data.conversation_id and not content:
        last_ai_msg = (
            db.query(Message)
            .filter(
                Message.conversation_id == data.conversation_id,
                Message.role == "assistant",
            )
            .order_by(desc(Message.created_at))
            .first()
        )
        if last_ai_msg:
            content = last_ai_msg.content

    doc = Document(
        title=data.title,
        content=content or "",
        doc_type=data.doc_type or "document",
        conversation_id=data.conversation_id,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return doc


@router.get("/{document_id}/export")
async def export_document(
    document_id: int,
    format: str = Query("markdown", description="导出格式: markdown 或 docx"),
    db: Session = Depends(get_db),
):
    """导出文档"""
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="文档不存在")

    fmt = (format or "markdown").lower()
    if fmt in ("md", "markdown"):
        file_path = doc_generator.generate_markdown(doc.title, doc.content or "")
        media_type = "text/markdown"
        filename = f"{doc.title}.md"
    elif fmt in ("docx", "word"):
        file_path = doc_generator.generate_docx(doc.title, doc.content or "")
        media_type = (
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        )
        filename = f"{doc.title}.docx"
    else:
        raise HTTPException(status_code=400, detail=f"不支持的导出格式: {format}")

    # 记录文件路径
    doc.file_path = file_path
    db.commit()

    if not os.path.exists(file_path):
        raise HTTPException(status_code=500, detail="文件生成失败")

    return FileResponse(file_path, media_type=media_type, filename=filename)


@router.delete("/{document_id}")
async def delete_document(document_id: int, db: Session = Depends(get_db)):
    """删除文档"""
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="文档不存在")

    # 同步删除导出文件（如有）
    if doc.file_path and os.path.exists(doc.file_path):
        try:
            os.remove(doc.file_path)
        except Exception:
            pass

    db.delete(doc)
    db.commit()
    return {"success": True, "id": document_id}
