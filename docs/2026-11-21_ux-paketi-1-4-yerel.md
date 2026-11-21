# UX paketi 1–4: sessiz kaydetme hatası, satır içi hata, yazı tabanı, dokunma hedefleri (yerel)

21 Kasım 2026. Kullanıcı onayıyla UX önerilerinden ilk dört madde yerelde uygulandı.
Commit, push ve yayın yapılmadı; üretim verisi ve şema değiştirilmedi.

## Kapsam

| # | Değişiklik | Yer |
| --- | --- | --- |
| 1 | Boş başlık/tutarda "Kaydet" artık sessiz kalmıyor; alan altında hata ve ilk hatalı alana odak | `src/domain/sourceForm.js`, `src/modals/SourceModal.jsx`, `src/App.jsx` |
| 2 | Tarayıcı `alert()` kutuları kaldırıldı; hata modal altında veya sayfa içi şeritte | `src/App.jsx`, `src/context/DataContext.jsx`, `src/pages/Expenses.jsx`, `Incomes.jsx`, `Subscriptions.jsx` |
| 3 | Yazı boyutu tabanı: en küçük ölçü 12px, liste tutarları 16px | `src/index.css` |
| 4 | Dokunma hedefi tabanı 44px (ikincil metin bağlantıları için 36/32px) | `src/index.css` |

## 1. Sessiz kaydetme hatası

- Doğrulama kuralı ayrı modülde: `sourceFormErrors` — başlık zorunlu, tutar zorunlu ve 0'dan büyük.
- `SourceModal` kaydetmeden önce doğruluyor; hata alanın altında (`.field-error`,
  `role="alert"`, `aria-invalid`, `aria-describedby`) ve odak ilk hatalı alana gidiyor.
  Odak, `FormModal` kaydetme kilidini bıraktıktan sonra (bir sonraki çizim karesinde) veriliyor;
  aksi halde `fieldset disabled` yüzünden odak kayboluyordu.
- `App.handleSaveSource` içindeki `console.log` + sessiz `return` kaldırıldı; aynı durum artık
  kullanıcıya görünen mesajla fırlatılıyor (ikinci savunma hattı).

## 2. `alert()` yerine satır içi hata

Kaldırılan 7 `alert()` çağrısının yerine:

- Form hataları `FormModal` altındaki `.form-error` şeridinde (`role="alert"`); form açık kalıyor.
- Ödeme onayı hataları `ActionDialog` kendi hata satırında.
- Kart ekstre tutarı doğrulaması (boş/negatif/sayı değil) modal içinde; "Borç yoksa 0 yazabilirsin."
- Liste ekranlarında durum kaydı hatası için sayfa içi şerit (`.notice.notice-error`).
- `toggleTracker` artık uyarı kutusu açmıyor; geri alma (rollback) davranışı korunuyor,
  hata mesajı `userMessage` ile çağıran ekrana taşınıyor.
- Ek olarak `Incomes` ve `Subscriptions` ekranlarındaki yakalanmamış hata durumları da
  aynı şeride bağlandı (daha önce tamamen sessizdi).

## 3. Yazı boyutu tabanı

- `src/index.css` içindeki 166 `font-size` bildirimi yeniden ölçeklendi: 9→12, 10→12, 11→12,
  12→13, 13→14 px. 14px ve üzeri değişmedi.
- Liste tutarları (`.movement-amount`) 14px → 16px.
- JSX tarafındaki `text-[11px]` sınıfları `text-xs` (12px) ile değiştirildi
  (`SourceModal`, `ProductModal`).
- Sonuç: uygulamada 12px altı yazı kalmadı; e2e testi bunu her ekran genişliğinde doğruluyor.

## 4. Dokunma hedefleri

- 44px'e çıkarılanlar: ikon düğmeleri, başlıktaki marka bağlantısı ve hesap/ekle düğmeleri,
  ay gezinme okları, dönem (7/30 gün) ve filtre sekmeleri, vade filtreleri, "Bu aya dön",
  özet hareket satırları, "Ekstre tutarı gir", senaryo düğmesi ve ön ayarları, akış bağlantısı,
  `summary`/`details` açıcıları, onay kutularını saran etiketler.
- **İstisna:** "Harcanabilir tutar" kartındaki ikincil metin bağlantıları
  (`.balance-edit`, `.bridge-summary-info`) 36px; ≤350px ekranlarda 32px.
  Gerekçe: bu kart ve ana ekran, onaylı "667px yüksekliğinde iki ödeme satırı görünür kalsın"
  kuralına bağlı (bkz. `docs/2026-11-01_kompakt-ana-ekran-uygulama.md`). Hepsi 44px yapıldığında
  ikinci ödeme satırı alt gezinmenin altına düşüyordu. 36/32px, WCAG 2.2 AA'nın 24px eşiğinin
  üzerinde ama 44px hedefin altında; kalıcı çözüm için kart düzeninin sadeleştirilmesi gerekir.
- Denenip **vazgeçilen** yöntem: dolgu + negatif kenar boşluğuyla görünmez 44px hedef.
  Bu yöntemde "Hesabı gör" düğmesi "Ana plana dön" düğmesinin üstüne binip tıklamayı çalıyordu
  (Playwright "intercepts pointer events" ile yakaladı). Komşusu etkileşimli olan yerlerde
  kullanılmamalı.
- Yeni hedef boyutlarının yarattığı yükseklik artışı, ana ekranda başlık/kart/satır
  boşlukları kısılarak karşılandı; iki ödeme satırı kuralı 320/375/430px genişliklerde korunuyor.

## Testler

| Koşu | Sonuç |
| --- | --- |
| `npm test` (birim) | 100/100 geçti (2 yeni test dosyası dahil) |
| `npm run test:mobile` (Playwright, 320/375/430px) | 126/126 geçti |
| `npm run lint` | Temiz (0 hata) |
| `npm run build` | Başarılı |

Yeni testler:

- `tests/form-validation.test.mjs` — doğrulama kuralları ve "kaynakta `alert(` kalmadı" denetimi.
- `tests/e2e/ux-basics.spec.js` — boş formda alan hatası + odak + modalın açık kalması,
  hata durumunda tarayıcı uyarısı açılmaması, her görünür metnin ≥12px ve her dokunma
  hedefinin ≥44px (ikincil bağlantılarda ≥32px) olması. `test:mobile` betiğine eklendi.

Güncellenen test: `tests/e2e/forms-mobile.spec.js` — abonelik senaryosu artık başlık ve tutar
dolduruyor; eski hali başlıksız/tutarsız kaydı geçerli sayıyordu ve yeni doğrulamayla çelişiyordu.

## Doğrulama sınırları

- **DOĞRULANMADI:** Gerçek cihazda görsel kabul yapılmadı; ölçümler Playwright'ın
  Chromium'unda 320/375/430px görünümlerinde alındı. Kontrast oranları ölçülmedi.
- Üretim (Netlify) ve Supabase'e dokunulmadı; canlı davranış bu kayıtla doğrulanmış sayılmaz.
- `npm run test:family-server` çalıştırılmadı (bu paket aile sunucusu kodunu değiştirmiyor;
  çalışma ağacında başka bir çalışmaya ait `server/family/*` değişiklikleri var, onlara dokunulmadı).
- Playwright yerel geliştirme sunucusunu açmak için port dinlemesi gerekiyor; bu koşular
  kum havuzu dışında yapıldı.

## Sıradaki karar

"Harcanabilir tutar" kartındaki ikincil bağlantıların 44px'e çıkabilmesi için ana ekranın
düşey bütçesinde yer açılmalı (ör. kartta bir satırın birleştirilmesi veya iki ödeme satırı
kuralının gözden geçirilmesi). Bu bir ürün kararı; bu pakette değiştirilmedi.
