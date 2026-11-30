"""Cliente Gemini compartilhado pelo assistente e pela análise de redações."""

import json
import logging
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from accounts.http import ApiError
from django.conf import settings
from django.db import close_old_connections, connection
from django.views.decorators.debug import sensitive_variables

logger = logging.getLogger(__name__)


def release_database_connection():
    # A espera pelo provedor não deve ocupar uma conexão do pool do Supabase.
    if not connection.in_atomic_block:
        close_old_connections()


@sensitive_variables("key", "request", "contents", "payload")
def generate_text(contents, *, instruction, schema=None, max_tokens=2048):
    key = settings.CHAT_BACKEND_TOKEN
    if not key:
        raise ApiError(
            "A IA ainda não está configurada. Avise o responsável pela plataforma.", status=503
        )
    config = {"maxOutputTokens": max_tokens}
    if schema is not None:
        config.update(responseMimeType="application/json", responseJsonSchema=schema)
    payload = {
        "systemInstruction": {"parts": [{"text": instruction}]},
        "contents": contents,
        "generationConfig": config,
    }
    request = Request(
        settings.AI_GATEWAY_URL,
        data=json.dumps(payload, ensure_ascii=False).encode(),
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
    )
    release_database_connection()
    try:
        with urlopen(request, timeout=35) as response:
            data = json.loads(response.read(1_000_001))
    except HTTPError as error:
        logger.warning("Gemini respondeu HTTP %s.", error.code)
        if error.code == 504:
            raise ApiError(
                "A IA demorou para responder. Tente novamente em instantes.", status=504
            ) from None
        if error.code == 429:
            raise ApiError(
                "O limite de uso da IA foi atingido. Tente novamente mais tarde.", status=429
            ) from None
        if error.code in (400, 401, 403, 404):
            raise ApiError(
                "A configuração da IA precisa ser revisada pelo responsável.", status=503
            ) from None
        raise ApiError(
            "A IA está temporariamente indisponível. Tente novamente.", status=503
        ) from None
    except TimeoutError:
        raise ApiError(
            "A IA demorou para responder. Tente novamente em instantes.", status=504
        ) from None
    except (OSError, URLError):
        raise ApiError(
            "Não foi possível conectar à IA. Tente novamente em instantes.", status=503
        ) from None
    except (ValueError, UnicodeError):
        raise ApiError(
            "A IA retornou uma resposta inválida. Tente novamente.", status=502
        ) from None
    try:
        if data.get("promptFeedback", {}).get("blockReason"):
            raise ApiError(
                "A IA não conseguiu analisar esse conteúdo. Revise o texto e tente novamente.",
                status=422,
            )
        candidate = data["candidates"][0]
        reason = candidate.get("finishReason")
        if reason in {"SAFETY", "RECITATION", "BLOCKLIST", "PROHIBITED_CONTENT"}:
            raise ApiError(
                "A IA não conseguiu analisar esse conteúdo. Revise o texto e tente novamente.",
                status=422,
            )
        if reason != "STOP":
            raise ValueError
        answer = "".join(
            part["text"]
            for part in candidate["content"]["parts"]
            if not part.get("thought") and isinstance(part.get("text"), str)
        ).strip()
        if not answer or len(answer) > 30_000:
            raise ValueError
        return answer
    except (AttributeError, KeyError, IndexError, TypeError, ValueError):
        raise ApiError(
            "A IA retornou uma resposta incompleta. Tente novamente.", status=502
        ) from None
