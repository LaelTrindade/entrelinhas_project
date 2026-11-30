"""Catálogo demonstrativo criado pelo comando local seed_demo."""

import json
from pathlib import Path

from .models import Book


def seed_catalog(owner):
    books = json.loads(Path(__file__).with_name("catalog.json").read_text())
    created = 0
    for book in books:
        book_id = book.pop("id")
        _, was_created = Book.objects.get_or_create(pk=book_id, defaults={"owner": owner, **book})
        created += was_created
    return created
