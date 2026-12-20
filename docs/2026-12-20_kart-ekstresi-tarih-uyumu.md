# Kart ekstresi tarih uyumu — 20 Aralık 2026

## Davranış

- Ödenmemiş fiziksel kart ekstrelerinde son ödeme günü kart ayarından hesaplanır. Ekstrenin kayıtlı ayı korunur; ayın son gününü aşan günler ay sonuna indirilir.
- Ödenmiş kayıtların tarihleri ve kredi/diğer ödeme tarihleri kart ayarıyla değiştirilmez.
- Ödemeler listesi, gecikme filtreleri ve özet/nakit akışı aynı takvimi kullanır. Ortak salt okunur ana ekranlar da aynı alan kurallarını kullanır.
- Ekstre tutarı formunda karttan gelen tarih salt okunurdur; günü değiştirmek için Bankalar yönlendirmesi bulunur.
- Kullanıcı ödeme onayı verdiğinde, o an kullanılan tarih ödeme durumuyla birlikte kaydedilir. Böylece sonraki kart ayarı değişiklikleri ödenmiş geçmişi değiştirmez.
- Veri okuma ve bu yayın mevcut ödeme satırlarına yazmaz. Migration veya toplu veri güncellemesi yoktur. Mevcut ekstre tutarının manuel düzenlenmesi kullanıcıya bırakılmıştır.

## Kapsam ve doğrulama

- Kullanıcı tarih uyumsuzluğu düzeltmesini ve canlı yayını yetkilendirdi.
- Çalışma ağacındaki ayrı işlerin değişiklikleri korunarak origin/main tabanlı ayrı worktree kullanıldı.
- 105 birim testi geçti; 320/375/430 pikselde tarih uyumu ve ilk ekstre ayı senaryolarının toplam 9 mobil testi geçti. Üretim build'i geçti; değişen alan dosyalarında ESLint geçti.
- Önceki yayına geri dönüş, bu değişikliğin revert edilerek yeniden yayınlanmasıdır.
- Kısmi/asgari ödeme isteği bu tarih düzeltmesi yayınına dahil değildir; ayrıca ele alınacaktır.
