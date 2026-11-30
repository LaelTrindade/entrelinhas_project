from accounts.http import ApiError
from accounts.models import Profile
from accounts.selectors import classes_for
from django.core.exceptions import ValidationError
from django.db import transaction
from notifications.services import notify

from .models import Post, PostRead, Reply
from .selectors import audience, posts_visible_to


def text(data, field, maximum):
    value = data.get(field)
    if not isinstance(value, str) or not value.strip() or len(value) > maximum:
        raise ApiError(
            "Confira os campos informados.",
            fields={field: [f"Informe um texto de até {maximum} caracteres."]},
        )
    return value.strip()


def find_post(profile, post_id, *, lock=False):
    try:
        query = posts_visible_to(profile)
        if lock:
            query = query.select_for_update(of=("self",))
        post = query.filter(pk=post_id).first()
    except ValidationError:
        post = None
    if post is None:
        raise ApiError("Publicação não encontrada.", status=404)
    return post


def notify_audience(post, author, title):
    recipients = audience(post).exclude(pk=author.pk)
    for role, route in (
        (Profile.Role.STUDENT, "/aluno/talk-back"),
        (Profile.Role.TEACHER, "/professor/talk-back"),
    ):
        notify(
            recipients.filter(role=role),
            title=title,
            message=f"{author.name}: {post.subject}",
            link_to=route,
        )


@transaction.atomic
def create_post(profile, data):
    class_id = text(data, "classId", 64)
    try:
        class_group = classes_for(profile).filter(pk=class_id).first()
    except ValidationError:
        class_group = None
    if class_group is None:
        raise ApiError("Turma não encontrada ou sem vínculo ativo.", status=404)
    post = Post.objects.create(
        author=profile,
        class_group=class_group,
        type=Post.Type.ANNOUNCEMENT if profile.role == Profile.Role.TEACHER else Post.Type.QUESTION,
        subject=text(data, "subject", 200),
        content=text(data, "content", 10000),
    )
    PostRead.objects.create(post=post, profile=profile)
    notify_audience(
        post,
        profile,
        "Novo comunicado publicado"
        if post.type == Post.Type.ANNOUNCEMENT
        else "Nova dúvida de aluno",
    )
    return find_post(profile, post.pk)


@transaction.atomic
def add_reply(profile, post_id, data):
    post = find_post(profile, post_id, lock=True)
    Reply.objects.create(post=post, author=profile, content=text(data, "content", 10000))
    post.read_receipts.all().delete()
    PostRead.objects.create(post=post, profile=profile)
    notify_audience(post, profile, "Nova resposta no mural")
    return find_post(profile, post.pk)


@transaction.atomic
def mark_read(profile, post_id):
    post = find_post(profile, post_id, lock=True)
    PostRead.objects.get_or_create(post=post, profile=profile)
    return find_post(profile, post.pk)
