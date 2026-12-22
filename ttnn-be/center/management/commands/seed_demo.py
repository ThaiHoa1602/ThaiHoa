import os
from django.core.management.base import BaseCommand
from datetime import timedelta
from django.utils.timezone import localdate, localtime
from django.db import transaction
from center.models import *


@transaction.atomic
def seed():
    if User.objects.exists():
        return
    users = []
    for key, name, role in [
        ("admin", "Nguyễn Minh An", "Quản trị"),
        ("teacher", "Trần Mai Anh", "Giáo viên"),
        ("student", "Lê Minh Khoa", "Học viên"),
        ("staff", "Phạm Ngọc Hà", "Tư vấn"),
    ]:
        users.append(
            User.objects.create_user(
                username=key,
                name=name,
                role=role,
                email=key + "@example.com",
                password=os.environ["DEMO_PASSWORD"],
            )
        )
    for i, (language, name, level, fee, goal) in enumerate(
        [
            (
                "Tiếng Anh",
                "IELTS Foundation",
                "A2",
                4200000,
                "Xây nền tảng cho mục tiêu IELTS 5.5",
            ),
            (
                "Tiếng Nhật",
                "Tiếng Nhật sơ cấp",
                "N5",
                3500000,
                "Đọc hai bảng chữ và giao tiếp cơ bản",
            ),
            (
                "Tiếng Hàn",
                "Tiếng Hàn nhập môn",
                "TOPIK I",
                2900000,
                "Tự tin giới thiệu bản thân và hỏi đường",
            ),
            (
                "Tiếng Trung",
                "Giao tiếp tiếng Trung",
                "HSK 2",
                3200000,
                "Phản xạ tốt trong 20 tình huống hằng ngày",
            ),
        ]
    ):
        c = Course.objects.create(
            code="LG0" + str(i + 1),
            name=name,
            language=Language.objects.create(name=language),
            level=Level.objects.create(name=level),
            fee=fee,
            goal=goal,
            audience="Người mới bắt đầu, sinh viên và người đi làm",
            description="Học theo nhóm nhỏ với bài luyện nghe, nói và phản hồi cá nhân sau mỗi chủ đề.",
            sessions=24 + i * 4,
            published=True,
            mode="Trực tuyến" if i == 1 else "Tại lớp",
        )
        start = localdate() + timedelta(days=7 + i)
        g = ClassRoom.objects.create(
            name=c.code + "-A",
            course=c,
            teacher=users[1],
            capacity=16,
            start=start,
            end=start + timedelta(days=120),
            room="P.20" + str(i + 1),
            status="Mở ghi danh",
        )
        t = localtime().replace(hour=18, minute=0, second=0, microsecond=0) + timedelta(
            days=7 + i
        )
        Session.objects.create(
            group=g, start=t, end=t + timedelta(minutes=90), room=g.room
        )
        if not i:
            Enrollment.objects.create(
                group=g, student=users[2], fee=c.fee, status="Đang học"
            )
    for slug, kind, name, body in [
        (
            "gioi-thieu",
            "Giới thiệu",
            "Trung tâm ngoại ngữ Lingo",
            "Lingo kết hợp lớp học nhóm nhỏ với các hoạt động thực hành giao tiếp. Mỗi học viên được theo dõi tiến độ theo từng buổi.",
        ),
        (
            "mai-anh",
            "Giáo viên",
            "Trần Mai Anh",
            "Giảng viên tiếng Anh · Luyện phát âm và kỹ năng IELTS.",
        ),
        (
            "cau-lac-bo",
            "Tin tức",
            "Câu lạc bộ nói tiếng Anh cuối tuần",
            "Thực hành gọi món, hỏi đường và kể chuyện cùng bạn học vào sáng thứ Bảy tại phòng sinh hoạt chung.",
        ),
        (
            "lien-he",
            "Liên hệ",
            "Liên hệ Lingo",
            "hello@example.com · Thứ Hai – Thứ Bảy, 8:00 – 20:00. Để lại thông tin để được gọi lại.",
        ),
    ]:
        Page.objects.create(kind=kind, name=name, slug=slug, body=body, published=True)


class Command(BaseCommand):
    help = "Seed sample records on an empty database"

    def handle(self, *args, **options):
        seed()
