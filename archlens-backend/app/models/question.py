from pydantic import BaseModel


class Question(BaseModel):
    question_id: str
    service_label: str
    context: str
    text: str
    options: list[str]
    required: bool = True


class QuestionAnswer(BaseModel):
    question_id: str
    selected_option: str


class AnswersPayload(BaseModel):
    answers: list[QuestionAnswer]
