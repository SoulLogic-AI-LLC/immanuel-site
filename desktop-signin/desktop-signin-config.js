// Page-scoped public runtime configuration for /desktop-signin/ only.
// Leaves root ../site-config.js untouched.
// Targets tagged Cloud Run candidate b64-b96-cand-r6 during approved small production split;
// pair with VITE_GATEWAY_ORIGIN=https://b64-b96-cand-r6---immanuel-gateway-oyoqychgra-uc.a.run.app in internal Windows builds.
window.siteConfig = Object.freeze({
  apiBase: "https://b64-b96-cand-r6---immanuel-gateway-oyoqychgra-uc.a.run.app",
  firebaseWebConfig: Object.freeze({
    apiKey: "AIzaSyB-a-xnSe4PLPzMsHHP34IE6_YKDyznuSQ", // gitleaks:allow
    authDomain: "immanuel-ecbb9.firebaseapp.com",
    projectId: "immanuel-ecbb9",
    storageBucket: "immanuel-ecbb9.firebasestorage.app",
    messagingSenderId: "270840671386",
    appId: "1:270840671386:web:a1418f21917f49d15a0323"
  }),
  recaptchaEnterpriseSiteKey: "6LejjkEuAAAAAFXhpH2uFi7t-ejpN92nJeIHQ6Bt" // gitleaks:allow
});
