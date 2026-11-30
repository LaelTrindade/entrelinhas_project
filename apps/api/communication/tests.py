import json
from unittest.mock import patch

from accounts.models import ClassGroup, ClassMembership
from accounts.tests import account
from django.test import Client, TestCase
from notifications.models import Notification

from .models import Post, PostRead, Reply


class CommunicationTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.teacher = account("professor-mural@example.com", "teacher")
        cls.outside_teacher = account("outro-professor-mural@example.com", "teacher")
        cls.student = account("aluno-mural@example.com")
        cls.peer = account("colega-mural@example.com")
        cls.group = ClassGroup.objects.create(name="Turma do mural", code="MURAL")
        cls.other_group = ClassGroup.objects.create(name="Outra turma", code="OUTRA")
        for profile in (cls.teacher, cls.student, cls.peer):
            ClassMembership.objects.create(profile=profile, class_group=cls.group)
        ClassMembership.objects.create(profile=cls.outside_teacher, class_group=cls.other_group)

    def client_for(self, profile, csrf=False):
        client = Client(enforce_csrf_checks=csrf)
        client.force_login(profile.user)
        return client

    def post_json(self, path, data, profile=None, client=None):
        client = client or self.client_for(profile or self.student)
        token = client.get("/api/auth/csrf").json()["csrfToken"]
        return client.post(
            path, json.dumps(data), content_type="application/json", HTTP_X_CSRFTOKEN=token
        )

    def create_post(self, profile=None):
        response = self.post_json(
            "/api/talk-back",
            {
                "classId": str(self.group.pk),
                "subject": "Leitura da semana",
                "content": "Tenho uma dúvida sobre o texto.",
            },
            profile,
        )
        self.assertEqual(response.status_code, 201, response.content)
        return response.json()["post"]

    def posts_for(self, profile):
        return self.client_for(profile).get("/api/talk-back").json()["posts"]

    def test_duvida_e_privada_entre_autor_e_professores_da_turma(self):
        post = self.create_post()
        self.assertEqual(post["type"], "question")
        self.assertEqual(post["authorId"], self.student.pk)
        self.assertEqual(post["className"], self.group.name)
        self.assertEqual(len(self.posts_for(self.teacher)), 1)
        self.assertEqual(self.posts_for(self.peer), [])
        self.assertEqual(self.posts_for(self.outside_teacher), [])
        self.assertEqual(
            list(Notification.objects.values_list("recipient_id", flat=True)), [self.teacher.pk]
        )

    def test_comunicado_visivel_e_notificado_apenas_a_turma(self):
        post = self.create_post(self.teacher)
        self.assertEqual(post["type"], "announcement")
        self.assertEqual(len(self.posts_for(self.student)), 1)
        self.assertEqual(len(self.posts_for(self.peer)), 1)
        self.assertEqual(self.posts_for(self.outside_teacher), [])
        self.assertSetEqual(
            set(Notification.objects.values_list("recipient_id", flat=True)),
            {self.student.pk, self.peer.pk},
        )

    def test_resposta_persiste_e_invalida_leituras_anteriores(self):
        post = self.create_post()
        path = f"/api/talk-back/{post['id']}"
        self.post_json(f"{path}/read", {}, self.teacher)
        response = self.post_json(
            f"{path}/replies", {"content": "Vamos conversar na próxima aula."}, self.teacher
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["post"]["readBy"], [self.teacher.pk])
        student_post = self.posts_for(self.student)[0]
        self.assertEqual(student_post["readBy"], [])
        self.assertEqual(student_post["replies"][0]["authorId"], self.teacher.pk)
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.student, title="Nova resposta no mural"
            ).exists()
        )
        self.assertEqual(Reply.objects.count(), 1)

    def test_leitura_e_idempotente_e_nao_expoe_outros_leitores(self):
        post = self.create_post(self.teacher)
        path = f"/api/talk-back/{post['id']}/read"
        for _ in range(2):
            response = self.post_json(path, {})
            self.assertEqual(response.json()["post"]["readBy"], [self.student.pk])
        self.assertEqual(
            PostRead.objects.filter(post_id=post["id"], profile=self.student).count(), 1
        )
        self.assertEqual(self.posts_for(self.peer)[0]["readBy"], [])

    def test_pessoas_fora_do_escopo_nao_respondem_nem_marcam_leitura(self):
        post = self.create_post()
        for profile in (self.peer, self.outside_teacher):
            for suffix, data in (("replies", {"content": "Indevido"}), ("read", {})):
                with self.subTest(profile=profile.pk, suffix=suffix):
                    response = self.post_json(
                        f"/api/talk-back/{post['id']}/{suffix}", data, profile
                    )
                    self.assertEqual(response.status_code, 404)
        self.assertEqual(Reply.objects.count(), 0)

    def test_turma_inativa_ou_sem_vinculo_recusa_publicacao(self):
        payload = {"classId": str(self.other_group.pk), "subject": "Assunto", "content": "Texto"}
        self.assertEqual(self.post_json("/api/talk-back", payload).status_code, 404)
        existing = self.create_post()
        self.group.is_active = False
        self.group.save()
        self.assertEqual(self.posts_for(self.student), [])
        self.assertEqual(
            self.post_json(
                f"/api/talk-back/{existing['id']}/replies", {"content": "Texto"}
            ).status_code,
            404,
        )

    def test_remocao_do_vinculo_revoga_acesso_ao_historico(self):
        post = self.create_post()
        ClassMembership.objects.filter(profile=self.teacher, class_group=self.group).delete()
        self.assertEqual(self.posts_for(self.teacher), [])
        self.assertEqual(
            self.post_json(
                f"/api/talk-back/{post['id']}/replies", {"content": "Indevido"}, self.teacher
            ).status_code,
            404,
        )

    def test_identidade_e_tipo_enviados_pelo_cliente_sao_rejeitados(self):
        payload = {"classId": str(self.group.pk), "subject": "Assunto", "content": "Texto"}
        for change in (
            {"authorId": self.teacher.pk},
            {"type": "announcement"},
            {"content": " "},
            {"subject": "x" * 201},
            {"classId": True},
        ):
            with self.subTest(change=change):
                self.assertEqual(
                    self.post_json("/api/talk-back", {**payload, **change}).status_code, 400
                )
        self.assertEqual(
            self.post_json("/api/talk-back", {**payload, "classId": "invalid"}).status_code, 404
        )
        self.assertEqual(self.post_json("/api/talk-back/invalid/read", {}).status_code, 404)

    def test_mural_exige_sessao_e_csrf(self):
        self.assertEqual(self.client.get("/api/talk-back").status_code, 401)
        client = self.client_for(self.student, csrf=True)
        payload = {"classId": str(self.group.pk), "subject": "Assunto", "content": "Texto"}
        self.assertEqual(
            client.post(
                "/api/talk-back", json.dumps(payload), content_type="application/json"
            ).status_code,
            403,
        )
        self.assertEqual(self.post_json("/api/talk-back", payload, client=client).status_code, 201)

    def test_falha_na_notificacao_reverte_publicacao(self):
        with patch("communication.services.notify", side_effect=RuntimeError("falha simulada")):
            with self.assertRaises(RuntimeError):
                self.post_json(
                    "/api/talk-back",
                    {"classId": str(self.group.pk), "subject": "Assunto", "content": "Texto"},
                )
        self.assertEqual(Post.objects.count(), 0)
        self.assertEqual(PostRead.objects.count(), 0)
