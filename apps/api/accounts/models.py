import secrets
import uuid

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import RegexValidator
from django.db import models
from django.db.models.functions import Lower


def profile_id():
    return str(uuid.uuid4())


def class_code():
    return secrets.token_hex(6).upper()


class Profile(models.Model):
    class Role(models.TextChoices):
        STUDENT = "student", "Aluno"
        TEACHER = "teacher", "Professor"

    id = models.CharField(primary_key=True, max_length=64, default=profile_id, editable=False)
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile"
    )
    name = models.CharField("nome", max_length=150)
    email = models.EmailField("e-mail", unique=True)
    role = models.CharField("perfil", max_length=7, choices=Role.choices)
    subject_area = models.CharField("área de atuação", max_length=150, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name", "id"]
        verbose_name = "perfil"
        verbose_name_plural = "perfis"
        constraints = [
            models.UniqueConstraint(Lower("email"), name="accounts_profile_email_lower_unique"),
            models.CheckConstraint(
                condition=models.Q(role__in=["student", "teacher"]),
                name="accounts_profile_valid_role",
            ),
        ]

    def clean(self):
        super().clean()
        self.email = self.email.strip().lower()
        self.name = self.name.strip()
        if not self.name:
            raise ValidationError({"name": "Informe o nome completo."})
        if self.role == self.Role.TEACHER and not self.subject_area.strip():
            raise ValidationError({"subject_area": "Informe a área de atuação do professor."})
        if self.role == self.Role.STUDENT and self.subject_area:
            raise ValidationError({"subject_area": "Área de atuação é exclusiva de professores."})

    def save(self, *args, **kwargs):
        self.email = self.email.strip().lower()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.name} ({self.get_role_display()})"


class ClassGroup(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField("nome", max_length=150)
    code = models.CharField(
        "código de matrícula",
        max_length=32,
        default=class_code,
        unique=True,
        validators=[
            RegexValidator(
                r"^[A-Z0-9][A-Z0-9_-]{3,31}$",
                "Use de 4 a 32 letras, números, hífens ou sublinhados.",
            )
        ],
    )
    is_active = models.BooleanField("ativa", default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name", "id"]
        verbose_name = "turma"
        verbose_name_plural = "turmas"

    def clean(self):
        super().clean()
        self.code = self.code.strip().upper()
        self.name = self.name.strip()
        if not self.name:
            raise ValidationError({"name": "Informe o nome da turma."})

    def save(self, *args, **kwargs):
        self.code = self.code.strip().upper()
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class ClassMembership(models.Model):
    profile = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="memberships", verbose_name="perfil"
    )
    class_group = models.ForeignKey(
        ClassGroup, on_delete=models.CASCADE, related_name="memberships", verbose_name="turma"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "vínculo com turma"
        verbose_name_plural = "vínculos com turmas"
        constraints = [
            models.UniqueConstraint(
                fields=["profile", "class_group"], name="accounts_membership_unique"
            )
        ]

    def __str__(self):
        return f"{self.profile.name} — {self.class_group.name}"
