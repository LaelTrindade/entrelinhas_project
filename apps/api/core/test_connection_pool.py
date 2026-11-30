from concurrent.futures import ThreadPoolExecutor
from unittest import skipUnless

from django.db import connection, connections
from django.test import TransactionTestCase


@skipUnless(connection.vendor == "postgresql", "Pool validado com PostgreSQL real")
class ConnectionPoolTests(TransactionTestCase):
    def test_requisicoes_concorrentes_reutilizam_conexoes_limitadas(self):
        limit = connection.settings_dict["OPTIONS"]["pool"]["max_size"]
        connection.close()

        def query(_):
            try:
                with connections["default"].cursor() as cursor:
                    cursor.execute("SELECT pg_backend_pid(), pg_sleep(0.05)")
                    return cursor.fetchone()[0]
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=limit + 4) as executor:
            backends = list(executor.map(query, range((limit + 4) * 2)))
        self.assertLessEqual(len(set(backends)), limit)
        pool = connection.pool
        stats = pool.get_stats()
        self.assertLessEqual(stats["pool_size"], limit)
        self.assertEqual(stats["pool_available"], stats["pool_size"])
