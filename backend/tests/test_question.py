from offerready.questions import (
    format_question,
    show_all_questions,
    show_all_questions_and_wait_input,
)
from unittest.mock import patch

QUESTIONS = [
    {
        "id": "q1",
        "question": "Python 中列表和字典分别适合保存什么数据？",
        "reference_points": ["列表有序", "字典通过键查找", "结合使用场景说明"],
    },
    {
        "id": "q2",
        "question": "为什么程序重启后，只保存当前题号还不够？",
        "reference_points": ["原始回答", "追问状态", "配置和画像"],
    },
    {
        "id": "q3",
        "question": "你会怎样测试一个空 JD 输入？",
        "reference_points": ["明确预期", "断言拒绝创建", "确认没有残缺存档"],
    },
]


def test_format_question():
    question = {
        "id": "q1",
        "question": "Python 中列表和字典分别适合保存什么数据？",
    }

    assert format_question(question, 1, 3) == (
        "[1/3] Python 中列表和字典分别适合保存什么数据？"
    )


def test_show_all_questions():
    print(show_all_questions(QUESTIONS))
    assert show_all_questions(QUESTIONS) == [
        "[1/3] Python 中列表和字典分别适合保存什么数据？",
        "[2/3] 为什么程序重启后，只保存当前题号还不够？",
        "[3/3] 你会怎样测试一个空 JD 输入？",
    ]


def test_show_all_questions_and_wait_input():
    with patch("builtins.input", side_effect=["alice", "25", "33"]):
        assert show_all_questions_and_wait_input(QUESTIONS) == (
            "[1/3] Python 中列表和字典分别适合保存什么数据？\n"
            + "alice\n"
            + "[2/3] 为什么程序重启后，只保存当前题号还不够？\n"
            + "25\n"
            + "[3/3] 你会怎样测试一个空 JD 输入？\n"
            + "33\n"
        )
