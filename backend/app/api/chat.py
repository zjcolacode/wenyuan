from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc
from typing import List, Optional
from app.core.database import get_db
from app.models.models import Conversation, Message
from app.schemas.schemas import (
    ConversationCreate, ConversationResponse, ConversationDetail,
    MessageResponse, ChatRequest
)

router = APIRouter()


# ==================== REST API ====================

@router.get("/conversations", response_model=List[ConversationResponse])
async def list_conversations(
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db)
):
    """获取对话列表(按更新时间倒序，过滤已删除)"""
    conversations = (
        db.query(Conversation)
        .filter(Conversation.is_deleted == False)
        .order_by(desc(Conversation.updated_at))
        .offset(skip)
        .limit(limit)
        .all()
    )
    return conversations


@router.post("/conversations", response_model=ConversationResponse)
async def create_conversation(
    data: ConversationCreate,
    db: Session = Depends(get_db)
):
    """创建新对话"""
    conv = Conversation(
        title=data.title or "新对话",
        scene_type=data.scene_type,
    )
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return conv


@router.get("/conversations/{conversation_id}", response_model=ConversationDetail)
async def get_conversation(conversation_id: int, db: Session = Depends(get_db)):
    """获取对话详情(含所有消息)"""
    conv = (
        db.query(Conversation)
        .filter(
            Conversation.id == conversation_id,
            Conversation.is_deleted == False,
        )
        .first()
    )
    if not conv:
        raise HTTPException(status_code=404, detail="对话不存在")

    # 按时间正序加载消息
    messages = (
        db.query(Message)
        .filter(Message.conversation_id == conversation_id)
        .order_by(Message.created_at.asc())
        .all()
    )

    return ConversationDetail(
        id=conv.id,
        title=conv.title,
        scene_type=conv.scene_type,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
        messages=[MessageResponse.model_validate(m) for m in messages],
    )


@router.delete("/conversations/{conversation_id}")
async def delete_conversation(conversation_id: int, db: Session = Depends(get_db)):
    """删除对话(软删除)"""
    conv = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not conv:
        raise HTTPException(status_code=404, detail="对话不存在")
    conv.is_deleted = True
    db.commit()
    return {"success": True, "id": conversation_id}


@router.put("/conversations/{conversation_id}/title")
async def update_conversation_title(
    conversation_id: int,
    title: str = Query(..., description="新标题"),
    db: Session = Depends(get_db),
):
    """更新对话标题"""
    conv = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not conv:
        raise HTTPException(status_code=404, detail="对话不存在")
    conv.title = title
    db.commit()
    db.refresh(conv)
    return {"success": True, "id": conversation_id, "title": conv.title}


@router.get("/conversations/{conversation_id}/messages", response_model=List[MessageResponse])
async def list_messages(conversation_id: int, db: Session = Depends(get_db)):
    """获取对话的消息列表"""
    messages = (
        db.query(Message)
        .filter(Message.conversation_id == conversation_id)
        .order_by(Message.created_at.asc())
        .all()
    )
    return messages


# ==================== WebSocket 流式对话 ====================

def get_conversation_history(db: Session, conversation_id: int, limit: int = 20) -> list:
    """获取对话历史(最近N条消息，按时间正序返回)"""
    messages = (
        db.query(Message)
        .filter(Message.conversation_id == conversation_id)
        .order_by(Message.created_at.desc())
        .limit(limit)
        .all()
    )
    return [{"role": m.role, "content": m.content} for m in reversed(messages)]


@router.websocket("/ws/{conversation_id}")
async def websocket_chat(websocket: WebSocket, conversation_id: int):
    """WebSocket流式对话

    客户端发送: {"message": "用户消息", "scene_type": "document"(可选)}
    服务端推送:
      {"type": "token", "content": "..."} 逐token
      {"type": "done", "content": "完整回复"}
      {"type": "error", "content": "错误信息"}
    """
    await websocket.accept()
    try:
        while True:
            data = await websocket.receive_json()
            message = data.get("message", "")
            scene_type = data.get("scene_type")

            if not message:
                await websocket.send_json({
                    "type": "error",
                    "content": "消息内容不能为空",
                })
                continue

            db = next(get_db())
            try:
                # 校验对话存在
                conv = (
                    db.query(Conversation)
                    .filter(Conversation.id == conversation_id)
                    .first()
                )
                if not conv:
                    await websocket.send_json({
                        "type": "error",
                        "content": f"对话不存在: {conversation_id}",
                    })
                    continue

                # 保存用户消息
                user_msg = Message(
                    conversation_id=conversation_id,
                    role="user",
                    content=message,
                )
                db.add(user_msg)
                db.commit()

                # 获取对话历史(包含刚保存的用户消息)
                history = get_conversation_history(db, conversation_id)

                # 流式调用AI
                from app.services.ai_engine import ai_engine

                full_response = ""
                try:
                    async for token in ai_engine.chat_stream(
                        message=message,
                        history=history,
                        scene_type=scene_type,
                    ):
                        full_response += token
                        await websocket.send_json({
                            "type": "token",
                            "content": token,
                        })
                except Exception as ai_err:
                    await websocket.send_json({
                        "type": "error",
                        "content": f"AI生成失败: {ai_err}",
                    })
                    continue

                # 保存AI回复
                ai_msg = Message(
                    conversation_id=conversation_id,
                    role="assistant",
                    content=full_response,
                )
                db.add(ai_msg)

                # 更新对话标题(如果是首条消息)和场景类型
                if conv.title == "新对话":
                    conv.title = message[:30] + ("..." if len(message) > 30 else "")
                if scene_type and not conv.scene_type:
                    conv.scene_type = scene_type

                db.commit()

                await websocket.send_json({
                    "type": "done",
                    "content": full_response,
                })
            finally:
                db.close()

    except WebSocketDisconnect:
        return
    except Exception as e:
        try:
            await websocket.send_json({"type": "error", "content": str(e)})
        except Exception:
            pass
