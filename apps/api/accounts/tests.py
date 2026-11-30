import json

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.sessions.models import Session
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.test import Client, TestCase

from .models import ClassGroup, ClassMembership, Profile

PASSWORD = "Leitura#2026-com-seguranca"


def account(email, role="student", *, name="Pessoa de Teste", profile_id=None):
    user = get_user_model().objects.create_user(username=email, email=email, password=PASSWORD)
    return Profile.objects.create(
        **({"id": profile_id} if profile_id else {}),
        user=user,
        name=name,
        email=email,
        role=role,
        subject_area="Língua Portuguesa" if role == "teacher" else "",
    )


class AuthTests(TestCase):
    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)

    def request_json(self, method, path, payload=None, *, client=None):
        client = client or self.client
        token = client.get("/api/auth/csrf").json()["csrfToken"]
        return getattr(client, method)(
            path,
            data=json.dumps(payload or {}),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )

    def register(self, **overrides):
        return self.request_json(
            "post",
            "/api/auth/register",
            {
                "name": "Maria da Silva",
                "email": "maria@example.com",
                "password": PASSWORD,
                "role": "student",
                **overrides,
            },
        )

    def login(self, email="maria@example.com", **overrides):
        return self.request_json(
            "post",
            "/api/auth/login",
            {"email": email, "password": PASSWORD, "rememberMe": False, **overrides},
        )

    def test_registration_persists_normalized_account_with_hashed_password(self):
        response = self.register(email="  MARIA@EXAMPLE.COM ")
        self.assertEqual(response.status_code, 201)
        data = response.json()["user"]
        profile = Profile.objects.get(pk=data["id"])
        self.assertEqual(profile.email, "maria@example.com")
        self.assertEqual(profile.user.email, profile.email)
        self.assertTrue(profile.user.check_password(PASSWORD))
        self.assertNotEqual(profile.user.password, PASSWORD)
        self.assertFalse(profile.user.is_staff)
        self.assertFalse(profile.user.is_superuser)
        self.assertNotIn("password", data)
        self.assertNotIn("username", data)
        self.assertEqual(data["classes"], [])
        self.assertEqual(self.client.get("/api/auth/me").json()["user"]["id"], profile.pk)

    def test_new_browser_can_log_in_to_persisted_account(self):
        registered = self.register().json()["user"]
        other_browser = Client(enforce_csrf_checks=True)
        self.assertEqual(other_browser.get("/api/auth/me").status_code, 401)
        response = self.request_json(
            "post",
            "/api/auth/login",
            {
                "email": "MARIA@example.com",
                "password": PASSWORD,
                "rememberMe": True,
            },
            client=other_browser,
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["user"]["id"], registered["id"])

    def test_session_is_database_backed_and_restored_by_another_client(self):
        self.register()
        key = self.client.cookies[settings.SESSION_COOKIE_NAME].value
        self.assertTrue(Session.objects.filter(session_key=key).exists())
        restored = Client()
        restored.cookies[settings.SESSION_COOKIE_NAME] = key
        self.assertEqual(restored.get("/api/auth/me").status_code, 200)

    def test_teacher_registration_requires_subject_but_grants_no_classes_or_staff(self):
        self.assertEqual(self.register(role="teacher").status_code, 400)
        response = self.register(role="teacher", subjectArea="Português")
        self.assertEqual(response.status_code, 201)
        profile = Profile.objects.get(pk=response.json()["user"]["id"])
        self.assertFalse(profile.user.is_staff)
        self.assertFalse(profile.memberships.exists())
        self.assertEqual(self.client.get("/api/users").json()["users"], [response.json()["user"]])

    def test_student_can_join_active_class_with_valid_code(self):
        classroom = ClassGroup.objects.create(name="EJA Etapa II", code="EJA-2026")
        response = self.register(classCode=" eja-2026 ")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(
            response.json()["user"]["classes"], [{"id": str(classroom.pk), "name": classroom.name}]
        )
        self.assertNotIn("code", json.dumps(response.json()))
        self.assertEqual(ClassMembership.objects.count(), 1)

    def test_bad_or_inactive_class_code_does_not_create_an_account(self):
        ClassGroup.objects.create(name="Turma encerrada", code="ENCERRADA", is_active=False)
        for code in ("ERRADO", "ENCERRADA"):
            with self.subTest(code=code):
                response = self.register(classCode=code)
                self.assertEqual(response.status_code, 400)
                self.assertIn("classCode", response.json()["fields"])
        self.assertFalse(Profile.objects.exists())
        self.assertFalse(get_user_model().objects.exists())

    def test_teacher_cannot_self_assign_a_class_at_registration(self):
        ClassGroup.objects.create(name="EJA Etapa II", code="EJA-2026")
        response = self.register(role="teacher", subjectArea="Português", classCode="EJA-2026")
        self.assertEqual(response.status_code, 400)
        self.assertFalse(Profile.objects.exists())

    def test_duplicate_email_is_case_insensitive_and_does_not_leave_orphan_user(self):
        self.assertEqual(self.register().status_code, 201)
        response = self.register(email="MARIA@example.com")
        self.assertEqual(response.status_code, 409)
        self.assertEqual(Profile.objects.count(), 1)
        self.assertEqual(get_user_model().objects.count(), 1)

    def test_password_validation_rejects_weak_password(self):
        for password in ("123456", "abcdefgh", "123456789012"):
            with self.subTest(password=password):
                response = self.register(password=password)
                self.assertEqual(response.status_code, 400)
                self.assertIn("password", response.json()["fields"])
        self.assertFalse(Profile.objects.exists())

    def test_registration_rejects_privilege_fields_and_invalid_types(self):
        for override in (
            {"role": "admin"},
            {"is_staff": True},
            {"is_superuser": True},
            {"name": []},
            {"email": None},
            {"password": 123456789},
        ):
            with self.subTest(override=override):
                self.assertEqual(self.register(**override).status_code, 400)
        self.assertFalse(Profile.objects.exists())

    def test_login_errors_are_generic_for_missing_wrong_password_and_disabled_user(self):
        self.register()
        errors = []
        errors.append(self.login(email="missing@example.com"))
        errors.append(self.login(password="Senha-totalmente-errada"))
        profile = Profile.objects.get(email="maria@example.com")
        profile.user.is_active = False
        profile.user.save(update_fields=["is_active"])
        errors.append(self.login())
        self.assertTrue(all(item.status_code == 401 for item in errors))
        self.assertEqual(len({item.content for item in errors}), 1)

    def test_remember_me_controls_cookie_expiry_and_session_is_http_only(self):
        self.register()
        temporary = self.login(rememberMe=False)
        cookie = temporary.cookies[settings.SESSION_COOKIE_NAME]
        self.assertTrue(cookie["httponly"])
        self.assertEqual(cookie["samesite"], "Lax")
        self.assertEqual(cookie["max-age"], "")
        self.assertEqual(cookie["expires"], "")
        persistent = self.login(rememberMe=True)
        cookie = persistent.cookies[settings.SESSION_COOKIE_NAME]
        self.assertEqual(cookie["max-age"], 14 * 24 * 60 * 60)
        self.assertTrue(cookie["expires"])

    def test_remember_me_rejects_strings_instead_of_treating_false_as_truthy(self):
        self.register()
        self.assertEqual(self.login(rememberMe="false").status_code, 400)

    def test_logout_invalidates_session_on_the_server(self):
        self.register()
        old_key = self.client.cookies[settings.SESSION_COOKIE_NAME].value
        self.assertEqual(self.request_json("post", "/api/auth/logout").status_code, 204)
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)
        self.assertFalse(Session.objects.filter(session_key=old_key).exists())
        stolen_old_cookie = Client()
        stolen_old_cookie.cookies[settings.SESSION_COOKIE_NAME] = old_key
        self.assertEqual(stolen_old_cookie.get("/api/auth/me").status_code, 401)

    def test_csrf_is_required_on_registration_login_logout_and_profile_changes(self):
        for method, path in (
            ("post", "/api/auth/register"),
            ("post", "/api/auth/login"),
            ("post", "/api/auth/logout"),
            ("patch", "/api/auth/me"),
        ):
            with self.subTest(path=path):
                response = getattr(self.client, method)(path, "{}", content_type="application/json")
                self.assertEqual(response.status_code, 403)
                self.assertIn("error", response.json())
        self.register()
        response = self.client.post("/api/auth/logout", "{}", content_type="application/json")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(self.client.get("/api/auth/me").status_code, 200)

    def test_login_rotates_csrf_and_rejects_cross_origin_request(self):
        self.register()
        old = self.client.get("/api/auth/csrf").json()["csrfToken"]
        response = self.login()
        self.assertEqual(response.status_code, 200)
        stale = self.client.post(
            "/api/auth/logout", "{}", content_type="application/json", HTTP_X_CSRFTOKEN=old
        )
        self.assertEqual(stale.status_code, 403)
        token = self.client.get("/api/auth/csrf").json()["csrfToken"]
        hostile = self.client.post(
            "/api/auth/logout",
            "{}",
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
            HTTP_ORIGIN="https://evil.example",
        )
        self.assertEqual(hostile.status_code, 403)

    def test_api_rejects_invalid_json_arrays_and_content_type(self):
        token = self.client.get("/api/auth/csrf").json()["csrfToken"]
        for content in ("{broken", "[]", "null", '"text"'):
            response = self.client.post(
                "/api/auth/register",
                content,
                content_type="application/json",
                HTTP_X_CSRFTOKEN=token,
            )
            self.assertEqual(response.status_code, 400)
            self.assertIn("error", response.json())
        response = self.client.post(
            "/api/auth/register", "text", content_type="text/plain", HTTP_X_CSRFTOKEN=token
        )
        self.assertEqual(response.status_code, 415)

    def test_profile_update_persists_and_new_email_can_login(self):
        self.register(role="teacher", subjectArea="Português")
        response = self.request_json(
            "patch",
            "/api/auth/me",
            {"name": "Maria Atualizada", "email": "NOVA@example.com", "subjectArea": "Literatura"},
        )
        self.assertEqual(response.status_code, 200)
        profile = Profile.objects.get(email="nova@example.com")
        self.assertEqual(profile.name, "Maria Atualizada")
        self.assertEqual(profile.user.email, "nova@example.com")
        self.assertEqual(profile.subject_area, "Literatura")
        self.request_json("post", "/api/auth/logout")
        self.assertEqual(self.login(email="nova@example.com").status_code, 200)

    def test_profile_cannot_change_role_password_or_class_membership(self):
        self.register()
        for payload in (
            {"role": "teacher"},
            {"is_staff": True},
            {"password": PASSWORD},
            {"classCode": "EJA"},
            {"id": "teacher-1"},
        ):
            with self.subTest(payload=payload):
                self.assertEqual(
                    self.request_json("patch", "/api/auth/me", payload).status_code, 400
                )
        profile = Profile.objects.get(email="maria@example.com")
        self.assertEqual(profile.role, "student")
        self.assertFalse(profile.user.is_staff)

    def test_profile_update_duplicate_email_preserves_original_account(self):
        account("other@example.com")
        self.register()
        response = self.request_json("patch", "/api/auth/me", {"email": "OTHER@example.com"})
        self.assertEqual(response.status_code, 409)
        self.assertTrue(Profile.objects.filter(email="maria@example.com").exists())

    def test_auth_and_directory_reject_unauthenticated_requests(self):
        for path in ("/api/auth/me", "/api/classes", "/api/users", "/api/users/unknown"):
            with self.subTest(path=path):
                self.assertEqual(self.client.get(path).status_code, 401)

    def test_unsupported_methods_are_json_errors(self):
        self.assertEqual(self.client.get("/api/auth/login").status_code, 405)
        self.assertEqual(
            self.client.get("/api/auth/login").json(), {"error": "Método não permitido."}
        )


class PermissionTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.student = account("student@example.com")
        cls.peer = account("peer@example.com")
        cls.other_student = account("outside@example.com")
        cls.teacher = account("teacher@example.com", "teacher")
        cls.other_teacher = account("otherteacher@example.com", "teacher")
        cls.unassigned_teacher = account("unassigned@example.com", "teacher")
        cls.group = ClassGroup.objects.create(name="Turma A", code="TURMA-A")
        cls.other_group = ClassGroup.objects.create(name="Turma B", code="TURMA-B")
        for profile in (cls.student, cls.peer, cls.teacher):
            ClassMembership.objects.create(profile=profile, class_group=cls.group)
        for profile in (cls.other_student, cls.other_teacher):
            ClassMembership.objects.create(profile=profile, class_group=cls.other_group)

    def visible_ids(self, profile):
        self.client.force_login(profile.user)
        response = self.client.get("/api/users")
        self.assertEqual(response.status_code, 200)
        return {item["id"] for item in response.json()["users"]}

    def test_student_sees_self_and_assigned_teachers_only(self):
        self.assertEqual(self.visible_ids(self.student), {self.student.pk, self.teacher.pk})

    def test_teacher_sees_only_self_and_students_from_assigned_classes(self):
        self.assertEqual(
            self.visible_ids(self.teacher), {self.teacher.pk, self.student.pk, self.peer.pk}
        )

    def test_unassigned_teacher_cannot_see_any_student(self):
        self.assertEqual(self.visible_ids(self.unassigned_teacher), {self.unassigned_teacher.pk})
        self.assertEqual(self.client.get("/api/classes").json()["classes"], [])

    def test_detail_cannot_bypass_directory_scope(self):
        self.client.force_login(self.student.user)
        self.assertEqual(self.client.get(f"/api/users/{self.teacher.pk}").status_code, 200)
        for hidden in (self.peer, self.other_student, self.other_teacher):
            with self.subTest(profile=hidden.pk):
                self.assertEqual(self.client.get(f"/api/users/{hidden.pk}").status_code, 404)
        self.client.force_login(self.teacher.user)
        self.assertEqual(self.client.get(f"/api/users/{self.other_student.pk}").status_code, 404)

    def test_class_list_excludes_unrelated_classes_and_enrollment_codes(self):
        self.client.force_login(self.student.user)
        self.assertEqual(
            self.client.get("/api/classes").json(),
            {"classes": [{"id": str(self.group.pk), "name": self.group.name}]},
        )
        self.assertNotIn("code", self.client.get("/api/classes").json()["classes"][0])

    def test_inactive_class_revokes_directory_visibility(self):
        self.group.is_active = False
        self.group.save(update_fields=["is_active"])
        self.assertEqual(self.visible_ids(self.teacher), {self.teacher.pk})

    def test_inactive_account_is_not_in_directory(self):
        self.peer.user.is_active = False
        self.peer.user.save(update_fields=["is_active"])
        self.assertEqual(self.visible_ids(self.teacher), {self.teacher.pk, self.student.pk})

    def test_related_profile_does_not_disclose_other_classes(self):
        ClassMembership.objects.create(profile=self.teacher, class_group=self.other_group)
        self.client.force_login(self.student.user)
        data = self.client.get(f"/api/users/{self.teacher.pk}").json()["user"]
        self.assertEqual(data["classes"], [{"id": str(self.group.pk), "name": self.group.name}])

    def test_admin_created_user_without_profile_cannot_use_platform_api(self):
        admin = get_user_model().objects.create_superuser(
            username="admin", email="admin@example.com", password=PASSWORD
        )
        self.client.force_login(admin)
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)


class ModelTests(TestCase):
    def test_membership_is_unique(self):
        profile = account("member@example.com")
        group = ClassGroup.objects.create(name="Turma", code="TURMA")
        ClassMembership.objects.create(profile=profile, class_group=group)
        with self.assertRaises(IntegrityError), transaction.atomic():
            ClassMembership.objects.create(profile=profile, class_group=group)

    def test_database_enforces_case_insensitive_email_uniqueness(self):
        first = account("first@example.com")
        second = account("second@example.com")
        with self.assertRaises(IntegrityError), transaction.atomic():
            Profile.objects.filter(pk=second.pk).update(email=first.email.upper())

    def test_admin_profile_validation_requires_teacher_subject(self):
        profile = account("teacher@example.com", "teacher")
        profile.subject_area = ""
        with self.assertRaises(ValidationError):
            profile.full_clean()
