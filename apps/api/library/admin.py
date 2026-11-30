from django.contrib import admin

from .models import Book, Reading, Review

admin.site.register([Book, Reading, Review])
