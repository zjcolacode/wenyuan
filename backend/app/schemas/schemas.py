from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

# 对话相关
class MessageCreate(BaseModel):
    content: str
    scene_type: Optional[str] = None

class MessageResponse(BaseModel):
    id: int
    role: str
    content: str
    created_at: datetime
    
    class Config:
        from_attributes = True

class ConversationCreate(BaseModel):
    title: Optional[str] = "新对话"
    scene_type: Optional[str] = None

class ConversationResponse(BaseModel):
    id: int
    title: str
    scene_type: Optional[str]
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

class ConversationDetail(ConversationResponse):
    messages: List[MessageResponse] = []

# 模板相关
class TemplateCreate(BaseModel):
    name: str
    scene_type: str
    content: str
    description: Optional[str] = None

class TemplateResponse(BaseModel):
    id: int
    name: str
    scene_type: str
    content: str
    description: Optional[str]
    created_at: datetime
    
    class Config:
        from_attributes = True

# 文档相关
class DocumentResponse(BaseModel):
    id: int
    title: str
    content: str
    doc_type: str
    file_path: Optional[str]
    created_at: datetime
    
    class Config:
        from_attributes = True

# 知识库相关
class KnowledgeFileResponse(BaseModel):
    id: int
    filename: str
    file_size: int
    chunk_count: int
    status: str
    created_at: datetime
    
    class Config:
        from_attributes = True

# 通用
class ChatRequest(BaseModel):
    message: str
    conversation_id: Optional[int] = None
    scene_type: Optional[str] = None
