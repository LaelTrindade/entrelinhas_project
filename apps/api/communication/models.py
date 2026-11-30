import uuid

from django.db import models


class Post(models.Model):
    class Type(models.TextChoices):
        ANNOUNCEMENT = "announcement", "Comunicado"
        QUESTION = "question", "Dúvida"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    author = models.ForeignKey("accounts.Profile", on_delete=models.PROTECT, related_name="posts")
    class_group = models.ForeignKey(
        "accounts.ClassGroup", on_delete=models.PROTECT, related_name="posts"
    )
    type = models.CharField(max_length=12, choices=Type.choices)
    subject = models.CharField(max_length=200)
    content = models.TextField(max_length=10000)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "id"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(type__in=["announcement", "question"]),
                name="communication_post_type",
            )
        ]

    def __str__(self):
        return self.subject


class Reply(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name="replies")
    author = models.ForeignKey("accounts.Profile", on_delete=models.PROTECT, related_name="replies")
    content = models.TextField(max_length=10000)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]


class PostRead(models.Model):
    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name="read_receipts")
    profile = models.ForeignKey(
        "accounts.Profile", on_delete=models.CASCADE, related_name="post_reads"
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["post", "profile"], name="communication_read_unique")
        ]
