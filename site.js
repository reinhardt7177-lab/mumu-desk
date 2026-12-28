(function (root) {
  'use strict';
  const ENDPOINT = 'https://script.google.com/macros/s/AKfycbzrii5dfbplRVqbxUIjN3x3SEzh4ST8uQNNwnNWfmOPkXY2MdHEldtskyVwc2uABYB1/exec';
  function feedbackPayload(values) {
    if (values.consent !== true) throw new Error('전송 동의와 개인정보 안내를 확인해 주세요.');
    const text = String(values.text || '').trim();
    if (!text || text.length > 3000) throw new Error('내용을 1~3,000자로 적어 주세요.');
    const kind = ['기능 오류', '개선 제안', '개인정보 문의'].includes(values.kind) ? values.kind : '개선 제안';
    const areas = ['고르지 않음', '오늘', '우리 반', '상담', '설정', '예전 설치판'];
    return { 무엇: '[' + kind + '] ' + text, 화면: areas.includes(values.area) ? values.area : '고르지 않음',
      버전: '웹', 뜬말: '' };
  }
  async function sendFeedback(values, fetchImpl = root.fetch.bind(root)) {
    const response = await fetchImpl(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(feedbackPayload(values)), signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error('HTTP 실패');
    const result = await response.json();
    if (result?.ok !== true) throw new Error('접수 거부');
    return true;
  }
  if (typeof module === 'object' && module.exports) module.exports = { feedbackPayload, sendFeedback };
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
      if (form.elements.text.value === values.text && form.elements.kind.value === values.kind && form.elements.area.value === values.area) form.reset();
      say('접수됐습니다. 보내 주신 내용을 확인하겠습니다.', 'success');
    } catch (_) { say('접수를 확인하지 못했습니다. 작성 내용은 그대로 남아 있습니다. 잠시 후 다시 확인해 주세요.', 'error'); }
    finally { sending = false; button.disabled = false; }
  });
})(typeof window !== 'undefined' ? window : globalThis);
