from accounts.http import api_view, read_json
from django.http import HttpResponse, JsonResponse

from .models import Notification


@api_view(["GET"], authenticated=True)
def notifications(request):
    records = Notification.objects.filter(recipient=request.account_profile)
    return JsonResponse(
        {
            "notifications": [
                {
                    "id": str(item.pk),
                    "userId": item.recipient_id,
                    "title": item.title,
                    "message": item.message,
                    "linkTo": item.link_to,
                    "read": item.read,
                    "createdAt": item.created_at.isoformat(),
                }
                for item in records
            ]
        }
    )


@api_view(["POST"], authenticated=True)
def mark_read(request):
    read_json(request, [])
    Notification.objects.filter(recipient=request.account_profile, read=False).update(read=True)
    return HttpResponse(status=204)
