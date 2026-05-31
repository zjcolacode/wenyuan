from fastapi import APIRouter
from pydantic import BaseModel
from typing import Optional
from app.core.config import settings

router = APIRouter()


class SettingsUpdate(BaseModel):
    openai_api_key: Optional[str] = None
    openai_api_base: Optional[str] = None
    openai_model: Optional[str] = None
    openai_temperature: Optional[float] = None
    openai_max_tokens: Optional[int] = None


class SettingsResponse(BaseModel):
    openai_api_key: str  # 脱敏显示
    openai_api_base: str
    openai_model: str
    openai_temperature: float
    openai_max_tokens: int


def _build_response() -> SettingsResponse:
    key = settings.OPENAI_API_KEY or ""
    masked_key = f"{key[:8]}...{key[-4:]}" if len(key) > 12 else "未配置"
    return SettingsResponse(
        openai_api_key=masked_key,
        openai_api_base=settings.OPENAI_API_BASE,
        openai_model=settings.OPENAI_MODEL,
        openai_temperature=settings.OPENAI_TEMPERATURE,
        openai_max_tokens=settings.OPENAI_MAX_TOKENS,
    )


@router.get("/", response_model=SettingsResponse)
async def get_settings():
    """获取当前设置"""
    return _build_response()


@router.put("/", response_model=SettingsResponse)
async def update_settings(data: SettingsUpdate):
    """更新设置(运行时生效，不持久化到.env)"""
    if data.openai_api_key is not None:
        settings.OPENAI_API_KEY = data.openai_api_key
    if data.openai_api_base is not None:
        settings.OPENAI_API_BASE = data.openai_api_base
    if data.openai_model is not None:
        settings.OPENAI_MODEL = data.openai_model
    if data.openai_temperature is not None:
        settings.OPENAI_TEMPERATURE = data.openai_temperature
    if data.openai_max_tokens is not None:
        settings.OPENAI_MAX_TOKENS = data.openai_max_tokens

    # 重新初始化AI引擎
    try:
        from app.services.ai_engine import ai_engine
        ai_engine._llm = None  # 重置，下次调用会用新配置
    except Exception:
        pass

    return _build_response()


@router.get("/test")
async def test_connection():
    """测试AI连接"""
    try:
        from app.services.ai_engine import ai_engine
        response = await ai_engine.chat(
            "你好，请回复'连接成功'", history=[], scene_type="general"
        )
        return {"success": True, "message": f"连接成功: {str(response)[:50]}"}
    except Exception as e:
        return {"success": False, "message": f"连接失败: {str(e)}"}
