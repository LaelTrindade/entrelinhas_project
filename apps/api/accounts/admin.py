from django.contrib import admin

from .models import ClassGroup, ClassMembership, Profile


class ClassMembershipInline(admin.TabularInline):
    model = ClassMembership
    extra = 0
    autocomplete_fields = ["profile"]


@admin.register(ClassGroup)
class ClassGroupAdmin(admin.ModelAdmin):
    list_display = ["name", "code", "is_active"]
    list_filter = ["is_active"]
    search_fields = ["name", "code"]
    inlines = [ClassMembershipInline]


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ["name", "email", "role", "subject_area"]
    list_filter = ["role"]
    search_fields = ["name", "email"]
    autocomplete_fields = ["user"]
    readonly_fields = ["id", "created_at"]

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        obj.user.email = obj.email
        obj.user.save(update_fields=["email"])


@admin.register(ClassMembership)
class ClassMembershipAdmin(admin.ModelAdmin):
    list_display = ["profile", "class_group"]
    list_filter = ["class_group", "profile__role"]
    search_fields = ["profile__name", "profile__email", "class_group__name"]
    autocomplete_fields = ["profile", "class_group"]
