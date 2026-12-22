import uuid, secrets, os
from copy import copy
from django.contrib.auth import login, logout, authenticate
from django.contrib.auth.models import Group
from django.contrib.auth.tokens import default_token_generator as token
from django.contrib.auth.password_validation import validate_password
from django.core.mail import send_mail
from django.core.exceptions import ValidationError as Invalid
from django.db import transaction, IntegrityError
from django.middleware.csrf import get_token
from django.views.decorators.csrf import csrf_protect
from django.shortcuts import get_object_or_404
from rest_framework import serializers as s
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.exceptions import PermissionDenied
from .rules import *


class Limit(UserRateThrottle):
    scope = "public"


models = dict(
    users=User,
    leads=Lead,
    contacts=Contact,
    languages=Language,
    levels=Level,
    courses=Course,
    pages=Page,
    classes=ClassRoom,
    enrollments=Enrollment,
    sessions=Session,
    attendance=Attendance,
    assessments=Assessment,
    receipts=Receipt,
    notifications=Notification,
    audit=Audit,
)
profile = "id username name phone email role is_active".split()


def fields(M):
    return profile if M == User else [f.name for f in M._meta.fields if f.name != "key"]


def serializer(M, names):
    meta = type("Meta", (), dict(model=M, fields=names))
    return type("Form", (s.ModelSerializer,), dict(Meta=meta))


def rows(q, names=None):
    return serializer(q.model, names or fields(q.model))(q, many=True).data


def invite(u):
    url = (
        os.getenv("SITE_URL", "http://127.0.0.1:5173")
        + f"/reset/{u.pk}/{token.make_token(u)}"
    )
    send_mail(
        "Lingo · Thiết lập mật khẩu",
        "Mở liên kết để đặt mật khẩu cá nhân: " + url,
        None,
        [u.email],
    )


@api_view(["GET"])
@permission_classes([])
def catalog(r):
    return Response(
        dict(
            csrf=get_token(r),
            me=rows(User.objects.filter(pk=r.user.pk)),
            courses=rows(Course.objects.filter(published=True)),
            pages=rows(Page.objects.filter(published=True)),
            languages=rows(Language.objects.all()),
            levels=rows(Level.objects.all()),
            classes=rows(
                ClassRoom.objects.filter(
                    course__published=True, status="Mở ghi danh"
                ).order_by("start"),
                ["id", "name", "course", "start", "end", "room"],
            ),
        )
    )


@api_view(["POST"])
@permission_classes([])
@throttle_classes([Limit])
@csrf_protect
def public(r, action):
    d = r.data
    if action == "register":
        check(not r.user.is_authenticated, "Hãy đăng xuất trước khi đăng ký.")
        form = serializer(User, ["name", "username", "email"])(data=d)
        form.is_valid(raise_exception=True)
        user = User(**form.validated_data, role="Học viên")
        password = s.CharField(trim_whitespace=False, max_length=256).run_validation(
            d.get("password")
        )
        check(password == d.get("confirm"), "Mật khẩu xác nhận không khớp.")
        try:
            validate_password(password, user)
            user.set_password(password)
            user.full_clean()
            with transaction.atomic():
                user.save()
                Audit.objects.create(
                    actor=user, action="REGISTER", note=f"users #{user.pk}"
                )
        except Invalid as exc:
            raise ValidationError(exc.messages)
        except IntegrityError:
            raise ValidationError("Tên đăng nhập hoặc email đã được sử dụng.")
        login(r, user)
    elif action == "login":
        value = d.get("username", "")
        u = authenticate(username=value, password=d.get("password", ""))
        check(u, "Tài khoản hoặc mật khẩu không đúng.")
        login(r, u)
    elif action == "logout":
        logout(r)
    elif action == "forgot":
        u = User.objects.filter(email=d.get("email"), is_active=True).first()
        if u:
            invite(u)
    elif action == "reset":
        u = get_object_or_404(
            User, pk=s.IntegerField().run_validation(d.get("id")), is_active=True
        )
        check(
            token.check_token(u, d.get("token")), "Liên kết không hợp lệ hoặc hết hạn."
        )
        try:
            validate_password(d.get("password", ""), u)
        except Invalid as e:
            raise ValidationError(e.messages)
        u.set_password(d["password"])
        u.save()
    elif action == "consult":
        form = serializer(Lead, "name phone email course note consent".split())(data=d)
        form.is_valid(raise_exception=True)
        data = form.validated_data
        check(
            data.get("consent")
            and (not data.get("course") or data["course"].published),
            "Kiểm tra khóa học và sự đồng ý.",
        )
        key = s.UUIDField().run_validation(d.get("key"))
        if data["phone"].startswith("+84"):
            data["phone"] = "0" + data["phone"][3:]
        Lead.objects.get_or_create(key=key, defaults=data)
    else:
        raise PermissionDenied()
    return Response({"ok": True})


def scope(u):
    if u.role == "Quản trị":
        return {k: v.objects.all() for k, v in models.items()}, set(models) - {"audit"}
    notes = Notification.objects.filter(user=u)
    if u.role == "Tư vấn":
        q = {
            k: models[k].objects.all()
            for k in "leads contacts courses classes enrollments languages levels".split()
        }
        q.update(
            users=User.objects.filter(role__in=["Học viên", "Tư vấn"]),
            notifications=notes,
        )
        return q, {"leads", "contacts", "enrollments", "users", "notifications"}
    teacher = u.role == "Giáo viên"
    e = (
        Enrollment.objects.filter(group__teacher=u)
        if teacher
        else Enrollment.objects.filter(student=u)
    )
    groups = (
        ClassRoom.objects.filter(teacher=u)
        if teacher
        else ClassRoom.objects.filter(enrollment__in=e)
    )
    a = Assessment.objects.filter(enrollment__in=e)
    q = dict(
        classes=groups,
        courses=Course.objects.filter(classroom__in=groups).distinct(),
        sessions=Session.objects.filter(group__in=groups),
        enrollments=e,
        attendance=Attendance.objects.filter(enrollment__in=e),
        assessments=a if teacher else a.filter(published=True),
        notifications=notes,
    )
    if not teacher:
        q["receipts"] = Receipt.objects.filter(enrollment__in=e)
    return q, {"notifications"} | ({"attendance", "assessments"} if teacher else set())


def visible(u, M):
    if M == Enrollment and u.role == "Giáo viên":
        return ["id", "group", "student", "status"]
    if M == Enrollment and u.role == "Học viên":
        return [n for n in fields(M) if n != "lead"]
    return fields(M)


def schema(u, M):
    result = {}
    for n in visible(u, M):
        f = M._meta.get_field(n)
        if n == "id":
            continue
        editable = f.editable and not (
            M == Assessment
            and n == "published"
            and u.role != "Quản trị"
            or M == User
            and n == "role"
            and u.role != "Quản trị"
            or M == Notification
            and n != "seen"
            and u.role != "Quản trị"
            or M == Enrollment
            and n == "discount"
            and u.role != "Quản trị"
        )
        result[n] = dict(
            label=str(f.verbose_name).capitalize(),
            type=f.get_internal_type(),
            required=not f.blank and not isinstance(f, m.BooleanField),
            options=dict(f.choices or []),
            default=f.get_default() if f.has_default() else "",
            edit=editable,
            ref=next((k for k, v in models.items() if f.related_model == v), None),
            role=f.get_limit_choices_to().get("role") if f.is_relation else None,
        )
    return result


def render(u, q):
    data = rows(q, visible(u, q.model))
    for obj, row in zip(q, data):
        row["_label"] = str(obj)
        if isinstance(obj, Enrollment):
            row["_student"] = str(obj.student)
            if u.role != "Giáo viên":
                row.update(paid=obj.paid, debt=obj.debt)
        if isinstance(obj, ClassRoom):
            row["_teacher"] = obj.teacher.name
    return data


@api_view(["GET"])
def dashboard(r):
    q, w = scope(r.user)
    return Response(
        {
            k: dict(
                rows=render(r.user, v.order_by("-id")),
                fields=schema(r.user, v.model),
                write=k in w,
            )
            for k, v in q.items()
        }
    )


@api_view(["GET", "POST", "PATCH", "DELETE"])
def resource(r, kind, pk=None):
    u = r.user
    admin = u.role == "Quản trị"
    q, w = scope(u)
    if kind not in q:
        raise PermissionDenied()
    M = models[kind]
    if r.method == "GET":
        if pk:
            return Response(
                render(u, q[kind].filter(pk=get_object_or_404(q[kind], pk=pk).pk))[0]
            )
        return Response(render(u, q[kind].order_by("-id")))
    if kind not in w or (r.method == "POST") != (pk is None):
        raise PermissionDenied()
    try:
        with transaction.atomic():
            # Serialize cross-table capacity, timetable and payment decisions.
            Group.objects.get_or_create(name="center-write")
            Group.objects.select_for_update().get(name="center-write")
            old = get_object_or_404(q[kind], pk=pk) if pk else None
            if r.method == "DELETE":
                if not admin or M in (Receipt, Contact, Enrollment, User, Session):
                    raise PermissionDenied()
                old.delete()
                Audit.objects.create(actor=u, action="DELETE", note=f"{kind} #{pk}")
                return Response(status=204)
            if old and M in (Receipt, Contact):
                raise PermissionDenied()
            if not admin and M == User and old:
                if old.role != "Học viên":
                    raise PermissionDenied()
                check(
                    all(
                        r.data.get(n, getattr(old, n)) == getattr(old, n)
                        for n in ["email", "username", "is_active"]
                    ),
                    "Chỉ quản trị viên được đổi thông tin đăng nhập và khóa tài khoản.",
                )
            if not admin and M == Notification and not old:
                raise PermissionDenied()
            allowed = [n for n, f in schema(u, M).items() if f["edit"]]
            if set(r.data) - set(allowed):
                raise PermissionDenied()
            d = dict(r.data)
            if M == Receipt and Receipt.objects.filter(code=d.get("code")).exists():
                prev = Receipt.objects.get(code=d["code"])
                check(
                    all(
                        str(getattr(prev, k + "_id" if k == "enrollment" else k))
                        == str(v)
                        for k, v in d.items()
                    ),
                    "Mã phiếu đã tồn tại.",
                )
                return Response({"id": prev.pk})
            form = serializer(M, allowed)(
                copy(old) if old else None, data=d, partial=bool(old)
            )
            form.is_valid(raise_exception=True)
            x = form.instance or M()
            for k, v in form.validated_data.items():
                setattr(x, k, v)
            if M == User and not old:
                x.set_password(secrets.token_urlsafe(40))
            if M == Lead and not old:
                x.key = uuid.uuid4()
            if M == Contact:
                x.actor = u
            if M in (User, Lead) and x.phone and x.phone.startswith("+84"):
                x.phone = "0" + x.phone[3:]
            if M == User and not admin and not old:
                x.is_active = True
            if M == Session:
                from django.utils.timezone import localtime

                x.start, x.end = localtime(x.start), localtime(x.end)
            x.full_clean()
            validate(x, old, u)
            x.save()
            changes = ", ".join(
                f"{n}: {getattr(old,n)} → {getattr(x,n)}"
                for n in allowed
                if old and getattr(old, n) != getattr(x, n)
            )
            if not old or changes:
                notify(x, old)
            Audit.objects.create(
                actor=u, action=r.method, note=f"{kind} #{x.pk} {changes}"
            )
            if M == User and not old:
                invite(x)
            return Response({"id": x.pk})
    except Invalid as exc:
        raise ValidationError(exc.message_dict)
    except IntegrityError:
        raise ValidationError("Trùng dữ liệu hoặc bản ghi đang được sử dụng.")
