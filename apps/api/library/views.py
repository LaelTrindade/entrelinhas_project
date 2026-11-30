from accounts.http import api_view, read_json
from django.http import HttpResponse, JsonResponse

from . import services
from .models import Book, Reading, Review
from .selectors import visible_student_ids
from .serializers import book_json, reading_json, review_json


@api_view(["GET", "POST"], authenticated=True)
def books(request):
    profile = request.account_profile
    if request.method == "POST":
        book = services.create_book(profile, read_json(request, services.BOOK_FIELDS))
        return JsonResponse({"book": book_json(book, profile)}, status=201)
    return JsonResponse({"books": [book_json(book, profile) for book in Book.objects.all()]})


@api_view(["PATCH", "DELETE"], authenticated=True)
def book_detail(request, book_id):
    profile = request.account_profile
    if request.method == "DELETE":
        services.delete_book(profile, book_id)
        return HttpResponse(status=204)
    book = services.update_book(profile, book_id, read_json(request, services.BOOK_FIELDS))
    return JsonResponse({"book": book_json(book, profile)})


@api_view(["GET", "POST"], authenticated=True)
def library(request):
    profile = request.account_profile
    if request.method == "POST":
        reading = services.add_reading(profile, read_json(request, {"bookId", "startImmediately"}))
        return JsonResponse({"userBook": reading_json(reading)})
    readings = Reading.objects.filter(student_id__in=visible_student_ids(profile))
    return JsonResponse({"userBooks": [reading_json(reading) for reading in readings]})


@api_view(["PATCH"], authenticated=True)
def reading_detail(request, reading_id):
    reading = services.update_progress(
        request.account_profile, reading_id, read_json(request, {"progress"})
    )
    return JsonResponse({"userBook": reading_json(reading)})


@api_view(["GET"], authenticated=True)
def reviews(request):
    rows = Review.objects.filter(student_id__in=visible_student_ids(request.account_profile))
    return JsonResponse({"reviews": [review_json(review) for review in rows]})


@api_view(["PUT"], authenticated=True)
def review_detail(request, book_id):
    review = services.save_review(
        request.account_profile,
        book_id,
        read_json(request, {"rating", "opinion", "favoritePart", "wouldRecommend"}),
    )
    return JsonResponse({"review": review_json(review)})
