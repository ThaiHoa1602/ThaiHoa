import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  MessagesSquare,
  ArrowUpRight,
  ArrowRight,
  Search,
  CalendarDays,
  BookOpen,
  Menu,
  UserRound,
  GraduationCap,
} from "lucide-react";
import London from "./components/London";
import Request from "./components/Request";
import Portal from "./pages/Portal";
import { Modal } from "./components/Modal";
import { api, error } from "./lib/api";
import { money, date } from "./lib/format";
export default function App() {
  const [c, C] = useState(),
    [filter, F] = useState({}),
    [open, O] = useState(false),
    [err, E] = useState("");
  const go = useNavigate(),
    loc = useLocation(),
    path = loc.pathname.split("/"),
    mode = path[1];
  async function refresh() {
    const { data } = await api.get("catalog/");
    api.defaults.headers.common["X-CSRFToken"] = data.csrf;
    C(data);
  }
  useEffect(() => {
    refresh().catch((e) => E(error(e)));
  }, []);
  useEffect(() => {
    O(false);
    if (c && loc.hash)
      document.getElementById(loc.hash.slice(1))?.scrollIntoView();
  }, [loc, c]);
  if (!c) return <p className="wrap">{err || "Đang tải Lingo…"}</p>;
  const me = c.me[0],
    consult = (id) => go("/consult/" + (id || "")),
    portal = mode === "portal" && me;
  const brand = (
    <a className="brand" href="/">
      <MessagesSquare size={35} strokeWidth={2.6} />
      lingo<span>.</span>
    </a>
  );
  if (portal)
    return (
      <Portal
        {...{ brand, me, refresh }}
        logout={async () => {
          await api.post("public/logout/");
          location.href = "/";
        }}
      />
    );
  const list = c.courses.filter((x) =>
    Object.entries(filter).every(
      ([k, v]) =>
        !v ||
        (k === "name"
          ? x.name.toLowerCase().includes(v.toLowerCase())
          : String(x[k]) === v),
    ),
  );
  const selected = c.courses.find((x) => x.code === path[2]);
  const page = c.pages.find((x) => x.slug === path[2]);
  const label = (k, id) => c[k].find((x) => x.id === id)?.name;
  const schedule = (items) =>
    items.length ? (
      items.map((x) => (
        <div className="row schedule" key={x.id}>
          <b>
            <CalendarDays />
            {date(x.start)}
          </b>
          <span>
            {label("courses", x.course)} · {x.name}
          </span>
          <button className="plain" onClick={() => consult(x.course)}>
            Đăng ký <ArrowUpRight />
          </button>
        </div>
      ))
    ) : (
      <p>Chưa có lịch mở lớp.</p>
    );
  return (
    <>
      <header>
        <div className="wrap row">
          {brand}
          <nav className={open ? "open" : ""}>
            {[
              ["/", "Trang chủ"],
              ["#gioi-thieu", "Giới thiệu"],
              ["#courses", "Khóa học"],
              ["#schedule", "Khai giảng"],
              ["#giao-vien", "Giáo viên"],
              ["#tin-tuc", "Tin tức"],
              ["#lien-he", "Liên hệ"],
            ].map(([url, t]) => (
              <a key={url} href={url}>
                {t}
              </a>
            ))}
          </nav>
          <button
            className="outline"
            onClick={() => go(me ? "/portal" : "/login")}
          >
            <UserRound size={18} />
            {me ? "Cổng nội bộ" : "Đăng nhập"}
          </button>
          <button
            className="plain mobile"
            onClick={() => O(!open)}
            aria-label="Menu"
          >
            <Menu />
          </button>
        </div>
      </header>
      <main>
        <div className="hero">
          <div className="wrap split">
            <div>
              <div className="eyebrow">
                <GraduationCap size={20} /> TRUNG TÂM NGOẠI NGỮ LINGO
              </div>
              <h1>
                Học ngoại ngữ,
                <br />
                <em>mở thế giới.</em>
              </h1>
              <p>
                Tự tin giao tiếp với lộ trình phù hợp, lớp học nhóm nhỏ và giáo
                viên đồng hành trong từng buổi học.
              </p>
              <div className="actions">
                <button onClick={() => consult()}>
                  Tư vấn miễn phí <ArrowRight size={20} />
                </button>
                <a className="btn outline" href="#courses">
                  Xem khóa học
                </a>
              </div>
            </div>
            <London />
          </div>
        </div>
        <section className="wrap" id="courses">
          <div className="row">
            <h2>Khám phá khóa học</h2>
            <button className="plain" onClick={() => F({})}>
              Xóa bộ lọc
            </button>
          </div>
          <div className="filters">
            <label className="search">
              <Search size={19} />
              <input
                placeholder="Tìm tên khóa học…"
                value={filter.name || ""}
                onChange={(e) => F({ ...filter, name: e.target.value })}
              />
            </label>
            {Object.entries({
              language: "Ngôn ngữ",
              level: "Trình độ",
              mode: "Hình thức",
            }).map(([k, v]) => (
              <select
                key={k}
                aria-label={v}
                value={filter[k] || ""}
                onChange={(e) => F({ ...filter, [k]: e.target.value })}
              >
                <option value="">{v}</option>
                {[...new Set(c.courses.map((x) => x[k]))].map((id) => (
                  <option key={id} value={id}>
                    {k === "mode" ? id : label(k + "s", id)}
                  </option>
                ))}
              </select>
            ))}
          </div>
          <div className="cards">
            {list.map((x, i) => (
              <a
                className="card"
                key={x.id}
                href={"/course/" + x.code}
                onClick={(e) => {
                  e.preventDefault();
                  go("/course/" + x.code);
                }}
              >
                <div className={"art a" + (i % 4)}>
                  <strong>
                    {{
                      "Tiếng Anh": "Hello!",
                      "Tiếng Nhật": "こんにちは",
                      "Tiếng Hàn": "안녕!",
                      "Tiếng Trung": "你好!",
                    }[label("languages", x.language)] || x.code}
                  </strong>
                  <span>{label("languages", x.language)}</span>
                </div>
                <article>
                  <small>
                    {label("levels", x.level)} · {x.mode}
                  </small>
                  <h3>{x.name}</h3>
                  <div className="row">
                    <span>
                      <BookOpen size={16} /> {x.sessions} buổi
                    </span>
                    <b>{money(x.fee)}</b>
                  </div>
                </article>
              </a>
            ))}
          </div>
          {!list.length && <p>Không có khóa học phù hợp.</p>}
        </section>
        <section id="schedule" className="wrap">
          <h2>Lịch khai giảng</h2>
          {schedule(c.classes)}
        </section>
        {Object.entries({
          "gioi-thieu": "Giới thiệu",
          "giao-vien": "Giáo viên",
          "tin-tuc": "Tin tức",
          "lien-he": "Liên hệ",
        }).map(([id, t]) => (
          <section key={id} id={id} className="wrap">
            <h2>{t}</h2>
            {c.pages
              .filter((p) => p.kind === t)
              .map((p) => (
                <article key={p.id}>
                  <a
                    onClick={() => go("/page/" + p.slug)}
                    href={"/page/" + p.slug}
                  >
                    <b>{p.name} ↗</b>
                  </a>
                  <p>{p.body.slice(0, 240)}</p>
                </article>
              ))}
          </section>
        ))}
      </main>
      <footer>
        <div className="wrap row">
          {brand}
          <button onClick={() => consult()}>Đăng ký tư vấn</button>
        </div>
      </footer>
      {mode === "course" && selected && (
        <Modal title={selected.name} close={() => go("/#courses")}>
          <p>{selected.description}</p>
          <p>Mục tiêu · {selected.goal}</p>
          <p>Đối tượng · {selected.audience}</p>
          <b>
            {selected.sessions} buổi · {money(selected.fee)}
          </b>
          <h3>Lịch khai giảng</h3>
          {schedule(c.classes.filter((g) => g.course === selected.id))}
          <button onClick={() => consult(selected.id)}>Nhận tư vấn</button>
        </Modal>
      )}
      {mode === "page" && page && (
        <Modal title={page.name} close={() => go("/")}>
          <p>{page.body}</p>
        </Modal>
      )}
      {["consult", "login", "register", "forgot", "reset", "portal"].includes(
        mode,
      ) && (
        <Request
          key={mode}
          mode={mode === "portal" ? "login" : mode}
          c={c}
          course={path[2]}
          close={go}
          refresh={refresh}
          path={path}
        />
      )}
    </>
  );
}
