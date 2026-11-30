from django.urls import path
from .views import health, chat_tutor

urlpatterns = [
    path("health", health),
    path("chat/", chat_tutor),
]