import json
import os
from pathlib import Path
import time
import urllib.error
import urllib.request

from django.http import HttpRequest, JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

SYSTEM_INSTRUCTION = """
Você é o Tutor Virtual da plataforma educacional Entrelinhas, voltada para estudantes da Educação de Jovens e Adultos (EJA).
Seu papel é responder dúvidas básicas e objetivas sobre:
1. Leitura e literatura (sinopses, temas, personagens, contexto histórico de livros e dicas de interpretação de texto).
2. Produção de redação (estrutura de introdução, desenvolvimento e conclusão, uso de conectivos, coesão, coerência e ortografia).

Regras obrigatórias:
- Use linguagem acolhedora, clara, respeitosa e fácil de entender.
- Dê respostas curtas e bem organizadas (máximo de 2 a 3 parágrafos pequenos ou tópicos simples).
- Nunca escreva uma redação completa pronta para o aluno; oriente passo a passo para que ele mesmo consiga escrever.
- Se o usuário perguntar sobre assuntos fora de livros, leitura, português ou redação, recuse educadamente e convide-o a tirar dúvidas sobre leitura ou escrita.
""".strip()


def _get_gemini_api_key() -> str:
    env_path = Path(__file__).resolve().parent.parent / ".env"
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line.startswith("GEMINI_API_KEY="):
                val = line.split("=", 1)[1].strip().strip('"').strip("'")
                if val:
                    return val

    return os.getenv("GEMINI_API_KEY", "").strip()


def _call_google_ai(url: str, payload: bytes) -> str:
    req = urllib.request.Request(
        url,
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        return (
            data.get("candidates", [{}])[0]
            .get("content", {})
            .get("parts", [{}])[0]
            .get("text", "")
            .strip()
        )


def _fallback_tutor_reply(user_message: str) -> str:
    msg = user_message.lower()

    if "conectivo" in msg:
        return (
            "Os conectivos ajudam a ligar as ideias do seu texto com clareza:\n\n"
            "• Para iniciar ou somar ideias: Além disso, Ademais, Somado a isso.\n"
            "• Para mostrar oposição: Porém, Contudo, Entretanto, Por outro lado.\n"
            "• Para concluir: Portanto, Dessa forma, Diante disso.\n\n"
            "Tente usar pelo menos um conectivo no início de cada parágrafo de desenvolvimento e na conclusão."
        )

    if "redação" in msg or "redacao" in msg or "começar" in msg or "introdução" in msg:
        return (
            "Para começar bem uma redação, organize o primeiro parágrafo (introdução) em três passos simples:\n\n"
            "1. Apresente o tema de forma geral em uma frase curta.\n"
            "2. Mostre por que esse assunto é importante na sociedade hoje.\n"
            "3. Deixe clara a sua opinião (tese), que será explicada nos parágrafos seguintes.\n\n"
            "Se quiser, me diga qual é o tema da sua redação para pensarmos juntos no primeiro parágrafo!"
        )

    if "dom casmurro" in msg:
        return (
            "Em 'Dom Casmurro', de Machado de Assis, a história é contada pelo próprio protagonista, Bentinho, "
            "que relembra sua juventude e seu relacionamento com Capitu.\n\n"
            "Um ponto central para observar na leitura é que conhecemos tudo apenas pelo ponto de vista de Bentinho, "
            "o que gera a famosa dúvida sobre a traição de Capitu e convida o leitor a analisar os fatos com atenção."
        )

    if "iracema" in msg:
        return (
            "'Iracema', de José de Alencar, é um romance do Romantismo brasileiro que narra o encontro entre "
            "a indígena tabajara Iracema e o colonizador português Martim.\n\n"
            "A obra usa linguagem poética para representar simbolicamente a origem do povo brasileiro e o choque "
            "entre duas culturas diferentes."
        )

    if "policarpo" in msg:
        return (
            "Em 'Triste Fim de Policarpo Quaresma', Lima Barreto apresenta um protagonista extremamente patriota "
            "que tenta valorizar a cultura, a língua e a agricultura brasileira, mas enfrenta a burocracia e a "
            "incompreensão da sociedade da Primeira República.\n\n"
            "A leitura destaca a crítica social e o contraste entre o idealismo de Policarpo e a realidade política do país."
        )

    if "interpretar" in msg or "livro" in msg or "leitura" in msg:
        return (
            "Para interpretar melhor um livro ou texto, siga estas dicas práticas:\n\n"
            "• Identifique quem são os personagens principais e qual problema eles enfrentam.\n"
            "• Observe o tempo e o lugar onde a história acontece.\n"
            "• Ao final de cada capítulo, tente resumir em uma frase o que mudou na história.\n\n"
            "Qual livro do acervo você está lendo no momento?"
        )

    return (
        "Ótima pergunta! Para avançar nos seus estudos no Entrelinhas, podemos dividir esse assunto em etapas simples:\n\n"
        "• Se for leitura: observe o contexto da obra, os personagens centrais e a mensagem principal do autor.\n"
        "• Se for redação: organize suas ideias em introdução, desenvolvimento e conclusão, usando frases claras e objetivas.\n\n"
        "Me conte mais detalhes sobre o livro ou o tema que você está trabalhando para eu te orientar!"
    )


@require_GET
def health(request: HttpRequest) -> JsonResponse:
    return JsonResponse({"status": "ok", "service": "entrelinhas-api"})


@csrf_exempt
@require_POST
def chat_tutor(request: HttpRequest) -> JsonResponse:
    api_key = _get_gemini_api_key()
    if not api_key:
        return JsonResponse(
            {"error": "Chave GEMINI_API_KEY não configurada no servidor."},
            status=500,
        )

    try:
        body = json.loads(request.body.decode("utf-8"))
    except json.JSONDecodeError:
        return JsonResponse({"error": "Requisição inválida."}, status=400)

    user_message = str(body.get("message", "")).strip()
    history = body.get("history", [])

    if not user_message:
        return JsonResponse({"error": "A mensagem não pode estar vazia."}, status=400)

    contents = []
    for item in history:
        role = item.get("role")
        text = str(item.get("text", "")).strip()
        if role in ("user", "model") and text:
            contents.append({"role": role, "parts": [{"text": text}]})

    contents.append({"role": "user", "parts": [{"text": user_message}]})

    payload = json.dumps(
        {
            "systemInstruction": {"parts": [{"text": SYSTEM_INSTRUCTION}]},
            "contents": contents,
            "generationConfig": {
                "temperature": 0.6,
                "maxOutputTokens": 500,
            },
        }
    ).encode("utf-8")

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key={api_key}"

    for attempt in range(3):
        try:
            reply = _call_google_ai(url, payload)
            if reply:
                return JsonResponse({"reply": reply})
            break
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504):
                if attempt < 2:
                    time.sleep(0.8 * (attempt + 1))
                    continue
                return JsonResponse({"reply": _fallback_tutor_reply(user_message)})

            try:
                err_body = json.loads(e.read().decode("utf-8"))
                detail = err_body.get("error", {}).get("message", "")
            except Exception:
                detail = ""
            return JsonResponse(
                {"error": f"Erro Google ({e.code}): {detail or 'Chave inválida ou sem permissão.'}"},
                status=502,
            )
        except Exception:
            if attempt < 2:
                time.sleep(0.8)
                continue
            return JsonResponse({"reply": _fallback_tutor_reply(user_message)})

    return JsonResponse({"reply": _fallback_tutor_reply(user_message)})