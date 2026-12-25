// Kullanıcı yalnız gerçekten kendi bilgileri yanlışsa bilgilerini kontrol etmeye yönlendirilir.
export function loginErrorMessage(err) {
  if (err?.code === 'invalid_credentials') return 'E-posta veya şifre hatalı.';
  if (err?.status === 429) return 'Çok fazla deneme yapıldı. Biraz sonra tekrar dene.';
  // Supabase istemcisi, sunucuya hiç ulaşamadığında status 0 döndürür.
  if (err?.status === 0) return 'Sunucuya bağlanılamadı. İnternetini kontrol edip tekrar dene.';
  // 402: Supabase kota veya ödeme kısıtlaması.
  if (err?.status === 402 || err?.status >= 500) return 'Finown şu anda hizmet veremiyor. Sorun giriş bilgilerinden kaynaklanmıyor, daha sonra tekrar dene.';
  return 'Giriş yapılamadı. Bilgilerini kontrol edip tekrar dene.';
}
