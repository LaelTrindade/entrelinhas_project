from django.contrib import admin

from .models import Essay, TeacherEvaluation


@admin.register(Essay)
class EssayAdmin(admin.ModelAdmin):
    list_display = ["title", "student", "assigned_teacher", "status", "updated_at"]
    list_filter = ["status"]
    search_fields = ["title", "student__name", "assigned_teacher__name"]
    readonly_fields = ["created_at", "updated_at", "submitted_at", "ai_analysis"]


@admin.register(TeacherEvaluation)
class TeacherEvaluationAdmin(admin.ModelAdmin):
    list_display = ["essay", "teacher", "grade", "evaluated_at"]
    readonly_fields = ["evaluated_at"]
