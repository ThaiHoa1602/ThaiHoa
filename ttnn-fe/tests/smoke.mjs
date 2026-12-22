import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const password = readFileSync(
  new URL("../../.env", import.meta.url),
  "utf8",
).match(/DEMO_PASSWORD=(.*)/)[1];
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => console.error(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) console.error(r.url(), r.status());
  });
  await p.goto("http://127.0.0.1:5173/");
  await p.locator(".card").first().click();
  await p.getByText("Nhận tư vấn").click();
  console.log("course", await p.locator("[name=course]").inputValue());
  await p.keyboard.press("Escape");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  console.log("mobile", await p.evaluate(() => document.body.scrollWidth));
  await p.locator("header .outline").click();
  await p.fill("[name=username]", "admin");
  await p.fill("[name=password]", password);
  await p.locator("form button").first().click();
  await p.locator("aside").waitFor();
  await p.locator("aside").getByText("Khóa học", { exact: true }).click();
  await p.getByText("Sửa", { exact: true }).first().click();
  await p.keyboard.press("Escape");
  await p.locator("aside").getByText("Ngôn ngữ", { exact: true }).click();
  const name = "Smoke-" + Date.now();
  await p.getByText("+ Thêm mới").click();
  for (const suffix of ["", "-updated"]) {
    await p.locator("dialog input").fill(name + suffix);
    await p.getByText("Lưu thông tin").click();
    await p
      .locator("td")
      .getByText(name + suffix, { exact: true })
      .waitFor();
    if (!suffix)
      await p.locator("tr").filter({ hasText: name }).getByText("Sửa").click();
  }
  p.once("dialog", (d) => d.accept());
  await p.locator("tr").filter({ hasText: name }).getByText("Xóa").click();
  await p
    .locator("tr")
    .filter({ hasText: name })
    .waitFor({ state: "detached" });
  console.log("CRUD OK");
} finally {
  await browser.close();
}
