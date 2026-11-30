"""Oculta a URI do banco nos relatórios de erro do Django."""

from django.views.debug import SafeExceptionReporterFilter


class DatabaseCredentialsFilter(SafeExceptionReporterFilter):
    def cleanse_setting(self, key, value):
        if isinstance(key, str) and key.upper() == "DATABASE_URL":
            return self.cleansed_substitute
        return super().cleanse_setting(key, value)
