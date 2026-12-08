const copy = {
  en: {
    title: 'Sign in to Immanuel Desktop',
    intro: 'Choose the account you use with Immanuel.',
    apple: 'Continue with Apple',
    google: 'Continue with Google',
    invalid: 'For your security, this sign-in request was blocked. Start again from Immanuel Desktop.',
    unavailable: 'Desktop sign-in is temporarily unavailable. Try again from Immanuel Desktop.',
    busy: 'Completing sign-in…',
    failed: 'Sign-in could not be completed. Try again here or start a new sign-in from Immanuel Desktop.',
    returning: 'Returning to Immanuel Desktop…'
  },
  'zh-Hans': {
    title: '登录 Immanuel 桌面版',
    intro: '请选择你在 Immanuel 使用的账户。',
    apple: '使用 Apple 继续',
    google: '使用 Google 继续',
    invalid: '为保护你的账户，这次登录请求已被拦截。请回到 Immanuel 桌面版重新开始。',
    unavailable: '桌面版登录暂时不可用。请回到 Immanuel 桌面版重试。',
    busy: '正在完成登录…',
    failed: '未能完成登录。请在此重试，或回到 Immanuel 桌面版重新开始。',
    returning: '正在返回 Immanuel 桌面版…'
  },
  es: {
    title: 'Inicia sesión en Immanuel para escritorio',
    intro: 'Elige la cuenta que usas en Immanuel.',
    apple: 'Continuar con Apple',
    google: 'Continuar con Google',
    invalid: 'Por tu seguridad, se bloqueó esta solicitud de inicio de sesión. Vuelve a iniciarla desde Immanuel para escritorio.',
    unavailable: 'El inicio de sesión no está disponible por el momento. Vuelve a intentarlo desde Immanuel para escritorio.',
    busy: 'Completando el inicio de sesión…',
    failed: 'No se pudo iniciar sesión. Inténtalo aquí de nuevo o inicia otra solicitud desde Immanuel para escritorio.',
    returning: 'Volviendo a Immanuel para escritorio…'
  }
};

function displayLocale(uiLocales) {
  for (const tag of (uiLocales ?? '').toLowerCase().split(/\s+/)) {
    const language = tag.split('-')[0];
    if (language === 'zh') return 'zh-Hans';
    if (language === 'en' || language === 'es') return language;
  }
  return 'en';
}

function isCode(value) {
  return typeof value === 'string' && value.length === 43 && /^[A-Za-z0-9_-]{43}$/.test(value);
}

function readRequest(params) {
  const only = name => params.getAll(name).length === 1 ? params.get(name) : null;
  const clientId = only('client_id');
  const codeChallengeMethod = only('code_challenge_method');
  const state = only('state');
  const codeChallenge = only('code_challenge');
  const redirectUri = only('redirect_uri');
  const callback = /^http:\/\/127\.0\.0\.1:(\d{4,5})\/oauth\/callback$/.exec(redirectUri ?? '');
  if (clientId !== 'immanuel-desktop' || codeChallengeMethod !== 'S256' || !isCode(state) || !isCode(codeChallenge) ||
      !callback || callback[0] !== redirectUri || Number(callback[1]) < 1024 || Number(callback[1]) > 65535) return null;
  return { codeChallenge, codeChallengeMethod, state, redirectUri, clientId };
}

function authorizeEndpoint(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password && url.href === `${url.origin}/`) {
      return `${url.origin}/v1/auth/desktop/authorize`;
    }
  } catch { /* Runtime binding is absent or invalid. */ }
  return null;
}

async function start() {
  const url = new URL(window.location.href);
  const locale = displayLocale(url.searchParams.get('ui_locales'));
  const text = copy[locale];
  const request = readRequest(url.searchParams);
  const hint = url.searchParams.get('login_hint');
  const status = document.getElementById('signin-status');
  const buttons = [...document.querySelectorAll('[data-provider]')];
  document.documentElement.lang = locale;
  document.title = text.title;
  for (const element of document.querySelectorAll('[data-signin-copy]')) {
    element.textContent = text[element.dataset.signinCopy];
  }

  try {
    // Firebase includes the current page URL in its popup flow. Keep the desktop request in memory.
    if (url.search || url.hash) window.history.replaceState(null, '', url.pathname);
  } catch {
    status.textContent = text.invalid;
    return;
  }
  if (!request) {
    status.textContent = text.invalid;
    return;
  }

  const endpoint = authorizeEndpoint(window.siteConfig?.apiBase);
  let auth;
  let deviceId;
  try {
    if (endpoint) {
      deviceId = crypto.randomUUID();
      auth = await window.authAdapter.connect();
    }
  } catch { /* The runtime may be unavailable. */ }
  if (!auth) {
    status.textContent = text.unavailable;
    return;
  }

  let signing = false;
  const setSigning = value => {
    signing = value;
    for (const button of buttons) button.disabled = value;
  };
  for (const button of buttons) {
    const provider = button.dataset.provider;
    button.toggleAttribute('data-preferred', hint === provider);
    button.addEventListener('click', async () => {
      if (signing) return;
      setSigning(true);
      status.textContent = text.busy;
      try {
        const { user } = await auth.signIn(provider, locale);
        const headers = await auth.headersFor(user);
        if (!headers?.Authorization || !headers['X-Firebase-AppCheck']) throw new Error();
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { ...headers, 'X-Device-Id': deviceId, 'Content-Type': 'application/json' },
          body: JSON.stringify(request),
          cache: 'no-store',
          credentials: 'omit',
          redirect: 'error',
          referrerPolicy: 'no-referrer',
          signal: AbortSignal.timeout(15_000)
        });
        if (!response.ok) throw new Error();
        const { code } = await response.json();
        if (!isCode(code)) throw new Error();
        status.textContent = text.returning;
        window.location.replace(`${request.redirectUri}?code=${encodeURIComponent(code)}&state=${encodeURIComponent(request.state)}`);
      } catch {
        status.textContent = text.failed;
        setSigning(false);
      }
    });
  }
  status.textContent = '';
  setSigning(false);
  document.getElementById('providers').hidden = false;
}

await start();
