import json
from decimal import Decimal
from unittest.mock import patch
from uuid import UUID

from accounts.http import ApiError
from accounts.models import ClassGroup, ClassMembership
from accounts.tests import account
from django.conf import settings
from django.core.cache import cache
from django.db import IntegrityError, transaction
from django.test import Client, TestCase
from notifications.models import Notification

from .models import Essay, TeacherEvaluation
from .services import evaluate_essay, submit_essay

TEXT = (
    "A leitura transforma nossas vidas porque permite conhecer novas ideias e histórias. "
    "Além disso, podemos aprender com outras pessoas e compartilhar experiências. "
    "Portanto, ler e escrever todos os dias ajuda no aprendizado "
    "e na participação em nossa comunidade."
)
FEEDBACK = {
    "grade": 90.5,
    "generalComments": "Boa organização das ideias. Continue praticando!",
    "strengths": ["Boa estrutura"],
    "improvements": ["Ampliar os exemplos"],
    "recommendations": "Leia outros autores da biblioteca.",
}
ANALYSIS = json.loads(
    (settings.BASE_DIR.parents[1] / "scripts/fixtures/gemini-analysis.json").read_text()
)


class EssayApiTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.student = account("writer@example.com", name="Aluna Autora")
        cls.peer = account("peer-writer@example.com")
        cls.other_student = account("outside-writer@example.com")
        cls.teacher = account("reviewer@example.com", "teacher", name="Professor Revisor")
        cls.peer_teacher = account("peer-reviewer@example.com", "teacher")
        cls.other_teacher = account("outside-reviewer@example.com", "teacher")
        cls.group = ClassGroup.objects.create(name="Turma da redação", code="REDACAO-A")
        cls.other_group = ClassGroup.objects.create(name="Outra turma", code="REDACAO-B")
        for person in (cls.student, cls.peer, cls.teacher, cls.peer_teacher):
            ClassMembership.objects.create(profile=person, class_group=cls.group)
        for person in (cls.other_student, cls.other_teacher):
            ClassMembership.objects.create(profile=person, class_group=cls.other_group)

    def setUp(self):
        cache.clear()
        self.gemini_patch = patch(
            "essays.analysis.generate_text", return_value=json.dumps(ANALYSIS)
        )
        self.gemini = self.gemini_patch.start()
        self.addCleanup(self.gemini_patch.stop)
        self.client = self.browser(self.student)

    def browser(self, profile=None):
        browser = Client(enforce_csrf_checks=True)
        if profile:
            browser.force_login(profile.user)
        return browser

    def request_json(self, method, path, payload=None, *, client=None):
        client = client or self.client
        token = client.get("/api/auth/csrf").json()["csrfToken"]
        return getattr(client, method)(
            path,
            data=json.dumps({} if payload is None else payload),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )

    def draft(self, **overrides):
        response = self.request_json(
            "post",
            "/api/essays",
            {
                "title": "Leitura e transformação",
                "content": TEXT,
                "assignedTeacherId": self.teacher.pk,
                **overrides,
            },
        )
        self.assertEqual(response.status_code, 201, response.content)
        return response.json()["essay"]

    def submit(self, essay):
        response = self.request_json("post", f"/api/essays/{essay['id']}/submit")
        self.assertEqual(response.status_code, 200, response.content)
        return response.json()["essay"]

    def evaluate(self, essay, payload=None, *, profile=None):
        return self.request_json(
            "post",
            f"/api/essays/{essay['id']}/evaluation",
            FEEDBACK if payload is None else payload,
            client=self.browser(profile or self.teacher),
        )

    def test_rascunho_persiste_com_autoria_e_id_definidos_pelo_servidor(self):
        essay = self.draft()
        UUID(essay["id"])
        saved = Essay.objects.get(pk=essay["id"])
        self.assertEqual(saved.student, self.student)
        self.assertEqual(essay["studentName"], "Aluna Autora")
        self.assertEqual(essay["studentClass"], self.group.name)
        self.assertEqual(essay["status"], "draft")
        self.assertNotIn("submittedAt", essay)
        other_browser = self.browser(self.student)
        self.assertEqual(other_browser.get(f"/api/essays/{saved.pk}").json()["essay"], essay)

    def test_cliente_nao_pode_forjar_autoria_estado_nota_diagnostico_ou_datas(self):
        for field, value in (
            ("id", "id-local"),
            ("studentId", self.peer.pk),
            ("status", "evaluated"),
            ("studentName", "Outra pessoa"),
            ("submittedAt", "2026-01-01"),
            ("aiAnalysis", {"score": 100}),
            ("teacherEvaluation", FEEDBACK),
        ):
            with self.subTest(field=field):
                response = self.request_json(
                    "post",
                    "/api/essays",
                    {
                        "title": "Título",
                        "content": TEXT,
                        field: value,
                    },
                )
                self.assertEqual(response.status_code, 400)
        self.assertEqual(Essay.objects.count(), 0)

    def test_sessao_e_perfil_de_aluno_sao_obrigatorios(self):
        anonymous = self.browser()
        self.assertEqual(anonymous.get("/api/essays").status_code, 401)
        self.assertEqual(
            self.request_json(
                "post", "/api/essays", {"title": "Rascunho"}, client=anonymous
            ).status_code,
            401,
        )
        self.assertEqual(
            self.request_json(
                "post", "/api/essays", {"title": "Rascunho"}, client=self.browser(self.teacher)
            ).status_code,
            403,
        )

    def test_rascunhos_sao_privados_inclusive_para_professor_atribuido(self):
        essay = self.draft()
        for person in (self.teacher, self.peer_teacher, self.peer, self.other_teacher):
            browser = self.browser(person)
            with self.subTest(person=person.pk):
                self.assertEqual(browser.get("/api/essays").json()["essays"], [])
                self.assertEqual(browser.get(f"/api/essays/{essay['id']}").status_code, 404)

    def test_aluno_nao_edita_redacao_de_outro_aluno(self):
        essay = self.draft()
        for action in ("", "/analyze", "/submit"):
            with self.subTest(action=action):
                response = self.request_json(
                    "patch" if not action else "post",
                    f"/api/essays/{essay['id']}{action}",
                    {"title": "Alteração indevida"} if not action else {},
                    client=self.browser(self.peer),
                )
                self.assertEqual(response.status_code, 404)

    def test_validacao_de_textos_tamanho_professor_e_tipos(self):
        for payload in (
            {},
            {"title": []},
            {"content": False},
            {"title": "x" * 201},
            {"title": "Título", "content": "x" * 50001},
            {"title": "Título", "assignedTeacherId": self.other_teacher.pk},
            {"title": "Título", "assignedTeacherId": self.peer.pk},
            {"title": "Título", "assignedTeacherId": True},
        ):
            with self.subTest(payload_keys=list(payload)):
                self.assertEqual(self.request_json("post", "/api/essays", payload).status_code, 400)
        self.assertEqual(self.client.get("/api/essays/id-invalido").status_code, 404)

    def test_rascunho_sem_professor_permitido_mas_envio_exige_vinculo(self):
        essay = self.draft(assignedTeacherId="")
        response = self.request_json("post", f"/api/essays/{essay['id']}/submit")
        self.assertEqual(response.status_code, 400)
        self.assertIn("assignedTeacherId", response.json()["fields"])
        self.assertEqual(Notification.objects.count(), 0)

    def test_analise_e_envio_exigem_titulo_e_vinte_palavras(self):
        for overrides in ({"content": "Texto muito breve."}, {"title": ""}):
            essay = self.draft(**overrides)
            for action in ("analyze", "submit"):
                with self.subTest(overrides=overrides, action=action):
                    self.assertEqual(
                        self.request_json(
                            "post", f"/api/essays/{essay['id']}/{action}"
                        ).status_code,
                        400,
                    )

    def test_diagnostico_e_gerado_no_servidor_e_invalidado_ao_editar_texto(self):
        essay = self.draft()
        analyzed = self.request_json("post", f"/api/essays/{essay['id']}/analyze").json()["essay"]
        self.assertEqual(analyzed["status"], "ai_analyzed")
        analysis = analyzed["aiAnalysis"]
        self.assertEqual(len(analysis["criteria"]), 7)
        self.assertEqual(analysis["provider"], "gemini")
        self.assertEqual(Essay.objects.get(pk=essay["id"]).ai_analysis, analysis)
        changed = self.request_json(
            "patch",
            f"/api/essays/{essay['id']}",
            {"content": TEXT + " Aprender também é construir novas possibilidades."},
        ).json()["essay"]
        self.assertEqual(changed["status"], "draft")
        self.assertNotIn("aiAnalysis", changed)

    def test_envio_bloqueia_edicao_e_notifica_apenas_professor_atribuido(self):
        essay = self.submit(self.draft())
        self.assertEqual(essay["status"], "pending_review")
        self.assertIn("submittedAt", essay)
        notification = Notification.objects.get()
        self.assertEqual(notification.recipient_id, self.teacher.pk)
        self.assertEqual(notification.link_to, f"/professor/redacoes/{essay['id']}")
        for path, method, data in (
            (f"/api/essays/{essay['id']}", "patch", {"title": "Outra redação"}),
            (f"/api/essays/{essay['id']}/analyze", "post", {}),
        ):
            self.assertEqual(self.request_json(method, path, data).status_code, 409)
        teacher = self.browser(self.teacher)
        self.assertEqual(teacher.get("/api/essays").json()["essays"][0]["id"], essay["id"])
        self.assertEqual(self.browser(self.peer_teacher).get("/api/essays").json()["essays"], [])

    def test_reenvio_e_idempotente_nao_duplica_notificacao(self):
        submitted = self.submit(self.draft())
        again = self.submit(submitted)
        self.assertEqual(again["submittedAt"], submitted["submittedAt"])
        self.assertEqual(Notification.objects.count(), 1)

    def test_professor_inativo_ou_turma_encerrada_impede_envio(self):
        essay = self.draft()
        self.teacher.user.is_active = False
        self.teacher.user.save(update_fields=["is_active"])
        self.assertEqual(
            self.request_json("post", f"/api/essays/{essay['id']}/submit").status_code, 400
        )
        self.teacher.user.is_active = True
        self.teacher.user.save(update_fields=["is_active"])
        self.group.is_active = False
        self.group.save(update_fields=["is_active"])
        self.assertEqual(
            self.request_json("post", f"/api/essays/{essay['id']}/submit").status_code, 400
        )

    def test_revogar_vinculo_remove_acesso_do_professor_a_texto_e_avaliacao(self):
        essay = self.submit(self.draft())
        ClassMembership.objects.filter(profile=self.student, class_group=self.group).delete()
        teacher = self.browser(self.teacher)
        self.assertEqual(teacher.get("/api/essays").json()["essays"], [])
        self.assertEqual(teacher.get(f"/api/essays/{essay['id']}").status_code, 404)
        self.assertEqual(self.evaluate(essay).status_code, 404)
        self.assertEqual(self.client.get(f"/api/essays/{essay['id']}").status_code, 200)

    def test_redacoes_de_alunos_desativados_nao_aparecem_ao_professor(self):
        essay = self.submit(self.draft())
        self.student.user.is_active = False
        self.student.user.save(update_fields=["is_active"])
        self.assertEqual(
            self.browser(self.teacher).get(f"/api/essays/{essay['id']}").status_code, 404
        )

    def test_so_professor_atribuido_avalia_redacao_enviada(self):
        draft = self.draft()
        self.assertEqual(self.evaluate(draft).status_code, 404)
        essay = self.submit(draft)
        self.assertEqual(self.evaluate(essay, profile=self.student).status_code, 403)
        self.assertEqual(self.evaluate(essay, profile=self.peer_teacher).status_code, 404)
        self.assertEqual(self.evaluate(essay, profile=self.other_teacher).status_code, 404)
        self.assertEqual(TeacherEvaluation.objects.count(), 0)

    def test_avaliacao_e_notificacao_persistem_para_outro_navegador(self):
        essay = self.submit(self.draft())
        response = self.evaluate(essay)
        self.assertEqual(response.status_code, 200, response.content)
        result = response.json()["essay"]
        self.assertEqual(result["status"], "evaluated")
        feedback = result["teacherEvaluation"]
        self.assertEqual(feedback["teacherId"], self.teacher.pk)
        self.assertEqual(feedback["teacherName"], self.teacher.name)
        self.assertEqual(feedback["grade"], 90.5)
        self.assertEqual(TeacherEvaluation.objects.get().grade, Decimal("90.5"))
        restored = self.browser(self.student).get(f"/api/essays/{essay['id']}").json()["essay"]
        self.assertEqual(restored["teacherEvaluation"], feedback)
        self.assertEqual(Notification.objects.filter(recipient=self.student).count(), 1)
        self.assertEqual(
            self.request_json("patch", f"/api/essays/{essay['id']}", {"content": TEXT}).status_code,
            409,
        )

    def test_notas_invalidas_nao_alteram_redacao_nem_criam_feedback(self):
        essay = self.submit(self.draft())
        for grade in (-1, 101, True, "90", 90.555, float("nan"), float("inf")):
            with self.subTest(grade=str(grade)):
                self.assertEqual(
                    self.evaluate(essay, {**FEEDBACK, "grade": grade}).status_code, 400
                )
        self.assertEqual(TeacherEvaluation.objects.count(), 0)
        self.assertEqual(Essay.objects.get(pk=essay["id"]).status, "pending_review")
        self.assertEqual(Notification.objects.count(), 1)

    def test_feedback_valida_texto_listas_e_rejeita_autoria_forjada(self):
        essay = self.submit(self.draft())
        for override in (
            {"generalComments": ""},
            {"generalComments": None},
            {"strengths": "Texto"},
            {"improvements": [False]},
            {"strengths": ["Item"] * 21},
            {"recommendations": "x" * 10001},
            {"teacherId": self.other_teacher.pk},
            {"evaluatedAt": "2026-01-01"},
        ):
            with self.subTest(fields=list(override)):
                self.assertEqual(self.evaluate(essay, {**FEEDBACK, **override}).status_code, 400)

    def test_professor_pode_atualizar_feedback_e_nota_e_opcional(self):
        essay = self.submit(self.draft())
        self.assertEqual(self.evaluate(essay).status_code, 200)
        response = self.evaluate(
            essay, {**FEEDBACK, "grade": None, "generalComments": "Revisão concluída."}
        )
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("grade", response.json()["essay"]["teacherEvaluation"])
        self.assertEqual(TeacherEvaluation.objects.count(), 1)
        self.assertEqual(TeacherEvaluation.objects.get().general_comments, "Revisão concluída.")

    def test_repetir_feedback_identico_nao_duplica_notificacao(self):
        essay = self.submit(self.draft())
        first = self.evaluate(essay).json()["essay"]
        second = self.evaluate(essay).json()["essay"]
        self.assertEqual(first["teacherEvaluation"], second["teacherEvaluation"])
        self.assertEqual(Notification.objects.filter(recipient=self.student).count(), 1)

    def test_envio_e_avaliacao_revertem_se_notificacao_falhar(self):
        essay = self.draft()
        with patch("essays.services.notify", side_effect=RuntimeError("Falha simulada")):
            with self.assertRaises(RuntimeError):
                submit_essay(self.student, essay["id"])
        self.assertEqual(Essay.objects.get(pk=essay["id"]).status, "draft")
        essay = self.submit(essay)
        with patch("essays.services.notify", side_effect=RuntimeError("Falha simulada")):
            with self.assertRaises(RuntimeError):
                evaluate_essay(self.teacher, essay["id"], FEEDBACK)
        self.assertEqual(Essay.objects.get(pk=essay["id"]).status, "pending_review")
        self.assertEqual(TeacherEvaluation.objects.count(), 0)

    def test_csrf_e_exigido_em_todas_as_mutacoes(self):
        essay = self.draft()
        for method, path in (
            ("post", "/api/essays"),
            ("patch", f"/api/essays/{essay['id']}"),
            ("post", f"/api/essays/{essay['id']}/analyze"),
            ("post", f"/api/essays/{essay['id']}/submit"),
            ("post", f"/api/essays/{essay['id']}/evaluation"),
        ):
            with self.subTest(path=path):
                self.assertEqual(
                    getattr(self.client, method)(
                        path, "{}", content_type="application/json"
                    ).status_code,
                    403,
                )

    def test_serializer_nao_revela_turmas_do_aluno_fora_do_vinculo_do_professor(self):
        ClassMembership.objects.create(profile=self.student, class_group=self.other_group)
        essay = self.submit(self.draft())
        data = self.browser(self.teacher).get(f"/api/essays/{essay['id']}").json()["essay"]
        self.assertEqual(data["studentClass"], self.group.name)

    def test_constraints_impedem_estado_enviado_incompleto_e_nota_fora_da_faixa(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            Essay.objects.create(student=self.student, status="pending_review")
        essay = self.submit(self.draft())
        with self.assertRaises(IntegrityError), transaction.atomic():
            TeacherEvaluation.objects.create(
                essay_id=essay["id"], teacher=self.teacher, grade=101, general_comments="Texto"
            )

    def test_falha_da_ia_preserva_rascunho_e_permite_repetir(self):
        essay = self.draft()
        for code in (429, 502, 503, 504):
            cache.clear()
            self.gemini.side_effect = ApiError("Falha temporária da IA.", status=code)
            response = self.request_json("post", f"/api/essays/{essay['id']}/analyze")
            self.assertEqual(response.status_code, code)
            saved = Essay.objects.get(pk=essay["id"])
            self.assertEqual(saved.content, TEXT)
            self.assertEqual(saved.status, Essay.Status.DRAFT)
            self.assertIsNone(saved.ai_analysis)
        self.gemini.side_effect = None
        cache.clear()
        response = self.request_json("post", f"/api/essays/{essay['id']}/analyze")
        self.assertEqual(response.status_code, 200)

    def test_analise_existente_do_mesmo_texto_nao_consume_nova_chamada(self):
        essay = self.draft()
        first = self.request_json("post", f"/api/essays/{essay['id']}/analyze")
        second = self.request_json("post", f"/api/essays/{essay['id']}/analyze")
        self.assertEqual(first.json(), second.json())
        self.gemini.assert_called_once()

    def test_mudanca_durante_analise_descarta_resultado_obsoleto(self):
        essay = self.draft()

        def changed(*args, **kwargs):
            saved = Essay.objects.get(pk=essay["id"])
            saved.content = TEXT + " Novas ideias foram acrescentadas."
            saved.save()
            return json.dumps(ANALYSIS)

        self.gemini.side_effect = changed
        response = self.request_json("post", f"/api/essays/{essay['id']}/analyze")
        self.assertEqual(response.status_code, 409)
        saved = Essay.objects.get(pk=essay["id"])
        self.assertIn("Novas ideias", saved.content)
        self.assertIsNone(saved.ai_analysis)

    def test_json_de_analise_invalido_nao_e_persistido(self):
        essay = self.draft()
        for payload in (
            {},
            {**ANALYSIS, "criteria": {"clarity": 200}},
            {**ANALYSIS, "strengths": "inválido"},
        ):
            cache.clear()
            self.gemini.return_value = json.dumps(payload)
            response = self.request_json("post", f"/api/essays/{essay['id']}/analyze")
            self.assertEqual(response.status_code, 502)
            self.assertIsNone(Essay.objects.get(pk=essay["id"]).ai_analysis)
