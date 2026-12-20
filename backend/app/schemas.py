from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class Document(BaseModel):
    doc_id: str
    filename: str
    chunks: int


class Chunk(BaseModel):
    doc_id: str
    source: str
    page: int
    text: str


class Message(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=6000)


class Connection(BaseModel):
    provider: Literal[
        "openai",
        "groq",
        "gemini",
        "anthropic",
        "mistral",
        "deepseek",
        "openrouter",
        "ollama",
        "custom",
    ]
    model: str = Field(default="", max_length=256)
    url: str = Field(default="", max_length=1024)


class Chat(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    connection: Connection | None = None
    question: str = Field(min_length=1, max_length=2000)
    top_k: int = Field(default=5, ge=1, le=10)
    history: list[Message] = Field(default_factory=list, max_length=12)
    model: Literal["groq", "gemini"] = "groq"
