(() => {
  // Google Cloud Console で発行した OAuth 2.0 クライアントIDを設定してください
  const GOOGLE_CLIENT_ID = window.GOOGLE_CLIENT_ID || '798457900857-h76rto7ghvbv462ejoljttbsh1moa1ek.apps.googleusercontent.com';
  const SESSION_KEY = 'memo_google_user_v1';

  const lockScreen = document.getElementById('lock-screen');
  const appContent = document.getElementById('app-content');
  const errorBox = document.getElementById('auth-error');
  const rememberCheckbox = document.getElementById('remember-me-checkbox');
  const badge = document.getElementById('google-user-badge');
  const avatar = document.getElementById('google-user-avatar');
  const userName = document.getElementById('google-user-name');

  let tokenClient = null;

  function decodeJwtPayload(token) {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  }

  function showAuthError(message) {
    if (!errorBox) return;
    errorBox.textContent = message;
    errorBox.style.display = 'block';
  }

  function clearAuthError() {
    if (!errorBox) return;
    errorBox.textContent = '';
    errorBox.style.display = 'none';
  }

  function applyAuthenticatedState(user) {
    if (!user) {
      if (lockScreen) lockScreen.style.display = 'flex';
      if (appContent) appContent.style.display = 'none';
      if (badge) badge.style.display = 'none';
      return;
    }
    if (lockScreen) lockScreen.style.display = 'none';
    if (appContent) appContent.style.display = 'flex';
    if (badge) badge.style.display = 'inline-flex';
    if (userName) userName.textContent = user.name || user.email || 'Google User';
    if (avatar) {
      if (user.picture) {
        avatar.src = user.picture;
        avatar.style.display = 'block';
      } else {
        avatar.style.display = 'none';
      }
    }
    window.dispatchEvent(new CustomEvent('google-auth-success', { detail: user }));
  }

  function saveUserSession(user) {
    const payload = JSON.stringify(user);
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    if (rememberCheckbox?.checked) {
      localStorage.setItem(SESSION_KEY, payload);
    } else {
      sessionStorage.setItem(SESSION_KEY, payload);
    }
  }

  function loadSavedSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function handleCredentialResponse(response) {
    try {
      clearAuthError();
      const payload = decodeJwtPayload(response.credential);
      const user = {
        sub: payload.sub,
        name: payload.name,
        email: payload.email,
        picture: payload.picture,
        credential: response.credential,
        loggedInAt: Date.now()
      };
      saveUserSession(user);
      applyAuthenticatedState(user);
    } catch (err) {
      console.error('Google credential decode failed:', err);
      showAuthError('Google認証情報の処理に失敗しました。');
    }
  }

  async function fetchUserInfoWithAccessToken(accessToken) {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (!res.ok) throw new Error('Failed to fetch Google userinfo');
    const info = await res.json();
    const user = {
      sub: info.sub,
      name: info.name,
      email: info.email,
      picture: info.picture,
      accessToken,
      loggedInAt: Date.now()
    };
    saveUserSession(user);
    applyAuthenticatedState(user);
  }

  function initGoogleAuth() {
    if (!GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID.startsWith('798457900857-h76rto7ghvbv462ejoljttbsh1moa1ek.apps.googleusercontent.com')) {
      showAuthError('GOOGLE_CLIENT_ID が未設定です。本番利用前にクライアントIDを設定してください。');
    }

    if (window.google?.accounts?.id) {
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleCredentialResponse,
        auto_select: false
      });
      const btnContainer = document.getElementById('google-signin-button');
      if (btnContainer) {
        window.google.accounts.id.renderButton(btnContainer, {
          theme: 'filled_black',
          size: 'large',
          shape: 'pill',
          text: 'signin_with',
          width: 340
        });
      }
    }

    if (window.google?.accounts?.oauth2) {
      tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: 'openid profile email',
        callback: async (tokenResponse) => {
          if (tokenResponse.error) {
            showAuthError('Googleログインがキャンセルまたは失敗しました。');
            return;
          }
          try {
            clearAuthError();
            await fetchUserInfoWithAccessToken(tokenResponse.access_token);
          } catch (err) {
            console.error(err);
            showAuthError('Googleアカウント情報の取得に失敗しました。');
          }
        }
      });
    }
  }

  document.getElementById('google-fallback-btn')?.addEventListener('click', () => {
    if (tokenClient) {
      tokenClient.requestAccessToken({ prompt: 'select_account' });
    } else {
      initGoogleAuth();
      if (tokenClient) {
        tokenClient.requestAccessToken({ prompt: 'select_account' });
      } else {
        showAuthError('Google認証SDKの読み込みが完了していません。時間をおいて再試行してください。');
      }
    }
  });

  document.getElementById('changeUserBtn')?.addEventListener('click', () => {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    if (window.google?.accounts?.id) {
      window.google.accounts.id.disableAutoSelect();
    }
    applyAuthenticatedState(null);
    window.dispatchEvent(new CustomEvent('google-auth-logout'));
  });

  window.GoogleAuthHelper = {
    getUser: loadSavedSession,
    logout: () => document.getElementById('changeUserBtn')?.click()
  };

  window.addEventListener('DOMContentLoaded', () => {
    const saved = loadSavedSession();
    applyAuthenticatedState(saved || null);
    initGoogleAuth();
    setTimeout(initGoogleAuth, 800);
  });
})();
