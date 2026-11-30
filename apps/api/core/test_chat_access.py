import json
from unittest.mock import patch

from accounts.tests import account
from django.test import Client, TestCase

from .models import ChatTurn


class StudyChatAccessTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.student = account("aluno-assistente@example.com")
        cls.peer = account("outro-aluno-assistente@example.com")
        cls.teacher = account("professor-assistente@example.com", "teacher")
        cls.student_turn = ChatTurn.objects.create(
            profile=cls.student, question="Como organizar minhas ideias?", answer="Faça um roteiro."
        )
        ChatTurn.objects.create(
            profile=cls.peer, question="Pergunta de outro aluno", answer="Resposta privada."
        )
        cls.teacher_turn = ChatTurn.objects.create(
            profile=cls.teacher, question="Conversa anterior do professor", answer="Histórico."
        )

    def browser(self, profile=None):
        client = Client(enforce_csrf_checks=True)
        if profile:
            client.force_login(profile.user)
        return client

    def ask(self, client):
        token = client.get("/api/auth/csrf").json()["csrfToken"]
        return client.post(
            "/api/chat",
            json.dumps({"question": "Como desenvolver meu argumento?"}),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )

    def test_professor_nao_consulta_nem_envia_mesmo_com_historico_anterior(self):
        client = self.browser(self.teacher)
        with patch("core.chat.generate_reply") as generate_reply:
            for response in (client.get("/api/chat"), self.ask(client)):
                with self.subTest(method=response.request["REQUEST_METHOD"]):
                    self.assertEqual(response.status_code, 403)
                    self.assertEqual(
                        response.json(),
                        {"error": "O assistente de estudos é exclusivo para alunos."},
                    )
            generate_reply.assert_not_called()
        self.assertEqual(ChatTurn.objects.count(), 3)
        self.assertTrue(ChatTurn.objects.filter(pk=self.teacher_turn.pk).exists())

    def test_anonimo_precisa_entrar_para_consultar_ou_enviar(self):
        client = self.browser()
        with patch("core.chat.generate_reply") as generate_reply:
            self.assertEqual(client.get("/api/chat").status_code, 401)
            self.assertEqual(self.ask(client).status_code, 401)
            generate_reply.assert_not_called()

    def test_aluno_consulta_apenas_o_proprio_historico(self):
        response = self.browser(self.student).get("/api/chat")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {
                "turns": [
                    {
                        "id": self.student_turn.pk,
                        "question": self.student_turn.question,
                        "answer": self.student_turn.answer,
                    }
                ]
            },
        )

    def test_aluno_continua_enviando_e_salvando_a_propria_conversa(self):
        with patch("core.chat.generate_reply", return_value="Use exemplos do seu cotidiano."):
            response = self.ask(self.browser(self.student))
        self.assertEqual(response.status_code, 201)
        turn = ChatTurn.objects.get(pk=response.json()["id"])
        self.assertEqual(turn.profile, self.student)
        self.assertEqual(turn.question, "Como desenvolver meu argumento?")
        self.assertEqual(turn.answer, "Use exemplos do seu cotidiano.")
        self.assertEqual(ChatTurn.objects.filter(profile=self.peer).count(), 1)

    def test_envio_do_aluno_continua_exigindo_csrf(self):
        with patch("core.chat.generate_reply") as generate_reply:
            response = self.browser(self.student).post(
                "/api/chat",
                json.dumps({"question": "Como organizar meu texto?"}),
                content_type="application/json",
            )
            self.assertEqual(response.status_code, 403)
            generate_reply.assert_not_called()

    def test_historico_enviado_ao_provedor_respeita_orcamento_de_tamanho(self):
        from django.core.cache import cache

        cache.clear()
        ChatTurn.objects.create(profile=self.student, question="Texto antigo", answer="á" * 60_000)
        with patch("core.chat.generate_reply", return_value="Organize suas ideias.") as generate:
            response = self.ask(self.browser(self.student))
        self.assertEqual(response.status_code, 201)
        contents = generate.call_args.args[0]
        self.assertEqual(len(contents), 1)
        self.assertEqual(contents[0]["role"], "user")
