from concurrent.futures import ThreadPoolExecutor
from threading import Event
from unittest import skipUnless

from accounts.http import ApiError
from accounts.tests import account
from django.db import OperationalError, connection, connections, transaction
from django.test import TransactionTestCase

from .models import Book, Reading
from .services import add_reading, delete_book


@skipUnless(connection.vendor == "postgresql", "Bloqueio de linha validado no PostgreSQL")
class ReadingConcurrencyTests(TransactionTestCase):
    def test_exclusao_aguarda_leitura_em_transacao_e_preserva_vinculo(self):
        teacher = account("concorrencia-professor@example.com", "teacher")
        student = account("concorrencia-aluno@example.com")
        book = Book.objects.create(
            owner=teacher,
            title="Leitura concorrente",
            author="Autora",
            category="Literatura",
            genre="Conto",
            synopsis="Uma história.",
            license="Domínio Público",
        )
        reading_created = Event()
        release = Event()

        def hold_reading():
            try:
                with transaction.atomic():
                    add_reading(student, {"bookId": book.pk})
                    reading_created.set()
                    if not release.wait(5):
                        raise TimeoutError("A transação de leitura não foi liberada.")
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=1) as executor:
            reader = executor.submit(hold_reading)
            try:
                self.assertTrue(reading_created.wait(5), "A leitura concorrente não iniciou.")
                with self.assertRaises(OperationalError), transaction.atomic():
                    with connection.cursor() as cursor:
                        cursor.execute("SET LOCAL lock_timeout = '100ms'")
                    delete_book(teacher, book.pk)
            finally:
                release.set()
            reader.result(timeout=5)

        self.assertTrue(Reading.objects.filter(book=book, student=student).exists())
        with self.assertRaises(ApiError) as error:
            delete_book(teacher, book.pk)
        self.assertEqual(error.exception.status, 409)
