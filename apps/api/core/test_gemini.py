import io
import json
from unittest.mock import patch
from urllib.error import HTTPError, URLError

from accounts.http import ApiError
from django.test import SimpleTestCase, override_settings

from .gemini import generate_text


@override_settings(CHAT_BACKEND_TOKEN="segredo-do-teste")
class GeminiClientTests(SimpleTestCase):
    def call(self):
        return generate_text(
            [{"role": "user", "parts": [{"text": "Como escrever?"}]}],
            instruction="Ajude o aluno.",
        )

    def test_envia_chave_no_header_e_exclui_partes_de_raciocinio(self):
        data = {
            "candidates": [
                {
                    "finishReason": "STOP",
                    "content": {
                        "parts": [
                            {"thought": True, "text": "Texto interno"},
                            {"text": "Organize suas ideias."},
                        ]
                    },
                }
            ]
        }
        with patch(
            "core.gemini.urlopen", return_value=io.BytesIO(json.dumps(data).encode())
        ) as send:
            self.assertEqual(self.call(), "Organize suas ideias.")
        request = send.call_args.args[0]
        self.assertNotIn("segredo-do-teste", request.full_url)
        self.assertEqual(request.get_header("Authorization"), "Bearer segredo-do-teste")
        self.assertEqual(send.call_args.kwargs["timeout"], 35)
        self.assertEqual(
            json.loads(request.data)["contents"][0]["parts"][0]["text"], "Como escrever?"
        )

    @override_settings(CHAT_BACKEND_TOKEN="")
    def test_sem_chave_nao_chama_servico_nem_inventa_resposta(self):
        with patch("core.gemini.urlopen") as send, self.assertRaises(ApiError) as raised:
            self.call()
        self.assertEqual(raised.exception.status, 503)
        send.assert_not_called()

    def test_erros_do_provedor_sao_traduzidos_sem_vazar_detalhes_ou_repetir_chamada(self):
        for code, expected in (
            (400, 503),
            (401, 503),
            (403, 503),
            (404, 503),
            (429, 429),
            (500, 503),
        ):
            error = HTTPError("https://example.test", code, "segredo-do-teste", {}, None)
            with self.subTest(code=code), patch("core.gemini.urlopen", side_effect=error) as send:
                with self.assertRaises(ApiError) as raised:
                    self.call()
                self.assertEqual(raised.exception.status, expected)
                self.assertNotIn("segredo-do-teste", raised.exception.message)
                send.assert_called_once()

    def test_timeout_e_rede_tem_mensagem_sem_dados_do_provedor(self):
        for error, status in ((TimeoutError(), 504), (URLError("privado"), 503)):
            with self.subTest(status=status), patch("core.gemini.urlopen", side_effect=error):
                with self.assertRaises(ApiError) as raised:
                    self.call()
                self.assertEqual(raised.exception.status, status)
                self.assertNotIn("privado", raised.exception.message)

    def test_resposta_invalida_bloqueada_ou_truncada_nao_vira_sucesso(self):
        cases = [
            (b"html", 502),
            (b"[]", 502),
            (b'{"candidates": []}', 502),
            (b'{"promptFeedback": {"blockReason": "SAFETY"}}', 422),
            (b'{"candidates": [{"finishReason": "MAX_TOKENS"}]}', 502),
            (b'{"candidates": [{"finishReason": "SAFETY"}]}', 422),
        ]
        for body, status in cases:
            with (
                self.subTest(body=body),
                patch("core.gemini.urlopen", return_value=io.BytesIO(body)),
            ):
                with self.assertRaises(ApiError) as raised:
                    self.call()
                self.assertEqual(raised.exception.status, status)
