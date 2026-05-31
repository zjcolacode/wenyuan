from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Body
from sqlalchemy.orm import Session
from sqlalchemy import desc
from typing import List
import os
import shutil
import uuid

from app.core.database import get_db
from app.core.config import settings
from app.models.models import KnowledgeFile
from app.schemas.schemas import KnowledgeFileResponse

router = APIRouter()


@router.get("/files", response_model=List[KnowledgeFileResponse])
async def list_files(db: Session = Depends(get_db)):
    """文件列表"""
    return db.query(KnowledgeFile).order_by(desc(KnowledgeFile.created_at)).all()


@router.get("/files/{file_id}", response_model=KnowledgeFileResponse)
async def get_file(file_id: int, db: Session = Depends(get_db)):
    """文件详情"""
    f = db.query(KnowledgeFile).filter(KnowledgeFile.id == file_id).first()
    if not f:
        raise HTTPException(status_code=404, detail="文件不存在")
    return f


@router.post("/upload", response_model=KnowledgeFileResponse)
async def upload_file(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    """上传文件到知识库目录，并落库记录；上传成功后尝试自动处理（解析+向量化）"""
    if not file.filename:
        raise HTTPException(status_code=400, detail="文件名不能为空")

    # 确保知识库目录存在
    os.makedirs(settings.KNOWLEDGE_DIR, exist_ok=True)

    # 防止重名 -> 加 uuid 前缀
    safe_name = f"{uuid.uuid4().hex[:8]}_{file.filename}"
    file_path = os.path.join(settings.KNOWLEDGE_DIR, safe_name)

    # 写入文件
    try:
        with open(file_path, "wb") as out:
            shutil.copyfileobj(file.file, out)
    finally:
        await file.close()

    file_size = os.path.getsize(file_path) if os.path.exists(file_path) else 0

    record = KnowledgeFile(
        filename=file.filename,
        file_path=file_path,
        file_size=file_size,
        chunk_count=0,
        status="processing",
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    # 自动触发 RAG 处理（失败不影响上传本身，状态置为 error 供前端提示）
    try:
        from app.services.knowledge_base import knowledge_service

        chunk_count = knowledge_service.process_file(file_path, file.filename)
        record.chunk_count = chunk_count
        record.status = "ready"
    except Exception:
        record.status = "error"
    db.commit()
    db.refresh(record)
    return record


@router.delete("/files/{file_id}")
async def delete_file(file_id: int, db: Session = Depends(get_db)):
    """删除文件"""
    f = db.query(KnowledgeFile).filter(KnowledgeFile.id == file_id).first()
    if not f:
        raise HTTPException(status_code=404, detail="文件不存在")

    # 同步删除磁盘文件
    if f.file_path and os.path.exists(f.file_path):
        try:
            os.remove(f.file_path)
        except Exception:
            pass

    # 通知知识库服务清理对应向量（FAISS 不支持原地按 metadata 删除，做软清理）
    try:
        from app.services.knowledge_base import knowledge_service

        knowledge_service.delete_file_vectors(f.filename)
    except Exception:
        pass

    db.delete(f)
    db.commit()
    return {"success": True, "id": file_id}


# ----------------------------------------------------------------------
# RAG 相关接口
# ----------------------------------------------------------------------
@router.post("/process/{file_id}")
async def process_file(file_id: int, db: Session = Depends(get_db)):
    """处理文件(解析+向量化)

    在文件上传后可显式调用此接口重新处理（例如 upload 阶段处理失败时）。
    """
    from app.services.knowledge_base import knowledge_service

    file_record = (
        db.query(KnowledgeFile).filter(KnowledgeFile.id == file_id).first()
    )
    if not file_record:
        raise HTTPException(status_code=404, detail="文件不存在")

    try:
        chunk_count = knowledge_service.process_file(
            file_record.file_path, file_record.filename
        )
        file_record.chunk_count = chunk_count
        file_record.status = "ready"
        db.commit()
        return {"chunk_count": chunk_count, "status": "ready"}
    except Exception as e:
        file_record.status = "error"
        db.commit()
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/query")
async def query_knowledge(
    query: str = Body(..., embed=True),
    top_k: int = Body(3, embed=True),
):
    """RAG 知识库问答"""
    from app.services.knowledge_base import knowledge_service

    if not query or not query.strip():
        raise HTTPException(status_code=400, detail="query 不能为空")

    answer = await knowledge_service.rag_query(query, top_k=top_k)
    return {"answer": answer}


@router.get("/stats")
async def get_knowledge_stats():
    """获取知识库统计"""
    from app.services.knowledge_base import knowledge_service

    return knowledge_service.get_stats()
