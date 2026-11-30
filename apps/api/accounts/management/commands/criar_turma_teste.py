"""Provisiona uma turma de homologação pelo serviço de cadastro da aplicação."""

import sys
from getpass import getpass

from accounts.http import ApiError
from accounts.models import ClassGroup, ClassMembership
from accounts.services import create_account
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

CONTAS = (
    ("Professor de Teste", "professor.teste@example.org", "teacher"),
    ("Aluno de Teste A", "aluno.a.teste@example.org", "student"),
    ("Aluno de Teste B", "aluno.b.teste@example.org", "student"),
)


@transaction.atomic
def criar_turma(senhas):
    turma = ClassGroup.objects.create(name="Entrelinhas · Teste de integração")
    for (nome, email, papel), senha in zip(CONTAS, senhas, strict=True):
        dados = {"name": nome, "email": email, "password": senha, "role": papel}
        if papel == "teacher":
            dados["subjectArea"] = "Língua Portuguesa"
        else:
            dados["classCode"] = turma.code
        perfil = create_account(dados)
        if papel == "teacher":
            ClassMembership.objects.create(profile=perfil, class_group=turma)
    return turma


class Command(BaseCommand):
    help = "Cria um professor e dois alunos de teste, sem alterar contas existentes."

    def handle(self, *args, **options):
        if not sys.stdin.isatty():
            raise CommandError("Use um terminal interativo para informar as senhas.")
        senhas = [getpass(f"Nova senha para {email}: ") for _, email, _ in CONTAS]
        try:
            turma = criar_turma(senhas)
        except ApiError as error:
            raise CommandError(f"{error.message} {error.fields or ''}") from None
        self.stdout.write(self.style.SUCCESS(f"Turma criada. Código de cadastro: {turma.code}"))
