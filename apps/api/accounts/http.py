import json
from functools import wraps

from django.core.exceptions import RequestDataTooBig
from django.db import InterfaceError, OperationalError
from django.http import JsonResponse
from django.views.decorators.cache import never_cache

from .models import Profile


class ApiError(Exception):
    def __init__(self, message, *, status=400, fields=None):
        self.message = message
        self.status = status
        self.fields = fields
        super().__init__(message)


def valid_text(value):
    if not isinstance(value, str) or "\x00" in value:
        return False
    try:
        value.encode("utf-8")
    except UnicodeEncodeError:
        return False
    return True


def valid_identifier(value):
    return valid_text(value) and 0 < len(value) <= 64


def validate_json_text(data):
    pending = [(data, 0)]
    while pending:
        value, depth = pending.pop()
        if depth > 64:
            raise ApiError("JSON inválido. Reduza a profundidade dos dados enviados.")
        if isinstance(value, str) and not valid_text(value):
            raise ApiError("O texto contém caracteres inválidos. Revise os dados enviados.")
        if isinstance(value, dict):
            pending.extend((item, depth + 1) for item in value.keys())
            pending.extend((item, depth + 1) for item in value.values())
        elif isinstance(value, list):
            pending.extend((item, depth + 1) for item in value)


def read_json(request, allowed_fields):
    if request.content_type != "application/json":
        raise ApiError("Envie os dados no formato JSON.", status=415)
    try:
        data = json.loads(request.body)
    except (ValueError, UnicodeDecodeError, RecursionError) as error:
        raise ApiError("JSON inválido. Verifique os dados enviados.") from error
    except RequestDataTooBig as error:
        raise ApiError("Os dados enviados excedem o limite permitido.", status=413) from error
    if not isinstance(data, dict):
        raise ApiError("Envie um objeto JSON.")
    validate_json_text(data)
    unexpected = set(data) - set(allowed_fields)
    if unexpected:
        raise ApiError(
            "Há campos não permitidos nesta operação.",
            fields={key: ["Campo não permitido."] for key in sorted(unexpected)},
        )
    return data


def api_view(methods, *, authenticated=False):
    def decorate(view):
        @never_cache
        @wraps(view)
        def wrapped(request, *args, **kwargs):
            if request.method not in methods:
                response = JsonResponse({"error": "Método não permitido."}, status=405)
                response["Allow"] = ", ".join(methods)
                return response
            try:
                if authenticated:
                    if not request.user.is_authenticated or not request.user.is_active:
                        raise ApiError("Entre na sua conta para continuar.", status=401)
                    try:
                        request.account_profile = request.user.profile
                    except Profile.DoesNotExist as error:
                        raise ApiError(
                            "Sua conta não possui um perfil da plataforma.", status=401
                        ) from error
                return view(request, *args, **kwargs)
            except ApiError as error:
                payload = {"error": error.message}
                if error.fields:
                    payload["fields"] = error.fields
                return JsonResponse(payload, status=error.status)
            except (OperationalError, InterfaceError):
                response = JsonResponse(
                    {
                        "error": "Não foi possível acessar seus dados agora. "
                        "Tente novamente em instantes."
                    },
                    status=503,
                )
                response["Retry-After"] = "5"
                return response

        return wrapped

    return decorate


def csrf_failure(request, reason=""):
    return JsonResponse(
        {"error": "Sua sessão de segurança expirou. Atualize a página e tente novamente."},
        status=403,
    )
