from django.urls import path

from .chat import chat
from .views import health

urlpatterns = [path("chat", chat, name="study-chat"), path("health", health, name="health")]
