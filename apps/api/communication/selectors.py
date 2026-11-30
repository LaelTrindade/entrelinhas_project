from accounts.models import Profile
from accounts.selectors import classes_for
from django.db.models import Prefetch, Q

from .models import Post, Reply


def posts_visible_to(profile):
    posts = Post.objects.filter(class_group__in=classes_for(profile))
    if profile.role == Profile.Role.STUDENT:
        posts = posts.filter(Q(type=Post.Type.ANNOUNCEMENT) | Q(author=profile))
    return posts.select_related("author", "class_group").prefetch_related(
        Prefetch("replies", queryset=Reply.objects.select_related("author")), "read_receipts"
    )


def audience(post):
    profiles = Profile.objects.filter(
        memberships__class_group=post.class_group,
        memberships__class_group__is_active=True,
        user__is_active=True,
    )
    if post.type == Post.Type.QUESTION:
        profiles = profiles.filter(Q(role=Profile.Role.TEACHER) | Q(pk=post.author_id))
    return profiles.distinct()
