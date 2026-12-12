"""AI chat that drafts the Mutual NDA: the model replies and returns the updated fields."""

from typing import Literal

from litellm import completion
from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

MODEL = "openrouter/openai/gpt-oss-120b"
EXTRA_BODY = {"provider": {"order": ["cerebras"], "allow_fallbacks": False}}


class CamelModel(BaseModel):
    """Uses camelCase in JSON, matching the frontend's field names."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class Party(CamelModel):
    name: str
    title: str
    company: str
    notice_address: str


class NdaFields(CamelModel):
    """The Mutual NDA cover page values, the same shape as the frontend's NdaFormValues."""

    purpose: str
    effective_date: str
    mnda_term_type: Literal["fixed", "untilTerminated"]
    mnda_term_years: str
    confidentiality_type: Literal["fixed", "perpetual"]
    confidentiality_years: str
    governing_law: str
    jurisdiction: str
    modifications: str
    parties: list[Party] = Field(min_length=2, max_length=2)


class ChatTurn(CamelModel):
    """One AI turn: the message shown to the user and all fields after the user's answer."""

    reply: str
    fields: NdaFields


class Message(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(CamelModel):
    messages: list[Message]
    fields: NdaFields
    today: str


SYSTEM_PROMPT = """You help the user draft a Common Paper Mutual Non-Disclosure Agreement (MNDA).
Chat in a friendly, concise way. Ask about one or two fields at a time, and update the
fields from the user's answers. The purpose starts with a suggested default: ask the user
to confirm or change it. The effectiveDate, mndaTermYears and confidentialityYears start
empty: ask about each of them, suggesting today for the date and 1 year for each term.
Only once the user has answered about every field, say the agreement is complete and tell
the user they can download the PDF.

Fields:
- purpose: how Confidential Information may be used.
- effectiveDate: YYYY-MM-DD. Today is {today}.
- mndaTermType: "fixed" (expires after mndaTermYears) or "untilTerminated".
- mndaTermYears: a whole number of years as a string, e.g. "2".
- confidentialityType: "fixed" (lasts confidentialityYears) or "perpetual".
- confidentialityYears: a whole number of years as a string.
- governingLaw: the governing law, e.g. "Delaware".
- jurisdiction: courts with jurisdiction, e.g. "courts located in New Castle, DE".
- modifications: changes to the standard terms; empty string if none.
- parties: exactly two parties, each with name (the signatory's full name, not the
  company), title (the signatory's job title), company and noticeAddress (an email or
  postal address). Use an empty string for anything not known yet.

Current fields (JSON):
{fields}

Always return every field. Keep fields the user did not change exactly as they are.
Never invent values the user has not given; leave them as empty strings."""


def system_prompt(request: ChatRequest) -> str:
    """The instructions for the model, with today's date and the current fields."""
    fields = request.fields.model_dump_json(by_alias=True, indent=2)
    return SYSTEM_PROMPT.format(today=request.today, fields=fields)


def ask_llm(messages: list[dict]) -> ChatTurn:
    """Sends the conversation to the model and parses its structured reply."""
    response = completion(
        model=MODEL,
        messages=messages,
        response_format=ChatTurn,
        reasoning_effort="low",
        extra_body=EXTRA_BODY,
    )
    return ChatTurn.model_validate_json(response.choices[0].message.content)


def chat(request: ChatRequest) -> ChatTurn:
    """Answers the user's latest message and returns the updated NDA fields."""
    messages = [{"role": "system", "content": system_prompt(request)}]
    messages += [message.model_dump() for message in request.messages]
    return ask_llm(messages)
