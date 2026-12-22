import uuid
from datetime import timedelta
from concurrent.futures import ThreadPoolExecutor
from django.db import connections
from django.test import TransactionTestCase
from django.utils.timezone import localdate, localtime
from rest_framework.test import APIClient
from .models import *


class Flows(TransactionTestCase):
    def test_public_registration(self):
        c = APIClient()
        payload = dict(
            name="Minh Anh",
            username="anh123",
            email="anh@test.example",
            password="Sample!44212",
            confirm="wrong",
            role="Quản trị",
            is_superuser=True,
        )
        url = "/api/public/register/"
        self.assertEqual(c.post(url, payload, format="json").status_code, 400)
        payload["confirm"] = payload["password"]
        self.assertEqual(c.post(url, payload, format="json").status_code, 200)
        u = User.objects.get(username="anh123")
        self.assertEqual(u.role, "Học viên")
        self.assertFalse(u.is_superuser)
        self.assertTrue(u.check_password(payload["password"]))
        self.assertEqual(c.get("/api/dashboard/").status_code, 200)
        c.logout()
        self.assertEqual(c.post(url, payload, format="json").status_code, 400)
        self.assertEqual(
            c.post("/api/public/login/", payload, format="json").status_code, 200
        )

    def setUp(self):
        def user(n, role="Học viên"):
            return User.objects.create(
                username=n, email=n + "@example.com", role=role, name=n
            )

        self.admin = user("admin", "Quản trị")
        self.teacher = user("teacher", "Giáo viên")
        self.staff = user("staff", "Tư vấn")
        self.a = user("a")
        self.b = user("b")
        self.course = Course.objects.create(
            name="IELTS",
            code="IE",
            language=Language.objects.create(name="Anh"),
            level=Level.objects.create(name="A"),
            sessions=20,
            fee=100,
            published=True,
        )
        self.g = ClassRoom.objects.create(
            name="A",
            teacher=self.teacher,
            course=self.course,
            start=localdate(),
            end=localdate() + timedelta(days=3),
            capacity=1,
            status="Mở ghi danh",
        )
        self.client = APIClient()
        self.client.force_authenticate(self.admin)

    def add(self, k, **data):
        r = self.client.post("/api/" + k + "/", data, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        return r.json().get("id")

    def enroll(self):
        return self.add("enrollments", student=self.a.pk, group=self.g.pk, fee=100)

    def test_lead(self):
        self.client.force_authenticate(None)
        for _ in range(2):
            if not _:
                key = str(uuid.uuid4())
            self.add(
                "public/consult",
                key=key,
                name="A",
                phone="0911111111",
                email=self.a.email,
                consent=True,
            )
        lead = Lead.objects.get()
        self.client.force_authenticate(self.staff)
        self.add(
            "enrollments", student=self.a.pk, group=self.g.pk, lead=lead.pk, fee=100
        )
        lead.refresh_from_db()
        self.assertEqual(lead.status, "Đã chuyển đổi")

    def test_capacity(self):
        def register(u):
            try:
                c = APIClient()
                c.force_authenticate(self.staff)
                return c.post(
                    "/api/enrollments/",
                    dict(student=u.pk, group=self.g.pk, fee=100),
                    format="json",
                ).status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sorted(pool.map(register, [self.a, self.b])), [200, 400])

    def test_receipts(self):
        e = self.enroll()
        for i in [1, 1, 2]:
            self.add("receipts", code=str(i), amount=40, enrollment=e)
        self.add(
            "receipts",
            code="3",
            amount=15,
            enrollment=e,
            kind="Điều chỉnh giảm",
            reason="1 sai",
        )
        self.assertEqual(Enrollment.objects.get().debt, 35)

    def test_result_schedule(self):
        e = self.enroll()
        t = localtime()
        data = dict(
            group=self.g.pk,
            start=t.isoformat(),
            end=(t + timedelta(hours=1)).isoformat(),
            room="A",
        )
        session = self.add("sessions", **data)
        self.assertEqual(
            self.client.post("/api/sessions/", data, format="json").status_code, 400
        )
        self.assertTrue(
            Notification.objects.filter(user=self.a, note__contains="Lịch").exists()
        )
        self.client.force_authenticate(self.teacher)
        self.add("attendance", session=session, enrollment=e, status="Có mặt")
        result = self.add("assessments", name="A", score=8, enrollment=e)
        url = f"/api/assessments/{result}/"
        self.client.force_authenticate(self.a)
        self.assertEqual(self.client.get(url).status_code, 404)
        self.client.force_authenticate(self.admin)
        self.assertEqual(
            self.client.patch(url, {"published": True}, format="json").status_code, 200
        )
        self.client.force_authenticate(self.a)
        self.assertEqual(self.client.get(url).status_code, 200)
        self.client.force_authenticate(self.b)
        self.assertEqual(self.client.get(url).status_code, 404)
        self.assertEqual(self.client.get(f"/api/enrollments/{e}/").status_code, 404)
