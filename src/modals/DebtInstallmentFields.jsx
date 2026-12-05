import React from "react";

const emptyRow = { date: "", amount: "" };

export function DebtInstallmentFields({ draft, onChange }) {
  function updateRow(index, key, value) {
    onChange({
      ...draft,
      rows: draft.rows.map((row, i) => i === index ? { ...row, [key]: value } : row),
    });
  }

  return (
    <fieldset className="debt-installment-fields space-y-3 rounded-xl border border-gray-200 p-3">
      <legend className="text-sm">Özel taksit takvimi</legend>
      <label className="debt-toggle">
        <input
          type="checkbox"
          checked={!!draft}
          onChange={event => onChange(event.target.checked ? { month: "", rows: [emptyRow] } : null)}
        />
        Özel taksitler kullan
      </label>
      {draft && (
        <>
          <label className="block text-sm">
            Takvimin değişeceği ay
            <input
              type="month"
              value={draft.month}
              onChange={event => onChange({ ...draft, month: event.target.value })}
              className="mt-1 w-full rounded-xl border border-gray-200 p-3"
            />
          </label>
          <p className="text-xs text-gray-600">Bu aydan itibaren yalnızca aşağıdaki taksitler görünür. Önceki aylar mevcut plana göre kalır.</p>
          {draft.rows.map((row, i) => (
            <div key={i} className="debt-installment-row space-y-2 rounded-lg border border-gray-200">
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs">
                  {i + 1}. taksit vadesi
                  <input type="date" className="mt-1 w-full rounded-lg border border-gray-200"
                    value={row.date} onChange={event => updateRow(i, "date", event.target.value)} />
                </label>
                <label className="text-xs">
                  {i + 1}. taksit tutarı (₺)
                  <input type="number" min="0.01" step="0.01" inputMode="decimal"
                    className="mt-1 w-full rounded-lg border border-gray-200"
                    value={row.amount} onChange={event => updateRow(i, "amount", event.target.value)} />
                </label>
              </div>
              {draft.rows.length > 1 && (
                <button type="button" className="inline-action" aria-label={`${i + 1}. taksiti kaldır`}
                  onClick={() => onChange({ ...draft, rows: draft.rows.filter((_, index) => index !== i) })}>
                  Kaldır
                </button>
              )}
            </div>
          ))}
          <button type="button" className="secondary-button" disabled={draft.rows.length >= 600}
            onClick={() => onChange({ ...draft, rows: [...draft.rows, emptyRow] })}>
            Taksit ekle
          </button>
        </>
      )}
    </fieldset>
  );
}
