from accounts.http import api_view, read_json
from django.http import JsonResponse

from . import services
from .selectors import posts_visible_to
from .serializers import post_json


@api_view(["GET", "POST"], authenticated=True)
def posts(request):
    profile = request.account_profile
    if request.method == "POST":
        post = services.create_post(profile, read_json(request, {"classId", "subject", "content"}))
        return JsonResponse({"post": post_json(post, profile)}, status=201)
    return JsonResponse({"posts": [post_json(post, profile) for post in posts_visible_to(profile)]})


@api_view(["POST"], authenticated=True)
def replies(request, post_id):
    profile = request.account_profile
    post = services.add_reply(profile, post_id, read_json(request, {"content"}))
    return JsonResponse({"post": post_json(post, profile)})


@api_view(["POST"], authenticated=True)
def read(request, post_id):
    read_json(request, set())
    profile = request.account_profile
    post = services.mark_read(profile, post_id)
    return JsonResponse({"post": post_json(post, profile)})
