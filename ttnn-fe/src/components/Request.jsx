import React, { useState } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { api, error } from "../lib/api";
import { Modal } from "./Modal";
export default function Request({ mode, c, course, close, refresh, path }) {
  const [err, E] = useState(""),
    [done, D] = useState(""),
    [busy, B] = useState(false),
    [key] = useState(() => crypto.randomUUID());
  const title = {
    consult: "Đăng ký tư vấn",
    login: "Đăng nhập",
    register: "Đăng ký học viên",
    forgot: "Quên mật khẩu",
    reset: "Đặt mật khẩu mới",
  }[mode];
  async function submit(e) {
    e.preventDefault();
    B(true);
    E("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (mode === "consult")
      Object.assign(data, { key, consent: true, course: data.course || null });
    if (mode === "reset") Object.assign(data, { id: path[2], token: path[3] });
    try {
      await api.post("public/" + mode + "/", data);
      if (mode === "login" || mode === "register") {
        await refresh();
        close("/portal");
      } else
        D(
          mode === "consult"
            ? "Đã nhận yêu cầu. Lingo sẽ liên hệ với bạn để tư vấn."
            : mode === "forgot"
              ? "Nếu email đã đăng ký, bạn sẽ nhận được liên kết đặt lại mật khẩu."
              : "Đã lưu mật khẩu. Bạn có thể đăng nhập.",
        );
    } catch (e) {
      E(error(e));
    } finally {
      B(false);
    }
  }
  return (
    <Modal title={title} close={() => close("/")}>
      {done ? (
        <p>
          <CheckCircle2 /> {done}
        </p>
      ) : (
        <form onSubmit={submit}>
          {mode === "consult" ? (
            <>
              <label>
                Họ tên
                <input name="name" required />
              </label>
              <label>
                Số điện thoại
                <input
                  required
                  type="tel"
                  name="phone"
                  pattern="(0|[+]84)[35789][0-9]{8}"
                />
              </label>
              <label>
                Email (tùy chọn)
                <input name="email" type="email" />
              </label>
              <label>
                Khóa quan tâm
                <select name="course" defaultValue={course}>
                  <option value="">Cần tư vấn thêm</option>
                  {c.courses.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Lời nhắn
                <textarea name="note" />
              </label>
              <label>
                <input required type="checkbox" /> Tôi đồng ý để Lingo sử dụng
                thông tin trên nhằm liên hệ tư vấn.
              </label>
            </>
          ) : mode === "forgot" ? (
            <label>
              Email
              <input name="email" type="email" required />
            </label>
          ) : (
            <>
              {mode === "register" && (
                <>
                  <label>
                    Họ tên
                    <input name="name" autoComplete="name" required />
                  </label>
                  <label>
                    Email
                    <input
                      type="email"
                      name="email"
                      autoComplete="email"
                      required
                    />
                  </label>
                </>
              )}
              {mode !== "reset" && (
                <label>
                  Tên đăng nhập
                  <input name="username" required />
                </label>
              )}
              <label>
                Mật khẩu
                <input
                  type="password"
                  name="password"
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  required
                />
              </label>
              {mode === "register" && (
                <>
                  <small>
                    Dùng ít nhất 8 ký tự, tránh mật khẩu chỉ gồm số hoặc giống
                    tên đăng nhập.
                  </small>
                  <label>
                    Nhập lại mật khẩu
                    <input
                      type="password"
                      name="confirm"
                      autoComplete="new-password"
                      required
                    />
                  </label>
                </>
              )}
            </>
          )}
          {err && <p role="alert">{err}</p>}
          <button disabled={busy}>
            {mode === "register"
              ? "Tạo tài khoản"
              : mode === "login"
                ? title
                : "Gửi xác nhận"}{" "}
            <ArrowRight />
          </button>
          {mode === "login" && (
            <button
              type="button"
              className="outline"
              onClick={() => close("/register")}
            >
              Chưa có tài khoản? Đăng ký
            </button>
          )}
          {mode === "register" && (
            <button
              type="button"
              className="plain"
              onClick={() => close("/login")}
            >
              Đã có tài khoản? Đăng nhập
            </button>
          )}
          {mode === "login" && (
            <button
              type="button"
              className="plain"
              onClick={() => close("/forgot")}
            >
              Quên mật khẩu?
            </button>
          )}
        </form>
      )}
    </Modal>
  );
}
