from django.urls import path

from . import views

urlpatterns = [
    path("books", views.books, name="books"),
    path("books/<str:book_id>", views.book_detail, name="book-detail"),
    path("library", views.library, name="library"),
    path("library/<str:reading_id>", views.reading_detail, name="reading-detail"),
    path("reviews", views.reviews, name="reviews"),
    path("reviews/<str:book_id>", views.review_detail, name="review-detail"),
]
