from accounts.http import ApiError, valid_identifier
from accounts.models import Profile
from django.core.exceptions import ValidationError
from django.core.validators import URLValidator
from django.db import transaction
from django.db.models.deletion import ProtectedError
from django.utils import timezone

from .models import Book, Reading, Review
from .selectors import can_manage
from .validation import boolean, integer, text

BOOK_FIELDS = {"title", "author", "category", "genre", "synopsis", "pages", "coverUrl", "license"}


def require_student(profile):
    if profile.role != Profile.Role.STUDENT:
        raise ApiError("Esta operação está disponível apenas para alunos.", status=403)


def find_book(book_id, *, lock=False):
    if not valid_identifier(book_id):
        raise ApiError("Livro não encontrado.", status=404)
    books = Book.objects.select_for_update() if lock else Book.objects.all()
    book = books.filter(pk=book_id).first()
    if book is None:
        raise ApiError("Livro não encontrado.", status=404)
    return book


def book_values(data, *, partial=False):
    result = {}
    fields = {
        "title": 200,
        "author": 150,
        "category": 100,
        "genre": 100,
        "synopsis": 10000,
        "license": 200,
    }
    for name, maximum in fields.items():
        if not partial or name in data:
            result[name] = text(data, name, maximum=maximum)
    if "pages" in data:
        result["pages"] = None if data["pages"] is None else integer(data, "pages", 1, 100000)
    if "coverUrl" in data:
        value = text(data, "coverUrl", maximum=2048, required=False)
        if value:
            try:
                URLValidator(schemes=["http", "https"])(value)
            except ValidationError:
                raise ApiError(
                    "Informe uma URL HTTP ou HTTPS válida para a capa.",
                    fields={"coverUrl": ["URL de capa inválida."]},
                ) from None
        result["cover_url"] = value
    return result


def create_book(profile, data):
    if profile.role != Profile.Role.TEACHER:
        raise ApiError("Apenas professores podem cadastrar livros.", status=403)
    return Book.objects.create(owner=profile, **book_values(data))


@transaction.atomic
def update_book(profile, book_id, data):
    book = find_book(book_id, lock=True)
    if not can_manage(profile, book):
        raise ApiError("Você não pode gerenciar este livro.", status=403)
    for name, value in book_values(data, partial=True).items():
        setattr(book, name, value)
    book.save()
    return book


@transaction.atomic
def delete_book(profile, book_id):
    book = find_book(book_id, lock=True)
    if not can_manage(profile, book):
        raise ApiError("Você não pode gerenciar este livro.", status=403)
    try:
        book.delete()
    except ProtectedError:
        raise ApiError(
            "Este livro possui leituras ou resenhas e não pode ser excluído.", status=409
        ) from None


def apply_progress(reading, progress):
    today = timezone.localdate()
    reading.progress = progress
    if progress == 100:
        reading.status = Reading.Status.COMPLETED
        reading.started_at = reading.started_at or today
        reading.completed_at = reading.completed_at or today
    elif progress > 0:
        reading.status = Reading.Status.READING
        reading.started_at = reading.started_at or today
        reading.completed_at = None
    else:
        reading.status = Reading.Status.WANT_TO_READ
        reading.completed_at = None
    reading.save()
    return reading


@transaction.atomic
def add_reading(profile, data):
    require_student(profile)
    book = find_book(text(data, "bookId", maximum=64), lock=True)
    start = boolean(data, "startImmediately", False)
    reading, _ = Reading.objects.get_or_create(student=profile, book=book)
    reading = Reading.objects.select_for_update().get(pk=reading.pk)
    if start and reading.status == Reading.Status.WANT_TO_READ:
        apply_progress(reading, 5)
    return reading


@transaction.atomic
def update_progress(profile, reading_id, data):
    require_student(profile)
    progress = integer(data, "progress", 0, 100)
    try:
        reading = Reading.objects.select_for_update().filter(pk=reading_id, student=profile).first()
    except ValidationError:
        reading = None
    if reading is None:
        raise ApiError("Leitura não encontrada.", status=404)
    return apply_progress(reading, progress)


@transaction.atomic
def save_review(profile, book_id, data):
    require_student(profile)
    find_book(book_id)
    reading = Reading.objects.select_for_update().filter(student=profile, book_id=book_id).first()
    if reading is None or reading.status != Reading.Status.COMPLETED:
        raise ApiError("Conclua a leitura antes de publicar a resenha.", status=409)
    values = {
        "rating": integer(data, "rating", 1, 5),
        "opinion": text(data, "opinion", maximum=5000),
        "favorite_part": text(data, "favoritePart", maximum=5000),
        "would_recommend": boolean(data, "wouldRecommend"),
    }
    review, _ = Review.objects.update_or_create(student=profile, book_id=book_id, defaults=values)
    return review
