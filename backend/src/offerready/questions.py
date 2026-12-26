def format_question(question, number, total):
    return f"[{number}/{total}] {question['question']}"


def show_question(question, number, total):
    print(format_question(question, number, total))


def show_all_questions(questions):
    res = []
    for i, question in enumerate(questions, start=1):
        res.append(format_question(question, i, len(questions)))
    return res


def show_all_questions_and_wait_input(questions):
    res = ""
    for i, question in enumerate(questions, start=1):
        text = format_question(question, i, len(questions)) + "\n"
        print(text)
        res += text
        user_input = input("请输入内容，按回车结束: ")
        res += user_input + "\n"
    return res
