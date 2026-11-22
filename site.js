(() => {
  const select = document.querySelector('#language');
  const messages = {
    en: { soon: 'Sign in required / coming soon', buy: 'Continue to checkout', error: 'Unable to start checkout. Please try again later.', auth: 'Please sign in again before purchasing.', rate: 'Too many requests. Please try again later.', conflict: 'This purchase is not available for your current subscription.', skip: 'Skip to content', privacy: 'Privacy Policy', terms: 'Terms of Service', language: 'Language', nav: 'Site' },
    'zh-Hans': { soon: '需登录后开放 / 即将开放', buy: '前往结账', error: '无法开始结账，请稍后重试。', auth: '请重新登录后购买。', rate: '请求过于频繁，请稍后重试。', conflict: '当前订阅暂不支持此购买。', skip: '跳至正文', privacy: '隐私政策', terms: '服务条款', language: '语言', nav: '网站导航' },
    es: { soon: 'Requiere inicio de sesión / próximamente', buy: 'Continuar al pago', error: 'No se pudo iniciar el pago. Inténtelo más tarde.', auth: 'Vuelva a iniciar sesión antes de comprar.', rate: 'Demasiadas solicitudes. Inténtelo más tarde.', conflict: 'Esta compra no está disponible para su suscripción actual.', skip: 'Ir al contenido', privacy: 'Política de privacidad', terms: 'Términos de servicio', language: 'Idioma', nav: 'Navegación del sitio' }
  };
  const billing = {
    en: { unavailable: 'Available when sign-in opens.', confirm: 'Cancel at the end of the current period? Access will not end immediately.', scheduled: 'Cancellation scheduled for the end of the current period.', already: 'Cancellation is already scheduled for the end of the current period.', error: 'Unable to complete this request. Please try again later.' },
    'zh-Hans': { unavailable: '登录开放后可用。', confirm: '确认于当期末取消订阅？权益不会立即终止。', scheduled: '已安排于当期末取消订阅。', already: '已安排于当期末取消订阅。', error: '无法完成此请求，请稍后重试。' },
    es: { unavailable: 'Disponible cuando se habilite el inicio de sesión.', confirm: '¿Cancelar al final del período actual? El acceso no terminará de inmediato.', scheduled: 'Cancelación programada para el final del período actual.', already: 'La cancelación ya está programada para el final del período actual.', error: 'No se pudo completar la solicitud. Inténtelo más tarde.' }
  };
  const initial = navigator.language.toLowerCase();
  let stored;
  try { stored = localStorage.getItem('immanuel-language'); } catch (_) { /* storage may be unavailable */ }
  select.value = Object.hasOwn(messages, stored) ? stored : initial.startsWith('zh') ? 'zh-Hans' : initial.startsWith('es') ? 'es' : 'en';
  let ready = false;
  let busy = false;
  function render() {
    const lang = select.value;
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-language]').forEach(el => { el.hidden = el.lang !== lang; });
    document.querySelectorAll('[data-ui]').forEach(el => { el.textContent = messages[lang][el.dataset.ui]; });
    document.querySelector('[data-nav]').setAttribute('aria-label', messages[lang].nav);
    document.querySelectorAll('[data-soon]').forEach(el => { el.textContent = ready ? messages[lang].buy : messages[lang].soon; });
    document.querySelectorAll('[data-catalog], [data-billing]').forEach(el => { el.setAttribute('aria-disabled', String(!ready || busy)); });
    document.querySelectorAll('[data-billing-unavailable]').forEach(el => { el.textContent = ready ? '' : billing[lang].unavailable; });
  }
  select.addEventListener('change', () => {
    try { localStorage.setItem('immanuel-language', select.value); } catch (_) { /* storage may be unavailable */ }
    render();
  });
  render();
  async function token() {
    if (!window.siteConfig?.apiBase || !window.siteConfig.firebaseWebConfig
        || typeof window.authAdapter?.getIdToken !== 'function') return null;
    try { return await window.authAdapter.getIdToken(); } catch (_) { return null; }
  }
  token().then(value => { ready = Boolean(value); render(); });
  document.querySelectorAll('[data-catalog]').forEach(button => button.addEventListener('click', async () => {
    if (!ready || busy) return;
    busy = true;
    render();
    const status = button.closest('article').querySelector('[data-status]');
    try {
      const idToken = await token();
      if (!idToken) { ready = false; return; }
      const response = await fetch(window.siteConfig.apiBase.replace(/\/$/, '') + '/v1/commercial/checkout', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + idToken },
        body: JSON.stringify({ catalogId: button.dataset.catalog })
      });
      if (!response.ok) {
        const key = ({ 401: 'auth', 429: 'rate', 409: 'conflict' })[response.status] || 'error';
        status.textContent = messages[select.value][key];
        return;
      }
      const data = await response.json();
      if (data.status !== 'checkout_open') throw new Error('checkout unavailable');
      const url = new URL(data.url ?? data.checkoutUrl);
      if (url.protocol !== 'https:') throw new Error('checkout unavailable');
      window.location.assign(url.href);
    } catch (_) { status.textContent = messages[select.value].error; }
    finally { busy = false; render(); }
  }));
  document.querySelectorAll('[data-billing]').forEach(button => button.addEventListener('click', async () => {
    if (!ready || busy) return;
    const action = button.dataset.billing;
    if (action === 'cancel' && !window.confirm(billing[select.value].confirm)) return;
    busy = true;
    render();
    const status = button.closest('article').querySelector('[data-status]');
    try {
      const idToken = await token();
      if (!idToken) { ready = false; return; }
      const response = await fetch(window.siteConfig.apiBase.replace(/\/$/, '') + '/v1/commercial/' + action, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + idToken }, body: '{}'
      });
      if (!response.ok) { status.textContent = billing[select.value].error; return; }
      const data = await response.json();
      if (action === 'cancel') {
        if (data.status !== 'cancel_scheduled') throw new Error('unavailable');
        status.textContent = billing[select.value][data.alreadyScheduled ? 'already' : 'scheduled'];
      } else {
        if (data.status !== 'portal_open') throw new Error('unavailable');
        const url = new URL(data.url);
        if (url.protocol !== 'https:') throw new Error('unavailable');
        window.location.assign(url.href);
      }
    } catch (_) { status.textContent = billing[select.value].error; }
    finally { busy = false; render(); }
  }));
})();

(() => {
  if (!document.body.classList.contains('home')) return;

  const returnURL = new URL(window.location.href);
  const checkoutValues = returnURL.searchParams.getAll('checkout');
  if (checkoutValues.length !== 1) return;
  const [checkout] = checkoutValues;
  if (checkout !== 'success' && checkout !== 'cancel') return;

  // The return marker is navigation context. Membership is verified in the app.
  const text = {
    en: {
      success: 'Returned from checkout.',
      cancel: 'Exited checkout.',
      instruction: 'Check your membership status in the Immanuel app.'
    },
    'zh-Hans': {
      success: '已从结账页面返回。',
      cancel: '已离开结账页面。',
      instruction: '请在以马内利 App 中查看会员状态。'
    },
    es: {
      success: 'Volviste de la página de pago.',
      cancel: 'Saliste de la página de pago.',
      instruction: 'Consulta el estado de tu suscripción en la app de Immanuel.'
    }
  };
  for (const article of document.querySelectorAll('article[data-language]')) {
    const copy = text[article.lang];
    const notice = document.createElement('p');
    notice.className = 'notice';
    notice.setAttribute('role', 'status');
    notice.textContent = `${copy[checkout]} ${copy.instruction}`;
    article.querySelector('.section-nav').after(notice);
  }

  // Keep the stable return address, without any extra parameters supplied by a caller.
  const markerOnly = `?checkout=${checkout}`;
  if (returnURL.search !== markerOnly) {
    returnURL.search = markerOnly;
    window.history.replaceState(window.history.state, '', returnURL.href);
  }
})();
