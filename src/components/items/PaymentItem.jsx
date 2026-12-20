import {cardPaymentProgress} from '../../domain/cardPayments';
import {useData} from "../../context/store";
import {paymentBank} from "../../domain/bankIdentity";
import BankMark from "../ui/BankMark";
import React from "react";
import { RecordRow } from "./RecordRow";
import { getDaysDifference, formatMoneyTR } from "../../utils";

export const PaymentItem = ({
  item,
  onToggle,
  onEdit,
  onDelete,
  onCardNeedAmount,
  onPartialPayment,
}) => {
  const {products=[],banks=[]}=useData() || {};
  const bank=paymentBank(item,products,banks);
  const progress=cardPaymentProgress(item, products.find(card=>String(card.id)===String(item.productId)));
  const diff = getDaysDifference(item.dueDate, new Date());
  const status = item.isPaid
    ? "Ödendi"
    : progress?.transferred
      ? "Devredildi"
    : progress?.partial
      ? progress.minimumMet ? progress.minimumLate ? "Asgari geç ödendi" : "Asgari ödendi" : "Kısmi ödeme"
    : item.needsCardAmount
      ? "Ekstre bekleniyor"
      : diff < 0
        ? "Gecikmiş"
        : diff === 0
          ? "Bugün"
          : diff <= 3
            ? `${diff} gün kaldı`
            : null;
  return (
    <RecordRow
      title={item.title}
      amount={item.amount}
      bankName={bank?.name}
      visual={bank ? <BankMark bank={bank} fallback={item.type==="card" ? "credit-card" : "landmark"}/> : undefined}
      meta={new Date(item.dueDate).toLocaleDateString("tr-TR",{day:"numeric",month:"short"})}
      icon={
        item.type === "card"
          ? "credit-card"
          : item.type === "loan"
            ? "landmark"
            : "receipt"
      }
      status={status}
      unknown={item.needsCardAmount}
      onEnterAmount={
        item.needsCardAmount
          ? () => (onCardNeedAmount || onEdit)?.(item)
          : undefined
      }
      compact
      amountLabel={progress?.partial && !progress.transferred ? "Kalan" : undefined}
      statusTone={item.isPaid ? "paid" : progress?.transferred ? "neutral" : progress?.partial ? progress.minimumMet && !progress.minimumLate ? "paid" : "partial" : item.needsCardAmount ? "warning" : diff<0 ? "danger" : diff<=3 ? "warning" : "neutral"}
      detail={
        <>
          {progress && !item.needsCardAmount && <dl className="payment-detail-grid">
            <div><dt>Ekstre toplamı</dt><dd>₺{formatMoneyTR(progress.total)}</dd></div>
            <div><dt>Ödenen · %{progress.paidPercent}</dt><dd>₺{formatMoneyTR(progress.paid)}</dd></div>
            <div><dt>{progress.estimated ? 'Tahmini asgari' : 'Bankanın asgarisi'}{progress.estimated && progress.rate!=null ? ` · %${progress.rate}` : ''}</dt><dd>{progress.minimum==null ? 'Doğrulanmalı' : `₺${formatMoneyTR(progress.minimum)}`}</dd></div>
            <div><dt>{progress.transferred ? 'Devredilen' : 'Asgariye kalan'}</dt><dd>{progress.transferred ? `₺${formatMoneyTR(item.rolloverAmount)}` : progress.minimumRemaining==null ? 'Doğrulanmalı' : `₺${formatMoneyTR(progress.minimumRemaining)}`}</dd></div>
          </dl>}
          {item.note && <p>{item.note}</p>}
          {item.hasAmbiguousStatus && <p>Eski ödeme durumu doğrulanmalı.</p>}
        </>
      }
      actions={[
        ...(item.type==='card' && !item.isVirtual && !item.needsCardAmount && onPartialPayment ? [{label:item.rolloverTargetId || item.isPaid ? 'Ödeme ve devir ayrıntıları' : 'Kısmi / asgari ödeme gir',onClick:()=>onPartialPayment(item),opensModal:true}] : []),
        {
          label: item.needsCardAmount
            ? "Ekstre tutarı gir"
            : item.isPaid
              ? item.ledgerManaged ? "Ödemeleri görüntüle" : "Ödendi işaretini geri al"
              : "Ödendi olarak işaretle",
          onClick: item.needsCardAmount
            ? onEdit
              ? () => onEdit(item)
              : null
            : item.isPaid && item.ledgerManaged
              ? onPartialPayment ? () => onPartialPayment(item) : null
            : item.rolloverTargetId ? null
            : onToggle
              ? () => onToggle(item)
              : null,
          opensModal:
            item.needsCardAmount ||
            (!item.isPaid && item.recordType === "payment"),
        },
        {
          label: "Düzenle",
          onClick: !item.ledgerManaged && !item.rolloverTargetId && onEdit ? () => onEdit(item) : null,
          opensModal: true,
        },
        {
          label: "Sil",
          onClick: onDelete ? () => onDelete(item) : null,
          opensModal: true,
          danger: true,
        },
      ]}
    />
  );
};
