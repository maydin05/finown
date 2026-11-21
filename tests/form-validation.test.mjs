import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

test('source form reports missing title and amount instead of failing silently', async () => {
    const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
    try {
        const { sourceFormErrors } = await server.ssrLoadModule('/src/domain/sourceForm.js');
        assert.deepEqual(sourceFormErrors({ title: '', amount: '' }), { title: 'Başlık gerekli.', amount: 'Tutar gerekli.' });
        assert.deepEqual(sourceFormErrors({ title: '   ', amount: '120' }), { title: 'Başlık gerekli.' });
        assert.deepEqual(sourceFormErrors({ title: 'Kira', amount: '' }), { amount: 'Tutar gerekli.' });
        assert.deepEqual(sourceFormErrors({ title: 'Kira', amount: '0' }), { amount: "Geçerli bir tutar gir (0'dan büyük)." });
        assert.deepEqual(sourceFormErrors({ title: 'Kira', amount: '-5' }), { amount: "Geçerli bir tutar gir (0'dan büyük)." });
        assert.deepEqual(sourceFormErrors({ title: 'Kira', amount: 'abc' }), { amount: "Geçerli bir tutar gir (0'dan büyük)." });
        assert.deepEqual(sourceFormErrors({ title: 'Kira', amount: '12 TL' }), { amount: "Geçerli bir tutar gir (0'dan büyük)." });
        assert.deepEqual(sourceFormErrors({ title: 'Kira', amount: '28500,50' }), {});
        assert.deepEqual(sourceFormErrors({ title: 'Kira', amount: 28500 }), {});
    } finally { await server.close(); }
});

test('no browser alert() remains in interactive source files', async () => {
    const { readdirSync, readFileSync, statSync } = await import('node:fs');
    const walk = (dir) => readdirSync(dir).flatMap(name => {
        const path = `${dir}/${name}`;
        return statSync(path).isDirectory() ? walk(path) : [path];
    });
    const offenders = walk('src')
        .filter(path => /\.jsx?$/.test(path))
        .filter(path => /(^|[^.\w])alert\(/.test(readFileSync(path, 'utf8')));
    assert.deepEqual(offenders, []);
});
