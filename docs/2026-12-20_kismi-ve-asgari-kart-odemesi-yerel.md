# Tarihli kısmi ödeme ve ekstre devri — 20 Aralık 2026

## Uygulanan kapsam

- Ödeme hareketleri tutar ve işlem tarihiyle ayrı saklanır; aynı işlem kimliği tekrar gönderilirse iki kez sayılmaz.
- Son ödeme gününden önce tamamlama, son ödeme gününden sonra/yeni kesimden önce ödeme ve yeni ekstre kesildikten sonra ödeme ayrı test edilmiştir.
- Asgari, ödenen oran, kalan borç ve asgariye kalan ayrıdır. Asgarinin geç karşılanması ayrıca belirtilir. Bankanın ekstredeki asgarisi esas; limitten hesaplanan değer tahmindir.
- BDDK 19 Kasım 2026 tarihli 11605 sayılı karar: 100.000 TL dahil %20; 100.000 TL üzeri–200.000 TL dahil %30; üzeri %40. Kaynak: https://www.bddk.gov.tr/Mevzuat/DokumanGetir/1353
- Gerçek ekstre tutarı/kesim tarihi/asgari, açık doğrulamayla kaydedilir. Geleceğe planlanmış tutar kendiliğinden gerçek ekstre sayılmaz; kesinleşen ekstre tarihi korunur.
- Aynı kartın önceki ekstresi otomatik bulunur. Kullanıcı yeni ekstresinin önceki borcu içerdiğini doğruladığında, kesim anındaki bakiye tek kez bağlanır.
- Kesimden sonraki eski kayda girilmiş ödemeler tarih ve işlem kimliği korunarak yeni ekstreye aktarılır. Önceki kayıtta denetim izi kalır; aktif hesapta yalnız bir kopya sayılır.
- Kesim günü yapılan ödemelerin bankanın yeni ekstresinde dikkate alınıp alınmadığı ayrıca seçilir; gün içi sıra varsayılmaz.
- Yeni bir ödeme bağlı eski ekstreye gönderilirse işlem tarihi uygunsa zincirin ilgili yeni ekstresine yönlendirilir. Kesim öncesi düzeltme, önce bağlantının kaldırılmasını ve yeniden doğrulanmasını gerektirir.
- İptal geçmişi silmez; aktarılmış kopyalarda da iptal korunur. Bağlantı kaldırılması iptal edilmiş ödemeyi yeniden canlandırmaz. Yeni ekstrede bağımsız ödeme varsa körlemesine devir kaldırılmaz.
- Kalan borç aylık liste, nakit akışı ve gecikenleri dahil etmede tek sayılır. Aylık ödenen toplamı tarihli hareketlerde gerçek ödeme ayına göre hesaplanır.
- Geç ödeme, tahmini faiz borcu üretmez. Sonraki banka ekstresindeki gerçek faiz/vergi tutarı esas alınır; banka ekstresine dahil faiz ikinci kez eklenmez.
- Ortak görünüm salt okunur kalır; hareketler yalnız paylaşılmış kayıtların kapsamıyla gösterilir.

## Veri ve sunucu koruması

- Migration yalnız nullable alanlar, FK/index/kontrol, koruma trigger'ı ve dar kapsamlı RPC ekler; mevcut kayıtlara backfill yoktur.
- RPC oturum sahibini, kaynak/hedef sahipliğini, aynı kartı, ileri dönem sırasını ve gerçek ekstre doğrulamasını denetler. Eski ekran sürümüne dayalı tutar yazımı reddedilir.
- Başkasına ait kayıt ve anonim çağrı reddedilir. Tarihli/bağlı finans alanları doğrudan REST yazımıyla değiştirilemez; açık kullanıcı eylemi RPC'den yürür.
- Tarihi bilinmeyen eski toplu ödenmiş kayıt otomatik devredilmez. Ödemeler toplamını aşan kart alacağı/avans bu sürümde kaydedilmez; kalan borcu aşan ödeme açık hata verir.

## Kontroller

- 116 birim/PostgreSQL testi geçti; migration eski kayıtları koruma, RLS/oturum, tekrar deneme, gecikmiş ödeme, devir, kesim günü, iptal, geri bağlantı ve çok ekstreli zincir senaryolarını kapsar.
- 320/375/430 pikselde 39 mobil test geçti: tarihli ödeme/devir, salt okunur görünüm, kart tarih uyumu, ilk ekstre ayı ve mevcut formlar.
- Üretim build'i, değişen alanlarda ESLint ve git diff-check geçti.
- Önceden mevcut Docker tabanlı aile sunucusu paketi Docker çalışmadığı için kurulamadı; geçti sayılmadı. Yeni RPC yetki testleri bağımsız bellek içi PostgreSQL/PGlite ile çalıştı.
- Üretim migration'ı uygulandı; 10 finans tablosunun mevcut kayıtları önce/sonra checksum ile aynı doğrulandı. Kişisel veri ve ayrıntılı kanıt Git dışı private.local kaydında.
- Canlı işlevsel testler gerçek ödeme veya devir işlemi yaratmadan yapılacaktır. Üretim mutation testi sentetik yerel PostgreSQL testinin yerine geçmez.

## Geri dönüş

Uygulama yayını önceki sürüme geri alınabilir. Yeni nullable alanlar ve işlem geçmişi silinmez; koruma trigger'ı aktif tarihli kayıtların eski istemciyle yanlışlıkla ezilmesini engeller.

## Yayın ve canlı kabul

- `maydin05/finown` üretim kodu: `d2abd72bbc7d6a4fda4a5d4a79b704547f808955`.
- Netlify yayını `6b276a9d83f86df2b350c42b`, durum `ready`; yayın zamanı 20 Aralık 2026 08:42 Türkiye.
- Gerçek açık hesapta Ödemeler → kart ayrıntısı → Kart ödeme ve ekstre formu 320/375/430 pikselde açıldı. Ödeme tutarı/tarihi, asgari, gerçek ekstre tutarı/kesimi, doğrulama kutusu ve kaydet/vazgeç yerleşimi kontrol edildi. Yatay taşma yoktu; form Vazgeç ile kapatıldı, hiçbir veri kaydedilmedi.
- Ek olarak 6 oturumsuz canlı mobil giriş/rota smoke testi geçti.
- Yayın sonrası 10 finans tablosunun mevcut kayıtları tekrar karşılaştırıldı ve aynı bulundu; yeni metadata alanları eski kayıtlarda boş kaldı. Anonim RPC çalıştırma izni yok, oturumlu çağrı izni ve sunucu sahiplik denetimi mevcut.
- Gerçek hesapta ödeme/devir/iptal işlemi yapılmadı; bunların mutasyon kanıtı sentetik PostgreSQL ve mobil önizleme testleridir.
