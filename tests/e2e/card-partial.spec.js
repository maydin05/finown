import{test,expect}from'@playwright/test';
test.beforeEach(async({page})=>{await page.clock.install({time:new Date('2026-12-20T12:00:00+03:00')});});
test('dated partial, void and full mobile flow preserves the original statement and dates',async({page})=>{
 const writes=[];page.on('request',r=>{if(r.method()!=='GET')writes.push(r.url());});await page.goto('/tests/card-partial-preview.html');
 const open=async()=>{await page.getByRole('button',{name:'Örnek ekstre ayrıntısı',exact:true}).click();await page.getByRole('button',{name:'Kısmi / asgari ödeme gir',exact:true}).click();};
 await open();await page.getByLabel('Bu ödemenin tutarı (₺)',{exact:true}).fill('2000');await page.getByLabel('Ödeme tarihi',{exact:true}).fill('2026-12-18');await page.getByRole('button',{name:'Ödemeyi kaydet',exact:true}).click();
 await expect(page.getByText('Kısmi ödeme',{exact:true})).toBeVisible();expect(JSON.parse(await page.getByTestId('record').textContent())).toMatchObject({amount:10000,paidAmount:2000,dueDate:'2026-12-28',isPaid:false});
 await open();await expect(page.getByRole('dialog')).toContainText('18 Aralık');await expect(page.getByRole('dialog')).toContainText('₺1.000,00');await page.getByLabel('Bu ödemenin tutarı (₺)',{exact:true}).fill('8001');await page.getByRole('button',{name:'Ödemeyi kaydet',exact:true}).click();await expect(page.getByRole('alert')).toContainText('kalan borcu aşmayan');
 await page.getByRole('button',{name:'Ödemeyi iptal et',exact:true}).click();expect(JSON.parse(await page.getByTestId('record').textContent()).paidAmount).toBe(0);
 await open();await page.getByLabel('Bu ödemenin tutarı (₺)',{exact:true}).fill('10000');await page.getByRole('button',{name:'Ödemeyi kaydet',exact:true}).click();await page.getByRole('button',{name:'Ödenen',exact:true}).click();await expect(page.getByRole('button',{name:'Örnek ekstre ayrıntısı',exact:true})).toBeVisible();
 const record=JSON.parse(await page.getByTestId('record').textContent());expect(record.isPaid).toBe(true);expect(record.cardPaymentHistory).toHaveLength(2);expect(record.cardPaymentHistory[0].voidedAt).toBeTruthy();expect(record.cardPaymentHistory[1].paidOn).toBe('2026-12-20');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(writes).toEqual([]);
});
test('actual next statement confirmation and rollover forwards post-cutoff payments exactly once',async({page})=>{
 await page.goto('/tests/card-partial-preview.html?rollover');
 const open=async()=>{await page.getByRole('button',{name:'Yeni ekstre ayrıntısı',exact:true}).click();await page.getByRole('button',{name:'Kısmi / asgari ödeme gir',exact:true}).click();};
 await open();await expect(page.getByRole('button',{name:'Borcu bu ekstreye bağla',exact:true})).toHaveCount(0);
 await page.getByLabel('Tutarı ve kesim tarihini bankanın gerçek ekstresiyle kontrol ettim',{exact:true}).check();await page.getByRole('button',{name:'Ekstreyi doğrula',exact:true}).click();
 await open();await expect(page.getByRole('region',{name:'Önceki borcu eşleştir'})).toContainText('₺8.000,00');await page.getByLabel('Bankanın bu ekstresi önceki kalan borcu içeriyor',{exact:true}).check();await page.getByRole('button',{name:'Borcu bu ekstreye bağla',exact:true}).click();
 await expect(page.getByRole('button',{name:'Yeni ekstre ayrıntısı',exact:true})).toContainText('₺4.000,00');
 const [source,target]=JSON.parse(await page.getByTestId('records').textContent());expect(source).toMatchObject({amount:10000,paidAmount:2000,rolloverTargetId:3,rolloverAmount:8000,isPaid:false});expect(target).toMatchObject({amount:12000,paidAmount:8000,isPaid:false});expect(source.cardPaymentHistory[1].paidOn).toBe(target.cardPaymentHistory[0].paidOn);
 await page.getByRole('button',{name:'Önceki ay',exact:true}).click();await expect(page.getByText('Devredildi',{exact:true})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('shared read-only view has no payment mutation actions',async({page})=>{
 await page.goto('/tests/card-partial-preview.html?readonly');await page.getByRole('button',{name:'Örnek ekstre ayrıntısı',exact:true}).click();await expect(page.getByRole('button',{name:'Kısmi / asgari ödeme gir',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Ödendi olarak işaretle',exact:true})).toHaveCount(0);
});
test('missing-statement action stays on the same compact row and opens the form without writing',async({page})=>{
 await page.goto('/tests/card-partial-preview.html?missing');
 const row=page.getByRole('button',{name:'Örnek eksik ekstre ayrıntısı',exact:true}).locator('..');
 expect(await row.evaluate(el=>el.getBoundingClientRect().height)).toBeLessThanOrEqual(116);
 await expect(row.getByRole('button',{name:'Ekstre tutarı gir',exact:true})).toBeVisible();
 const before=await page.getByTestId('records').textContent();
 await row.getByRole('button',{name:'Ekstre tutarı gir',exact:true}).click();await expect(page.getByRole('dialog',{name:'Kredi Kartı Ödemesi',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Vazgeç',exact:true}).click();expect(await page.getByTestId('records').textContent()).toBe(before);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
