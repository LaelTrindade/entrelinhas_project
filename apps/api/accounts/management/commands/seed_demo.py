"""Cria contas locais de demonstração sem substituir contas existentes."""

from uuid import uuid4

from accounts.models import ClassGroup, ClassMembership, Profile
from config.database import is_loopback
from django.conf import settings
from django.contrib.auth.models import User
from django.core.management.base import BaseCommand, CommandError
from django.db import connection, transaction
from library.demo import seed_catalog

DEMO_PASSWORD = "EntrelinhasDemo2026!"

CLASSES = [
    ("EJA-DEMO", "EJA Ensino Médio - Etapa II (Noturno)"),
    ("EJA-FUND", "EJA Ensino Fundamental - Fase IV"),
    ("EJA-MEDIO", "EJA Ensino Médio - Etapa I (Noturno)"),
]
ACCOUNTS = [
    ("student-1", "Carlos Eduardo Silva", "aluno@entrelinhas.com", "student", ["EJA-DEMO"]),
    (
        "student-2",
        "Mariana Aparecida Souza",
        "mariana.souza@entrelinhas.com",
        "student",
        ["EJA-DEMO"],
    ),
    (
        "student-3",
        "José Raimundo Ferreira",
        "jose.ferreira@entrelinhas.com",
        "student",
        ["EJA-FUND"],
    ),
    (
        "student-4",
        "Fernanda Cristina Oliveira",
        "fernanda.oliveira@entrelinhas.com",
        "student",
        ["EJA-MEDIO"],
    ),
    (
        "student-5",
        "Antônio Marcos Santos",
        "antonio.santos@entrelinhas.com",
        "student",
        ["EJA-FUND"],
    ),
    ("teacher-1", "Profa. Helena Martins", "professor@entrelinhas.com", "teacher", ["EJA-DEMO"]),
    (
        "teacher-2",
        "Prof. Ricardo Almeida",
        "ricardo.almeida@entrelinhas.com",
        "teacher",
        ["EJA-FUND", "EJA-MEDIO"],
    ),
]


class Command(BaseCommand):
    help = "Cria turmas e contas demonstrativas somente em banco local e com DJANGO_DEBUG=true."

    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("As contas demonstrativas só podem ser criadas em desenvolvimento.")
        local_database = connection.vendor == "sqlite" or (
            connection.vendor == "postgresql" and is_loopback(connection.settings_dict["HOST"])
        )
        if not local_database:
            raise CommandError(
                "As contas demonstrativas só podem ser criadas em SQLite ou PostgreSQL "
                "local (loopback). Bancos remotos não aceitam credenciais de demonstração."
            )
        created_count = self._create_accounts()
        self.stdout.write(
            self.style.SUCCESS(f"Demonstração preparada: {created_count} contas criadas.")
        )

    @transaction.atomic
    def _create_accounts(self):
        classes = {
            code: ClassGroup.objects.get_or_create(code=code, defaults={"name": name})[0]
            for code, name in CLASSES
        }
        created_count = 0
        for profile_id, name, email, role, codes in ACCOUNTS:
            profile = Profile.objects.filter(pk=profile_id).first()
            if profile is not None and (profile.email != email or profile.role != role):
                raise CommandError(f"O identificador {profile_id} já pertence a outro perfil.")
            if profile is None:
                if Profile.objects.filter(email=email).exists():
                    raise CommandError(f"A conta {email} já existe e não será substituída.")
                user = User.objects.create_user(
                    username=str(uuid4()), email=email, password=DEMO_PASSWORD
                )
                profile = Profile.objects.create(
                    id=profile_id,
                    user=user,
                    name=name,
                    email=email,
                    role=role,
                    subject_area="Língua Portuguesa e Redação" if role == "teacher" else "",
                )
                created_count += 1
            for code in codes:
                ClassMembership.objects.get_or_create(profile=profile, class_group=classes[code])
        seed_catalog(Profile.objects.get(pk="teacher-1"))
        return created_count
