"""文档生成服务

将 Markdown 内容转换为 .docx 或 .md 文件并保存到上传目录。
"""

from docx import Document as DocxDocument
import os
import re
from app.core.config import settings


class DocGenerator:
    """文档生成器"""

    def _safe_filename(self, title: str) -> str:
        """清理文件名中不安全的字符"""
        if not title:
            title = "untitled"
        # 去除路径分隔符和特殊字符
        name = re.sub(r'[\\/:*?"<>|\r\n\t]+', "_", title).strip()
        return name or "untitled"

    def generate_docx(self, title: str, content: str) -> str:
        """生成 Word 文档，返回文件路径"""
        doc = DocxDocument()
        doc.add_heading(title or "未命名文档", 0)

        # 简单 Markdown 到 docx 的转换
        for raw_line in (content or "").split("\n"):
            line = raw_line.rstrip()
            if not line.strip():
                # 空行 -> 段落空行
                doc.add_paragraph("")
                continue
            if line.startswith("# "):
                doc.add_heading(line[2:].strip(), level=1)
            elif line.startswith("## "):
                doc.add_heading(line[3:].strip(), level=2)
            elif line.startswith("### "):
                doc.add_heading(line[4:].strip(), level=3)
            elif line.startswith("#### "):
                doc.add_heading(line[5:].strip(), level=4)
            elif line.startswith("- ") or line.startswith("* "):
                doc.add_paragraph(line[2:].strip(), style="List Bullet")
            elif re.match(r"^\d+\.\s+", line):
                # 1. xxx 形式 -> 编号列表
                text = re.sub(r"^\d+\.\s+", "", line)
                doc.add_paragraph(text, style="List Number")
            else:
                doc.add_paragraph(line)

        os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
        safe_title = self._safe_filename(title)
        file_path = os.path.join(settings.UPLOAD_DIR, f"{safe_title}.docx")
        doc.save(file_path)
        return file_path

    def generate_markdown(self, title: str, content: str) -> str:
        """生成 Markdown 文件，返回文件路径"""
        os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
        safe_title = self._safe_filename(title)
        file_path = os.path.join(settings.UPLOAD_DIR, f"{safe_title}.md")

        body = content or ""
        # 若内容已包含一级标题则不重复添加
        if not body.lstrip().startswith("# "):
            text = f"# {title or '未命名文档'}\n\n{body}"
        else:
            text = body

        with open(file_path, "w", encoding="utf-8") as f:
            f.write(text)
        return file_path


doc_generator = DocGenerator()
