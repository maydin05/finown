import test from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { loginErrorMessage } from '../src/lib/loginError.js';

// Gerçek istemciyle: sunucu yanıtından ekrandaki metne kadar.
async function messageFor(fetchImpl) {
  const client = createClient('https://example.supabase.co', 'fixture', { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: fetchImpl } });
  const { error } = await client.auth.signInWithPassword({ email: 'a@example.com', password: 'fixture' });
  return loginErrorMessage(error);
}
const reply = (status, body) => async () => Response.json(body, { status });

test('Kota kısıtlaması ve sunucu arızası kullanıcı bilgisine bağlanmaz', async () => {
  assert.match(await messageFor(reply(402, { message: 'Service for this project is restricted due to the following violations: exceed_egress_quota.' })), /hizmet veremiyor/);
  for (const status of [500, 503]) assert.match(await messageFor(reply(status, { message: 'x' })), /hizmet veremiyor/);
});
test('Bağlantı yoksa internet kontrolü istenir', async () => {
  assert.match(await messageFor(async () => { throw new TypeError('Failed to fetch'); }), /bağlanılamadı/);
});
test('Yanlış şifre, deneme sınırı ve diğer hatalar mevcut metinlerini korur', async () => {
  assert.equal(await messageFor(reply(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' })), 'E-posta veya şifre hatalı.');
  assert.match(await messageFor(reply(429, { error_code: 'over_request_rate_limit', msg: 'x' })), /Çok fazla deneme/);
  assert.match(await messageFor(reply(400, { error_code: 'validation_failed', msg: 'x' })), /Bilgilerini kontrol/);
});
