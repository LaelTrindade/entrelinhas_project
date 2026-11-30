from accounts.models import Profile

from .models import Notification


def notify(recipients, *, title, message, link_to):
    """Persiste os avisos na mesma transação da operação que os originou."""
    recipient_ids = {profile.pk for profile in recipients}
    active_ids = Profile.objects.filter(pk__in=recipient_ids, user__is_active=True).values_list(
        "pk", flat=True
    )
    return Notification.objects.bulk_create(
        [
            Notification(
                recipient_id=profile_id,
                title=title[:200],
                message=message[:500],
                link_to=link_to,
            )
            for profile_id in active_ids
        ]
    )
