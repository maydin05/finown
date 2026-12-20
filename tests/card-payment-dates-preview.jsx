import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {DataContext} from '../src/context/store';
import Expenses from '../src/pages/Expenses';
import {CardAmountModal} from '../src/modals/CardAmountModal';
import '../src/index.css';
const payments=[{id:2,type:'card',productId:1,title:'Örnek kart',dueDate:'2026-12-16',amount:1500,isPaid:false},{id:3,type:'card',productId:1,title:'Geçmiş ödenmiş ekstre',dueDate:'2026-12-16',amount:1000,isPaid:true}];
function Preview(){
 const [day,setDay]=useState(28),[tab,setTab]=useState('pending'),[target,setTarget]=useState(null);
 const data={readOnly:false,products:[{id:1,type:'card',name:'Örnek kart',paymentDueDay:day}],payments,banks:[],expenseSources:[],statusTracker:{}};
 return <MemoryRouter><DataContext.Provider value={data}><main className="app-shell"><header><button onClick={()=>setTarget({...payments[0],dueDate:`2026-12-${day}`,inheritsCardDate:true})}>Ekstre formunu aç</button><p>Yalnız örnek veriler</p><button onClick={()=>setDay(25)}>Kartın ödeme gününü 25 yap</button></header><div className="app-content"><Expenses viewDate={new Date(2026,11,1)} paymentTab={tab} setPaymentTab={setTab} onOpenModal={(name,item)=>{if(name==='cardAmountModal')setTarget(item);}}/></div>{target && <CardAmountModal target={target} onClose={()=>setTarget(null)} onSave={()=>{throw new Error('Preview must not save');}}/>}<output hidden data-testid="records">{JSON.stringify(payments)}</output></main></DataContext.Provider></MemoryRouter>;
}
if(import.meta.env.DEV)createRoot(document.getElementById('root')).render(<Preview/>);
