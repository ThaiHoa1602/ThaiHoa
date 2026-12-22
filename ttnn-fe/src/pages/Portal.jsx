import React, { useEffect, useState } from "react";
import { api, error } from "../lib/api";
import { money, date } from "../lib/format";
import { Modal } from "../components/Modal";
const titles = {
  home: "Tổng quan",
  users: "Tài khoản",
  leads: "Yêu cầu tư vấn",
  contacts: "Lịch sử liên hệ",
  languages: "Ngôn ngữ",
  levels: "Trình độ",
  courses: "Khóa học",
  pages: "Nội dung",
  classes: "Lớp học",
  enrollments: "Ghi danh",
  sessions: "Lịch học",
  attendance: "Điểm danh",
  assessments: "Kết quả",
  receipts: "Phiếu thu",
  notifications: "Thông báo",
  audit: "Nhật ký",
};
const total = (rows, k) => rows.reduce((s, x) => s + Number(x[k] || 0), 0);
const local = (d) => d?.slice(0, 16);
function Editor({ db, kind, row, save, close, busy, err }) {
  const fields = Object.entries(db[kind].fields).filter(([, f]) => f.edit);
  const [data, D] = useState(() =>
    Object.fromEntries(fields.map(([k, f]) => [k, row[k] ?? f.default ?? ""])),
  );
  function change(k, v) {
    const next = { ...data, [k]: v };
    if (k === "group" && v) {
      const group = db.classes.rows.find((x) => x.id == v);
      if (kind === "enrollments" && !row.id)
        next.fee = db.courses.rows.find((x) => x.id === group.course).fee;
      if (kind === "sessions") next.room = group.room;
    }
    D(next);
  }
  return (
    <Modal
      title={(row.id ? "Cập nhật · " : "Thêm · ") + titles[kind]}
      close={close}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(
            Object.fromEntries(
              fields.map(([k, f]) => [
                k,
                data[k] === "" && (f.ref || k === "phone") ? null : data[k],
              ]),
            ),
          );
        }}
      >
        {fields.map(([k, f]) => {
          const props = {
            required: f.required,
            value: data[k],
            onChange: (e) => change(k, e.target.value),
          };
          let options = Object.entries(f.options);
          if (f.ref)
            options = (db[f.ref]?.rows || [])
              .filter(
                (x) =>
                  (!f.role || x.role === f.role) &&
                  !(
                    k === "enrollment" &&
                    data.session &&
                    db.sessions.rows.find((y) => y.id == data.session)
                      ?.group !== x.group
                  ),
              )
              .map((x) => [x.id, x._label]);
          if (k === "status" && kind === "leads" && !row.id)
            options = options.filter(([x]) => x !== "Đã chuyển đổi");
          return (
            <label key={k}>
              {f.label}
              {f.required ? " * " : ""}
              {f.ref || options.length ? (
                <select {...props}>
                  <option value="">— Chọn —</option>
                  {options.map(([v, t]) => (
                    <option value={v} key={v}>
                      {t}
                    </option>
                  ))}
                </select>
              ) : f.type === "BooleanField" ? (
                <input
                  type="checkbox"
                  checked={!!data[k]}
                  onChange={(e) => change(k, e.target.checked)}
                />
              ) : f.type === "TextField" ? (
                <textarea {...props} />
              ) : f.type === "DateTimeField" ? (
                <input
                  {...props}
                  type="datetime-local"
                  value={local(data[k])}
                />
              ) : (
                <input
                  {...props}
                  type={
                    f.type.includes("Integer") || f.type === "DecimalField"
                      ? "number"
                      : f.type === "DateField"
                        ? "date"
                        : k === "email"
                          ? "email"
                          : "text"
                  }
                  step="any"
                />
              )}
            </label>
          );
        })}
        {err && <p role="alert">{err}</p>}
        <button disabled={busy}>Lưu thông tin</button>
      </form>
    </Modal>
  );
}
export default function Portal({ brand, me, logout }) {
  const [db, D] = useState(),
    [tab, T] = useState("home"),
    [search, S] = useState(""),
    [edit, E] = useState(),
    [err, R] = useState(""),
    [busy, B] = useState(false),
    [from, F] = useState(""),
    [to, U] = useState(""),
    [page, P] = useState(0),
    [msg, M] = useState("");
  const admin = me.role === "Quản trị";
  async function load() {
    D((await api.get("dashboard/")).data);
  }
  useEffect(() => {
    load().catch((e) => R(error(e)));
  }, []);
  if (!db) return <p>{err || "Đang tải…"}</p>;
  const table = db[tab],
    kind = edit?.kind || tab;
  function select(t) {
    T(t);
    S("");
    P(0);
    R("");
    M("");
  }
  function open(row = {}, kind = tab) {
    R("");
    M("");
    E({ kind, row });
  }
  async function save(data, id = edit?.row.id) {
    if (!data && !confirm("Xóa bản ghi này?")) return;
    R("");
    B(true);
    try {
      await api({
        url: kind + "/" + (id ? id + "/" : ""),
        method: !data ? "delete" : id ? "patch" : "post",
        data,
      });
      E(null);
      await load();
      M("Đã lưu thay đổi.");
    } catch (e) {
      R(error(e));
    } finally {
      B(false);
    }
  }
  const cols = Object.entries(table?.fields || {});
  if (tab === "enrollments" && me.role !== "Giáo viên")
    cols.push(["paid", { label: "Đã thu" }], ["debt", { label: "Còn nợ" }]);
  function show(x, k, f) {
    const v = x[k];
    if (v == null || v === "") return "—";
    if (k === "teacher") return x._teacher;
    if (k === "student") return x._student;
    if (f.ref) return db[f.ref]?.rows.find((y) => y.id == v)?._label || "#" + v;
    if (typeof v === "boolean") return v ? "Có" : "Không";
    if (["paid", "debt", "fee", "amount", "discount"].includes(k))
      return money(v);
    if (f.type === "DateTimeField")
      return new Date(v).toLocaleString("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
      });
    if (f.type === "DateField") return date(v);
    return String(v);
  }
  const inRange = (d) => (!from || d >= from) && (!to || d <= to);
  const period = (k) =>
    (db[k]?.rows || []).filter((x) => inRange(x.created?.slice(0, 10)));
  const filtered = (table?.rows || []).filter(
    (x) =>
      (tab !== "sessions" || inRange(x.start.slice(0, 10))) &&
      cols
        .map(([k, f]) => show(x, k, f))
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  function csv() {
    const lines = [
      cols.map(([, f]) => f.label),
      ...filtered.map((x) => cols.map(([k, f]) => show(x, k, f))),
    ];
    const a = document.createElement("a");
    a.download = tab + ".csv";
    a.href = URL.createObjectURL(
      new Blob(
        [
          "\uFEFF" +
            lines
              .map((l) =>
                l
                  .map(
                    (v) =>
                      '"' +
                      String(v)
                        .replace(/^[=+@-]/, "'$&")
                        .replaceAll('"', '""') +
                      '"',
                  )
                  .join(","),
              )
              .join("\r\n"),
        ],
        { type: "text/csv" },
      ),
    );
    a.click();
    URL.revokeObjectURL(a.href);
  }
  const attendance =
    db.attendance?.rows.filter((x) =>
      db.sessions.rows.some(
        (s) => s.id === x.session && s.locked && !s.cancelled,
      ),
    ) || [];
  const receipts = period("receipts");
  const stats = {
    "Ghi danh": db.enrollments.rows.length,
    "Lớp đang học": db.classes.rows.filter((x) => x.status === "Đang học")
      .length,
    "Chưa đọc": db.notifications.rows.filter((x) => !x.seen).length,
  };
  if (db.attendance)
    stats["Chuyên cần"] = attendance.length
      ? Math.round(
          (100 *
            attendance.filter((x) => ["Có mặt", "Đi muộn"].includes(x.status))
              .length) /
            attendance.length,
        ) + "%"
      : "—";
  if (db.receipts) {
    stats["Thu ròng trong kỳ"] = money(
      receipts.reduce((a, x) => a + (x.kind === "Thu" ? 1 : -1) * x.amount, 0),
    );
    stats["Công nợ hiện tại"] = money(total(db.enrollments.rows, "debt"));
  }
  if (db.users)
    stats["Học viên"] = db.users.rows.filter(
      (x) => x.role === "Học viên",
    ).length;
  const range = (
    <div className="actions">
      <label>
        Từ ngày
        <input
          type="date"
          value={from}
          onChange={(e) => {
            F(e.target.value);
            P(0);
          }}
        />
      </label>
      <label>
        Đến ngày
        <input
          type="date"
          value={to}
          onChange={(e) => {
            U(e.target.value);
            P(0);
          }}
        />
      </label>
    </div>
  );
  const writable = table?.write && (admin || tab !== "notifications");
  return (
    <div className="portal">
      <aside>
        {brand}
        {["home", ...Object.keys(db)].map((k) => (
          <button
            className={tab === k ? "active" : ""}
            key={k}
            onClick={() => select(k)}
          >
            {titles[k]}
          </button>
        ))}
      </aside>
      <main>
        <div className="row">
          <b>
            {me.name} · {me.role}
          </b>
          <button className="outline" onClick={logout}>
            Đăng xuất
          </button>
        </div>
        <h2>{titles[tab]}</h2>
        {err && !edit && <p role="alert">{err}</p>}
        {msg && <p role="status">{msg}</p>}
        {tab === "home" ? (
          <>
            <p>
              {me.username} · {me.email} · {me.phone}
            </p>
            {db.leads && range}
            <div className="stats">
              {Object.entries(stats).map(([k, v]) => (
                <article key={k}>
                  {k}
                  <h3>{v}</h3>
                </article>
              ))}
            </div>
            {db.leads && (
              <>
                <h3>Tư vấn trong kỳ</h3>
                {Object.keys(db.leads.fields.status.options).map((v) => (
                  <p key={v}>
                    {v} · {period("leads").filter((x) => x.status === v).length}
                  </p>
                ))}
              </>
            )}
            {db.sessions && (
              <>
                <h3>Buổi học sắp tới</h3>
                {db.sessions.rows
                  .filter(
                    (x) => !x.cancelled && Date.parse(x.start) > Date.now(),
                  )
                  .sort((a, b) => a.start.localeCompare(b.start))
                  .slice(0, 5)
                  .map((x) => (
                    <p key={x.id}>
                      {x._label} · {x.room}
                    </p>
                  ))}
              </>
            )}
          </>
        ) : (
          <>
            {tab === "sessions" && range}
            <div className="actions">
              <input
                placeholder="Tìm trong danh sách…"
                value={search}
                onChange={(e) => {
                  S(e.target.value);
                  P(0);
                }}
              />
              {writable && <button onClick={() => open()}>+ Thêm mới</button>}
              {admin && (
                <button className="outline" onClick={csv}>
                  Xuất CSV
                </button>
              )}
            </div>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Thao tác</th>
                    {cols.map(([k, f]) => (
                      <th key={k}>{f.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.slice(page * 15, page * 15 + 15).map((x) => (
                    <tr key={x.id}>
                      <td>
                        {writable &&
                          !["contacts", "receipts"].includes(tab) &&
                          !(
                            tab === "users" &&
                            !admin &&
                            x.role !== "Học viên"
                          ) && (
                            <button className="plain" onClick={() => open(x)}>
                              Sửa
                            </button>
                          )}
                        {admin &&
                          writable &&
                          ![
                            "contacts",
                            "receipts",
                            "enrollments",
                            "sessions",
                            "users",
                          ].includes(tab) && (
                            <button
                              className="plain red"
                              onClick={() => save(null, x.id)}
                            >
                              Xóa
                            </button>
                          )}
                        {tab === "leads" && x.status !== "Đã chuyển đổi" && (
                          <>
                            <button
                              className="plain"
                              onClick={() => open({ lead: x.id }, "contacts")}
                            >
                              Liên hệ
                            </button>
                            <button
                              className="plain"
                              onClick={() =>
                                open(
                                  {
                                    name: x.name,
                                    email: x.email,
                                    phone: x.phone,
                                  },
                                  "users",
                                )
                              }
                            >
                              Tạo hồ sơ
                            </button>
                            <button
                              className="plain"
                              onClick={() =>
                                open({ lead: x.id }, "enrollments")
                              }
                            >
                              Ghi danh
                            </button>
                          </>
                        )}
                        {tab === "notifications" && !x.seen && (
                          <button
                            className="plain"
                            onClick={() => save({ seen: true }, x.id)}
                          >
                            Đã đọc
                          </button>
                        )}
                        {admin && tab === "receipts" && x.kind === "Thu" && (
                          <button
                            className="plain"
                            onClick={() =>
                              open({
                                kind: "Điều chỉnh giảm",
                                enrollment: x.enrollment,
                                reason: x.code + " · ",
                              })
                            }
                          >
                            Điều chỉnh
                          </button>
                        )}
                      </td>
                      {cols.map(([k, f]) => (
                        <td key={k}>{show(x, k, f)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!filtered.length && <p>Chưa có dữ liệu phù hợp.</p>}
            <div className="row">
              <button
                className="plain"
                disabled={!page}
                onClick={() => P(page - 1)}
              >
                ← Trước
              </button>
              {filtered.length} bản ghi
              <button
                className="plain"
                disabled={(page + 1) * 15 >= filtered.length}
                onClick={() => P(page + 1)}
              >
                Sau →
              </button>
            </div>
          </>
        )}
      </main>
      {edit && (
        <Editor
          {...{ db, kind, row: edit.row, save, busy, err }}
          close={() => {
            R("");
            E(null);
          }}
        />
      )}
    </div>
  );
}
