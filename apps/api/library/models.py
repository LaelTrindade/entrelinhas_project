import uuid

from django.db import models


def book_id():
    return str(uuid.uuid4())


class Book(models.Model):
    id = models.CharField(primary_key=True, max_length=64, default=book_id, editable=False)
    owner = models.ForeignKey("accounts.Profile", on_delete=models.PROTECT, related_name="books")
    title = models.CharField(max_length=200)
    author = models.CharField(max_length=150)
    category = models.CharField(max_length=100)
    genre = models.CharField(max_length=100)
    synopsis = models.TextField(max_length=10000)
    pages = models.PositiveIntegerField(null=True, blank=True)
    cover_url = models.URLField(max_length=2048, blank=True)
    license = models.CharField(max_length=200)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["title", "id"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(pages__isnull=True) | models.Q(pages__gte=1, pages__lte=100000),
                name="library_book_pages_range",
            )
        ]

    def __str__(self):
        return self.title


class Reading(models.Model):
    class Status(models.TextChoices):
        WANT_TO_READ = "want_to_read", "Quero ler"
        READING = "reading", "Em andamento"
        COMPLETED = "completed", "Concluído"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student = models.ForeignKey(
        "accounts.Profile", on_delete=models.CASCADE, related_name="readings"
    )
    book = models.ForeignKey(Book, on_delete=models.PROTECT, related_name="readings")
    progress = models.PositiveSmallIntegerField(default=0)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.WANT_TO_READ)
    started_at = models.DateField(null=True, blank=True)
    completed_at = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ["-started_at", "id"]
        constraints = [
            models.UniqueConstraint(fields=["student", "book"], name="library_reading_unique"),
            models.CheckConstraint(
                condition=models.Q(progress__lte=100), name="library_progress_range"
            ),
            models.CheckConstraint(
                condition=(
                    models.Q(status="want_to_read", progress=0, completed_at__isnull=True)
                    | models.Q(
                        status="reading",
                        progress__gt=0,
                        progress__lt=100,
                        started_at__isnull=False,
                        completed_at__isnull=True,
                    )
                    | models.Q(
                        status="completed",
                        progress=100,
                        started_at__isnull=False,
                        completed_at__isnull=False,
                    )
                ),
                name="library_reading_consistent_status",
            ),
        ]


class Review(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student = models.ForeignKey(
        "accounts.Profile", on_delete=models.CASCADE, related_name="reviews"
    )
    book = models.ForeignKey(Book, on_delete=models.PROTECT, related_name="reviews")
    rating = models.PositiveSmallIntegerField()
    opinion = models.TextField(max_length=5000)
    favorite_part = models.TextField(max_length=5000)
    would_recommend = models.BooleanField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "id"]
        constraints = [
            models.UniqueConstraint(fields=["student", "book"], name="library_review_unique"),
            models.CheckConstraint(
                condition=models.Q(rating__gte=1, rating__lte=5), name="library_rating_range"
            ),
        ]
