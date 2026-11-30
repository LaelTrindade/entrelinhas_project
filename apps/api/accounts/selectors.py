from django.db.models import Q

from .models import ClassGroup, Profile


def classes_for(profile):
    return ClassGroup.objects.filter(memberships__profile=profile, is_active=True).distinct()


def profiles_visible_to(profile):
    related_role = (
        Profile.Role.TEACHER if profile.role == Profile.Role.STUDENT else Profile.Role.STUDENT
    )
    return Profile.objects.filter(
        Q(pk=profile.pk) | Q(role=related_role, memberships__class_group__in=classes_for(profile)),
        user__is_active=True,
    ).distinct()
