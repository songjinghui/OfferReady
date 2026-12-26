from dataclasses import dataclass


@dataclass
class ResumeProfile:
    skills: list[str]
    projects: list[str]


@dataclass
class InterviewConfig:
    question_count: int
    max_followups: int
    focus_area: list[str]
