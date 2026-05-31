"""AI 引擎服务

封装 LangChain ChatOpenAI 调用，提供：
- 非流式对话 chat
- 流式对话 chat_stream
- 场景意图识别 detect_scene

通过 app.prompts 模块注入对应场景的 System Prompt。
"""

from typing import AsyncGenerator, List, Dict, Optional

from langchain_openai import ChatOpenAI
from langchain.schema import HumanMessage, AIMessage, SystemMessage, BaseMessage

from app.core.config import settings
from app.prompts import get_scene_prompt, get_router_prompt

# 合法的场景类型集合（用于 detect_scene 输出兜底校验）
VALID_SCENES = {"document", "contract", "meeting", "email", "report", "general"}


class AIEngine:
    """AI 引擎核心类

    单例使用：在模块底部已实例化为 ai_engine，外部直接 from ... import ai_engine
    """

    def __init__(self):
        # 延迟初始化：模块加载阶段不真正构造 ChatOpenAI，避免在缺少 API Key
        # 的环境（如本地开发或 CI 静态检查）下因校验失败而无法 import。
        self._llm: Optional[ChatOpenAI] = None

    @property
    def llm(self) -> ChatOpenAI:
        """懒加载 ChatOpenAI 客户端"""
        if self._llm is None:
            self._llm = ChatOpenAI(
                model=settings.OPENAI_MODEL,
                openai_api_key=settings.OPENAI_API_KEY or "sk-placeholder",
                openai_api_base=settings.OPENAI_API_BASE,
                temperature=settings.OPENAI_TEMPERATURE,
                max_tokens=settings.OPENAI_MAX_TOKENS,
                streaming=True,
            )
        return self._llm

    # ------------------------------------------------------------------
    # 内部辅助
    # ------------------------------------------------------------------
    def _build_messages(
        self,
        message: str,
        history: Optional[List[Dict]] = None,
        scene_type: Optional[str] = None,
    ) -> List[BaseMessage]:
        """根据场景与历史构造 LangChain 消息列表"""
        system_prompt = get_scene_prompt(scene_type)
        messages: List[BaseMessage] = [SystemMessage(content=system_prompt)]

        if history:
            for item in history:
                role = item.get("role")
                content = item.get("content", "")
                if not content:
                    continue
                if role == "user":
                    messages.append(HumanMessage(content=content))
                elif role == "assistant":
                    messages.append(AIMessage(content=content))
                elif role == "system":
                    # 历史中如果带 system，作为补充上下文追加
                    messages.append(SystemMessage(content=content))

        messages.append(HumanMessage(content=message))
        return messages

    async def _resolve_scene(
        self, message: str, scene_type: Optional[str]
    ) -> str:
        """如未指定 scene_type，则自动识别"""
        if scene_type:
            return scene_type
        try:
            return await self.detect_scene(message)
        except Exception:
            # 路由失败时退化到 general，保证主流程可用
            return "general"

    # ------------------------------------------------------------------
    # 对外接口
    # ------------------------------------------------------------------
    async def chat(
        self,
        message: str,
        history: Optional[List[Dict]] = None,
        scene_type: Optional[str] = None,
    ) -> str:
        """非流式对话

        Args:
            message: 用户当前输入
            history: 历史消息，格式 [{"role": "user"|"assistant", "content": "..."}]
            scene_type: 指定场景类型；为 None 时调用 detect_scene 自动识别

        Returns:
            模型生成的完整文本
        """
        scene = await self._resolve_scene(message, scene_type)
        messages = self._build_messages(message, history, scene)
        response = await self.llm.ainvoke(messages)
        return response.content if hasattr(response, "content") else str(response)

    async def chat_stream(
        self,
        message: str,
        history: Optional[List[Dict]] = None,
        scene_type: Optional[str] = None,
    ) -> AsyncGenerator[str, None]:
        """流式对话

        逐 token 产出文本片段，调用方可拼接为完整回复，亦可实时推送给前端。
        """
        scene = await self._resolve_scene(message, scene_type)
        messages = self._build_messages(message, history, scene)

        async for chunk in self.llm.astream(messages):
            # ChatOpenAI 的流式产出为 AIMessageChunk，content 可能为空字符串
            content = getattr(chunk, "content", None)
            if content:
                yield content

    async def detect_scene(self, message: str) -> str:
        """自动检测用户意图所属的场景类型

        Returns:
            document / contract / meeting / email / report / general 之一
        """
        router_template = get_router_prompt()
        prompt = router_template.format(message=message)

        # 路由判断使用最简上下文：只放一条 HumanMessage
        response = await self.llm.ainvoke([HumanMessage(content=prompt)])
        raw = response.content if hasattr(response, "content") else str(response)
        result = (raw or "").strip().lower()

        # 容错：模型可能返回带标点或多余文字，提取首个合法类型
        for scene in VALID_SCENES:
            if scene in result:
                return scene
        return "general"


# 全局单例 - 供其他模块直接复用
ai_engine = AIEngine()
