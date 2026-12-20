import {cardPaymentProgress} from '../../domain/cardPayments';
import {useData} from "../../context/store";
import {paymentBank} from "../../domain/bankIdentity";
import BankMark from "../ui/BankMark";
import React from "react";
import { RecordRow } from "./RecordRow";
import { formatDateTR, getDaysDifference, formatMoneyTR } from "../../utils";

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
      ? "Sonraki ekstreye devredildi"
    : progress?.partial
      ? progress.minimumMet ? progress.minimumLate ? "Asgari geç karşılandı · Kısmi ödeme" : "Asgari karşılandı · Kısmi ödeme" : "Kısmi ödeme"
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
      meta={formatDateTR(item.dueDate)}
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
      summary={progress && !item.needsCardAmount && <><span>Ekstre ₺{formatMoneyTR(progress.total)} · Ödenen ₺{formatMoneyTR(progress.paid)} (%{progress.paidPercent})</span><span>{progress.transferred ? `Devredilen ₺${formatMoneyTR(item.rolloverAmount)}` : progress.minimum==null ? 'Asgari tutar doğrulanmalı' : `${progress.estimated ? 'Tahmini asgari' : 'Asgari'}${progress.estimated && progress.rate!=null ? ` %${progress.rate}` : ''}: ₺${formatMoneyTR(progress.minimum)} · Asgariye kalan ₺${formatMoneyTR(progress.minimumRemaining)}`}</span>{!item.isPaid && <strong>Kalan borç ₺{formatMoneyTR(progress.remaining)}</strong>}</>}
      detail={
        <>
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
