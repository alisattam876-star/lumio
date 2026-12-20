// ============================================================
// Lumio — app.js  (Vercel فقط)
// ============================================================

const CFG = window.LUMIO_CONFIG || {};
const DEFAULT_THEME = CFG.DEFAULT_THEME || 'dark';
const DEFAULT_TOOL = CFG.DEFAULT_TOOL || 'assistant';
const TOKEN_KEY = CFG.STORAGE_KEYS?.TOKEN || 'lumio_token';
const CHAT_KEY = CFG.STORAGE_KEYS?.CHAT || 'lumio_chat';

const $ = (id) => document.getElementById(id);

const authScreen = $('authScreen');
const appScreen = $('appScreen');
const authForm = $('authForm');
const emailInput = $('email');
const passwordInput = $('password');
const authError = $('authError');
const authSubmit = $('authSubmit');
const pwToggle = $('pwToggle');
const chat = $('chat');
const form = $('inputForm');
const promptInput = $('prompt');
const sendBtn = $('sendBtn');
const welcome = $('welcome');
const toolTitle = $('toolTitle');
const statusEl = $('status');
const themeToggle = $('themeToggle');
const clearBtn = $('clearBtn');
const logoutBtn = $('logoutBtn');
const bannerEl = $('banner');

let currentTool = DEFAULT_TOOL;
let isLoading = false;
let authMode = 'login';

const TOOL_NAMES = {
  assistant: 'المساعد الذكي',
  write: 'الكتابة والمحتوى',
  research: 'البحث والتحليل',
  image: 'الصور والتصميم',
  pdf: 'الملفات و PDF',
  code: 'البرمجة',
};

function showBanner(html) {
  if (!bannerEl) return;
  bannerEl.className = 'banner banner-error';
  bannerEl.innerHTML = html;
  bannerEl.hidden = false;
}

function hideBanner() {
  if (bannerEl) bannerEl.hidden = true;
}

// ===== المؤشر المخصص =====
(function initCursor() {
  const dot = $('cursorDot');
  const ring = $('cursorRing');
  if (!dot || !ring) return;
  if (!matchMedia('(hover:hover) and (pointer:fine)').matches) return;

  let rx = 0, ry = 0, tx = 0, ty = 0;

  addEventListener('mousemove', (e) => {
    tx = e.clientX;
    ty = e.clientY;
    dot.style.opacity = '1';
    ring.style.opacity = '1';
    dot.style.transform = `translate(${tx}px, ${ty}px) translate(-50%, -50%)`;
  });

  addEventListener('mousedown', () => ring.classList.add('is-down'));
  addEventListener('mouseup', () => ring.classList.remove('is-down'));

  document.addEventListener('mouseover', (e) => {
    if (e.target.closest('button, a, input, textarea')) ring.classList.add('is-hover');
  });
  document.addEventListener('mouseout', (e) => {
    if (e.target.closest('button, a, input, textarea')) ring.classList.remove('is-hover');
  });

  (function raf() {
    rx += (tx - rx) * 0.18;
    ry += (ty - ry) * 0.18;
    ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
    requestAnimationFrame(raf);
  })();
})();

// ===== فحص الاتصال =====
async function checkConnection() {
  try {
    const res = await fetch('/api/health', { method: 'GET' });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const issues = (data.issues || []).join(', ') || `HTTP ${res.status}`;
      showBanner(`⚠️ <strong>إعدادات ناقصة:</strong> ${issues}`);
      return false;
    }

    hideBanner();
    return true;
  } catch (err) {
    showBanner(
      `⚠️ <strong>تعذر الاتصال بالخادم</strong> — أعد النشر وتحقق من Vercel Logs` +
      `<small>(${err.message})</small>`
    );
    return false;
  }
}

// ===== المصادقة =====
function setAuthMode(mode) {
  authMode = mode;
  document.querySelectorAll('.auth-tab').forEach(t =>
    t.classList.toggle('active', t.dataset.mode === mode)
  );
  authSubmit.querySelector('span').textContent = mode === 'login' ? 'دخول' : 'إنشاء حساب';
  passwordInput.autocomplete = mode === 'login' ? 'current-password' : 'new-password';
  authError.textContent = '';
}

document.querySelectorAll('.auth-tab').forEach(t =>
  t.addEventListener('click', () => setAuthMode(t.dataset.mode))
);

pwToggle.addEventListener('click', () => {
  const isPw = passwordInput.type === 'password';
  passwordInput.type = isPw ? 'text' : 'password';
  pwToggle.textContent = isPw ? '◌' : '◉';
});

authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  authError.textContent = '';

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    authError.textContent = 'املأ جميع الحقول.';
    return;
  }

  authSubmit.disabled = true;
  authSubmit.querySelector('span').textContent = '...';

  try {
    const res = await fetch(`/api/auth/${authMode}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    let data = {};
    try { data = await res.json(); } catch {}

    if (!res.ok) throw new Error(data.error || `http_${res.status}`);

    sessionStorage.setItem(TOKEN_KEY, data.token);
    enterApp();
  } catch (err) {
    const map = {
      invalid_credentials: 'بيانات غير صحيحة.',
      email_exists: 'البريد مسجّل مسبقاً.',
      weak_password: 'كلمة المرور قصيرة (8 أحرف على الأقل).',
      invalid_email: 'بريد غير صالح.',
      too_many_requests: 'محاولات كثيرة. انتظر دقيقة.',
      server_error: 'خطأ في الخادم. حاول لاحقاً.',
    };

    if (err.message === 'Failed to fetch' || err.name === 'TypeError') {
      authError.textContent = 'تعذر الاتصال بالخادم. تحقق من النشر.';
      checkConnection();
    } else {
      authError.textContent = map[err.message] || `خطأ: ${err.message}`;
    }
  } finally {
    authSubmit.disabled = false;
    authSubmit.querySelector('span').textContent = authMode === 'login' ? 'دخول' : 'إنشاء حساب';
  }
});

function enterApp() {
  authScreen.hidden = true;
  appScreen.hidden = false;
  restoreChat();
  promptInput.focus();
}

function restoreChat() {
  const saved = sessionStorage.getItem(CHAT_KEY);
  if (!saved) return;
  try {
    const msgs = JSON.parse(saved);
    if (Array.isArray(msgs) && msgs.length) {
      welcome.style.display = 'none';
      msgs.forEach(m => renderMessage(m.text, m.type));
    }
  } catch {}
}

function saveChat() {
  const msgs = [...chat.querySelectorAll('.message')].map(el => ({
    text: el.textContent,
    type: el.classList.contains('user') ? 'user' : 'ai',
  }));
  sessionStorage.setItem(CHAT_KEY, JSON.stringify(msgs));
}

document.querySelectorAll('.tool').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tool').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentTool = btn.dataset.tool;
    toolTitle.textContent = TOOL_NAMES[currentTool] || currentTool;
  });
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (isLoading) return;

  const text = promptInput.value.trim();
  if (!text) return;

  if (welcome && welcome.style.display !== 'none') welcome.style.display = 'none';

  renderMessage(text, 'user');
  promptInput.value = '';
  promptInput.style.height = 'auto';

  const aiMsg = renderMessage('...', 'ai');
  aiMsg.classList.add('loading');
  setLoading(true);

  try {
    const token = sessionStorage.getItem(TOKEN_KEY);
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({ prompt: text, tool: currentTool }),
    });

    if (res.status === 401) {
      logout();
      throw new Error('expired');
    }

    let data = {};
    try { data = await res.json(); } catch {}

    if (!res.ok) throw new Error(data.error || `http_${res.status}`);

    aiMsg.textContent = data.text;
    aiMsg.classList.remove('loading');
    setStatus('جاهز');
  } catch (err) {
    aiMsg.classList.remove('loading');
    const map = {
      expired: 'انتهت جلستك. أعد تسجيل الدخول.',
      too_many_requests: 'محاولات كثيرة. انتظر دقيقة.',
      invalid_prompt: 'الطلب طويل جداً أو فارغ.',
    };
    aiMsg.textContent = map[err.message] || 'عذراً، حدث خطأ. حاول مرة أخرى.';
    setStatus('خطأ', 'error');
  } finally {
    setLoading(false);
    saveChat();
  }
});

function renderMessage(text, type) {
  const div = document.createElement('div');
  div.className = `message ${type}`;
  div.textContent = text;
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
  return div;
}

function setLoading(on) {
  isLoading = on;
  sendBtn.disabled = on;
  if (on) setStatus('يفكر...', 'loading');
}

function setStatus(t, type) {
  statusEl.textContent = t;
  statusEl.className = 'status' + (type ? ' ' + type : '');
}

promptInput.addEventListener('input', () => {
  promptInput.style.height = 'auto';
  promptInput.style.height = Math.min(promptInput.scrollHeight, 150) + 'px';
});

promptInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    form.requestSubmit();
  }
});

document.querySelectorAll('.suggestion').forEach(b => {
  b.addEventListener('click', () => {
    promptInput.value = b.dataset.prompt;
    promptInput.focus();
    promptInput.dispatchEvent(new Event('input'));
  });
});

async function logout() {
  const token = sessionStorage.getItem(TOKEN_KEY);
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` },
    });
  } catch {}

  sessionStorage.clear();
  chat.querySelectorAll('.message').forEach(m => m.remove());
  if (welcome) welcome.style.display = '';
  appScreen.hidden = true;
  authScreen.hidden = false;
  emailInput.value = '';
  passwordInput.value = '';
  authError.textContent = '';
}

logoutBtn.addEventListener('click', logout);

clearBtn.addEventListener('click', () => {
  chat.querySelectorAll('.message').forEach(m => m.remove());
  if (welcome) welcome.style.display = '';
  sessionStorage.removeItem(CHAT_KEY);
});

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeToggle.textContent = theme === 'dark' ? '☀' : '☾';
}

themeToggle.addEventListener('click', () => {
  const isLight = document.documentElement.dataset.theme === 'light';
  applyTheme(isLight ? 'dark' : 'light');
});

(async function boot() {
  applyTheme(DEFAULT_THEME);

  const defaultToolBtn = document.querySelector(`.tool[data-tool="${DEFAULT_TOOL}"]`);
  if (defaultToolBtn) {
    document.querySelectorAll('.tool').forEach(b => b.classList.remove('active'));
    defaultToolBtn.classList.add('active');
    currentTool = DEFAULT_TOOL;
    toolTitle.textContent = TOOL_NAMES[DEFAULT_TOOL] || DEFAULT_TOOL;
  }

  const ok = await checkConnection();
  if (!ok) return;

  const token = sessionStorage.getItem(TOKEN_KEY);
  if (!token) return;

  try {
    const res = await fetch('/api/auth/verify', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` },
    });

    if (!res.ok) {
      sessionStorage.clear();
      return;
    }

    const data = await res.json().catch(() => ({}));
    if (data.email) emailInput.value = data.email;
    enterApp();
  } catch {}
})();