from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.database import engine, Base
from app.api import chat, templates, documents, knowledge, settings as settings_api

# 创建数据库表
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="文渊 - 企业文员数字员工",
    description="基于AI的企业文员数字员工系统，支持公文生成、合同填充、会议纪要、邮件撰写等场景",
    version="1.0.0"
)

# CORS配置
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 注册路由
app.include_router(chat.router, prefix="/api/chat", tags=["对话"])
app.include_router(templates.router, prefix="/api/templates", tags=["模板"])
app.include_router(documents.router, prefix="/api/documents", tags=["文档"])
app.include_router(knowledge.router, prefix="/api/knowledge", tags=["知识库"])
app.include_router(settings_api.router, prefix="/api/settings", tags=["设置"])

@app.get("/api/health")
async def health_check():
    return {"status": "ok", "service": "文渊数字员工"}
