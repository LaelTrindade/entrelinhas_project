from django.urls import path

from . import views

urlpatterns = [
    path("auth/csrf", views.csrf, name="auth-csrf"),
    path("auth/register", views.register, name="auth-register"),
    path("auth/login", views.login, name="auth-login"),
    path("auth/logout", views.logout, name="auth-logout"),
    path("auth/me", views.me, name="auth-me"),
    path("classes", views.classes, name="classes"),
    path("users", views.users, name="users"),
    path("users/<str:profile_id>", views.user_detail, name="user-detail"),
]
