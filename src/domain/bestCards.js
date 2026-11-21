// Bugün yapılacak bir harcamanın hangi ekstreye gireceğini ve ne zaman ödeneceğini
// kayıtlı kesim/son ödeme günlerinden hesaplar. Kayıt olmayan kart varsayılmaz:
// günü eksik kartlar tarihsiz listelenir.

const dayNumber = (value) => {
  const day = Number(value);
  return Number.isFinite(day) && day >= 1 && day <= 31 ? day : null;
};

const safeDate = (year, month, day) => {
  const lastDay = new Date(year, month + 1, 0).getDate();
  const date = new Date(year, month, Math.min(day, lastDay));
  date.setHours(0, 0, 0, 0);
  return date;
};

const dayGap = (target, from) =>
  Math.round((target.getTime() - from.getTime()) / 86400000);

// Sanal kart kendi kesim günü taşımıyorsa ana kartın ekstresine girer.
const resolveDays = (card, byId) => {
  const own = { cutoffDay: dayNumber(card.cutoffDay), dueDay: dayNumber(card.paymentDueDay) };
  if (own.cutoffDay && own.dueDay) return { ...own, source: null };
  const parent = card.parentCardId == null ? null : byId.get(String(card.parentCardId));
  if (!parent) return { cutoffDay: null, dueDay: null, source: null };
  const cutoffDay = dayNumber(parent.cutoffDay);
  const dueDay = dayNumber(parent.paymentDueDay);
  if (!cutoffDay || !dueDay) return { cutoffDay: null, dueDay: null, source: null };
  return { cutoffDay, dueDay, source: parent };
};

export function cardSchedule(card, byId, today) {
  const { cutoffDay, dueDay, source } = resolveDays(card, byId);
  const base = { card, inheritedFrom: source };
  if (!cutoffDay || !dueDay) return { ...base, incomplete: true };

  const year = today.getFullYear();
  const month = today.getMonth();
  const passedCutoff = today.getDate() >= cutoffDay;
  // Kesim geçtiyse bugünkü harcama bir sonraki ekstreye girer: en uzun vade budur.
  const cutoffMonth = passedCutoff ? month + 1 : month;
  const cutoff = safeDate(year, cutoffMonth, cutoffDay);
  const pay = safeDate(year, dueDay > cutoffDay ? cutoffMonth : cutoffMonth + 1, dueDay);
  return {
    ...base,
    incomplete: false,
    cutoffDay,
    dueDay,
    cutoff,
    pay,
    daysToCutoff: dayGap(cutoff, today),
    daysToPayment: dayGap(pay, today),
    isNextPeriod: passedCutoff,
  };
}

// Sanal kartlar dışındaki bütün kartlar listelenir; vadesi en uzun olan başta,
// tarihi eksik olanlar sonda.
export function cardSchedules(products = [], today = new Date()) {
  const base = new Date(today);
  base.setHours(0, 0, 0, 0);
  const byId = new Map((products || []).map((product) => [String(product.id), product]));
  return (products || [])
    // Sanal kartlar listelenmez: harcaması bağlı olduğu kartın ekstresine girer.
    .filter((product) => product.type === "card" && product.cardType !== "virtual")
    .map((card) => cardSchedule(card, byId, base))
    .sort((a, b) => {
      if (a.incomplete !== b.incomplete) return a.incomplete ? 1 : -1;
      if (a.incomplete)
        return String(a.card.name || "").localeCompare(String(b.card.name || ""), "tr");
      return b.daysToPayment - a.daysToPayment;
    });
}
