from django.db.models import Q
from rest_framework.exceptions import ValidationError
from .models import *


def check(ok, message):
    if not ok:
        raise ValidationError(message)


def validate(x, old, user):
    admin = user.role == "Quản trị"
    if isinstance(x, User):
        if old:
            check(
                old.role == x.role
                or (
                    admin
                    and old.pk != user.pk
                    and not any(
                        r.related_model.objects.filter(**{r.field.name: old}).exists()
                        for r in User._meta.related_objects
                        if r.related_model in (Enrollment, ClassRoom, Lead)
                    )
                ),
                "Không thể đổi vai trò đã liên kết hoặc của chính mình.",
            )
            check(x.pk != user.pk or x.is_active, "Không thể tự khóa.")
    if isinstance(x, Lead):
        check(x.consent, "Cần đồng ý xử lý dữ liệu.")
        check(
            x.status != "Đã chuyển đổi" or (old and old.status == x.status),
            "Hãy chuyển đổi qua ghi danh.",
        )
        if old and old.status == "Đã chuyển đổi":
            check(x.status == old.status, "Đã chuyển đổi.")
    if isinstance(x, ClassRoom):
        check(x.start <= x.end, "Ngày kết thúc không hợp lệ.")
        check(x.status != "Hủy" or x.reason, "Cần lý do hủy.")
        if old:
            check(
                x.capacity >= old.enrollment_set.exclude(status="Hủy").count(),
                "Sĩ số vượt giới hạn.",
            )
            if old.session_set.exists() or old.enrollment_set.exists():
                check(
                    old.course == x.course and old.teacher == x.teacher,
                    "Lớp đã có dữ liệu, không thể đổi khóa hoặc giáo viên.",
                )
                from django.utils.timezone import localdate

                check(
                    all(
                        x.start <= localdate(s.start) <= localdate(s.end) <= x.end
                        for s in old.session_set.all()
                    ),
                    "Có buổi học ngoài khoảng ngày.",
                )
    if isinstance(x, Enrollment):
        if old:
            check(
                old.student == x.student and old.lead == x.lead,
                "Không thể đổi học viên hoặc nguồn.",
            )
            if old.group != x.group:
                check(
                    not old.attendance_set.exists() and not old.assessment_set.exists(),
                    "Đã có kết quả. Hãy kết thúc ghi danh cũ và tạo ghi danh mới.",
                )
        if not old or old.group != x.group or old.status == "Hủy" != x.status:
            check(x.group.status == "Mở ghi danh", "Lớp chưa mở ghi danh.")
            check(x.student.is_active, "Học viên đã bị khóa.")
            check(
                x.group.enrollment_set.exclude(status="Hủy").exclude(pk=x.pk).count()
                < x.group.capacity,
                "Lớp đã đầy.",
            )
        check(
            x.fee - x.discount >= (old.paid if old else 0),
            "Giảm giá hoặc số tiền đã thu vượt học phí.",
        )
        if not admin:
            check(
                x.discount == (old.discount if old else 0)
                and x.fee == (old.fee if old else x.group.course.fee),
                "Tư vấn cần áp dụng học phí niêm yết.",
            )
        if x.lead and not old:
            check(
                x.student.phone == x.lead.phone
                or (x.lead.email and x.student.email.lower() == x.lead.email.lower()),
                "Điện thoại hoặc email phải khớp hồ sơ.",
            )
            x.lead.status = "Đã chuyển đổi"
            x.lead.save()
    if isinstance(x, Session):
        check(
            x.start < x.end
            and x.group.start <= x.start.date() <= x.end.date() <= x.group.end,
            "Kiểm tra thời gian và ngày của lớp.",
        )
        if old and old.attendance_set.exists():
            check(old.group == x.group, "Đã điểm danh.")
        if not x.cancelled:
            conflict = Session.objects.filter(
                cancelled=False, start__lt=x.end, end__gt=x.start
            ).exclude(pk=x.pk)
            check(
                not conflict.filter(
                    Q(room=x.room.strip()) | Q(group__teacher=x.group.teacher)
                ).exists(),
                "Trùng phòng hoặc giáo viên.",
            )
    if isinstance(x, (Attendance, Assessment)):
        e = x.enrollment
        check(admin or e.group.teacher == user, "Sai lớp phụ trách.")
        check(e.status != "Hủy", "Ghi danh đã hủy.")
        if old:
            check(old.enrollment == e, "Không thể đổi ghi danh.")
        if isinstance(x, Attendance):
            check(
                x.session.group == e.group and not x.session.cancelled, "Sai buổi học."
            )
            check(admin or not x.session.locked, "Buổi đã khóa.")
            check(not old or old.session == x.session, "Không thể đổi buổi.")
        else:
            check(x.score <= x.maximum, "Điểm vượt thang điểm.")
            check(admin or not x.published, "Bài đã công bố.")
    if isinstance(x, Receipt):
        if x.kind == "Thu":
            check(x.amount <= x.enrollment.debt, "Vượt công nợ.")
        else:
            check(
                x.reason and x.amount <= x.enrollment.paid,
                "Cần lý do và số tiền không vượt tổng thu.",
            )


def notify(x, old):
    people = set()
    if isinstance(x, Session):
        for g in {x.group, old.group if old else x.group}:
            people.add(g.teacher_id)
            people.update(
                g.enrollment_set.exclude(status="Hủy").values_list(
                    "student_id", flat=True
                )
            )
        msg = f'Lịch học cập nhật · {x} · {"Đã hủy" if x.cancelled else x.room}'
    elif isinstance(x, Enrollment):
        people = {x.student_id, x.group.teacher_id}
        msg = f"Ghi danh · {x} · {x.status}"
    elif isinstance(x, Assessment) and x.published:
        people = {x.enrollment.student_id}
        msg = f"Đã công bố điểm · {x.name} · {x.enrollment.group}"
    Notification.objects.bulk_create(
        [Notification(user_id=i, note=msg) for i in people]
    )
