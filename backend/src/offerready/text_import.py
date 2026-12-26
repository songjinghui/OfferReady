def resume_text_split(text):
    """
    将简历文本按行分割，忽略空白行并清理每行首尾空白。
    """
    arr = [item.strip() for item in text.splitlines() if item.strip()]
    if not arr:
        raise ValueError("简历文本不能为空")

    res = []
    for i, item in enumerate(arr, start=1):
        res.append({"number": i, "text": item})
    return res


if __name__ == "__main__":
    print(
        resume_text_split(
            """张三
求职意向：Agent 开发工程师

项目经历
AI 模拟面试助手
负责 CLI 问答流程和 JSON 存档
使用 Python、pytest 编写并验证核心功能

技能
了解 Git 和 Linux 常用命令
"""
        )
    )
