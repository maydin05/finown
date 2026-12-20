import test from 'node:test';
import assert from 'node:assert/strict';
import {minimumRate,cardPaymentProgress,partialPaymentInput} from '../src/domain/cardPayments.js';
import {cashFlow,paymentItemsForMonth} from '../src/domain/finance.js';
import {balanceBasis} from '../src/domain/availableBalance.js';
import {sharedMainView} from '../server/family/main-view.mjs';
const card={id:1,type:'card',limit:150000,cutoffDay:17,paymentDueDay:28};
const payment={id:2,productId:1,type:'card',title:'Example',amount:10000,dueDate:'2026-12-28',isPaid:false,paidAmount:2000};
test('BDDK boundary values are inclusive and older/missing statement dates are never guessed',()=>{
 for(const [limit,rate] of [[1,20],[100000,20],[100000.01,30],[200000,30],[200000.01,40]])assert.equal(minimumRate(limit,'2026-12-17'),rate);
 for(const limit of [null,0,-1,'bad'])assert.equal(minimumRate(limit,'2026-12-17'),null);
 assert.equal(minimumRate(150000,'2026-11-18'),null);assert.equal(minimumRate(150000,null),null);
});
test('partial payment separates paid percentage, minimum, minimum remaining and full remaining',()=>{
 const progress=cardPaymentProgress(payment,card);
 assert.deepEqual([progress.paidPercent,progress.minimum,progress.minimumRemaining,progress.remaining,progress.minimumMet],[20,3000,1000,8000,false]);
 const met=cardPaymentProgress({...payment,paidAmount:3000},card);assert.equal(met.minimumMet,true);assert.equal(met.remaining,7000);assert.equal(met.partial,true);
 const actual=cardPaymentProgress({...payment,minimumAmount:1500},card);assert.equal(actual.estimated,false);assert.equal(actual.minimumMet,true);
 assert.equal(cardPaymentProgress({...payment,isPaid:true},card).paid,10000);
});
test('monthly and overdue cash flow count remaining debt, never subtract the payment twice',()=>{
 const data={payments:[payment],products:[card]},before=JSON.stringify(data);
 const rows=paymentItemsForMonth(data.payments,data.products,new Date(2026,11,1));assert.equal(rows[0].amount,8000);assert.equal(rows[0].statementAmount,10000);
 assert.equal(cashFlow(data,new Date(2026,11,20),30).expense,8000);
 assert.equal(cashFlow(data,new Date(2026,11,29),30).overdueTotal,8000);
 assert.equal(cashFlow({payments:rows,products:[card]},new Date(2026,11,20),30).expense,8000);
 assert.equal(JSON.stringify(data),before);
});
test('validation, unknown amount, short months and unchanged legacy balance basis',()=>{
 assert.deepEqual(partialPaymentInput(payment,'2000',''),{paidAmount:2000,minimumAmount:null});
 for(const bad of ['',null,-1,10001,0.001,'bad'])assert.throws(()=>partialPaymentInput(payment,bad,''));
 assert.throws(()=>partialPaymentInput(payment,2000,11000));
 assert.equal(cardPaymentProgress({...payment,amount:null},card),null);
 const a={...payment};delete a.paidAmount;
 assert.equal(balanceBasis({payments:[a]}),balanceBasis({payments:[{...a,paidAmount:null,minimumAmount:null}]}));
 assert.notEqual(balanceBasis({payments:[a]}),balanceBasis({payments:[payment]}));
 const shared=sharedMainView({payments:[payment],products:[card]},['payments:2','products:1']);assert.equal(shared.payments[0].paidAmount,2000);
});
test('minimum paid late is separate from minimum paid by deadline; monthly paid uses transaction date once',async()=>{
 const {cardPaidForMonth,rolloverProposal}=await import('../src/domain/cardPayments.js');
 const late={...payment,dueDate:'2026-11-30',minimumAmount:3000,paidAmount:3000,cardPaymentHistory:[{id:'a',amount:2000,paidOn:'2026-11-25'},{id:'b',amount:1000,paidOn:'2026-12-02'}]};
 assert.equal(cardPaymentProgress(late,card).minimumLate,true);assert.equal(cardPaidForMonth([late],new Date(2026,11,1)),1000);
 const source={...late,cardPaymentHistory:[{id:'a',amount:2000,paidOn:'2026-11-25'},{id:'b',amount:8000,paidOn:'2026-12-22',forwardedTo:3}],rolloverTargetId:3,rolloverAmount:8000};
 const next={...payment,id:3,amount:12000,dueDate:'2026-12-28',paidAmount:8000,statementConfirmed:true,statementCutoffDate:'2026-12-17',cardPaymentHistory:[{id:'b',amount:8000,paidOn:'2026-12-22',originPaymentId:2}]};
 assert.equal(cardPaidForMonth([source,next],new Date(2026,11,1)),8000);assert.equal(cardPaymentProgress(source,card).remaining,0);
 assert.equal(rolloverProposal({...source,rolloverTargetId:null},next).carriedAmount,8000);
});
