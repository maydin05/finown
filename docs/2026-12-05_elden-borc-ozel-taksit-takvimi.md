# Elden borç için özel taksit takvimi

Bankalar → Elden borçlar → Planı düzenle ekranında özel takvim açılabilir. Takvimin değişeceği aydan önce mevcut plan geçerlidir. Seçilen aydan itibaren yalnız girilen tarih ve tutarlar Ödemeler listesine alınır. Her ay için en fazla bir taksit girilebilir.

Özel takvim aynı gider satırında saklanır. Ödeme durumları mevcut borç kimliği ve ay üzerinden izlenir. Düzenleme ekranı, daha önce ödendiği işaretlenen veya ödeme durumu belirsiz olan bir satırın tarih ya da tutarını değiştiren kaydı engeller. Tutarlar kuruş cinsinden saklanır. Elden borç bakiyesi, vade filtreleri, nakit akışı ve paylaşıma açılmış kayıtlar aynı takvimi kullanır.

## Yerel doğrulama

- Örnek borçla, geçmiş ödenmiş satır ve yedi aylık boşluk korunarak altı yeni vade ve toplamın kuruşuna kadar doğru hesaplandığı doğrulandı.
- Tarayıcı testi 320, 375 ve 430 px genişliklerde gerçek formu ve ödeme ekranını, sahte kimlik ve veri yanıtlarıyla sınadı.
- Şema değişikliği bellek içi yerel PostgreSQL’de sınandı. Özel takvimin mevcut borç satırına yazılması, geri okunması ve borç dışı giderde reddedilmesi doğrulandı.
- Son koşuda 110 birim testi ve 138 mobil tarayıcı testi geçti. Derleme, değişen JavaScript dosyalarının lint kontrolü ve Git diff kontrolü başarılı.

Üretim şema değişikliği, canlı yayın ve hesapta takvim değişikliği bu çalışmada uygulanmadı.
