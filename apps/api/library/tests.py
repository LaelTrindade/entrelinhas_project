import json

from accounts.models import ClassGroup, ClassMembership
from accounts.tests import account
from django.db import IntegrityError, transaction
from django.test import Client, TestCase

from .demo import seed_catalog
from .models import Book, Reading, Review


class LibraryTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.teacher = account("professor-library@example.com", "teacher")
        cls.other_teacher = account("outro-professor-library@example.com", "teacher")
        cls.student = account("aluno-library@example.com")
        cls.peer = account("colega-library@example.com")
        cls.outside = account("fora-library@example.com")
        cls.group = ClassGroup.objects.create(name="Turma da biblioteca", code="LIVROS")
        for profile in (cls.teacher, cls.student, cls.peer):
            ClassMembership.objects.create(profile=profile, class_group=cls.group)
        cls.book = Book.objects.create(owner=cls.teacher, **cls.book_data())

    @staticmethod
    def book_data():
        return {
            "title": "Livro de Teste",
            "author": "Autora",
            "category": "Literatura",
            "genre": "Conto",
            "synopsis": "Uma história para ler.",
            "license": "Domínio Público",
            "pages": 120,
        }

    def as_user(self, profile, *, csrf=False):
        client = Client(enforce_csrf_checks=csrf)
        client.force_login(profile.user)
        return client

    def mutate(self, method, path, data, profile=None, client=None):
        client = client or self.as_user(profile or self.student)
        token = client.get("/api/auth/csrf").json()["csrfToken"]
        return getattr(client, method)(
            path, json.dumps(data), content_type="application/json", HTTP_X_CSRFTOKEN=token
        )

    def add_reading(self, profile=None):
        response = self.mutate(
            "post", "/api/library", {"bookId": self.book.pk, "startImmediately": True}, profile
        )
        self.assertEqual(response.status_code, 200, response.content)
        return response.json()["userBook"]

    def complete_reading(self):
        entry = self.add_reading()
        response = self.mutate("patch", f"/api/library/{entry['id']}", {"progress": 100})
        self.assertEqual(response.status_code, 200, response.content)
        return response.json()["userBook"]

    @staticmethod
    def review_data():
        return {
            "rating": 5,
            "opinion": "Gostei da leitura.",
            "favoritePart": "A conclusão.",
            "wouldRecommend": True,
        }

    def test_acervo_exige_sessao_e_escrita_exige_professor(self):
        self.assertEqual(self.client.get("/api/books").status_code, 401)
        self.assertEqual(self.mutate("post", "/api/books", self.book_data()).status_code, 403)
        response = self.mutate("post", "/api/books", self.book_data(), self.teacher)
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.json()["book"]["canManage"])
        student_book = self.as_user(self.student).get("/api/books").json()["books"][0]
        self.assertFalse(student_book["canManage"])

    def test_apenas_criador_edita_ou_exclui_livro(self):
        path = f"/api/books/{self.book.pk}"
        self.assertEqual(
            self.mutate("patch", path, {"title": "Alterado"}, self.other_teacher).status_code, 403
        )
        self.assertEqual(self.mutate("delete", path, {}, self.other_teacher).status_code, 403)
        self.assertEqual(
            self.mutate("patch", path, {"title": "Alterado"}, self.teacher).status_code, 200
        )
        self.book.refresh_from_db()
        self.assertEqual(self.book.title, "Alterado")
        self.assertEqual(self.mutate("delete", path, {}, self.teacher).status_code, 204)

    def test_livro_com_leitura_nao_pode_ser_excluido(self):
        self.add_reading()
        response = self.mutate("delete", f"/api/books/{self.book.pk}", {}, self.teacher)
        self.assertEqual(response.status_code, 409)
        self.assertTrue(Book.objects.filter(pk=self.book.pk).exists())

    def test_campos_invalidos_e_autoria_sao_rejeitados(self):
        for change in (
            {"owner": self.student.pk},
            {"title": " "},
            {"coverUrl": "javascript:alert(1)"},
            {"pages": True},
            {"pages": 0},
            {"synopsis": "x" * 10001},
        ):
            with self.subTest(change=change):
                response = self.mutate(
                    "post", "/api/books", {**self.book_data(), **change}, self.teacher
                )
                self.assertEqual(response.status_code, 400)
        self.assertEqual(
            self.mutate(
                "post", "/api/library", {"bookId": self.book.pk, "userId": self.peer.pk}
            ).status_code,
            400,
        )

    def test_rotas_com_identificador_nulo_retornam_404(self):
        self.assertEqual(
            self.mutate(
                "patch", "/api/books/id%00invalido", {"title": "Livro"}, self.teacher
            ).status_code,
            404,
        )
        self.assertEqual(
            self.as_user(self.student).get("/api/users/id%00invalido").status_code, 404
        )

    def test_leitura_idempotente_persiste_entre_clientes(self):
        entry = self.add_reading()
        repeated = self.add_reading()
        self.assertEqual(entry["id"], repeated["id"])
        self.assertEqual(Reading.objects.count(), 1)
        self.assertEqual(entry["progress"], 5)
        self.assertEqual(
            self.as_user(self.student).get("/api/library").json()["userBooks"][0]["id"], entry["id"]
        )

    def test_progresso_deriva_estado_datas_e_recusa_valores_invalidos(self):
        entry = self.add_reading()
        path = f"/api/library/{entry['id']}"
        completed = self.mutate("patch", path, {"progress": 100}).json()["userBook"]
        self.assertEqual(completed["status"], "completed")
        self.assertIn("completedAt", completed)
        resumed = self.mutate("patch", path, {"progress": 50}).json()["userBook"]
        self.assertEqual(resumed["status"], "reading")
        self.assertNotIn("completedAt", resumed)
        for progress in (-1, 101, 2.5, True, "50", None):
            with self.subTest(progress=progress):
                self.assertEqual(
                    self.mutate("patch", path, {"progress": progress}).status_code, 400
                )

    def test_outros_alunos_e_professores_nao_alteram_leitura(self):
        entry = self.add_reading()
        path = f"/api/library/{entry['id']}"
        self.assertEqual(self.mutate("patch", path, {"progress": 100}, self.peer).status_code, 404)
        self.assertEqual(
            self.mutate("patch", path, {"progress": 100}, self.teacher).status_code, 403
        )
        self.assertEqual(
            self.mutate("patch", "/api/library/id-invalido", {"progress": 100}).status_code, 404
        )

    def test_professor_ve_apenas_leituras_da_turma_ativa(self):
        self.add_reading()
        self.add_reading(self.outside)
        self.assertEqual(len(self.as_user(self.teacher).get("/api/library").json()["userBooks"]), 1)
        self.assertEqual(self.as_user(self.peer).get("/api/library").json()["userBooks"], [])
        self.group.is_active = False
        self.group.save()
        self.assertEqual(self.as_user(self.teacher).get("/api/library").json()["userBooks"], [])

    def test_resenha_exige_conclusao_e_atualiza_sem_duplicar(self):
        path = f"/api/reviews/{self.book.pk}"
        self.assertEqual(self.mutate("put", path, self.review_data()).status_code, 409)
        self.complete_reading()
        first = self.mutate("put", path, self.review_data())
        self.assertEqual(first.status_code, 200)
        second = self.mutate("put", path, {**self.review_data(), "rating": 4})
        self.assertEqual(second.json()["review"]["id"], first.json()["review"]["id"])
        self.assertEqual(Review.objects.get().rating, 4)
        self.assertEqual(len(self.as_user(self.teacher).get("/api/reviews").json()["reviews"]), 1)
        self.assertEqual(self.as_user(self.peer).get("/api/reviews").json()["reviews"], [])

    def test_resenha_rejeita_notas_ou_identidade_falsas(self):
        self.complete_reading()
        for change in (
            {"rating": 0},
            {"rating": 6},
            {"rating": True},
            {"wouldRecommend": "sim"},
            {"userId": self.peer.pk},
        ):
            with self.subTest(change=change):
                self.assertEqual(
                    self.mutate(
                        "put", f"/api/reviews/{self.book.pk}", {**self.review_data(), **change}
                    ).status_code,
                    400,
                )

    def test_mutacoes_exigem_csrf(self):
        client = self.as_user(self.student, csrf=True)
        self.assertEqual(
            client.post(
                "/api/library",
                json.dumps({"bookId": self.book.pk}),
                content_type="application/json",
            ).status_code,
            403,
        )
        self.assertEqual(
            self.mutate(
                "post", "/api/library", {"bookId": self.book.pk}, client=client
            ).status_code,
            200,
        )

    def test_banco_rejeita_leitura_duplicada_e_progresso_invalido(self):
        self.add_reading()
        with self.assertRaises(IntegrityError), transaction.atomic():
            Reading.objects.create(student=self.student, book=self.book)
        with self.assertRaises(IntegrityError), transaction.atomic():
            Reading.objects.filter(student=self.student).update(progress=101)

    def test_catalogo_demo_e_idempotente_e_preserva_edicoes(self):
        self.assertEqual(seed_catalog(self.teacher), 8)
        Book.objects.filter(pk="book-1").update(title="Título editado")
        self.assertEqual(seed_catalog(self.teacher), 0)
        self.assertEqual(Book.objects.get(pk="book-1").title, "Título editado")
