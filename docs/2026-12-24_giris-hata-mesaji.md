# Giriş hata mesajı — 24 Aralık 2026

- Supabase veri çıkışı kotası dolduğunda giriş isteği `402` ile dönüyor, ekran ise "Bilgilerini kontrol edip tekrar dene" diyordu.
- `402` ve `5xx` yanıtlarında artık hizmetin kapalı olduğu, sunucuya ulaşılamadığında ise bağlantı sorunu söylenir. Yanlış şifre ve deneme sınırı metinleri değişmedi.
- Doğrulama: `tests/login-error.test.mjs` gerçek Supabase istemcisiyle sahte yanıtları dener. Veritabanı ve ayar değişikliği yoktur.
