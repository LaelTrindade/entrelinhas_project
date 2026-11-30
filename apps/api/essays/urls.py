from django.urls import path

from . import views

urlpatterns = [
    path("essays", views.essays, name="essays"),
    path("essays/<str:essay_id>", views.detail, name="essay-detail"),
    path("essays/<str:essay_id>/analyze", views.analyze, name="essay-analyze"),
    path("essays/<str:essay_id>/submit", views.submit, name="essay-submit"),
    path("essays/<str:essay_id>/evaluation", views.evaluate, name="essay-evaluation"),
]
