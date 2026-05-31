"""Prompt 管理与注册中心

本模块统一管理"文渊"系统中各业务场景的 System Prompt，并提供路由判断 Prompt。
其他模块通过 get_scene_prompt / get_router_prompt 获取对应模板。
"""

from typing import Optional

from app.prompts.document import DOCUMENT_SYSTEM_PROMPT
from app.prompts.contract import CONTRACT_SYSTEM_PROMPT
from app.prompts.meeting import MEETING_SYSTEM_PROMPT
from app.prompts.email_prompt import EMAIL_SYSTEM_PROMPT
from app.prompts.report import REPORT_SYSTEM_PROMPT

# 场景类型到对应 System Prompt 的映射
SCENE_PROMPTS = {
    "document": DOCUMENT_SYSTEM_PROMPT,
    "contract": CONTRACT_SYSTEM_PROMPT,
    "meeting": MEETING_SYSTEM_PROMPT,
    "email": EMAIL_SYSTEM_PROMPT,
    "report": REPORT_SYSTEM_PROMPT,
}

# 通用助手 Prompt - 用于 general 场景及未识别场景
GENERAL_SYSTEM_PROMPT = """你是"文渊"，一个企业文员数字员工助手。你可以帮助用户完成以下工作：
1. 公文生成 - 通知、报告、函件、请示、批复
2. 合同起草 - 各类商业合同的撰写和填充
3. 会议纪要 - 整理和生成结构化会议纪要
4. 邮件撰写 - 商务邮件的起草
5. 工作报告 - 周报、月报、总结的撰写

请告诉我您需要什么帮助，我会竭诚为您服务。"""

# 场景路由 Prompt - 用于 detect_scene 判断用户意图
ROUTER_PROMPT = """根据用户的消息内容，判断用户需要的服务场景类型。
只返回以下类型之一：document, contract, meeting, email, report, general

判断规则：
- document：用户需要写通知、报告、函件、请示、批复等公文
- contract：用户需要起草或填充劳动/服务/采购/租赁/保密等合同
- meeting：用户需要整理或生成会议纪要
- email：用户需要撰写商务邮件（通知、请求、回复、致歉、感谢、邀请等）
- report：用户需要写周报、月报、季度总结、年终总结、工作汇报
- general：一般性问题、闲聊或上述场景以外的需求

只输出场景类型单词，不要包含任何额外说明、标点或解释。

用户消息：{message}

场景类型："""


def get_scene_prompt(scene_type: Optional[str]) -> str:
    """获取场景对应的 System Prompt

    Args:
        scene_type: 场景类型，可选值为 document/contract/meeting/email/report/general
                    或 None；未匹配到时回退到通用 Prompt

    Returns:
        对应场景的 System Prompt 字符串
    """
    if not scene_type:
        return GENERAL_SYSTEM_PROMPT
    return SCENE_PROMPTS.get(scene_type, GENERAL_SYSTEM_PROMPT)


def get_router_prompt() -> str:
    """获取路由 Prompt 模板（包含 {message} 占位符）"""
    return ROUTER_PROMPT


__all__ = [
    "SCENE_PROMPTS",
    "GENERAL_SYSTEM_PROMPT",
    "ROUTER_PROMPT",
    "get_scene_prompt",
    "get_router_prompt",
    "DOCUMENT_SYSTEM_PROMPT",
    "CONTRACT_SYSTEM_PROMPT",
    "MEETING_SYSTEM_PROMPT",
    "EMAIL_SYSTEM_PROMPT",
    "REPORT_SYSTEM_PROMPT",
]
