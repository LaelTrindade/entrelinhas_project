"""Configura a credencial do gateway sem exibi-la ou gravar a chave Gemini."""

from getpass import getpass
from pathlib import Path

from dotenv import set_key


def main():
    token = getpass("CHAT_BACKEND_TOKEN fornecido pelo responsável (entrada oculta): ").strip()
    if not 32 <= len(token) <= 200 or any(character.isspace() for character in token):
        raise SystemExit("Informe um token válido, com 32 a 200 caracteres e sem espaços.")
    path = Path(__file__).resolve().parent / ".env"
    path.touch(mode=0o600, exist_ok=True)
    path.chmod(0o600)
    set_key(path, "CHAT_BACKEND_TOKEN", token)
    print("Token salvo no .env privado. Execute npm run ai:check e reinicie a API.")


if __name__ == "__main__":
    main()
