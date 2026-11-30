from django.urls import path

from . import views

urlpatterns = [
    path("talk-back", views.posts, name="talk-back"),
    path("talk-back/<str:post_id>/replies", views.replies, name="talk-back-replies"),
    path("talk-back/<str:post_id>/read", views.read, name="talk-back-read"),
]
