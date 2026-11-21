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
