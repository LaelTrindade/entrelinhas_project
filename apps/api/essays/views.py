from accounts.http import api_view, read_json
from django.http import JsonResponse

from .selectors import essay_for, essays_for
from .serializers import serialize_essay, serialize_essays
from .services import analyze_essay, create_essay, evaluate_essay, submit_essay, update_essay

DRAFT_FIELDS = ["title", "content", "assignedTeacherId"]


@api_view(["GET", "POST"], authenticated=True)
def essays(request):
    profile = request.account_profile
    if request.method == "GET":
        return JsonResponse({"essays": serialize_essays(essays_for(profile), viewer=profile)})
    essay = create_essay(profile, read_json(request, DRAFT_FIELDS))
    return JsonResponse({"essay": serialize_essay(essay, viewer=profile)}, status=201)


@api_view(["GET", "PATCH"], authenticated=True)
def detail(request, essay_id):
    profile = request.account_profile
    if request.method == "PATCH":
        essay = update_essay(profile, essay_id, read_json(request, DRAFT_FIELDS))
    else:
        essay = essay_for(profile, essay_id)
    return JsonResponse({"essay": serialize_essay(essay, viewer=profile)})


@api_view(["POST"], authenticated=True)
def analyze(request, essay_id):
    read_json(request, [])
    essay = analyze_essay(request.account_profile, essay_id)
    return JsonResponse({"essay": serialize_essay(essay, viewer=request.account_profile)})


@api_view(["POST"], authenticated=True)
def submit(request, essay_id):
    read_json(request, [])
    essay = submit_essay(request.account_profile, essay_id)
    return JsonResponse({"essay": serialize_essay(essay, viewer=request.account_profile)})


@api_view(["POST"], authenticated=True)
def evaluate(request, essay_id):
    data = read_json(
        request, ["grade", "generalComments", "strengths", "improvements", "recommendations"]
    )
    essay = evaluate_essay(request.account_profile, essay_id, data)
    return JsonResponse({"essay": serialize_essay(essay, viewer=request.account_profile)})
