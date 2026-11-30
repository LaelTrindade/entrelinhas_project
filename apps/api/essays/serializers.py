from collections import defaultdict

from accounts.models import ClassMembership, Profile
from accounts.selectors import classes_for

from .models import TeacherEvaluation


def serialize_essays(queryset, *, viewer):
    essays = list(queryset)
    memberships = ClassMembership.objects.filter(
        profile_id__in={essay.student_id for essay in essays}, class_group__is_active=True
    )
    if viewer.role == Profile.Role.TEACHER:
        memberships = memberships.filter(class_group__in=classes_for(viewer))
    names = defaultdict(list)
    for profile_id, name in memberships.order_by("class_group__name", "class_group_id").values_list(
        "profile_id", "class_group__name"
    ):
        names[profile_id].append(name)
    return [
        serialize_essay(essay, viewer=viewer, student_class=", ".join(names[essay.student_id]))
        for essay in essays
    ]


def serialize_essay(essay, *, viewer, student_class=None):
    if student_class is None:
        groups = classes_for(essay.student)
        if viewer.role == Profile.Role.TEACHER:
            groups = groups.filter(pk__in=classes_for(viewer))
        student_class = ", ".join(groups.values_list("name", flat=True))
    data = {
        "id": str(essay.pk),
        "studentId": essay.student_id,
        "studentName": essay.student.name,
        "studentClass": student_class,
        "assignedTeacherId": essay.assigned_teacher_id or "",
        "title": essay.title,
        "content": essay.content,
        "status": essay.status,
        "createdAt": essay.created_at.isoformat(),
        "updatedAt": essay.updated_at.isoformat(),
    }
    if essay.submitted_at:
        data["submittedAt"] = essay.submitted_at.isoformat()
    if essay.ai_analysis is not None:
        data["aiAnalysis"] = essay.ai_analysis
    try:
        evaluation = essay.evaluation
    except TeacherEvaluation.DoesNotExist:
        evaluation = None
    if evaluation:
        feedback = {
            "teacherId": evaluation.teacher_id,
            "teacherName": evaluation.teacher.name,
            "generalComments": evaluation.general_comments,
            "strengths": evaluation.strengths,
            "improvements": evaluation.improvements,
            "recommendations": evaluation.recommendations,
            "evaluatedAt": evaluation.evaluated_at.isoformat(),
        }
        if evaluation.grade is not None:
            feedback["grade"] = float(evaluation.grade)
        data["teacherEvaluation"] = feedback
    return data
