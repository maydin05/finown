// Local UI fixture: synthetic cards only, no login and no API writes.
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BestCardsModal } from '../src/modals/BestCardsModal';
import { cardSchedules } from '../src/domain/bestCards';
import '../src/index.css';

const banks = [
  { id: 1, name: 'Ziraat Bankası' },
  { id: 2, name: 'Örnek Banka' },
];
const products = [
  { id: 11, bankId: 1, type: 'card', cardType: 'physical', name: 'Bankkart Gold', last4Digits: '0000', cutoffDay: 6, paymentDueDay: 16 },
  { id: 12, bankId: 1, type: 'card', cardType: 'virtual', parentCardId: 11, name: 'Sanal kart' },
  { id: 13, bankId: 2, type: 'card', cardType: 'physical', name: 'İkinci kart', last4Digits: '4242', cutoffDay: 25, paymentDueDay: 5 },
  { id: 14, bankId: 2, type: 'card', cardType: 'physical', name: 'Günü kayıtsız kart' },
  { id: 15, bankId: 1, type: 'loan', name: 'Örnek kredi', paymentDueDay: 9 },
];

export function CardSchedulePreview() {
  const empty = new URLSearchParams(location.search).has('empty');
  const [open, setOpen] = useState(true);
  const rows = cardSchedules(empty ? [] : products, new Date());
  return (
    <div className="app-shell">
      <main className="calm-page">
        <p className="muted text-sm">Yalnız örnek kartlar · canlı hesaba bağlı değil</p>
        <button className="secondary-button" onClick={() => setOpen(true)}>Avantajlı kartlar</button>
        <output data-testid="row-count" className="sr-only">{rows.length}</output>
      </main>
      {open && <BestCardsModal bestCards={rows} banks={banks} onClose={() => setOpen(false)} />}
    </div>
  );
}
if (import.meta.env.DEV) createRoot(document.getElementById('root')).render(<CardSchedulePreview />);
