# Avantajlı kartlar: tek liste, banka logosu, kesim ve son ödeme tarihi

21 Kasım 2026. Kullanıcı talebiyle "Avantajlı kartlar" penceresi yeniden düzenlendi ve
canlıya alındı. Üretim verisi, şema ve kart kayıtları değiştirilmedi.

## Talep ve karşılığı

| İstenen | Yapılan |
| --- | --- |
| En uzun vadeli kartın üstteki detaylı bilgi bloğu kalksın | `best-card-feature` bölümü, "en yakın ödeme" satırı ve "Kartları karşılaştır" başlığı kaldırıldı |
| Sadece liste olsun | Pencere artık tek liste: açıklama satırı + kart satırları + dipnot |
| Listede tüm kartlarım olsun | Eski kod yalnız kesim/son ödeme günü dolu kartları alıyor ve ilk 5 ile sınırlıyordu; artık bütün kartlar listeleniyor |
| Banka logosu | Satır başında `BankMark` ile banka logosu (logo yoksa kart ikonu) |
| Kesim ve son ödeme tarihi birlikte | Her satırda `Kesim 6 Ara → Son ödeme 16 Ara` ve sağda ödemeye kalan gün rozeti |

## Davranış kuralları

- Tarihler, bugün yapılacak bir harcamanın gireceği ekstreye göre hesaplanır: kesim günü
  geçmişse harcama bir sonraki ekstreye girer (en uzun vade bu durumda oluşur).
- Ödeme günü kesim gününden küçükse ödeme bir sonraki ayda kabul edilir.
- Ayın 29–31'i gibi günler kısa aylarda ayın son gününe sabitlenir.
- Kendi kesim/son ödeme günü olmayan **sanal kart**, ana kartın ekstresini izler ve satırda
  `… ekstresi` etiketiyle gösterilir.
- Günü hiç kayıtlı olmayan kart **varsayılmaz**: listede en sonda, "Kesim ve son ödeme günü
  kayıtlı değil" notuyla ve gün rozeti yerine `—` ile görünür.
- Sıralama: ödemeye en çok gün kalan kart başta; tarihi eksik kartlar en sonda (ada göre).
- Krediler bu listeye girmez; liste yalnız kartları kapsar.
- Kart limiti satırı kaldırıldı (liste sadeliği); limit bilgisi banka/kart ayrıntısında duruyor.

## Kod

- Yeni alan modülü: `src/domain/bestCards.js` (`cardSchedules`, `cardSchedule`).
  Hesaplama `src/pages/Banks.jsx` içinden buraya taşındı; sayfa yalnız veriyi aktarıyor.
- `src/modals/BestCardsModal.jsx` tek listeye indirildi.
- `src/index.css`: `best-card-feature/-title/-days/-nearest/-list/-rank/-copy/-term` stilleri
  kaldırıldı, yerine `card-schedule-*` satır stilleri eklendi. Boş durum stili korundu.

## Testler

| Koşu | Sonuç |
| --- | --- |
| `npm test` | 105/105 geçti (`tests/best-cards.test.mjs` ile 5 yeni test) |
| `npm run test:mobile` (320/375/430px) | 135/135 geçti |
| `npm run lint` | Temiz |
| `npm run build` | Başarılı |

Yeni: `tests/card-schedule-preview.jsx` (yalnız örnek kartlar) ve
`tests/e2e/card-schedule.spec.js` — tüm kartların listelenmesi, logo kaynağı, kesim/son ödeme
metinleri, sanal kart devralması, günü eksik kart işareti, eski bloğun kalmaması ve boş durum.
Önizleme ayrıca `ux-basics.spec.js` içindeki okunabilirlik/dokunma hedefi denetimine eklendi.

Güncellenen test: `tests/e2e/mobile.spec.js` — kaldırılan "En uzun vadeli kart" bölümünü ve eski
limit dipnotunu bekleyen iki satır yeni listeye göre yenilendi.

## Doğrulama sınırları

- **DOĞRULANMADI:** Gerçek cihazda ve gerçek kart kayıtlarıyla görsel kabul yapılmadı;
  ölçümler Playwright'ın Chromium'unda sentetik kartlarla alındı.
- Tarih mantığı bankaların gerçek ekstre davranışıyla değil, uygulamadaki kayıtlı kesim/son
  ödeme günleriyle doğrulandı; dipnot bunu kullanıcıya da söylüyor.
- Canlı yayın (Netlify derlemesi) bu kayıtla doğrulanmış sayılmaz; push sonrası kontrol edilmeli.

## 21 Kasım — Güncelleme: sanal kartlar listeden çıktı, banka logoları Bankalar sayfasında

Kullanıcı talebiyle iki değişiklik daha yapıldı ve canlıya alındı.

- **Sanal kartlar artık "Avantajlı kartlar" listesinde yok.** Gerekçe: sanal kartın harcaması
  bağlı olduğu fiziksel kartın ekstresine girer; listede ayrı satır olarak görünmesi aynı
  vadeyi ikinci kez gösteriyordu. Filtre `cardType === "virtual"` kayıtlarını eler
  (`src/domain/bestCards.js`). Ana kart listede olduğu gibi duruyor.
- Kendi kesim/son ödeme günü olmayan ama bir **ana karta bağlı fiziksel kart**, ana kartın
  ekstresini izlemeye devam ediyor; bu yol testte korundu.
- **Bankalar sayfasında banka logosu:** hem banka listesi satırlarında hem de banka ayrıntı
  başlığında logo gösteriliyor. Logosu tanınmayan bankada eski renkli gradyan rozet ve
  `landmark` ikonu korunuyor; logo yüklenemezse de aynı rozete düşülüyor.
- `BankMark` bileşeni `className`, `tone` ve `size` kabul ediyor; eski çağrı yerlerinin
  görünümü değişmedi.

Testler: `npm test` 106/106, `npm run test:mobile` 135/135, lint temiz, build başarılı.
`tests/e2e/card-statements.spec.js` banka listesi ve başlıktaki logo kaynağını doğruluyor;
`tests/best-cards.test.mjs` sanal kartın listelenmediğini doğruluyor.

**DOĞRULANMADI:** Gerçek kart ve banka kayıtlarıyla canlı görsel kontrol yapılmadı. Logo
eşleştirmesi banka adından yapılır (`src/domain/bankIdentity.js`); kayıtlı adı listede
olmayan bankalar rozetle görünür.
