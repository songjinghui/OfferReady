"""简历画像的 JSON 存档。

原子保存：先写临时文件，完整后再替换正式文件。
加载时做校验，坏存档抛 ResumeStorageError，不覆盖原文件。
"""

import json
import os
from dataclasses import dataclass, field
from pathlib import Path


class ResumeStorageError(Exception):
    """简历存档损坏或格式非法。"""


@dataclass(frozen=True)
class ResumeProfile:
    """按行切分的简历画像，暂不区分技能/项目。"""

    lines: list[str] = field(default_factory=list)


def validate_resume_profile(profile: ResumeProfile) -> None:
    """保存前校验：每行不能全空白。"""
    if not isinstance(profile.lines, list):
        raise ResumeStorageError("存档格式错误：lines 必须是列表")
    if any(not isinstance(line, str) or line.strip() == "" for line in profile.lines):
        raise ResumeStorageError("存档格式错误：每一行都不能为空")


def save_resume(profile: ResumeProfile, path: Path) -> None:
    """原子保存：先写临时文件，成功后替换正式文件。"""
    validate_resume_profile(profile)

    path.parent.mkdir(parents=True, exist_ok=True)
    temp_path = path.with_name(path.name + ".tmp")

    try:
        with open(temp_path, "w", encoding="utf-8") as f:
            json.dump({"lines": profile.lines}, f, ensure_ascii=False, indent=2)
        os.replace(temp_path, path)
    except OSError as exc:
        raise ResumeStorageError(f"保存失败：{exc}") from exc
    finally:
        if temp_path.exists():
            temp_path.unlink()


def load_resume(path: Path) -> ResumeProfile:
    """从 JSON 文件恢复简历画像，坏文件抛 ResumeStorageError。"""
    if not path.exists():
        raise ResumeStorageError(f"存档不存在：{path}")

    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
    except json.JSONDecodeError as exc:
        raise ResumeStorageError("存档已损坏：不是有效的 JSON 文件") from exc
    except OSError as exc:
        raise ResumeStorageError(f"读取失败：{exc}") from exc

    if not isinstance(data, dict) or "lines" not in data:
        raise ResumeStorageError("存档格式错误：缺少 lines 字段")

    try:
        profile = ResumeProfile(lines=list(data["lines"]))
    except (TypeError, ValueError) as exc:
        raise ResumeStorageError("存档格式错误：lines 必须是字符串列表") from exc

    validate_resume_profile(profile)
    return profile
