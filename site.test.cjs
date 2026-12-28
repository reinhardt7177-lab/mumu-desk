const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { feedbackPayload, sendFeedback } = require('./site.js');
const valid = { text: '시간표가 안 보여요', kind: '기능 오류', area: '오늘', consent: true };
test('건의함 — 동의한 허용 칸만 보낸다', () => {
  assert.throws(() => feedbackPayload({ ...valid, consent: false })); assert.throws(() => feedbackPayload({ ...valid, text: 'x'.repeat(3001) }));
  assert.deepEqual(feedbackPayload({ ...valid, pdf: 'secret' }), { 무엇: '[기능 오류] 시간표가 안 보여요', 화면: '오늘', 버전: '웹', 뜬말: '' });
});
test('건의함 — 접수 거부와 통신 실패를 성공으로 알리지 않는다', async () => {
  assert.equal(await sendFeedback(valid, async () => ({ ok: true, json: async () => ({ ok: true }) })), true);
  for (const fn of [async () => ({ ok: true, json: async () => ({ ok: false }) }), async () => ({ ok: false }), async () => { throw new Error('offline'); }]) await assert.rejects(sendFeedback(valid, fn));
});
test('안내 — 앵커와 파일이 맞고 설치 파일 링크가 없다', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]); assert.equal(new Set(ids).size, ids.length);
  for (const m of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(m[1]), m[1]);
  for (const m of html.matchAll(/(?:src|href)="((?:images\/|site)[^"]+)"/g)) assert.ok(fs.existsSync(path.join(__dirname, m[1])), m[1]);
  assert.ok(html.includes('https://mumu-gyomu.vercel.app')); assert.ok(!/releases|\.exe/.test(html)); assert.ok(!/name="consent"[^>]*checked/.test(html));
});
