from .models import Profile
from .selectors import classes_for


def serialize_class(class_group):
    return {"id": str(class_group.id), "name": class_group.name}


def serialize_profile(profile, *, viewer=None):
    classes = classes_for(profile)
    if viewer is not None and viewer.pk != profile.pk:
        classes = classes.filter(pk__in=classes_for(viewer))
    class_items = [serialize_class(item) for item in classes]
    data = {
        "id": profile.pk,
        "name": profile.name,
        "email": profile.email,
        "role": profile.role,
        "classes": class_items,
    }
    if profile.role == Profile.Role.STUDENT:
        data["classGroup"] = ", ".join(item["name"] for item in class_items)
    else:
        data["subjectArea"] = profile.subject_area
    return data
