from .selectors import can_manage


def book_json(book, viewer):
    result = {
        "id": book.pk,
        "title": book.title,
        "author": book.author,
        "category": book.category,
        "genre": book.genre,
        "synopsis": book.synopsis,
        "coverUrl": book.cover_url,
        "license": book.license,
        "canManage": can_manage(viewer, book),
    }
    if book.pages is not None:
        result["pages"] = book.pages
    return result


def reading_json(reading):
    result = {
        "id": str(reading.pk),
        "userId": reading.student_id,
        "bookId": reading.book_id,
        "status": reading.status,
        "progress": reading.progress,
    }
    if reading.started_at:
        result["startedAt"] = reading.started_at.isoformat()
    if reading.completed_at:
        result["completedAt"] = reading.completed_at.isoformat()
    return result


def review_json(review):
    return {
        "id": str(review.pk),
        "userId": review.student_id,
        "bookId": review.book_id,
        "rating": review.rating,
        "opinion": review.opinion,
        "favoritePart": review.favorite_part,
        "wouldRecommend": review.would_recommend,
        "createdAt": review.created_at.isoformat(),
    }
