"""知识库服务 - FAISS向量检索 + RAG

提供：
- 文件解析（txt/md/pdf/docx）
- 分块 + 向量化 + 持久化（FAISS）
- 相似度检索 search
- RAG 检索增强生成 rag_query
"""

import os
from typing import List, Optional, Tuple

from langchain_openai import OpenAIEmbeddings
from langchain_community.vectorstores import FAISS
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_community.document_loaders import TextLoader, PyPDFLoader
from langchain.schema import Document

from app.core.config import settings


class KnowledgeBaseService:
    """知识库服务 - FAISS向量检索 + RAG"""

    def __init__(self):
        self.vector_store: Optional[FAISS] = None
        self.embeddings = None
        self.index_path = os.path.join(settings.KNOWLEDGE_DIR, "faiss_index")
        self.text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=500,
            chunk_overlap=50,
            separators=["\n\n", "\n", "。", "！", "？", ".", "!", "?", " "],
        )

    # ------------------------------------------------------------------
    # 内部辅助
    # ------------------------------------------------------------------
    def _get_embeddings(self):
        """延迟初始化 embeddings（需要 API Key）"""
        if self.embeddings is None:
            self.embeddings = OpenAIEmbeddings(
                openai_api_key=settings.OPENAI_API_KEY or "sk-placeholder",
                openai_api_base=settings.OPENAI_API_BASE,
            )
        return self.embeddings

    def _load_vector_store(self) -> Optional[FAISS]:
        """加载已有的向量索引"""
        if self.vector_store is None and os.path.exists(self.index_path):
            try:
                self.vector_store = FAISS.load_local(
                    self.index_path,
                    self._get_embeddings(),
                    allow_dangerous_deserialization=True,
                )
            except Exception:
                self.vector_store = None
        return self.vector_store

    # ------------------------------------------------------------------
    # 文件解析与处理
    # ------------------------------------------------------------------
    def parse_file(self, file_path: str) -> List[Document]:
        """解析文件为 Document 列表

        支持: .txt, .md, .pdf, .docx
        """
        ext = os.path.splitext(file_path)[1].lower()

        if ext in [".txt", ".md"]:
            loader = TextLoader(file_path, encoding="utf-8")
            documents = loader.load()
        elif ext == ".pdf":
            loader = PyPDFLoader(file_path)
            documents = loader.load()
        elif ext == ".docx":
            # 使用 python-docx 解析
            from docx import Document as DocxDocument

            doc = DocxDocument(file_path)
            text = "\n".join(
                [para.text for para in doc.paragraphs if para.text.strip()]
            )
            documents = [Document(page_content=text, metadata={"source": file_path})]
        else:
            raise ValueError(f"不支持的文件类型: {ext}")

        return documents

    def process_file(self, file_path: str, filename: str) -> int:
        """处理文件: 解析 -> 分块 -> 向量化 -> 存储

        Returns:
            分块数量
        """
        # 1. 解析文件
        documents = self.parse_file(file_path)

        # 2. 分块
        chunks = self.text_splitter.split_documents(documents)

        # 添加元数据
        for i, chunk in enumerate(chunks):
            chunk.metadata["filename"] = filename
            chunk.metadata["chunk_index"] = i

        if not chunks:
            return 0

        # 3. 向量化并存储
        embeddings = self._get_embeddings()
        # 先确认是否已有持久化索引
        self._load_vector_store()

        if self.vector_store is None:
            self.vector_store = FAISS.from_documents(chunks, embeddings)
        else:
            self.vector_store.add_documents(chunks)

        # 4. 持久化索引
        os.makedirs(self.index_path, exist_ok=True)
        self.vector_store.save_local(self.index_path)

        return len(chunks)

    # ------------------------------------------------------------------
    # 检索 / RAG
    # ------------------------------------------------------------------
    def search(
        self, query: str, top_k: int = 3
    ) -> List[Tuple[str, float, dict]]:
        """检索相关文档片段

        Returns:
            [(content, score, metadata), ...]
        """
        store = self._load_vector_store()
        if store is None:
            return []

        results = store.similarity_search_with_score(query, k=top_k)
        return [(doc.page_content, float(score), doc.metadata) for doc, score in results]

    async def rag_query(self, query: str, top_k: int = 3) -> str:
        """RAG 查询: 检索相关文档 + 生成回答

        返回格式化的回答（包含引用来源）
        """
        # 1. 检索
        results = self.search(query, top_k)

        if not results:
            return "知识库中暂未找到相关信息。请先上传相关文档到知识库。"

        # 2. 构建上下文
        context_parts: List[str] = []
        sources: List[str] = []
        for i, (content, _score, metadata) in enumerate(results):
            source = metadata.get("filename", "未知")
            context_parts.append(
                f"[文档片段{i + 1}] (来源: {source})\n{content}"
            )
            if source not in sources:
                sources.append(source)

        context = "\n\n".join(context_parts)

        # 3. 生成回答
        from app.services.ai_engine import ai_engine

        rag_prompt = f"""基于以下知识库内容回答用户问题。如果知识库内容不足以回答，请如实说明。

知识库相关内容：
{context}

用户问题：{query}

请基于上述内容给出准确、有条理的回答，并在回答末尾标注信息来源。"""

        response = await ai_engine.chat(
            message=rag_prompt, history=[], scene_type="general"
        )

        # 4. 添加来源引用
        source_text = "\n\n---\n📚 信息来源: " + "、".join(sources)
        return response + source_text

    # ------------------------------------------------------------------
    # 维护 / 统计
    # ------------------------------------------------------------------
    def delete_file_vectors(self, filename: str) -> None:
        """删除指定文件的所有向量

        注意: FAISS 不支持直接按 metadata 删除，这里做简化处理：
        若需要严格删除，请清空索引后重新处理剩余文件。
        """
        # 简化实现：当前不强制重建索引，留给上层根据需要触发全量重建
        return None

    def get_stats(self) -> dict:
        """获取知识库统计信息"""
        store = self._load_vector_store()
        if store is None:
            return {"total_vectors": 0, "index_exists": False}
        return {
            "total_vectors": store.index.ntotal if store else 0,
            "index_exists": True,
        }


# 全局单例
knowledge_service = KnowledgeBaseService()
