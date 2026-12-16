// 只在发布副本中加载，沿用课件自身的翻页逻辑。
(() => {
  const home = document.createElement('a');
  home.href = '../../index.html?book=' + location.pathname.split('/').at(-2);
  home.setAttribute('aria-label', '返回课件库');
  home.title = '返回课件库';
  home.innerHTML = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg>';
  home.style.cssText = 'display:grid;place-items:center;width:30px;height:34px;flex:none;color:var(--green)';
  document.querySelector('.top .brand').prepend(home);

  function followLink() {
    const target = location.hash.slice(1);
    const selected = document.getElementById(target);
    if (selected?.matches('#stage .slide')) openSlide(target, false);
  }
  followLink();
  window.addEventListener('hashchange', followLink);
  new MutationObserver(() => {
    const page = document.querySelector('#stage .slide:not([hidden])');
    if (page && location.hash !== '#' + page.id) history.replaceState(null, '', '#' + page.id);
  }).observe(document.getElementById('stage'), { subtree: true, attributes: true, attributeFilter: ['hidden'] });
})();
