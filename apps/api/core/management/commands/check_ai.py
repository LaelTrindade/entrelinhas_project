from accounts.http import ApiError
from django.core.management.base import BaseCommand, CommandError

from core.gemini import generate_text


class Command(BaseCommand):
    help = "Verifica a integração real com Gemini usando uma pergunta sem dados pessoais."

    def handle(self, *args, **options):
        try:
            answer = generate_text(
                [{"role": "user", "parts": [{"text": "Para que serve um parágrafo?"}]}],
                instruction="Responda em português em uma frase curta.",
                max_tokens=256,
            )
        except ApiError as error:
            raise CommandError(f"Gemini: HTTP {error.status}. {error.message}") from None
        self.stdout.write(self.style.SUCCESS("Gemini conectado pela Edge Function do Supabase."))
        self.stdout.write(answer)
