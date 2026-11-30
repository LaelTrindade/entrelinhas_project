import uuid

from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.hashers import make_password
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction

from .http import ApiError
from .models import ClassGroup, ClassMembership, Profile


def string_field(data, field, *, required=True, limit=150, strip=True):
    value = data.get(field, "")
    if not isinstance(value, str):
        raise ApiError(
            "Verifique os campos informados.", fields={field: ["Informe um texto válido."]}
        )
    value = value.strip() if strip else value
    if (required and not value) or len(value) > limit:
        message = "Este campo é obrigatório." if not value else f"Use no máximo {limit} caracteres."
        raise ApiError("Verifique os campos informados.", fields={field: [message]})
    return value


def normalized_email(data):
    email = string_field(data, "email", limit=254).lower()
    try:
        validate_email(email)
    except ValidationError as error:
        raise ApiError("Informe um e-mail válido.", fields={"email": error.messages}) from error
    return email


def duplicate_email():
    return ApiError(
        "Este e-mail já está cadastrado.",
        status=409,
        fields={"email": ["Este e-mail já está cadastrado."]},
    )


def create_account(data):
    name = string_field(data, "name")
    email = normalized_email(data)
    password = string_field(data, "password", limit=128, strip=False)
    role = string_field(data, "role", limit=7)
    if role not in Profile.Role.values:
        raise ApiError("Selecione aluno ou professor.", fields={"role": ["Perfil inválido."]})
    subject_area = string_field(data, "subjectArea", required=role == Profile.Role.TEACHER)
    code = string_field(data, "classCode", required=False, limit=32).upper()
    if role == Profile.Role.STUDENT and subject_area:
        raise ApiError("Área de atuação é exclusiva de professores.")
    if role == Profile.Role.TEACHER and code:
        raise ApiError("O vínculo de professores com turmas é feito pela administração.")
    class_group = None
    if code:
        class_group = ClassGroup.objects.filter(code=code, is_active=True).first()
        if class_group is None:
            raise ApiError(
                "Código de turma inválido ou inativo.",
                fields={"classCode": ["Confira o código com seu professor."]},
            )
    if Profile.objects.filter(email__iexact=email).exists():
        raise duplicate_email()
    user = get_user_model()(username=f"account-{uuid.uuid4()}", email=email, first_name=name)
    try:
        validate_password(password, user=user)
    except ValidationError as error:
        raise ApiError(
            "Escolha uma senha mais segura.", fields={"password": error.messages}
        ) from error
    try:
        with transaction.atomic():
            user.set_password(password)
            user.save()
            profile = Profile.objects.create(
                user=user, name=name, email=email, role=role, subject_area=subject_area
            )
            if class_group:
                ClassMembership.objects.create(profile=profile, class_group=class_group)
    except IntegrityError as error:
        if Profile.objects.filter(email__iexact=email).exists():
            raise duplicate_email() from error
        raise
    return profile


def authenticate_account(request, data):
    email = normalized_email(data)
    password = string_field(data, "password", limit=128, strip=False)
    remember_me = data.get("rememberMe", False)
    if not isinstance(remember_me, bool):
        raise ApiError(
            "A opção lembrar de mim deve ser verdadeira ou falsa.",
            fields={"rememberMe": ["Informe um booleano."]},
        )
    profile = Profile.objects.select_related("user").filter(email=email).first()
    if profile is None:
        # Similar password-hashing work for unknown and known accounts.
        make_password(password)
        user = None
    else:
        user = authenticate(request, username=profile.user.username, password=password)
    if user is None:
        raise ApiError("E-mail ou senha inválidos.", status=401)
    return profile, remember_me


def update_profile(profile, data):
    if not data:
        raise ApiError("Informe ao menos um campo para atualizar.")
    name = string_field(data, "name") if "name" in data else profile.name
    email = normalized_email(data) if "email" in data else profile.email
    subject_area = profile.subject_area
    if "subjectArea" in data:
        if profile.role != Profile.Role.TEACHER:
            raise ApiError("Área de atuação é exclusiva de professores.")
        subject_area = string_field(data, "subjectArea")
    if Profile.objects.filter(email__iexact=email).exclude(pk=profile.pk).exists():
        raise duplicate_email()
    try:
        with transaction.atomic():
            profile.name = name
            profile.email = email
            profile.subject_area = subject_area
            profile.save(update_fields=["name", "email", "subject_area"])
            profile.user.email = email
            profile.user.first_name = name
            profile.user.save(update_fields=["email", "first_name"])
    except IntegrityError as error:
        if Profile.objects.filter(email__iexact=email).exclude(pk=profile.pk).exists():
            raise duplicate_email() from error
        raise
    return profile
