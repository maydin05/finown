// Boş başlık/tutar ile "Kaydet" sessizce sonuçsuz kalmasın:
// hata alanın altında görünür ve odak ilk hatalı alana gider.
export const sourceFormErrors = (form) => {
  const errors = {};
  if (!String(form.title ?? "").trim()) errors.title = "Başlık gerekli.";
  const amount = String(form.amount ?? "")
    .replace(",", ".")
    .trim();
  if (!amount) errors.amount = "Tutar gerekli.";
  else if (!Number.isFinite(Number(amount)) || Number(amount) <= 0)
    errors.amount = "Geçerli bir tutar gir (0'dan büyük).";
  return errors;
};

export function installmentScheduleDraft(schedule) {
  if (!schedule) return null;
  return {
    month: typeof schedule.from === "string" ? schedule.from.slice(0, 7) : "",
    rows: Array.isArray(schedule.rows)
      ? schedule.rows.map(row => ({ date: row?.date || "", amount: Number.isSafeInteger(row?.cents) ? (row.cents / 100).toFixed(2) : "" }))
      : [],
  };
}

export function installmentScheduleInput(draft) {
  if (!draft) return null;
  return {
    from: `${draft.month}-01`,
    rows: draft.rows.map(({ date, amount }) => {
      const value = String(amount).trim().replace(",", ".");
      const cents = /^\d+(\.\d{1,2})?$/.test(value) ? Math.round(Number(value) * 100) : 0;
      return { date, cents };
    }),
  };
}
