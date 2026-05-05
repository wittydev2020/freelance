// ─── auth.js ─── Supabase Authentication ─────────────────────────────────────

const Auth = (() => {

  let currentUser = null;
  let listeners = [];

  // ── HELPERS ───────────────────────────────────────────────────────────────
  function authHeaders() {
    const token = currentUser?.access_token;
    return {
      'Content-Type': 'application/json',
      'apikey': API.config.SUPABASE_ANON_KEY,
      'Authorization': `Bearer ${token || API.config.SUPABASE_ANON_KEY}`,
    };
  }

  function authBase() {
    return `${API.config.SUPABASE_URL}/auth/v1`;
  }

  // ── SESSION PERSISTENCE ───────────────────────────────────────────────────
  function saveSession(session) {
    if (session) {
      localStorage.setItem('crm_session', JSON.stringify(session));
    } else {
      localStorage.removeItem('crm_session');
    }
  }

  function loadSession() {
    try {
      return JSON.parse(localStorage.getItem('crm_session') || 'null');
    } catch { return null; }
  }

  // ── INIT — check existing session ─────────────────────────────────────────
  async function init() {
    if (!API.config.USE_SUPABASE) return null;

    const saved = loadSession();
    if (!saved?.access_token) return null;

    // Verify token still valid
    try {
      const res = await fetch(`${authBase()}/user`, {
        headers: {
          'apikey': API.config.SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${saved.access_token}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        currentUser = { ...saved, ...data };
        notify('signed_in', currentUser);
        return currentUser;
      }
      // Token expired — try refresh
      if (saved.refresh_token) {
        return await refreshToken(saved.refresh_token);
      }
    } catch (err) {
      console.error('[Auth] init error:', err);
    }

    saveSession(null);
    return null;
  }

  // ── REFRESH TOKEN ──────────────────────────────────────────────────────────
  async function refreshToken(refreshToken) {
    try {
      const res = await fetch(`${authBase()}/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': API.config.SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!res.ok) throw new Error('refresh failed');
      const session = await res.json();
      currentUser = session;
      saveSession(session);
      notify('signed_in', session);
      return session;
    } catch {
      saveSession(null);
      currentUser = null;
      return null;
    }
  }

  // ── SIGN IN ────────────────────────────────────────────────────────────────
  async function signIn(email, password) {
    try {
      const res = await fetch(`${authBase()}/token?grant_type=password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': API.config.SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        const msg = data.error_description || data.msg || 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
        return { error: msg };
      }

      currentUser = data;
      saveSession(data);
      notify('signed_in', data);
      return { user: data };

    } catch (err) {
      return { error: 'ไม่สามารถเชื่อมต่อได้ กรุณาลองใหม่' };
    }
  }

  // ── SIGN UP ────────────────────────────────────────────────────────────────
  async function signUp(email, password) {
    try {
      const res = await fetch(`${authBase()}/signup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': API.config.SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        return { error: data.msg || 'ไม่สามารถสร้างบัญชีได้' };
      }
      return { ok: true, message: 'ส่ง confirmation email แล้ว กรุณาตรวจสอบอีเมล' };
    } catch {
      return { error: 'ไม่สามารถเชื่อมต่อได้' };
    }
  }

  // ── SIGN OUT ───────────────────────────────────────────────────────────────
  async function signOut() {
    try {
      await fetch(`${authBase()}/logout`, {
        method: 'POST',
        headers: authHeaders(),
      });
    } catch { /* ignore */ }
    currentUser = null;
    saveSession(null);
    notify('signed_out', null);
  }

  // ── SUBSCRIBE ──────────────────────────────────────────────────────────────
  function subscribe(fn) { listeners.push(fn); }
  function notify(event, payload) { listeners.forEach(fn => fn(event, payload)); }

  // ── GETTERS ────────────────────────────────────────────────────────────────
  function getUser()  { return currentUser; }
  function getToken() { return currentUser?.access_token || null; }
  function isAuthenticated() { return !!currentUser?.access_token; }

  return {
    init, signIn, signUp, signOut,
    subscribe, getUser, getToken, isAuthenticated,
    get authHeaders() { return authHeaders(); },
  };
})();
