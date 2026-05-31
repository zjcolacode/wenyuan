# 文渊 - 企业文员数字员工

基于AI的企业文员数字员工系统，通过对话式交互帮助员工完成日常文书工作。

## 功能特点

- **公文生成** - 通知、报告、函件、请示、批复，格式规范
- **合同助手** - 劳动合同、服务合同、采购合同等智能起草
- **会议纪要** - 从会议要点自动生成结构化纪要
- **邮件撰写** - 商务邮件、通知邮件智能撰写
- **工作报告** - 周报、月报、总结一键生成
- **知识问答** - 基于企业知识库的智能问答 (RAG)

## 技术栈

| 模块 | 技术 |
|------|------|
| 前端 | React 18 + TypeScript + Vite + Ant Design 5 |
| 后端 | Python 3.11 + FastAPI + SQLAlchemy |
| AI引擎 | LangChain + OpenAI兼容接口 |
| 向量检索 | FAISS |
| 文档导出 | python-docx |
| 部署 | Docker + Docker Compose |

## 快速开始

### 环境要求
- Node.js 18+
- Python 3.11+
- Docker & Docker Compose (可选)

### 方式一: Docker部署 (推荐)

1. 克隆项目并配置环境变量:
```bash
cp .env.example .env
# 编辑 .env 文件，填入你的 API Key
```

2. 启动服务:
```bash
docker-compose up -d
```

3. 访问 http://localhost:3000

### 方式二: 本地开发

**启动后端:**
```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp ../.env.example ../.env  # 配置API Key
uvicorn main:app --reload --port 8000
```

**启动前端:**
```bash
cd frontend
npm install
npm run dev
```

访问 http://localhost:3000

## 环境变量说明

| 变量 | 说明 | 默认值 |
|------|------|--------|
| OPENAI_API_KEY | AI模型API密钥 | (必填) |
| OPENAI_API_BASE | API基础地址 | https://api.openai.com/v1 |
| OPENAI_MODEL | 使用的模型 | gpt-3.5-turbo |
| OPENAI_TEMPERATURE | 生成温度 | 0.7 |
| OPENAI_MAX_TOKENS | 最大Token数 | 2000 |
| DATABASE_URL | 数据库连接 | sqlite:///./wenyuan.db |

## 支持的AI模型

通过OpenAI兼容接口，支持:
- OpenAI GPT-3.5/4 系列
- 通义千问 (qwen-turbo/qwen-plus)
- DeepSeek (deepseek-chat)
- 其他兼容OpenAI接口的模型

## 项目结构

```
wenyuan/
├── frontend/          # React前端
├── backend/           # FastAPI后端
│   ├── app/
│   │   ├── api/       # API路由
│   │   ├── core/      # 核心配置
│   │   ├── models/    # 数据模型
│   │   ├── schemas/   # Pydantic模型
│   │   ├── services/  # 业务服务
│   │   └── prompts/   # AI提示词
│   └── main.py
├── docker-compose.yml
└── .env.example
```

## 许可证

MIT License
