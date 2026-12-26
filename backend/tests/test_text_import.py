import pytest

from offerready.text_import import resume_text_split


def test_resume_text_split_returns_expected_paragraphs():
    text = """张三
求职意向：Agent 开发工程师

项目经历
AI 模拟面试助手
负责 CLI 问答流程和 JSON 存档
使用 Python、pytest 编写并验证核心功能

技能
了解 Git 和 Linux 常用命令
"""

    assert resume_text_split(text) == [
        {"number": 1, "text": "张三"},
        {"number": 2, "text": "求职意向：Agent 开发工程师"},
        {"number": 3, "text": "项目经历"},
        {"number": 4, "text": "AI 模拟面试助手"},
        {"number": 5, "text": "负责 CLI 问答流程和 JSON 存档"},
        {"number": 6, "text": "使用 Python、pytest 编写并验证核心功能"},
        {"number": 7, "text": "技能"},
        {"number": 8, "text": "了解 Git 和 Linux 常用命令"},
    ]


def test_resume_text_split_filters_whitespace_lines_and_strips_text():
    text = "  张三  \n   \n项目A\t\n\t\n技能"

    assert resume_text_split(text) == [
        {"number": 1, "text": "张三"},
        {"number": 2, "text": "项目A"},
        {"number": 3, "text": "技能"},
    ]


@pytest.mark.parametrize("text", ["", "   ", "\n \n\t"])
def test_resume_text_split_rejects_empty_text(text):
    with pytest.raises(ValueError, match="简历文本不能为空"):
        resume_text_split(text)
