from django.contrib import admin

from .models import Post, PostRead, Reply

admin.site.register([Post, PostRead, Reply])
