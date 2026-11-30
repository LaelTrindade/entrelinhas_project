from django.contrib import admin

from .models import Notification


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ["title", "recipient", "read", "created_at"]
    list_filter = ["read"]
    search_fields = ["title", "recipient__name"]
    readonly_fields = ["created_at"]
