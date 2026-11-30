"""Isolamento dos testes: nunca usa credenciais de IA do .env local."""

from .settings import *  # noqa: F403

CHAT_BACKEND_TOKEN = "credencial-ficticia-do-gateway-de-testes"
AI_GATEWAY_URL = os.environ.get("GEMINI_TEST_BASE_URL", "http://127.0.0.1:1") + "/entrelinhas-chat"  # noqa: F405
