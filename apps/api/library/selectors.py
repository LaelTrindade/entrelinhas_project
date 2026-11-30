from accounts.models import Profile
from accounts.selectors import profiles_visible_to


def visible_student_ids(profile):
    if profile.role == Profile.Role.STUDENT:
        return [profile.pk]
    return (
        profiles_visible_to(profile).filter(role=Profile.Role.STUDENT).values_list("pk", flat=True)
    )


def can_manage(profile, book):
    return profile.user.is_staff or (
        profile.role == Profile.Role.TEACHER and book.owner_id == profile.pk
    )
