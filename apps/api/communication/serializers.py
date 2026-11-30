def post_json(post, viewer):
    return {
        "id": str(post.pk),
        "authorId": post.author_id,
        "authorName": post.author.name,
        "authorRole": post.author.role,
        "classId": str(post.class_group_id),
        "className": post.class_group.name,
        "type": post.type,
        "subject": post.subject,
        "content": post.content,
        "createdAt": post.created_at.isoformat(),
        "readBy": [viewer.pk]
        if any(read.profile_id == viewer.pk for read in post.read_receipts.all())
        else [],
        "replies": [
            {
                "id": str(reply.pk),
                "authorId": reply.author_id,
                "authorName": reply.author.name,
                "authorRole": reply.author.role,
                "content": reply.content,
                "createdAt": reply.created_at.isoformat(),
            }
            for reply in post.replies.all()
        ],
    }
