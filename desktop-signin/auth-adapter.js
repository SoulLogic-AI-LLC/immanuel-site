(() => {
  const sdk = 'https://www.gstatic.com/firebasejs/11.10.0/';
  let connection;

  function connect() {
    if (!connection) connection = open();
    return connection;
  }

  async function open() {
    const { firebaseWebConfig, recaptchaEnterpriseSiteKey } = window.siteConfig ?? {};
    const required = ['apiKey', 'authDomain', 'projectId', 'appId'];
    if (!required.every(key => typeof firebaseWebConfig?.[key] === 'string' && firebaseWebConfig[key].trim()) ||
        typeof recaptchaEnterpriseSiteKey !== 'string' || !recaptchaEnterpriseSiteKey.trim()) return null;

    const [appSDK, authSDK, appCheckSDK] = await Promise.all([
      import(`${sdk}firebase-app.js`),
      import(`${sdk}firebase-auth.js`),
      import(`${sdk}firebase-app-check.js`)
    ]);
    const app = appSDK.initializeApp(firebaseWebConfig, 'immanuel-web');
    const auth = authSDK.initializeAuth(app, {
      persistence: authSDK.browserSessionPersistence,
      popupRedirectResolver: authSDK.browserPopupRedirectResolver
    });
    const appCheck = appCheckSDK.initializeAppCheck(app, {
      provider: new appCheckSDK.ReCaptchaEnterpriseProvider(recaptchaEnterpriseSiteKey)
    });

    return {
      currentUser: () => auth.currentUser?.isAnonymous ? null : auth.currentUser,
      observe: callback => authSDK.onAuthStateChanged(auth, user => callback(user?.isAnonymous ? null : user)),
      signIn(provider, locale) {
        const providers = { apple: () => new authSDK.OAuthProvider('apple.com'), google: () => new authSDK.GoogleAuthProvider() };
        if (!Object.hasOwn(providers, provider)) throw new Error('Unsupported sign-in provider');
        auth.languageCode = locale;
        return authSDK.signInWithPopup(auth, providers[provider]());
      },
      signOut: () => authSDK.signOut(auth),
      async headersFor(user) {
        if (!user || user.isAnonymous || auth.currentUser !== user) return null;
        const [idToken, appCheckToken] = await Promise.all([user.getIdToken(), appCheckSDK.getToken(appCheck)]);
        if (auth.currentUser !== user || !idToken || !appCheckToken.token) return null;
        return { Authorization: `Bearer ${idToken}`, 'X-Firebase-AppCheck': appCheckToken.token };
      }
    };
  }

  window.authAdapter = {
    connect,
    async getIdToken() {
      const auth = await connect();
      return auth?.currentUser()?.getIdToken() ?? null;
    }
  };
})();
