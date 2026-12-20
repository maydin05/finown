import {test,expect} from '@playwright/test';
test('mobile calendar change updates unpaid dates and overdue filter, preserves paid dates and records',async({page})=>{
 await page.clock.install({time:new Date('2026-12-20T12:00:00+03:00')});
 const writes=[];page.on('request',r=>{if(r.method()!=='GET')writes.push(r.url());});
 await page.goto('/tests/card-payment-dates-preview.html');
 const before=await page.getByTestId('records').textContent();
 await expect(page.getByRole('button',{name:'Örnek kart ayrıntısı',exact:true})).toContainText('28 Aralık');
 await expect(page.getByText('Gecikmiş',{exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Kartın ödeme gününü 25 yap'}).click();
 await expect(page.getByRole('button',{name:'Örnek kart ayrıntısı',exact:true})).toContainText('25 Aralık');
 await page.getByRole('button',{name:'Ödenen',exact:true}).click();
 await expect(page.getByRole('button',{name:'Geçmiş ödenmiş ekstre ayrıntısı',exact:true})).toContainText('16 Aralık');
 await page.getByRole('button',{name:'Ekstre formunu aç'}).click();
 await expect(page.getByLabel('Son Ödeme Tarihi',{exact:true})).toHaveValue('2026-12-25');
 await expect(page.getByLabel('Son Ödeme Tarihi',{exact:true})).toHaveAttribute('readonly','');
 await expect(page.getByText('Son ödeme tarihi kart ayarlarından alınır.',{exact:false})).toBeVisible();
 expect(await page.getByTestId('records').textContent()).toBe(before);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(writes).toEqual([]);
});
