from uuid import UUID

from accounts.http import ApiError
from accounts.models import Profile
from accounts.selectors import classes_for, profiles_visible_to

from .models import Essay


def parse_essay_id(value):
    try:
        return UUID(str(value))
    except (ValueError, TypeError, AttributeError):
        raise ApiError("Redação não encontrada.", status=404) from None


def teachers_for(student):
    return Profile.objects.filter(
        role=Profile.Role.TEACHER,
        user__is_active=True,
        memberships__class_group__in=classes_for(student),
    ).distinct()


def essays_for(profile):
    queryset = Essay.objects.select_related("student", "assigned_teacher", "evaluation__teacher")
    if profile.role == Profile.Role.STUDENT:
        return queryset.filter(student=profile)
    return queryset.filter(
        assigned_teacher=profile,
        student__in=profiles_visible_to(profile).filter(role=Profile.Role.STUDENT),
        status__in=[Essay.Status.PENDING, Essay.Status.EVALUATED],
    )


def essay_for(profile, essay_id):
    essay = essays_for(profile).filter(pk=parse_essay_id(essay_id)).first()
    if essay is None:
        raise ApiError("Redação não encontrada.", status=404)
    return essay
