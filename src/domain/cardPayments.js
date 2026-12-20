// BDDK 11605, 19 Nov 2026. The estimate is never a substitute for the bank's statement.
export const MINIMUM_RULE = { effectiveFrom: '2026-11-19', source: 'https://www.bddk.gov.tr/Mevzuat/DokumanGetir/1353' };
const money = value => value != null && value !== '' && Number.isFinite(Number(value)) && Number(value) >= 0 ? Math.round(Number(value)*100) : null;
export function minimumRate(limit, statementDate) {
 const value=Number(limit);
 if(!Number.isFinite(value) || value<=0 || !/^\d{4}-\d{2}-\d{2}$/.test(statementDate || '') || statementDate<MINIMUM_RULE.effectiveFrom)return null;
 return value<=100000 ? 20 : value<=200000 ? 30 : 40;
}
export function cardPaymentProgress(payment, card) {
 const total=money(payment.statementAmount ?? payment.amount);
 if(payment.type!=='card' || total==null)return null;
 const paid=payment.isPaid ? total : Math.min(total,money(payment.paidAmount) ?? 0);
 const cutoff=statementCutoff(payment,card);
 const rate=minimumRate(card?.limit,cutoff);
 const bankMinimum=money(payment.minimumAmount);
 const dated=Array.isArray(payment.cardPaymentHistory) ? payment.cardPaymentHistory.filter(e=>!e.voidedAt && !e.forwardedTo && e.paidOn<=payment.dueDate).reduce((sum,e)=>sum+Number(e.amount),0) : null;
 const minimum=bankMinimum ?? (rate==null ? null : Math.ceil(total*rate/100));
 return {total:total/100,paid:paid/100,remaining:payment.rolloverTargetId ? 0 : (total-paid)/100,paidPercent:total ? Math.round(paid/total*1000)/10 : 0,
  rate,minimum:minimum==null ? null : minimum/100,minimumRemaining:minimum==null ? null : Math.max(0,minimum-paid)/100,
  minimumMet:minimum!=null && paid>=minimum, minimumLate:minimum!=null && dated!=null && paid>=minimum && Math.round(dated*100)<minimum,estimated:bankMinimum==null,partial:paid>0 && paid<total,transferred:!!payment.rolloverTargetId};
}
export function partialPaymentInput(payment, paidAmount, minimumAmount) {
 const parse=(value,label)=>{
  if(value==null || String(value).trim()==='' || !Number.isFinite(Number(value)) || Number(value)<0 || Math.abs(Number(value)*100-Math.round(Number(value)*100))>0.00001)throw new Error(`${label} sıfır veya pozitif, en fazla iki ondalıklı olmalı.`);
  return Math.round(Number(value)*100)/100;
 };
 const total=parse(payment.statementAmount ?? payment.amount,'Ekstre tutarı'),paid=parse(paidAmount,'Ödenen tutar');
 const minimum=minimumAmount==null || String(minimumAmount).trim()==='' ? null : parse(minimumAmount,'Asgari tutar');
 if(payment.type!=='card' || paid>total || (minimum!=null && minimum>total))throw new Error('Ödenen ve asgari tutar, ekstre tutarını aşamaz.');
 return {paidAmount:paid,minimumAmount:minimum};
}
export function statementCutoff(payment,card) {
 if(payment.statementCutoffDate)return payment.statementCutoffDate;
 const date=String(payment.dueDate || '').slice(0,10),cut=Number(card?.cutoffDay),due=Number(card?.paymentDueDay);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isInteger(cut) || cut<1 || cut>31 || !Number.isInteger(due) || due<1 || due>31)return '';
 const [y,m]=date.split('-').map(Number),d=new Date(y,m-1-(due<=cut?1:0),1);
 return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(Math.min(cut,new Date(d.getFullYear(),d.getMonth()+1,0).getDate())).padStart(2,'0')}`;
}
export function rolloverProposal(source,target,cutoffDayIncluded=true) {
 if(!target?.statementConfirmed || !target.statementCutoffDate || source.rolloverTargetId || source.type!=='card' || target.type!=='card' || String(source.productId)!==String(target.productId) || source.dueDate>=target.dueDate)return null;
 if(!source.cardPaymentHistory && (source.isPaid || Number(source.paidAmount)>0))return null;
 const history=source.cardPaymentHistory || [];
 const before=history.filter(e=>!e.voidedAt && !e.forwardedTo && (e.paidOn<target.statementCutoffDate || (cutoffDayIncluded && e.paidOn===target.statementCutoffDate)));
 const total=Number(source.statementAmount ?? source.amount),carried=Math.round((total-before.reduce((sum,e)=>sum+Number(e.amount),0))*100)/100;
 if(!(carried>0) || carried>Number(target.statementAmount ?? target.amount))return null;
 return {sourceId:source.id,targetId:target.id,carriedAmount:carried,cutoffDayIncluded,
  forwarded:history.filter(e=>!e.voidedAt && !e.forwardedTo && (e.paidOn>target.statementCutoffDate || (!cutoffDayIncluded && e.paidOn===target.statementCutoffDate)))};
}
export function cardPaidForMonth(payments,viewDate) {
 const month=`${viewDate.getFullYear()}-${String(viewDate.getMonth()+1).padStart(2,'0')}`;
 const events=new Map();
 for(const payment of payments || [])if(payment.type==='card')for(const e of payment.cardPaymentHistory || [])if(!e.voidedAt && !e.forwardedTo && e.paidOn?.startsWith(month))events.set(e.id,Number(e.amount));
 return Math.round([...events.values()].reduce((sum,amount)=>sum+amount,0)*100)/100;
}
