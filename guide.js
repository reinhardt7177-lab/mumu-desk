(function () {
  'use strict';
  const tabs = [...document.querySelectorAll('[data-guide]')];
  function selectTab(tab, moveFocus = false) {
    tabs.forEach(button => {
      const selected = button === tab;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
      const panel = document.getElementById(button.dataset.guide);
      panel.hidden = !selected;
      panel.setAttribute('role', 'tabpanel');
      panel.tabIndex = 0;
    });
    if (moveFocus) tab.focus();
  }
  if (tabs.length) {
    document.querySelector('.guide-tabs').hidden = false;
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => selectTab(tab));
      tab.addEventListener('keydown', event => {
        const positions = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 };
        if (!(event.key in positions)) return;
        event.preventDefault(); selectTab(tabs[positions[event.key]], true);
      });
    });
    function followHash() {
      const tab = tabs.find(t => '#' + t.dataset.guide === location.hash);
      if (tab) selectTab(tab);
    }
    selectTab(tabs[0]); followHash();
    window.addEventListener('hashchange', followHash);
  }
  // Plain image links remain usable when dialog support or JavaScript is absent.
  if (typeof HTMLDialogElement === 'undefined') return;
  const dialog = document.createElement('dialog');
  dialog.className = 'screen-dialog';
  dialog.setAttribute('aria-labelledby', 'screen-title');
  dialog.setAttribute('aria-describedby', 'screen-note');
  dialog.innerHTML = '<div class="screen-dialog-head"><h2 id="screen-title"></h2><div class="screen-dialog-actions"><button type="button" data-zoom aria-pressed="false">원본 크기</button><button type="button" data-close autofocus>닫기 ✕</button></div></div><div class="screen-scroll"><img alt=""></div><p class="screen-load-error" hidden>이미지를 불러오지 못했습니다. 닫고 다시 시도해 주세요.</p><p id="screen-note" class="screen-dialog-note">예시 데이터로 촬영한 화면입니다. 원본 크기에서는 가로·세로로 스크롤해 자세히 볼 수 있습니다. Esc로 닫기.</p>';
  document.body.append(dialog);
  const title = dialog.querySelector('h2'), img = dialog.querySelector('img'), scroll = dialog.querySelector('.screen-scroll');
  const zoom = dialog.querySelector('[data-zoom]'), error = dialog.querySelector('.screen-load-error');
  let opener;
  img.addEventListener('error', () => { error.hidden = false; });
  img.addEventListener('load', () => { error.hidden = true; });
  document.querySelectorAll('[data-screen]').forEach(link => link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault(); opener = link;
    title.textContent = link.dataset.screen;
    img.alt = link.querySelector('img').alt;
    img.src = link.href;
    error.hidden = true; scroll.dataset.original = 'false';
    zoom.setAttribute('aria-pressed', 'false'); zoom.textContent = '원본 크기';
    dialog.showModal(); scroll.scrollTop = 0; scroll.scrollLeft = 0;
  }));
  zoom.addEventListener('click', () => {
    const original = scroll.dataset.original !== 'true';
    scroll.dataset.original = String(original);
    zoom.setAttribute('aria-pressed', String(original));
    zoom.textContent = original ? '화면에 맞춤' : '원본 크기';
  });
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { if (opener?.isConnected) opener.focus(); });
})();
