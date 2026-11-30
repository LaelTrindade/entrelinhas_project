import json
from unittest.mock import patch

from accounts.http import ApiError
from accounts.tests import account
from django.core.cache import cache
from django.db import connection
from django.test import TransactionTestCase

from .models import Essay
from .services import analyze_essay, update_essay
from .tests import ANALYSIS, TEXT


class EssayAnalysisTransactionTests(TransactionTestCase):
    def test_chamada_externa_nao_mantem_transacao_e_edicao_concorrente_e_preservada(self):
        student = account("concorrencia-ia@example.com")
        essay = Essay.objects.create(student=student, title="Texto original", content=TEXT)
        cache.clear()

        def generated(*args, **kwargs):
            self.assertFalse(connection.in_atomic_block)
            update_essay(student, essay.pk, {"title": "Texto revisado durante a análise"})
            return json.dumps(ANALYSIS)

        with patch("essays.analysis.generate_text", side_effect=generated):
            with self.assertRaises(ApiError) as raised:
                analyze_essay(student, essay.pk)
        self.assertEqual(raised.exception.status, 409)
        essay.refresh_from_db()
        self.assertEqual(essay.title, "Texto revisado durante a análise")
        self.assertIsNone(essay.ai_analysis)

    def test_cliente_devolve_conexao_ao_pool_enquanto_espera_o_provedor(self):
        from core.gemini import release_database_connection

        self.assertFalse(connection.in_atomic_block)
        with patch("core.gemini.close_old_connections") as close:
            release_database_connection()
        close.assert_called_once()
