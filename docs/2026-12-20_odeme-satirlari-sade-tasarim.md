# Ödeme satırlarında sade tasarım — 20 Aralık 2026

- Kullanıcının metin yoğunluğu geri bildirimi üzerine, kartların ekstre/ödenen/asgari/kalan dökümleri ana listeden kaldırıldı.
- Listede banka logosu, kart adı, kısa banka/tarih bilgisi, tek ana tutar ve kısa renkli durum etiketi kaldı. Kısmi ödemede ana tutarın kalan borç olduğu küçük etiketle belirtilir.
- Ekstre toplamı, ödenen tutar/oran, asgari ve asgariye kalan bilgisi satıra dokununca açılan ayrıntı penceresinde dört kutuyla gösterilir.
- Banka kimliği erişilebilir açıklamada tam adıyla, ayrıntıda tam adıyla ve listede kısa adı/logo ile korunur. Logo yüklenmediğinde banka adı kaybolmaz.
- Kayıt, hesaplama ve sunucu/migration davranışı değişmedi; bu iş yalnız arayüz düzenlemesidir.
- 320/375/430 pikselde 15 mobil test geçti: liste ayrıntılarının gizlenmesi, detay kutuları, banka logosu/fallback, kısmi ödeme/devir ve kart tarih uyumu. Build, ESLint ve diff-check geçti.
- Canlı hesapta ilk sade liste ve dört kutulu ayrıntı görünümü kaydetmeden doğrulandı. Ekstresi eksik satırdaki tekrar eden metin/alt düğme de aynı satırdaki kısa “Ekstre gir” eylemine sıkıştırıldı.
- Ekstresi eksik satır için yükseklik, mobil taşma, form açma ve iptal testleri eklendi; toplam 18 ilgili mobil senaryo geçti.
