import React,{useState} from 'react';
import {bankLogo} from '../../domain/bankIdentity';
import {Icon} from './Icon';
// tone: logo bulunamazsa kullanılacak sınıf (ör. bankanın renk gradyanı).
export default function BankMark({bank,fallback='landmark',className='movement-icon',tone='bank-logo',size=19}) {
  const src=bankLogo(bank?.name),[failed,setFailed]=useState(null);
  const showLogo=src && failed!==src;
  return <span className={`${className} ${showLogo ? 'bank-logo' : tone}`.trim()} aria-hidden="true">
    {showLogo ? <img src={src} alt="" width="28" height="28" decoding="async" onError={()=>setFailed(src)}/> : <Icon name={fallback} size={size}/>}
  </span>;
}
