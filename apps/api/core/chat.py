import json
import os
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from accounts.http import ApiError, api_view, read_json
from accounts.models import Profile
from django.core.cache import cache
from django.http import JsonResponse

from .models import ChatTurn

EDGE_URL = "https://fvvmccpcgwwdqferxnfo.supabase.co/functions/v1/entrelinhas-chat"


def generate_reply(contents):
    token = os.environ.get("CHAT_BACKEND_TOKEN")
    if not token:
        raise ApiError("O assistente ainda não está configurado.", status=503)
    request = Request(
        EDGE_URL,
        data=json.dumps({"contents": contents}).encode(),
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
    )
    try:
        with urlopen(request, timeout=40) as response:
            answer = json.load(response)["answer"]
            if not isinstance(answer, str) or not answer.strip():
                raise ValueError
            return answer
    except HTTPError as error:
        if error.code == 429:
            raise ApiError("Limite do assistente atingido. Tente mais tarde.", status=429) from None
        if error.code == 422:
            raise ApiError("Tente reformular a pergunta.", status=422) from None
        raise ApiError("O assistente está indisponível. Tente novamente.", status=503) from None
    except (OSError, URLError, ValueError, KeyError, TypeError):
        raise ApiError("Falha ao receber a resposta. Tente novamente.", status=502) from None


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
    contents = []
    for turn in reversed(list(turns.order_by("-id")[:6])):
        contents.append({"role": "user", "parts": [{"text": turn.question}]})
        contents.append({"role": "model", "parts": [{"text": turn.answer}]})
    contents.append({"role": "user", "parts": [{"text": question}]})
    answer = generate_reply(contents)
    turn = turns.create(profile=request.account_profile, question=question, answer=answer)
    return JsonResponse({"id": turn.pk, "question": question, "answer": answer}, status=201)
