import test from 'node:test';
import assert from 'node:assert/strict';
import {scheduledPayment,paymentItemsForMonth,cashFlow} from '../src/domain/finance.js';
import {duePayments} from '../src/domain/plans.js';
const card={id:1,type:'card',name:'Fixture card',paymentDueDay:28,cutoffDay:17};
const row={id:2,type:'card',productId:1,title:'Fixture statement',dueDate:'2026-12-16',amount:15750,isPaid:false};
test('card day controls monthly list, overdue filters and cash flow without mutating stored records',()=>{
 const data={products:[card],payments:[row]},before=JSON.stringify(data),today=new Date(2026,11,20);
 const rows=paymentItemsForMonth(data.payments,data.products,today);
 assert.equal(rows[0].dueDate,'2026-12-28');
 assert.equal(duePayments(data,rows,'overdue',today).length,0);
 const summary=cashFlow(data,today,30);
 assert.equal(summary.overdueCount,0);assert.equal(summary.rows[0].dueDate,'2026-12-28');assert.equal(summary.expense,15750);
 assert.equal(duePayments(data,rows,'overdue',new Date(2026,11,29))[0].dueDate,'2026-12-28');
 assert.equal(JSON.stringify(data),before);
});
test('paid history and non-card dates stay authoritative; missing/invalid cards never invent dates',()=>{
 for(const payment of [{...row,isPaid:true},{...row,type:'loan'}])for(const key of ["dueDate","amount","isPaid"])assert.equal(scheduledPayment(payment,[card])[key],payment[key]);
 for(const products of [[],[{...card,paymentDueDay:null}],[{...card,paymentDueDay:32}],[{...card,cardType:'virtual'}]])assert.equal(scheduledPayment(row,products).dueDate,row.dueDate);
 assert.equal(scheduledPayment({...row,dueDate:'invalid'},[card]).dueDate,'invalid');
});
test('day changes, month ends and year boundaries preserve installment month and amount',()=>{
 for(const [date,day,expected] of [['2027-02-16',31,'2027-02-28'],['2028-02-16',31,'2028-02-29'],['2027-01-16',5,'2027-01-05']]){
 const result=scheduledPayment({...row,dueDate:date},[{...card,paymentDueDay:day}]);assert.equal(result.dueDate,expected);assert.equal(result.amount,row.amount);assert.equal(result.isPaid,false);
 }
 const paid={...scheduledPayment(row,[card]),isPaid:true};assert.equal(scheduledPayment(paid,[{...card,paymentDueDay:5}]).dueDate,'2026-12-28');
});
