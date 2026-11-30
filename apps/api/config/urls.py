from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("core.urls")),
    path("api/", include("accounts.urls")),
    path("api/", include("notifications.urls")),
    path("api/", include("library.urls")),
    path("api/", include("essays.urls")),
    path("api/", include("communication.urls")),
]
