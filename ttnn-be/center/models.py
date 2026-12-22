from django.db import models as m
from django.contrib.auth.models import AbstractUser
from django.core.validators import MinValueValidator, RegexValidator


def string(label, **kw):
    return m.CharField(label, max_length=180, **kw)


def choice(label, *values):
    return string(label, choices=[(v, v) for v in values], default=values[0])


def link(model, label, **kw):
    return m.ForeignKey(model, m.PROTECT, verbose_name=label, **kw)


optional = dict(null=True, blank=True)
positive = [MinValueValidator(1)]
phone_check = [
    RegexValidator(r"^(0|\+84)[35789]\d{8}$", "Số điện thoại di động không hợp lệ.")
]


class User(AbstractUser):
    name = string("Họ tên")
    email = m.EmailField(unique=True)
    phone = string("Điện thoại", unique=True, validators=phone_check, **optional)
    role = choice("Vai trò", "Học viên", "Giáo viên", "Tư vấn", "Quản trị")

    def __str__(self):
        return f"{self.name} ({self.username})"


class Record(m.Model):
    created = m.DateTimeField("Ngày tạo", auto_now_add=True)

    class Meta:
        abstract = True

    def __str__(self):
        return getattr(self, "name", f"#{self.pk}")


class Language(Record):
    name = string("Ngôn ngữ", unique=True)


class Level(Record):
    name = string("Trình độ", unique=True)


class Course(Record):
    code = string("Mã khóa", unique=True)
    name = string("Tên khóa")
    language = link(Language, "Ngôn ngữ")
    level = link(Level, "Trình độ")
    mode = choice("Hình thức", "Tại lớp", "Trực tuyến", "Kết hợp")
    description = m.TextField("Giới thiệu")
    goal = string("Mục tiêu")
    audience = string("Đối tượng")
    fee = m.PositiveIntegerField("Học phí")
    sessions = m.PositiveIntegerField("Số buổi", validators=positive)
    published = m.BooleanField("Công bố", default=False)


class Page(Record):
    kind = choice("Chuyên mục", "Tin tức", "Giới thiệu", "Giáo viên", "Liên hệ")
    name = string("Tiêu đề")
    slug = m.SlugField(unique=True)
    body = m.TextField("Nội dung")
    published = m.BooleanField("Công bố", default=False)


class Lead(Record):
    name = string("Họ tên")
    phone = string("Điện thoại", validators=phone_check)
    email = m.EmailField(blank=True)
    course = link(Course, "Khóa quan tâm", **optional)
    note = m.TextField("Lời nhắn", blank=True)
    consent = m.BooleanField("Đồng ý xử lý thông tin")
    owner = link(User, "Người tư vấn", limit_choices_to={"role": "Tư vấn"}, **optional)
    status = choice(
        "Trạng thái",
        "Mới",
        "Đang tư vấn",
        "Tiềm năng",
        "Không phù hợp",
        "Đã chuyển đổi",
    )
    key = m.UUIDField(unique=True, editable=False)

    def __str__(self):
        return self.name + " · " + self.phone


class Contact(Record):
    lead = link(Lead, "Khách hàng")
    note = m.TextField("Nội dung liên hệ")
    actor = link(User, "Người ghi", editable=False)


class ClassRoom(Record):
    name = string("Mã lớp", unique=True)
    course = link(Course, "Khóa học")
    teacher = link(User, "Giáo viên", limit_choices_to={"role": "Giáo viên"})
    capacity = m.PositiveIntegerField("Sĩ số tối đa", validators=positive)
    start = m.DateField("Khai giảng")
    end = m.DateField("Kết thúc")
    room = string("Phòng")
    status = choice(
        "Trạng thái", "Nháp", "Mở ghi danh", "Đang học", "Hoàn thành", "Hủy"
    )
    reason = string("Lý do hủy", blank=True)


class Enrollment(Record):
    student = link(User, "Học viên", limit_choices_to={"role": "Học viên"})
    group = link(ClassRoom, "Lớp")
    lead = m.OneToOneField(Lead, m.PROTECT, verbose_name="Nguồn tư vấn", **optional)
    fee = m.PositiveIntegerField("Học phí thỏa thuận")
    discount = m.PositiveIntegerField("Giảm giá", default=0)
    status = choice("Trạng thái", "Chờ xác nhận", "Đang học", "Hoàn thành", "Hủy")

    class Meta:
        unique_together = [("student", "group")]

    def __str__(self):
        return f"{self.student} · {self.group}"

    @property
    def paid(self):
        return sum(
            r.amount * (1 if r.kind == "Thu" else -1) for r in self.receipt_set.all()
        )

    @property
    def debt(self):
        return self.fee - self.discount - self.paid


class Session(Record):
    group = link(ClassRoom, "Lớp")
    start = m.DateTimeField("Bắt đầu")
    end = m.DateTimeField("Kết thúc")
    room = string("Phòng")
    locked = m.BooleanField("Khóa sổ", default=False)
    cancelled = m.BooleanField("Hủy buổi", default=False)

    def __str__(self):
        from django.utils.timezone import localtime

        return f"{self.group} · {localtime(self.start):%d/%m %H:%M}"


class Attendance(Record):
    session = link(Session, "Buổi học")
    enrollment = link(Enrollment, "Ghi danh")
    status = choice("Điểm danh", "Có mặt", "Vắng", "Đi muộn", "Có phép")

    class Meta:
        unique_together = [("session", "enrollment")]


class Assessment(Record):
    enrollment = link(Enrollment, "Ghi danh")
    name = string("Bài kiểm tra")
    score = m.DecimalField(
        "Điểm", max_digits=6, decimal_places=2, validators=[MinValueValidator(0)]
    )
    maximum = m.PositiveIntegerField("Thang điểm", default=10, validators=positive)
    note = m.TextField("Nhận xét", blank=True)
    published = m.BooleanField("Công bố", default=False)


class Receipt(Record):
    code = string("Mã phiếu", unique=True)
    enrollment = link(Enrollment, "Ghi danh")
    amount = m.PositiveIntegerField("Số tiền", validators=positive)
    method = choice("Phương thức", "Tiền mặt", "Chuyển khoản")
    kind = choice("Loại", "Thu", "Điều chỉnh giảm")
    reason = string("Lý do / mã phiếu gốc", blank=True)


class Notification(Record):
    user = link(User, "Người nhận")
    note = m.TextField("Thông báo")
    seen = m.BooleanField("Đã đọc", default=False)


class Audit(Record):
    actor = link(User, "Người thực hiện", **optional)
    action = string("Thao tác")
    note = m.TextField("Chi tiết")
