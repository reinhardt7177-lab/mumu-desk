(function (root) {
  'use strict';
  const REPO = 'https://github.com/reinhardt7177-lab/mumu-desk';
  const ENDPOINT = 'https://script.google.com/macros/s/AKfycbzrii5dfbplRVqbxUIjN3x3SEzh4ST8uQNNwnNWfmOPkXY2MdHEldtskyVwc2uABYB1/exec';
  function feedbackPayload(values) {
    if (values.consent !== true) throw new Error('전송 동의와 개인정보 안내를 확인해 주세요.');
    const text = String(values.text || '').trim();
    if (!text || text.length > 3000) throw new Error('내용을 1~3,000자로 적어 주세요.');
    const kind = ['기능 오류', '과목·차시 오류', '개선 제안', '개인정보 문의'].includes(values.kind) ? values.kind : '개선 제안';
    const areas = ['고르지 않음', '주간학습안내', '오늘 한눈에', '오늘 수업', '달력', '교실 도구', '설정', '업데이트', '배포 사이트'];
    return { 무엇: '[' + kind + '] ' + text, 화면: areas.includes(values.area) ? values.area : '고르지 않음',
      버전: /^v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(values.version || '') ? values.version : '', 뜬말: '' };
  }
  async function sendFeedback(values, fetchImpl = root.fetch.bind(root)) {
    const response = await fetchImpl(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(feedbackPayload(values)), signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error('HTTP 실패');
    const result = await response.json();
    if (result?.ok !== true) throw new Error('접수 거부');
    return true;
  }
  function releaseInfo(release) {
    if (!/^v?\d+\.\d+\.\d+$/.test(release?.tag_name || '') || release.draft || release.prerelease) throw new Error('공개 버전이 아닙니다.');
    const version = release.tag_name.replace(/^v/, ''), assets = release.assets || [];
    function asset(suffix) {
      const name = 'MumuSuupDoumi-' + version + suffix;
      const found = assets.find(a => a.name === name);
      const expected = REPO + '/releases/download/' + release.tag_name + '/' + name;
      if (!found || found.browser_download_url !== expected || !(found.size > 0)) throw new Error('공식 파일을 확인할 수 없습니다.');
      return { url: expected, size: (found.size / 1048576).toFixed(1) + ' MiB' };
    }
    return { version, installer: asset('-win-x64.exe'), portable: asset('-portable.exe') };
  }
  if (typeof module === 'object' && module.exports) module.exports = { feedbackPayload, sendFeedback, releaseInfo };
  if (!root.document) return;
  const document = root.document, form = document.getElementById('feedback-form'), status = document.getElementById('feedback-status');
  let sending = false;
  function say(message, result) { status.textContent = message; status.dataset.result = result || ''; }
  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (sending || !form.reportValidity()) return;
    const values = Object.fromEntries(new FormData(form));
    if (String(values.website || '').trim()) return;
    values.consent = form.elements.consent.checked;
    const button = form.querySelector('[type="submit"]');
    sending = true; button.disabled = true; say('접수 여부를 확인하고 있습니다…');
    try {
      await sendFeedback(values);
      if (form.elements.text.value === values.text && form.elements.version.value === values.version && form.elements.kind.value === values.kind && form.elements.area.value === values.area) form.reset();
      say('접수됐습니다. 보내 주신 내용을 확인하겠습니다.', 'success');
    } catch (_) { say('접수를 확인하지 못했습니다. 작성 내용은 그대로 남아 있습니다. 잠시 후 다시 확인해 주세요.', 'error'); }
    finally { sending = false; button.disabled = false; }
  });
  (async function () {
    const node = document.getElementById('release-status');
    try {
      const response = await root.fetch('https://api.github.com/repos/reinhardt7177-lab/mumu-desk/releases/latest', { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error('버전 조회 실패');
      const info = releaseInfo(await response.json());
      document.querySelectorAll('.release-version').forEach(e => { e.textContent = 'v' + info.version; });
      document.getElementById('download-installer').href = info.installer.url;
      document.getElementById('download-portable').href = info.portable.url;
      document.getElementById('installer-size').textContent = 'Windows x64 · ' + info.installer.size;
      document.getElementById('portable-size').textContent = 'Windows x64 · ' + info.portable.size;
      node.textContent = 'GitHub에서 확인한 최신 공개판 · v' + info.version;
    } catch (_) { node.textContent = '최신 조회 실패 · 아래는 마지막 확인한 v0.5.1입니다. GitHub 릴리스에서 다시 확인해 주세요.'; }
  })();
})(typeof window !== 'undefined' ? window : globalThis);
