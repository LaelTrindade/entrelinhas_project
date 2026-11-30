import json

from django.test import RequestFactory, SimpleTestCase

from .http import ApiError, read_json, valid_identifier


class JsonTextValidationTests(SimpleTestCase):
    def request(self, payload):
        return RequestFactory().post("/api/essays", payload, content_type="application/json")

    def test_textos_incompativeis_com_postgresql_sao_rejeitados_em_qualquer_nivel(self):
        for value in ("texto\x00inválido", "texto\ud800inválido"):
            for payload in (
                {"content": value},
                {"content": ["válido", value]},
                {"content": {value: "texto"}},
            ):
                with self.subTest(payload=repr(payload)):
                    with self.assertRaisesMessage(ApiError, "caracteres inválidos") as error:
                        read_json(self.request(json.dumps(payload)), ["content"])
                    self.assertEqual(error.exception.status, 400)

    def test_json_com_profundidade_excessiva_retorna_erro_de_validacao(self):
        payload = '{"content":' + "[" * 10000 + "0" + "]" * 10000 + "}"
        with self.assertRaisesMessage(ApiError, "JSON inválido"):
            read_json(self.request(payload), ["content"])

    def test_unicode_valido_preserva_acento_emoji_e_quebra_de_linha(self):
        payload = {"content": "Educação 📚\nLeitura e transformação."}
        self.assertEqual(read_json(self.request(json.dumps(payload)), ["content"]), payload)

    def test_identificadores_rejeitam_textos_invalidos_antes_de_consultar_banco(self):
        for value in ("id\x00", "id\ud800", "x" * 65, "", None):
            with self.subTest(value=repr(value)):
                self.assertFalse(valid_identifier(value))
        self.assertTrue(valid_identifier("book-1"))
