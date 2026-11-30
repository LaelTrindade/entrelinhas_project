"""Diagnóstico demonstrativo por regras; não representa um modelo de IA externo."""

import math
import re

from django.utils import timezone


def analyze_text(title, content):
    title, content = title.strip(), content.strip()
    words = content.split()
    sentences = [part.strip() for part in re.split(r"[.!?]+", content) if len(part.strip()) > 3]
    paragraphs = [part.strip() for part in re.split(r"\n+", content) if len(part.strip()) > 15]
    connectives = re.findall(
        r"\b(portanto|além disso|contudo|entretanto|todavia|desse modo|dessa forma|"
        r"por outro lado|assim|nesse contexto|primeiramente|em suma|por fim)\b",
        content,
        flags=re.IGNORECASE,
    )
    starts_capital = bool(re.match(r"[A-ZÁÉÍÓÚÂÊÔÃÕÇ]", content))
    ends_punctuation = bool(re.search(r"[.!?]$", content))
    lowercase_after_period = bool(re.search(r"\.\s+[a-záéíóúâêôãõç]", content))
    unique_words = {re.sub(r"[^a-záéíóúâêôãõç]", "", word.lower()) for word in words}
    ratio = len(unique_words) / len(words) if words else 0
    criteria = {
        "orthography": 86 if len(words) >= 30 else 75,
        "grammar": (88 if not lowercase_after_period else 78)
        if starts_capital and ends_punctuation
        else 66,
        "cohesion": 92 if len(connectives) >= 3 else 80 if connectives else 62,
        "coherence": 88
        if len(title) >= 4 and len(paragraphs) >= 2 and len(words) >= 50
        else 76
        if len(title) >= 4 and len(words) >= 30
        else 64,
        "structure": 90 if len(paragraphs) >= 3 else 74 if len(paragraphs) == 2 else 58,
        "argumentation": 88
        if len(words) >= 140
        else 78
        if len(words) >= 80
        else 66
        if len(words) >= 40
        else 52,
        "clarity": 86 if len(sentences) >= 3 and ratio >= 0.45 else 74,
    }
    strengths = [
        "Boa organização estrutural com divisão clara entre introdução, "
        "desenvolvimento e conclusão."
        if len(paragraphs) >= 3
        else "Apresentação direta da ideia principal logo no início do texto.",
        "Uso adequado de conectivos e operadores argumentativos para ligar as ideias."
        if len(connectives) >= 2
        else "Linguagem acessível e objetiva, facilitando a compreensão do leitor.",
    ]
    if len(words) >= 90:
        strengths.append("Bom desenvolvimento textual, explorando o tema com profundidade.")
    improvements = []
    if len(paragraphs) < 3:
        improvements.append(
            "Estruture o texto em pelo menos 3 parágrafos "
            "(introdução, desenvolvimento e conclusão)."
        )
    if len(connectives) < 2:
        improvements.append(
            "Utilize mais conectivos entre os parágrafos "
            '(ex: "Além disso", "Nesse contexto", "Portanto").'
        )
    if lowercase_after_period or not ends_punctuation:
        improvements.append(
            "Revise o uso de letras maiúsculas após ponto final e a pontuação "
            "no encerramento dos parágrafos."
        )
    if len(words) < 80:
        improvements.append(
            "Amplie seus argumentos com exemplos do cotidiano para fortalecer seu ponto de vista."
        )
    if not improvements:
        improvements.append(
            "Experimente incluir um dado ou referência cultural/literária "
            "para enriquecer ainda mais sua argumentação."
        )
    return {
        "score": math.floor(sum(criteria.values()) / 7 + 0.5),
        "criteria": criteria,
        "strengths": strengths,
        "improvements": improvements,
        "suggestions": [
            "Releia sua redação com calma antes de enviar ao professor para verificar "
            "a fluidez entre as frases.",
            "Confira se o parágrafo final retoma e conclui a reflexão proposta no título.",
        ],
        "generalNotes": "Análise demonstrativa gerada por regras locais para apoiar sua revisão. "
        "Esta ferramenta auxilia no aprimoramento da escrita e não substitui "
        "a avaliação pedagógica do professor.",
        "analyzedAt": timezone.now().isoformat(),
    }
