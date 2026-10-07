const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { feedbackPayload, sendFeedback, releaseInfo } = require('./site.js');
const valid = { text: '국어와 수학 연결 확인', kind: '과목·차시 오류', area: '오늘 수업', version: '0.5.3', consent: true };
test('동의·길이 검증과 허용 필드만 전송', () => {
  assert.throws(() => feedbackPayload({ ...valid, consent: false }));
  assert.throws(() => feedbackPayload({ ...valid, text: 'x'.repeat(3001) }));
  const payload = feedbackPayload({ ...valid, pdf: 'secret' });
  assert.equal(JSON.stringify(payload).includes('secret'), false);
  assert.equal(feedbackPayload({ ...valid, text: '=IMPORTXML("bad")' }).무엇.startsWith('[과목·차시 오류]'), true);
});
test('HTTP200 성공·거부·잘못된 JSON·네트워크 실패를 구분', async () => {
  assert.equal(await sendFeedback(valid, async () => ({ ok: true, json: async () => ({ ok: true }) })), true);
  for (const fn of [async () => ({ ok: true, json: async () => ({ ok: false }) }), async () => ({ ok: false }), async () => ({ ok: true, json: async () => { throw new Error('HTML'); } }), async () => { throw new Error('offline'); }]) await assert.rejects(sendFeedback(valid, fn));
});
test('공식 릴리스의 정확한 파일만 다운로드 링크로 사용', () => {
  const release = { tag_name: 'v0.5.3', assets: ['-win-x64.exe', '-portable.exe'].map(s => ({ name: 'MumuSuupDoumi-0.5.3' + s, size: 123, browser_download_url: 'https://github.com/reinhardt7177-lab/mumu-desk/releases/download/v0.5.3/MumuSuupDoumi-0.5.3' + s })) };
  assert.equal(releaseInfo(release).version, '0.5.3');
  release.assets[0].browser_download_url = 'https://evil.example/file.exe'; assert.throws(() => releaseInfo(release));
});
test('문서 앵커·파일·버전 안내·기본 동의 해제 검증', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const m of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(m[1]), m[1]);
  for (const m of html.matchAll(/(?:src|href)="((?:images\/)[^"]+|(?:site|guide)\.(?:css|js))"/g)) assert.ok(fs.existsSync(path.join(__dirname, m[1])), m[1]);
  assert.ok(html.includes('공개된 0.6.0 설치형·무설치형에 반영했습니다'));
  assert.ok(!html.includes('아직 공개 0.5.3 설치 파일에는 들어 있지 않습니다')); assert.ok(!html.includes('NEXT UPDATE'));
  assert.ok(!html.includes('v0.5.0')); assert.ok(!html.includes('desk.mumuclass.kr'));
  assert.ok(html.includes('https://www.mumukiosk.com/'));
  assert.ok(!html.includes('xn--v92ba.life'));
  assert.ok(!/name="consent"[^>]*checked/.test(html));
});
test('실제 화면 안내: 다섯 갈래·열한 장·확대 원본·예시 자료 표시', () => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const tabs = [...html.matchAll(/aria-controls="(guide-[^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(tabs, ['guide-widget','guide-calendar','guide-week','guide-tools','guide-setup']);
  for (const panel of tabs) assert.ok(html.includes('id="'+panel+'"'));
  const screens = [...html.matchAll(/href="(images\/[^\"]+)" data-screen="([^\"]+)"/g)];
  assert.equal(new Set(screens.map(m=>m[1])).size,11);
  for (const screen of screens) assert.ok(fs.existsSync(path.join(__dirname,screen[1])));
  assert.ok(html.includes('실제 학교 교육과정이 아닙니다'));
  assert.ok(!/<div id="guide-[^\"]+"[^>]*\bhidden/.test(html)); // No-JS fallback stays readable.
  const css = fs.readFileSync(path.join(__dirname,'guide.css'),'utf8');
  assert.ok(css.includes('[hidden]{display:none!important}'));
});
test('안내 탭: 한 화면만 표시·방향키·홈/끝 이동·직접 링크', () => {
  const panels = {}, tabs = ['widget','calendar','week','tools'].map(name=>({
    dataset:{guide:'guide-'+name},attrs:{},events:{},setAttribute(k,v){this.attrs[k]=v;},
    addEventListener(k,v){this.events[k]=v;},focus(){focused=this.dataset.guide;}
  }));
  for (const tab of tabs) panels[tab.dataset.guide] = {hidden:false,setAttribute(){}};
  let focused=''; const tablist={hidden:true}, listeners={};
  const context={location:{hash:'#guide-calendar'},window:{addEventListener(k,v){listeners[k]=v;}},document:{
    querySelectorAll:()=>tabs,querySelector:()=>tablist,getElementById:id=>panels[id]
  }};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'guide.js'),'utf8'),context);
  assert.equal(tablist.hidden,false); assert.equal(panels['guide-calendar'].hidden,false);
  assert.equal(Object.values(panels).filter(p=>!p.hidden).length,1);
  tabs[1].events.keydown({key:'End',preventDefault(){}});
  assert.equal(focused,'guide-tools'); assert.equal(tabs[3].attrs['aria-selected'],'true');
  tabs[3].events.keydown({key:'ArrowRight',preventDefault(){}});
  assert.equal(focused,'guide-widget');
  tabs[0].events.keydown({key:'ArrowLeft',preventDefault(){}});
  assert.equal(focused,'guide-tools');
  tabs[3].events.keydown({key:'Home',preventDefault(){}});
  assert.equal(focused,'guide-widget');
  context.location.hash='#guide-week'; listeners.hashchange();
  assert.equal(panels['guide-week'].hidden,false);
});
test('브라우저 폼: 거부·예외에서는 입력 보존, 성공에서만 초기화', async () => {
  for (const outcome of ['reject', 'offline', 'ok']) {
    const form = { elements: Object.fromEntries(Object.entries(valid).map(([k,v]) => [k, { value: v, checked: v === true }])),
      reportValidity: () => true, querySelector: () => button, reset() { resets++; }, addEventListener(_, fn) { submit = fn; } };
    let submit, resets = 0; const button = { disabled: false }, status = { dataset: {} };
    const context = { console, AbortSignal, FormData: class { constructor() { return Object.entries({ ...valid, consent: 'on', website: '' }); } },
      fetch: async url => { if (url.includes('api.github.com')) return { ok: false }; if (outcome === 'offline') throw new Error('offline'); return { ok: true, json: async () => ({ ok: outcome === 'ok' }) }; },
      document: { getElementById: id => id === 'feedback-form' ? form : status } };
    context.window = context; vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'site.js'), 'utf8'), context);
    await submit({ preventDefault() {} });
    assert.equal(resets, outcome === 'ok' ? 1 : 0); assert.equal(button.disabled, false);
    assert.equal(status.dataset.result, outcome === 'ok' ? 'success' : 'error');
  }
});
