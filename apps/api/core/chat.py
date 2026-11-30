from accounts.http import ApiError, api_view, read_json
from accounts.models import Profile
from django.core.cache import cache
from django.http import JsonResponse

from .gemini import generate_text
from .models import ChatTurn


def generate_reply(contents):
    return generate_text(
        contents,
        instruction=(
            "Você é o assistente de estudos do Entrelinhas para jovens e adultos da EJA. "
            "Responda em português do Brasil, com linguagem clara, respeitosa e sem infantilizar. "
            "Ajude a compreender leituras e desenvolver a escrita com exemplos e perguntas. "
            "Você só tem acesso às mensagens desta conversa. Não invente dados do aluno. "
            "Use texto simples, com respostas de até 600 palavras."
        ),
    )


@api_view(["GET", "POST"], authenticated=True)
def chat(request):
    if request.account_profile.role != Profile.Role.STUDENT:
        raise ApiError("O assistente de estudos é exclusivo para alunos.", status=403)
    turns = ChatTurn.objects.filter(profile=request.account_profile)
    if request.method == "GET":
        recent = list(turns.order_by("-id").values("id", "question", "answer")[:50])
        return JsonResponse({"turns": recent[::-1]})
    data = read_json(request, ["question"])
    question = data.get("question")
    if not isinstance(question, str) or not 1 <= len(question.strip()) <= 2000:
        raise ApiError("Escreva uma pergunta de até 2.000 caracteres.")
    question = question.strip()
    cooldown = f"chat:{request.account_profile.pk}"
    if not cache.add(cooldown, True, timeout=5):
        raise ApiError("Aguarde alguns segundos antes de enviar novamente.", status=429)
    history = []
    history_bytes = len(question.encode())
    for turn in turns.order_by("-id")[:6]:
        turn_bytes = len(turn.question.encode()) + len(turn.answer.encode())
        if history_bytes + turn_bytes > 100_000:
            break
        history.append(turn)
        history_bytes += turn_bytes
    contents = []
    for turn in reversed(history):
        contents.append({"role": "user", "parts": [{"text": turn.question}]})
        contents.append({"role": "model", "parts": [{"text": turn.answer}]})
    contents.append({"role": "user", "parts": [{"text": question}]})
    answer = generate_reply(contents)
    turn = turns.create(profile=request.account_profile, question=question, answer=answer)
    return JsonResponse({"id": turn.pk, "question": question, "answer": answer}, status=201)
