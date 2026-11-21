import React from "react";
import { ModalShell } from "../components/ui/Modal";
import { Icon } from "../components/ui/Icon";
import BankMark from "../components/ui/BankMark";
import { formatDateTR } from "../utils";

const shortDate = (date) =>
  date?.toLocaleDateString("tr-TR", { day: "numeric", month: "short" }) || "";

export const BestCardsModal = ({ bestCards = [], banks = [], onClose }) => {
  const bank = (card) =>
    banks.find((item) => Number(item.id) === Number(card.bankId)) || null;
  return (
    <ModalShell onClose={onClose} label="Avantajlı kartlar">
      <div className="sheet-content best-cards-sheet">
        <div className="sheet-heading">
          <div>
            <p className="muted text-xs">
              {new Date().toLocaleDateString("tr-TR", {
                day: "numeric",
                month: "long",
              })}
            </p>
            <h2>Avantajlı kartlar</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Kapat">
            <Icon name="x" />
          </button>
        </div>
        {bestCards.length ? (
          <>
            <p className="muted text-sm">
              Bugün yapacağın harcama hangi ekstreye girer ve ne zaman ödenir.
              Ödemeye en çok süre kalan kart başta.
            </p>
            <ul className="card-schedule-list">
              {bestCards.map((item) => {
                const card = item.card;
                const cardBank = bank(card);
                return (
                  <li key={card.id} className="card-schedule-row">
                    <BankMark bank={cardBank} fallback="credit-card" />
                    <div className="card-schedule-copy">
                      <strong>{card.name}</strong>
                      <span className="card-schedule-meta">
                        {cardBank?.name || "Banka kayıtlı değil"}
                        {card.last4Digits ? ` · •••• ${card.last4Digits}` : ""}
                        {item.inheritedFrom
                          ? ` · ${item.inheritedFrom.name} ekstresi`
                          : ""}
                      </span>
                      {item.incomplete ? (
                        <span className="card-schedule-missing">
                          Kesim ve son ödeme günü kayıtlı değil
                        </span>
                      ) : (
                        <span className="card-schedule-dates">
                          <span>
                            <b>Kesim</b> {shortDate(item.cutoff)}
                          </span>
                          <Icon name="arrow-right" size={13} />
                          <span>
                            <b>Son ödeme</b> {shortDate(item.pay)}
                          </span>
                        </span>
                      )}
                    </div>
                    {item.incomplete ? (
                      <span className="card-schedule-term empty" aria-hidden="true">
                        —
                      </span>
                    ) : (
                      <span
                        className="card-schedule-term"
                        aria-label={`${formatDateTR(item.pay)} · ödemeye ${item.daysToPayment} gün`}
                      >
                        <strong>{item.daysToPayment}</strong>
                        <span>gün</span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="footnote">
              Tarihler kayıtlı kesim ve son ödeme günlerinden hesaplanır;
              işlemin ekstreye yansıma tarihi bankaya göre değişebilir. Kesim
              günü geçmiş kartlarda harcama bir sonraki ekstreye girer.
            </p>
          </>
        ) : (
          <div className="best-card-empty">
            <Icon name="credit-card" size={28} />
            <h3>Kayıtlı kart yok</h3>
            <p>
              Kart eklediğinde ekstre kesim ve son ödeme takvimini burada
              görebilirsin.
            </p>
          </div>
        )}
        <button className="secondary-button" onClick={onClose}>
          Tamam
        </button>
      </div>
    </ModalShell>
  );
};
