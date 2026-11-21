import { test, expect } from "@playwright/test";

test("source form shows field errors and keeps the dialog open instead of saving silently", async ({ page }) => {
  await page.goto("/tests/forms-preview.html");
  await page.getByRole("button", { name: "Gelir ekle", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Gelir Ekle", exact: true });
  await dialog.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Başlık gerekli.", { exact: true })).toBeVisible();
  await expect(dialog.getByLabel("Başlık", { exact: true })).toBeFocused();
  await expect(dialog.getByLabel("Başlık", { exact: true })).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByTestId("saved-data")).toHaveText("null");

  await dialog.getByLabel("Başlık", { exact: true }).fill("Ek gelir");
  await dialog.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(dialog.getByText("Tutar gerekli.", { exact: true })).toBeVisible();
  await expect(dialog.getByLabel("Tutar (₺)", { exact: true })).toBeFocused();

  await dialog.getByLabel("Tutar (₺)", { exact: true }).fill("0");
  await dialog.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(dialog.getByText("Geçerli bir tutar gir (0'dan büyük).", { exact: true })).toBeVisible();

  await dialog.getByLabel("Tutar (₺)", { exact: true }).fill("4500");
  await dialog.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId("saved-data")).toContainText("Ek gelir");
});

test("save failures stay inside the dialog, not in a browser alert", async ({ page }) => {
  const dialogs = [];
  page.on("dialog", (d) => { dialogs.push(d.message()); d.dismiss(); });
  await page.goto("/tests/forms-preview.html");
  await page.getByLabel(/Kaydetme hatası göster/).check();
  await page.getByRole("button", { name: "Gider düzenle", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Gider Düzenle", exact: true });
  await dialog.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(dialog.locator(".form-error")).toBeVisible();
  await expect(dialog).toBeVisible();
  expect(dialogs).toEqual([]);
});

const smallText = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("body *")]
      .filter((el) => el.getClientRects().length && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
      .map((el) => ({ text: el.textContent.trim().slice(0, 30), size: parseFloat(getComputedStyle(el).fontSize) }))
      .filter((row) => row.size < 12),
  );

// Harcanabilir tutar kartındaki ikincil metin bağlantıları, ana ekranın iki ödeme
// satırını koruyabilmek için 32px tabanla sınırlı (WCAG 2.2 AA eşiği 24px).
const smallTargets = (page) =>
  page.evaluate(() => {
    const secondary = ".balance-edit, .bridge-summary-info";
    return [...document.querySelectorAll('button, a[href], summary, [role="button"]')]
      .filter((el) => el.getClientRects().length && !el.disabled)
      .map((el) => ({
        label: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30),
        height: el.getBoundingClientRect().height,
        floor: el.matches(secondary) ? 32 : 44,
      }))
      .filter((row) => row.height < row.floor - 0.5);
  });

for (const url of ["/tests/ui-preview.html?full=1", "/tests/ui-preview.html?app=1", "/tests/forms-preview.html", "/tests/card-schedule-preview.html"]) {
  test(`readable text and 44px touch targets on ${url}`, async ({ page }) => {
    await page.goto(url);
    expect(await smallText(page)).toEqual([]);
    expect(await smallTargets(page)).toEqual([]);
  });
}
