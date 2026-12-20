import {CardAmountModal} from '../src/modals/CardAmountModal';
import React,{useState} from 'react';import{createRoot}from'react-dom/client';import{MemoryRouter}from'react-router-dom';
import{DataContext}from'../src/context/store';import Expenses from'../src/pages/Expenses';import{CardPartialPaymentModal}from'../src/modals/CardPartialPaymentModal';import{scheduledPayment}from'../src/domain/finance';import'../src/index.css';
const timeline=new URLSearchParams(location.search).has('rollover');
const card={id:1,type:'card',name:'Örnek kart',limit:150000,cutoffDay:timeline?20:17,paymentDueDay:timeline?30:28};
const normal={id:2,type:'card',productId:1,title:'Örnek ekstre',amount:10000,dueDate:'2026-12-28',isPaid:false};
const lateEvents=[{id:'paid-first',amount:2000,paidOn:'2026-10-22'},{id:'paid-late',amount:8000,paidOn:'2026-11-22'}];
const records=timeline?[{...normal,title:'Önceki ekstre',dueDate:'2026-10-30',isPaid:true,paidAmount:10000,cardPaymentHistory:lateEvents},{...normal,id:3,title:'Yeni ekstre',amount:12000,dueDate:'2026-11-30'}]:[normal];
function Preview(){
 const [rows,setRows]=useState(records),[tab,setTab]=useState('pending'),[target,setTarget]=useState(null),[targetType,setTargetType]=useState('card_partial'),[viewDate,setViewDate]=useState(new Date(2026,timeline?10:11,1));
 const readOnly=new URLSearchParams(location.search).has('readonly');
 const missing=new URLSearchParams(location.search).has('missing');
 const data={readOnly,products:missing?[card,{...card,id:8,name:'Örnek eksik ekstre'}]:[card],payments:missing?[...rows,{...normal,id:8,productId:8,title:'Örnek eksik ekstre',amount:null}]:rows,banks:[],expenseSources:[],statusTracker:{}};
 const save=(input,record)=>{const next=structuredClone(rows),r=next.find(p=>p.id===record.id),payload=input.payload;
  if(input.action==='pay'){const h=r.cardPaymentHistory || [];if(!h.some(e=>e.id===input.requestId))h.push({id:input.requestId,...payload});r.cardPaymentHistory=h;r.paidAmount=h.filter(e=>!e.voidedAt && !e.forwardedTo).reduce((s,e)=>s+e.amount,0);r.isPaid=r.paidAmount>=r.amount;}
  if(input.action==='void'){r.cardPaymentHistory=r.cardPaymentHistory.map(e=>e.id===payload.eventId?{...e,voidedAt:new Date().toISOString()}:e);r.paidAmount=r.cardPaymentHistory.filter(e=>!e.voidedAt && !e.forwardedTo).reduce((s,e)=>s+e.amount,0);r.isPaid=r.paidAmount>=r.amount;}
  if(input.action==='confirm'){r.statementConfirmed=true;r.statementCutoffDate=payload.cutoffDate;r.minimumAmount=payload.minimumAmount;}
  if(input.action==='rollover'){const t=next.find(p=>p.id===payload.targetId);r.rolloverTargetId=t.id;r.rolloverAmount=payload.carriedAmount;r.rolloverCutoffInclusive=payload.cutoffDayIncluded;t.cardPaymentHistory ||= [];r.cardPaymentHistory=r.cardPaymentHistory.map(e=>{if(!e.voidedAt && !e.forwardedTo && (e.paidOn>t.statementCutoffDate || (!payload.cutoffDayIncluded && e.paidOn===t.statementCutoffDate))){t.cardPaymentHistory.push({...e,originPaymentId:r.id});return {...e,forwardedTo:t.id};}return e;});for(const p of [r,t]){p.paidAmount=(p.cardPaymentHistory || []).filter(e=>!e.voidedAt && !e.forwardedTo).reduce((s,e)=>s+e.amount,0);p.isPaid=!p.rolloverTargetId && p.paidAmount>=p.amount;}}
  setRows(next);setTarget(null);
 };
 return <MemoryRouter><DataContext.Provider value={data}><main className="app-shell"><p>Yalnız örnek veriler · Sunucuya yazılmaz</p><div className="app-content"><Expenses viewDate={viewDate} prevMonth={()=>setViewDate(new Date(viewDate.getFullYear(),viewDate.getMonth()-1,1))} nextMonth={()=>setViewDate(new Date(viewDate.getFullYear(),viewDate.getMonth()+1,1))} paymentTab={tab} setPaymentTab={setTab} onOpenModal={(type,item)=>{if(['card_partial','card_amount'].includes(type)){setTargetType(type);setTarget(item);}}}/></div>{target && !readOnly && targetType==='card_amount' && <CardAmountModal target={target} onClose={()=>setTarget(null)} onSave={()=>{throw new Error('Preview must not save');}}/>}{target && !readOnly && targetType==='card_partial' && <CardPartialPaymentModal key={target.id} payment={target} card={card} onFollowTarget={setTarget} onClose={()=>setTarget(null)} onSave={save}/>}<output data-testid="record" hidden>{JSON.stringify(rows[0])}</output><output data-testid="records" hidden>{JSON.stringify(rows)}</output></main></DataContext.Provider></MemoryRouter>;
}
if(import.meta.env.DEV)createRoot(document.getElementById('root')).render(<Preview/>);
