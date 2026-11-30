from accounts.models import Profile
from django.contrib.auth.models import User
from django.db import transaction
from django.test import Client, TestCase

from .models import Notification
from .services import notify


class NotificationsTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.profiles = [
            Profile.objects.create(
                user=User.objects.create_user(username=f"notification-{index}"),
                name=f"Aluno {index}",
                email=f"notification-{index}@example.com",
                role="student",
            )
            for index in range(2)
        ]

    def setUp(self):
        self.client.force_login(self.profiles[0].user)
        notify(self.profiles, title="Aviso", message="Mensagem", link_to="/aluno/redacoes")

    def test_listagem_e_leitura_restritas_ao_destinatario(self):
        response = self.client.get("/api/notifications")
        notifications = response.json()["notifications"]
        self.assertEqual(len(notifications), 1)
        self.assertEqual(notifications[0]["userId"], self.profiles[0].pk)
        self.assertEqual(
            self.client.post(
                "/api/notifications/read", {}, content_type="application/json"
            ).status_code,
            204,
        )
        self.assertTrue(Notification.objects.get(recipient=self.profiles[0]).read)
        self.assertFalse(Notification.objects.get(recipient=self.profiles[1]).read)

    def test_mutacao_exige_csrf_e_nao_aceita_destinatario(self):
        client = Client(enforce_csrf_checks=True)
        client.force_login(self.profiles[0].user)
        self.assertEqual(
            client.post("/api/notifications/read", {}, content_type="application/json").status_code,
            403,
        )
        token = client.get("/api/auth/csrf").json()["csrfToken"]
        response = client.post(
            "/api/notifications/read",
            {"userId": self.profiles[1].pk},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(response.status_code, 400)
        self.assertFalse(Notification.objects.filter(read=True).exists())

    def test_sem_sessao_nao_lista_avisos(self):
        self.client.logout()
        self.assertEqual(self.client.get("/api/notifications").status_code, 401)

    def test_notificacao_participa_da_transacao_original(self):
        before = Notification.objects.count()
        with self.assertRaises(ValueError), transaction.atomic():
            notify(self.profiles, title="Rollback", message="Mensagem", link_to="/aluno/redacoes")
            raise ValueError("Operação cancelada")
        self.assertEqual(Notification.objects.count(), before)

    def test_nao_duplica_destinatario_nem_notifica_inativo(self):
        self.profiles[1].user.is_active = False
        self.profiles[1].user.save(update_fields=["is_active"])
        created = notify(
            [*self.profiles, self.profiles[0]], title="Novo", message="Mensagem", link_to="/"
        )
        self.assertEqual(len(created), 1)
        self.assertEqual(created[0].recipient_id, self.profiles[0].pk)
