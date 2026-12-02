"""Páginas React; URLs desconhecidas da API e arquivos ausentes continuam sendo 404."""

from django.conf import settings
from django.http import FileResponse, Http404
from django.urls import re_path
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_safe

from .urls import urlpatterns as api_patterns


@never_cache
@require_safe
def frontend(request):
    try:
        return FileResponse((settings.WEB_DIST / "index.html").open("rb"), content_type="text/html")
    except FileNotFoundError:
        raise Http404("Frontend não compilado.") from None


urlpatterns = [
    *api_patterns,
    re_path(r"^(?:|login/?|cadastro/?|(?:aluno|professor)(?:/[^.]*)?)$", frontend),
]
