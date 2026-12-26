from pathlib import Path

import pytest

from offerready.resume_storage import (
    ResumeProfile,
    ResumeStorageError,
    load_resume,
    save_resume,
)


def test_save_and_load_roundtrip(tmp_path: Path):
    profile = ResumeProfile(lines=["三年 Python 经验", "熟悉 React"])
    file_path = tmp_path / "resume.json"

    save_resume(profile, file_path)
    loaded = load_resume(file_path)

    assert loaded == profile


def test_load_missing_file_raises(tmp_path: Path):
    with pytest.raises(ResumeStorageError, match="存档不存在"):
        load_resume(tmp_path / "missing.json")


def test_load_broken_json_raises_and_keeps_file(tmp_path: Path):
    file_path = tmp_path / "resume.json"
    file_path.write_text("{ 不是合法 JSON", encoding="utf-8")
    original_bytes = file_path.read_bytes()

    with pytest.raises(ResumeStorageError, match="不是有效的 JSON"):
        load_resume(file_path)

    assert file_path.read_bytes() == original_bytes


def test_save_rejects_blank_lines(tmp_path: Path):
    profile = ResumeProfile(lines=["  ", "正常行"])
    file_path = tmp_path / "resume.json"

    with pytest.raises(ResumeStorageError, match="每一行都不能为空"):
        save_resume(profile, file_path)

    assert not file_path.exists()


def test_save_rejects_non_list_lines(tmp_path: Path):
    profile = ResumeProfile(lines="不是列表")  # type: ignore[arg-type]
    file_path = tmp_path / "resume.json"

    with pytest.raises(ResumeStorageError):
        save_resume(profile, file_path)

    assert not file_path.exists()
