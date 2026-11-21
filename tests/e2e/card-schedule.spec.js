import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  // 10 Kasım 2026: 6'sı geçti (sonraki ekstre), 25'i gelmedi (bu ekstre).
  await page.clock.install({ time: new Date("2026-11-10T09:00:00+03:00") });
});

test("every card is listed with its bank logo, cutoff and due date; no feature block", async ({ page }) => {
  await page.goto("/tests/card-schedule-preview.html");
  const dialog = page.getByRole("dialog", { name: "Avantajlı kartlar" });
  const rows = dialog.locator(".card-schedule-row");

  await expect(rows).toHaveCount(4);
  await expect(rows.nth(0)).toContainText("Bankkart Gold");
  await expect(rows.nth(0)).toContainText("Kesim 6 Ara");
  await expect(rows.nth(0)).toContainText("Son ödeme 16 Ara");
  await expect(rows.nth(0).locator(".card-schedule-term")).toContainText("36");
  await expect(rows.nth(0).locator("img")).toHaveAttribute("src", "/banks/ziraat.ico");

  // Sanal kart ana kartın ekstresini izler ve aynı tarihleri gösterir.
  await expect(rows.nth(1)).toContainText("Sanal kart");
  await expect(rows.nth(1)).toContainText("Bankkart Gold ekstresi");
  await expect(rows.nth(1)).toContainText("Kesim 6 Ara");

  await expect(rows.nth(2)).toContainText("İkinci kart");
  await expect(rows.nth(2)).toContainText("Kesim 25 Kas");
  await expect(rows.nth(2)).toContainText("Son ödeme 5 Ara");

  // Günü kayıtlı olmayan kart varsayılmaz, listede en sonda ve işaretli.
  await expect(rows.nth(3)).toContainText("Günü kayıtsız kart");
  await expect(rows.nth(3)).toContainText("Kesim ve son ödeme günü kayıtlı değil");

  // Krediler bu listede yok; eski özet bloğu ve sıra numaraları kaldırıldı.
  await expect(dialog).not.toContainText("Örnek kredi");
  await expect(dialog).not.toContainText("En uzun vade");
  await expect(dialog).not.toContainText("Kartları karşılaştır");
  await expect(dialog.locator(".best-card-feature, .best-card-rank")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("no recorded card shows an empty state instead of an assumed schedule", async ({ page }) => {
  await page.goto("/tests/card-schedule-preview.html?empty");
  const dialog = page.getByRole("dialog", { name: "Avantajlı kartlar" });
  await expect(dialog).toContainText("Kayıtlı kart yok");
  await expect(dialog.locator(".card-schedule-row")).toHaveCount(0);
});
