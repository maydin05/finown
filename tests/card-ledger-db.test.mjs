import test from 'node:test';
import assert from 'node:assert/strict';
import{PGlite}from'@electric-sql/pglite';
import{readFile}from'node:fs/promises';
import{randomUUID}from'node:crypto';
const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
async function environment(){
 const db=new PGlite();
 for(const p of ['tests/sql/package123-bootstrap.sql','tests/sql/card-partial-bootstrap.sql'])await db.exec(await readFile(new URL('./sql/'+p.split('/').at(-1),import.meta.url),'utf8'));
 const before=(await db.query('select id,amount,due_date,is_paid from payments order by id')).rows;
 await db.exec(await readFile(new URL('../supabase/migrations/202612200001_card_partial_payments.sql',import.meta.url),'utf8'));
 assert.deepEqual((await db.query('select id,amount,due_date,is_paid from payments order by id')).rows,before);
 await db.exec("update payments set due_date='2026-09-16' where id=2;update payments set due_date='2026-10-30' where id=1;insert into payments(id,user_id,product_id,title,type,amount,due_date,is_paid) values(4,'"+owner+"',1,'Next statement','card',12000,'2026-11-30',false)");
 await db.exec("set role authenticated;set request.jwt.claim.sub='"+owner+"'");
 const row=async id=>(await db.query('select to_jsonb(p) as data from payments p where id=$1',[id])).rows[0]?.data;
 const act=async(id,action,payload,requestId=randomUUID(),expected=null)=>{
  const r=await row(id);return (await db.query('select card_statement_action($1,$2,$3,$4,$5,$6,$7) as result',[id,action,payload,requestId,expected?.amount ?? r?.amount,expected?.paid ?? r?.paid_amount ?? (r?.is_paid?r.amount:0),owner])).rows[0].result;
 };
 return {db,row,act};
}
test('dated partial then full before deadline; retry is idempotent, unknown old dates preserved',async()=>{
 const {db,row,act}=await environment();try{
  const id=randomUUID();await act(1,'pay',{amount:2000,paidOn:'2026-10-22'},id);await act(1,'pay',{amount:2000,paidOn:'2026-10-22'},id);
  assert.equal(Number((await row(1)).paid_amount),2000);assert.equal((await row(1)).is_paid,false);
  await act(1,'pay',{amount:8000,paidOn:'2026-10-29'});assert.equal((await row(1)).is_paid,true);assert.equal((await row(1)).card_payment_history.length,2);
  const history=await row(2);assert.equal(history.is_paid,true);assert.equal(history.card_payment_history,null);
  await assert.rejects(()=>act(1,'pay',{amount:1,paidOn:'2026-10-29'}),/aşamaz/);
 }finally{await db.close();}
});
test('late payment before next cutoff closes principal without inventing interest or changing dates',async()=>{
 const {db,row,act}=await environment();try{
  await act(1,'pay',{amount:2000,paidOn:'2026-10-22'});await act(1,'pay',{amount:8000,paidOn:'2026-11-02'});
  const r=await row(1);assert.equal(r.is_paid,true);assert.equal(Number(r.amount),10000);assert.equal(r.due_date,'2026-10-30');assert.equal(r.card_payment_history[1].paidOn,'2026-11-02');
  await act(4,'confirm',{cutoffDate:'2026-11-20'});await assert.rejects(()=>act(1,'rollover',{targetId:4,carriedAmount:8000}),/Devreden/);
 }finally{await db.close();}
});
test('after next cutoff: forward an already recorded late payment once; new payments route to successor',async()=>{
 const {db,row,act}=await environment();try{
  await act(1,'pay',{amount:2000,paidOn:'2026-10-22'});const late=randomUUID();await act(1,'pay',{amount:8000,paidOn:'2026-11-22'},late);
  await act(4,'confirm',{cutoffDate:'2026-11-20',minimumAmount:3000});await act(1,'rollover',{targetId:4,carriedAmount:8000,cutoffDayIncluded:true});
  const old=await row(1),next=await row(4);assert.equal(old.rollover_target_id,4);assert.equal(Number(old.rollover_amount),8000);assert.equal(Number(old.paid_amount),2000);assert.equal(Number(next.paid_amount),8000);assert.equal(next.is_paid,false);
  assert.equal(old.card_payment_history[1].paidOn,'2026-11-22');assert.equal(next.card_payment_history[0].paidOn,'2026-11-22');assert.equal(next.card_payment_history[0].id,late);
  await act(1,'pay',{amount:4000,paidOn:'2026-11-25'});assert.equal((await row(4)).is_paid,true);
  await assert.rejects(()=>act(1,'pay',{amount:1,paidOn:'2026-11-19'}),/Kesim öncesi/);
  await assert.rejects(()=>act(1,'unlink',{}),/Yeni ekstrede ödeme/);
 }finally{await db.close();}
});
test('same-cutoff-day ambiguity is explicitly selected; void and unlink do not resurrect payments',async()=>{
 const {db,row,act}=await environment();try{
  await act(1,'pay',{amount:2000,paidOn:'2026-10-22'});const id=randomUUID();await act(1,'pay',{amount:8000,paidOn:'2026-11-20'},id);
  await act(4,'confirm',{cutoffDate:'2026-11-20'});
  await assert.rejects(()=>act(1,'rollover',{targetId:4,carriedAmount:8000,cutoffDayIncluded:true}),/Devreden/);
  await act(1,'rollover',{targetId:4,carriedAmount:8000,cutoffDayIncluded:false});assert.equal(Number((await row(4)).paid_amount),8000);
  await act(4,'void',{eventId:id});assert.equal(Number((await row(4)).paid_amount),0);
  await act(1,'unlink',{});assert.equal(Number((await row(1)).paid_amount),2000);assert.equal((await row(1)).rollover_target_id,null);assert.ok((await row(1)).card_payment_history[1].voidedAt);
 }finally{await db.close();}
});
test('server authorization, protected originals, direct bypass, future dates, stale guard and anonymous denial',async()=>{
 const {db,row,act}=await environment();try{
  await assert.rejects(()=>act(3,'pay',{amount:1,paidOn:'2026-10-22'}),/bulunamadı/);
  await assert.rejects(()=>act(1,'pay',{amount:1,paidOn:'2999-01-01'}),/tarihini/);
  await assert.rejects(()=>act(1,'pay',{amount:0.001,paidOn:'2026-10-22'}),/tarihini/);
  await assert.rejects(()=>db.exec("update payments set card_payment_history='[]' where id=1"),/ekstre ekranından/);
  await act(1,'pay',{amount:2000,paidOn:'2026-10-22'});
  await assert.rejects(()=>act(1,'pay',{amount:1,paidOn:'2026-10-22'},randomUUID(),{amount:10000,paid:0}),/Kayıt değişti/);
  await assert.rejects(()=>db.exec('update payments set amount=9000 where id=1'),/ekstre ekranından/);
  await assert.rejects(()=>db.exec('update payments set is_paid=true where id=1'),/ekstre ekranından/);
  assert.equal((await row(1)).due_date,'2026-10-30');assert.equal(Number((await row(1)).amount),10000);
  await db.exec('set role anon');await assert.rejects(()=>db.query('select card_statement_action($1,$2,$3,$4,$5,$6,$7)',[1,'pay',{amount:1,paidOn:'2026-10-22'},randomUUID(),10000,2000,other]),/permission denied/);
 }finally{await db.close();}
});
test('multi-statement chain routes a later payment once and blocks earlier snapshot rewrites',async()=>{
 const {db,row,act}=await environment();try{
  await act(1,'pay',{amount:2000,paidOn:'2026-10-22'});await act(4,'confirm',{cutoffDate:'2026-11-20'});await act(1,'rollover',{targetId:4,carriedAmount:8000});
  await act(4,'pay',{amount:8000,paidOn:'2026-11-22'});
  await db.exec("reset role;insert into payments(id,user_id,product_id,title,type,amount,due_date,is_paid) values(5,'"+owner+"',1,'Third statement','card',9000,'2026-12-30',false);set role authenticated");
  await act(5,'confirm',{cutoffDate:'2026-12-01'});await act(4,'rollover',{targetId:5,carriedAmount:4000});
  await act(1,'pay',{amount:4000,paidOn:'2026-12-05'});assert.equal(Number((await row(5)).paid_amount),4000);assert.equal(Number((await row(4)).paid_amount),8000);assert.equal(Number((await row(1)).paid_amount),2000);
  const firstId=(await row(4)).card_payment_history[0].id;await assert.rejects(()=>act(4,'void',{eventId:firstId}),/önce devir/);
  await assert.rejects(()=>act(1,'unlink',{}),/zincirin son/);
 }finally{await db.close();}
});
