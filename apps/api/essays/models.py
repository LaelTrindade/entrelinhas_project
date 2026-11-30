import uuid

from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class Essay(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Rascunho"
        ANALYZED = "ai_analyzed", "Análise demonstrativa"
        PENDING = "pending_review", "Aguardando avaliação"
        EVALUATED = "evaluated", "Avaliada"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student = models.ForeignKey("accounts.Profile", on_delete=models.CASCADE, related_name="essays")
    assigned_teacher = models.ForeignKey(
        "accounts.Profile",
        on_delete=models.PROTECT,
        related_name="assigned_essays",
        null=True,
        blank=True,
    )
    title = models.CharField(max_length=200, blank=True)
    content = models.TextField(max_length=50000, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.DRAFT)
    ai_analysis = models.JSONField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    submitted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-updated_at", "id"]
        verbose_name = "redação"
        verbose_name_plural = "redações"
        indexes = [
            models.Index(fields=["assigned_teacher", "status"], name="essay_teacher_status_idx")
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(
                    status__in=["draft", "ai_analyzed", "pending_review", "evaluated"]
                ),
                name="essays_valid_status",
            ),
            models.CheckConstraint(
                condition=models.Q(status__in=["draft", "ai_analyzed"])
                | (models.Q(assigned_teacher__isnull=False) & models.Q(submitted_at__isnull=False)),
                name="essays_submitted_has_teacher_date",
            ),
        ]

    def __str__(self):
        return self.title or "Redação sem título"


class TeacherEvaluation(models.Model):
    essay = models.OneToOneField(Essay, on_delete=models.CASCADE, related_name="evaluation")
    teacher = models.ForeignKey("accounts.Profile", on_delete=models.PROTECT)
    grade = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
    )
    general_comments = models.TextField(max_length=10000)
    strengths = models.JSONField(default=list)
    improvements = models.JSONField(default=list)
    recommendations = models.TextField(max_length=10000, blank=True)
    evaluated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "avaliação de redação"
        verbose_name_plural = "avaliações de redação"
        constraints = [
            models.CheckConstraint(
                condition=models.Q(grade__isnull=True)
                | (models.Q(grade__gte=0) & models.Q(grade__lte=100)),
                name="essays_grade_between_zero_and_hundred",
            )
        ]
