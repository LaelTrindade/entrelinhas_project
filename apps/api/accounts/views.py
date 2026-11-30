from django.conf import settings
from django.contrib.auth import login as session_login
from django.contrib.auth import logout as session_logout
from django.http import HttpResponse, JsonResponse
from django.middleware.csrf import get_token

from .http import ApiError, api_view, read_json, valid_identifier
from .selectors import classes_for, profiles_visible_to
from .serializers import serialize_class, serialize_profile
from .services import authenticate_account, create_account, update_profile


@api_view(["GET"])
def csrf(request):
    return JsonResponse({"csrfToken": get_token(request)})


@api_view(["POST"])
def register(request):
    data = read_json(request, ["name", "email", "password", "role", "classCode", "subjectArea"])
    profile = create_account(data)
    session_login(request, profile.user, backend="django.contrib.auth.backends.ModelBackend")
    request.session.set_expiry(0)
    return JsonResponse({"user": serialize_profile(profile)}, status=201)


@api_view(["POST"])
def login(request):
    data = read_json(request, ["email", "password", "rememberMe"])
    profile, remember_me = authenticate_account(request, data)
    session_login(request, profile.user, backend="django.contrib.auth.backends.ModelBackend")
    request.session.set_expiry(settings.SESSION_COOKIE_AGE if remember_me else 0)
    return JsonResponse({"user": serialize_profile(profile)})


@api_view(["POST"])
def logout(request):
    session_logout(request)
    return HttpResponse(status=204)


@api_view(["GET", "PATCH"], authenticated=True)
def me(request):
    profile = request.account_profile
    if request.method == "PATCH":
        profile = update_profile(profile, read_json(request, ["name", "email", "subjectArea"]))
    return JsonResponse({"user": serialize_profile(profile)})


@api_view(["GET"], authenticated=True)
def classes(request):
    return JsonResponse(
        {"classes": [serialize_class(item) for item in classes_for(request.account_profile)]}
    )


@api_view(["GET"], authenticated=True)
def users(request):
    viewer = request.account_profile
    return JsonResponse(
        {"users": [serialize_profile(item, viewer=viewer) for item in profiles_visible_to(viewer)]}
    )


@api_view(["GET"], authenticated=True)
def user_detail(request, profile_id):
    if not valid_identifier(profile_id):
        raise ApiError("Usuário não encontrado.", status=404)
    viewer = request.account_profile
    profile = profiles_visible_to(viewer).filter(pk=profile_id).first()
    if profile is None:
        raise ApiError("Usuário não encontrado.", status=404)
    return JsonResponse({"user": serialize_profile(profile, viewer=viewer)})
