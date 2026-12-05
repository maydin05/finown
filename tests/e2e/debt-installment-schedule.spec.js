import { test, expect } from "@playwright/test";
import { Buffer } from "node:buffer";

test("one debt keeps its paid history and saves only six replacement installments", async ({ page, baseURL }) => {
  const user = { id: "00000000-0000-4000-8000-000000000501", email: "fixture@example.test", aud: "authenticated" };
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const access_token = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: user.id, exp: 1893456000 })}.fixture`;
  const writes = [];
  let debt = {
    id: 501, user_id: user.id, title: "Örnek elden borç", type: "recurring", amount: 16530, is_debt: true,
    start_date: "2026-11-06", date: "2026-11-06", day_of_month: 6, end_date: "2028-01-06",
    category: "other", note: "Örnek kart ödemesi açıklaması",
  };

  await page.clock.install({ time: new Date("2026-12-05T12:00:00+03:00") });
  await page.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === "/auth/v1/token")
      return route.fulfill({ json: { user, access_token, refresh_token: "fixture-refresh", token_type: "bearer", expires_in: 3600 } });
    if (url.pathname === "/auth/v1/user") return route.fulfill({ json: user });
    if (url.pathname.startsWith("/family-api/")) return route.fulfill({ json: [] });
    if (url.pathname.startsWith("/rest/v1/")) {
      const table = url.pathname.split("/").at(-1);
      if (request.method() === "PATCH" && table === "expense_sources" && url.searchParams.get("id") === "eq.501") {
        const update = request.postDataJSON();
        writes.push(update);
        debt = { ...debt, ...update };
        return route.fulfill({ json: debt });
      }
      if (request.method() !== "GET") return route.fulfill({ status: 400, json: { message: "Unexpected write" } });
      if (table === "expense_sources") return route.fulfill({ json: [debt] });
      if (table === "trackers") return route.fulfill({ json: [{ key: "expense:501:2026:11", value: true }] });
      return route.fulfill({ json: [] });
    }
    if (url.origin !== new URL(baseURL).origin) return route.abort();
    return route.continue();
  });

  await page.goto("/banks");
  await page.getByLabel("E-posta", { exact: true }).fill(user.email);
  await page.getByLabel("Şifre", { exact: true }).fill("fixture-password");
  await page.getByRole("button", { name: "Giriş Yap" }).click();
  await page.getByRole("button", { name: "Örnek elden borç ayrıntısı" }).click();
  await page.getByRole("button", { name: "Planı düzenle" }).click();
  await page.getByLabel("Özel taksitler kullan").check();
  const startMonth = page.getByLabel("Takvimin değişeceği ay");
  await startMonth.fill("2026-11");
  for (let i = 1; i <= 6; i++) {
    if (i > 1) await page.getByRole("button", { name: "Taksit ekle" }).click();
    await page.getByLabel(`${i}. taksit vadesi`).fill(`2027-${String(i + 6).padStart(2, "0")}-06`);
    await page.getByLabel(`${i}. taksit tutarı (₺)`).fill(i === 6 ? "14285.85" : "14285.83");
  }
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("tarihini ve tutarını koru");
  expect(writes).toHaveLength(0);
  await startMonth.fill("2026-12");
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(writes).toHaveLength(1);
  expect(writes[0].installment_schedule).toEqual({
    from: "2026-12-01",
    rows: Array.from({ length: 6 }, (_, i) => ({
      date: `2027-${String(i + 7).padStart(2, "0")}-06`, cents: i === 5 ? 1428585 : 1428583,
    })),
  });
  await expect(page.getByRole("button", { name: "Örnek elden borç ayrıntısı" })).toContainText("85.715,00");

  await page.getByRole("button", { name: "Ödemeler", exact: true }).click();
  const row = page.getByRole("button", { name: "Örnek elden borç ayrıntısı" });
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: "Önceki ay" }).click();
  await page.getByRole("button", { name: "Ödenmişler", exact: true }).click();
  await expect(row).toContainText("16.530,00");
  await page.getByRole("button", { name: "Ödenecekler", exact: true }).click();
  for (let i = 0; i < 14; i++) {
    await page.getByRole("button", { name: "Sonraki ay" }).click();
    if (i < 7 || i === 13) await expect(row).toHaveCount(0);
    else await expect(row).toContainText(i === 12 ? "14.285,85" : "14.285,83");
  }
});
