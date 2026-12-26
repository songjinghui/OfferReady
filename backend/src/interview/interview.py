def save_response(interview_id, question, response):
    pass


def submit_interview(interview_id, question, response):
    if response == "":
        return False
    save_response(interview_id, question, response)
    return True
