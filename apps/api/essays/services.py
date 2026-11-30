from decimal import Decimal, InvalidOperation

from accounts.http import ApiError
from accounts.models import Profile
from accounts.selectors import profiles_visible_to
from django.core.cache import cache
from django.db import transaction
from django.utils import timezone
from notifications.services import notify

from .analysis import analyze_text
from .models import Essay, TeacherEvaluation
from .selectors import parse_essay_id, teachers_for


def invalid(field, message):
    raise ApiError("Confira os dados da redação.", fields={field: [message]})


def text(value, field, limit, *, required=False):
    if not isinstance(value, str):
        invalid(field, "Informe um texto válido.")
    value = value.strip()
    if len(value) > limit:
        invalid(field, f"Use no máximo {limit} caracteres.")
    if required and not value:
        invalid(field, "Este campo é obrigatório.")
    return value


def ensure_student(profile):
    if profile.role != Profile.Role.STUDENT:
        raise ApiError("Somente alunos podem escrever redações.", status=403)


def teacher_for(student, teacher_id):
    teacher_id = text(teacher_id, "assignedTeacherId", 64)
    if not teacher_id:
        return None
    teacher = teachers_for(student).filter(pk=teacher_id).first()
    if teacher is None:
        invalid("assignedTeacherId", "Escolha um professor ativo de uma das suas turmas.")
    return teacher


def owned_essay(profile, essay_id):
    ensure_student(profile)
    essay = (
        Essay.objects.select_for_update()
        .filter(pk=parse_essay_id(essay_id), student=profile)
        .first()
    )
    if essay is None:
        raise ApiError("Redação não encontrada.", status=404)
    return essay


def ensure_editable(essay):
    if essay.status not in {Essay.Status.DRAFT, Essay.Status.ANALYZED}:
        raise ApiError("A redação está bloqueada para edição após o envio.", status=409)


def validate_draft(essay, data):
    old_text = (essay.title, essay.content)
    if "title" in data:
        essay.title = text(data["title"], "title", 200)
    if "content" in data:
        essay.content = text(data["content"], "content", 50000)
    if not essay.title and not essay.content:
        invalid("content", "Escreva um título ou um trecho do texto antes de salvar.")
    if "assignedTeacherId" in data:
        essay.assigned_teacher = teacher_for(essay.student, data["assignedTeacherId"])
    if old_text != (essay.title, essay.content):
        essay.ai_analysis = None
        essay.status = Essay.Status.DRAFT


@transaction.atomic
def create_essay(profile, data):
    ensure_student(profile)
    essay = Essay(student=profile)
    validate_draft(essay, data)
    essay.save()
    return essay


@transaction.atomic
def update_essay(profile, essay_id, data):
    essay = owned_essay(profile, essay_id)
    ensure_editable(essay)
    validate_draft(essay, data)
    essay.save()
    return essay


def validate_ready(essay):
    if not essay.title.strip():
        invalid("title", "Informe o título da redação.")
    if len(essay.content.split()) < 20:
        invalid("content", "Escreva pelo menos 20 palavras.")


def analyze_essay(profile, essay_id):
    with transaction.atomic():
        essay = owned_essay(profile, essay_id)
        ensure_editable(essay)
        validate_ready(essay)
        if essay.ai_analysis and essay.ai_analysis.get("provider") == "gemini":
            return essay
        revision = essay.updated_at
    if not cache.add(f"essay-analysis:{profile.pk}", True, timeout=10):
        raise ApiError("Aguarde alguns segundos antes de analisar novamente.", status=429)
    # A chamada externa ocorre sem transação ou bloqueio da redação.
    analysis = analyze_text(essay.title, essay.content)
    with transaction.atomic():
        essay = owned_essay(profile, essay_id)
        ensure_editable(essay)
        if essay.updated_at != revision:
            raise ApiError("A redação mudou durante a análise. Analise a versão atual.", status=409)
        essay.ai_analysis = analysis
        essay.status = Essay.Status.ANALYZED
        essay.save(update_fields=["ai_analysis", "status", "updated_at"])
        return essay


@transaction.atomic
def submit_essay(profile, essay_id):
    essay = owned_essay(profile, essay_id)
    if essay.status in {Essay.Status.PENDING, Essay.Status.EVALUATED}:
        return essay
    validate_ready(essay)
    teacher = teacher_for(profile, essay.assigned_teacher_id or "")
    if teacher is None:
        invalid("assignedTeacherId", "Escolha um professor antes de enviar a redação.")
    essay.status = Essay.Status.PENDING
    essay.submitted_at = timezone.now()
    essay.save(update_fields=["status", "submitted_at", "updated_at"])
    notify(
        [teacher],
        title="Nova redação enviada",
        message=f'{profile.name} enviou "{essay.title}" para avaliação.',
        link_to=f"/professor/redacoes/{essay.pk}",
    )
    return essay


def feedback_items(value, field):
    if not isinstance(value, list) or len(value) > 20:
        invalid(field, "Envie uma lista com até 20 itens.")
    return [text(item, field, 1000, required=True) for item in value]


def feedback_grade(value):
    if value is None:
        return None
    if isinstance(value, bool) or not isinstance(value, int | float):
        invalid("grade", "Informe uma nota numérica de 0 a 100.")
    try:
        grade = Decimal(str(value))
        if not grade.is_finite() or not 0 <= grade <= 100:
            raise InvalidOperation
        if grade.as_tuple().exponent < -2:
            invalid("grade", "Use no máximo duas casas decimais.")
        return grade
    except InvalidOperation:
        invalid("grade", "Informe uma nota de 0 a 100.")


@transaction.atomic
def evaluate_essay(profile, essay_id, data):
    if profile.role != Profile.Role.TEACHER:
        raise ApiError("Somente professores podem avaliar redações.", status=403)
    essay = (
        Essay.objects.select_for_update()
        .filter(
            pk=parse_essay_id(essay_id),
            assigned_teacher=profile,
            student__in=profiles_visible_to(profile).filter(role=Profile.Role.STUDENT),
            status__in=[Essay.Status.PENDING, Essay.Status.EVALUATED],
        )
        .first()
    )
    if essay is None:
        raise ApiError("Redação não encontrada.", status=404)
    feedback = {
        "teacher": profile,
        "grade": feedback_grade(data.get("grade")),
        "general_comments": text(
            data.get("generalComments"), "generalComments", 10000, required=True
        ),
        "strengths": feedback_items(data.get("strengths", []), "strengths"),
        "improvements": feedback_items(data.get("improvements", []), "improvements"),
        "recommendations": text(data.get("recommendations", ""), "recommendations", 10000),
    }
    existing = TeacherEvaluation.objects.filter(essay=essay).first()
    if (
        existing
        and essay.status == Essay.Status.EVALUATED
        and all(getattr(existing, key) == value for key, value in feedback.items())
    ):
        return essay
    TeacherEvaluation.objects.update_or_create(essay=essay, defaults=feedback)
    essay.status = Essay.Status.EVALUATED
    essay.save(update_fields=["status", "updated_at"])
    notify(
        [essay.student],
        title="Sua redação foi avaliada!",
        message=f'{profile.name} enviou o feedback de "{essay.title}".',
        link_to=f"/aluno/redacoes/{essay.pk}",
    )
    return essay
