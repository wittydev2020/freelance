// ─── app.js ─── Main Controller ──────────────────────────────────────────────

const App = (() => {

  // ── INIT ──────────────────────────────────────────────────────────────────
  async function init() {
    // ถ้าใช้ Supabase ต้อง login ก่อน
    if (API.config?.USE_SUPABASE) {
      const user = await Auth.init();
      if (!user) {
        showAuthScreen();
        return; // หยุดรอ login
      }
      showAppScreen(user);
    }

    await bootApp();
  }

  // ── SHOW AUTH SCREEN ──────────────────────────────────────────────────────
  function showAuthScreen() {
    const screen = document.getElementById('auth-screen');
    if (screen) screen.style.display = 'flex';
    document.getElementById('app').style.visibility = 'hidden';

    let currentTab = 'signin';

    // ต้อง declare submitBtn ก่อนใช้ใน tab listeners
    const submitBtn = document.getElementById('auth-submit');

    // Tab switching
    screen.querySelectorAll('.auth-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        currentTab = tab.dataset.tab;
        screen.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        // Reset button ทุกครั้งที่สลับ tab
        submitBtn.disabled = false;
        submitBtn.textContent = currentTab === 'signin' ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก';
        clearAuthMessages();
      });
    });

    // Toggle password visibility
    document.getElementById('toggle-pw')?.addEventListener('click', () => {
      const pw = document.getElementById('auth-password');
      pw.type = pw.type === 'password' ? 'text' : 'password';
    });

    // Submit
    const doAuth = async () => {
      const email = document.getElementById('auth-email').value.trim();
      const password = document.getElementById('auth-password').value;
      clearAuthMessages();

      if (!email || !password) { showAuthError('กรุณากรอกอีเมลและรหัสผ่าน'); return; }
      if (password.length < 6) { showAuthError('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร'); return; }

      submitBtn.disabled = true;
      submitBtn.textContent = 'กำลังดำเนินการ...';

      try {
        if (currentTab === 'signin') {
          const result = await Auth.signIn(email, password);
          console.log('[Auth] signIn result:', result);
          if (result.error) {
            showAuthError(result.error);
          } else {
            showAppScreen(result.user);
            await bootApp();
            return;
          }
        } else {
          const result = await Auth.signUp(email, password);
          console.log('[Auth] signUp result:', result);
          if (result.error) {
            showAuthError(result.error);
          } else if (result.autoLogin) {
            // Email confirmation ปิด → login ได้เลย
            showAppScreen(result.user);
            await bootApp();
            return;
          } else {
            showAuthSuccess('สมัครสมาชิกสำเร็จ! กรุณาตรวจสอบ inbox แล้วเข้าสู่ระบบ');
            currentTab = 'signin';
            screen.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
            screen.querySelector('[data-tab="signin"]')?.classList.add('active');
          }
        }
      } catch (err) {
        showAuthError('เกิดข้อผิดพลาด: ' + (err.message || 'กรุณาลองใหม่'));
        console.error('[Auth] doAuth error:', err);
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = currentTab === 'signin' ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก';
      }
    };

    submitBtn.addEventListener('click', doAuth);
    document.getElementById('auth-password').addEventListener('keydown', e => {
      if (e.key === 'Enter') doAuth();
    });
    document.getElementById('auth-email').addEventListener('keydown', e => {
      if (e.key === 'Enter') document.getElementById('auth-password').focus();
    });
  }

  function showAuthError(msg) {
    const el = document.getElementById('auth-error');
    if (el) { el.textContent = msg; el.classList.add('visible'); }
  }

  function showAuthSuccess(msg) {
    const el = document.getElementById('auth-success');
    if (el) { el.textContent = msg; el.classList.add('visible'); }
  }

  function clearAuthMessages() {
    document.getElementById('auth-error')?.classList.remove('visible');
    document.getElementById('auth-success')?.classList.remove('visible');
  }

  // ── SHOW APP SCREEN ───────────────────────────────────────────────────────
  function showAppScreen(user) {
    document.getElementById('auth-screen').style.display = 'none';
    document.getElementById('app').style.visibility = 'visible';

    // แสดง user badge
    const badge = document.getElementById('user-badge');
    const avatar = document.getElementById('user-avatar');
    const emailShort = document.getElementById('user-email-short');
    if (badge) {
      const email = user?.user?.email || user?.email || '';
      const initial = email.charAt(0).toUpperCase() || '?';
      const shortEmail = email.length > 16 ? email.slice(0, 14) + '…' : email;
      if (avatar) avatar.textContent = initial;
      if (emailShort) emailShort.textContent = shortEmail;
      badge.style.display = 'flex';
    }
  }

  // ── BOOT APP (หลัง auth ผ่าน) ─────────────────────────────────────────────
  async function bootApp() {
    const remoteJobs = await API.init();
    if (remoteJobs && remoteJobs.length >= 0) {
      Store.loadRemoteJobs(remoteJobs);
      toast(`โหลด ${remoteJobs.length} งานจาก Supabase ☁`, 'success');
    }

    Router.init();
    UI.renderStats();

    Store.subscribe((event) => {
      const view = Router.getCurrentView();
      if (event === 'jobs_updated' || event === 'filter_changed' || event === 'job_updated') {
        if (view === 'kanban') UI.renderBoard();
        else if (view === 'dashboard') { const w = document.getElementById('board-wrap'); if (w) DashboardView.render(w); }
        else if (view === 'calendar')  { const w = document.getElementById('board-wrap'); if (w) CalendarView.render(w); }
        UI.renderStats();
        updateFilterSummary();
        updateNotifDot();
      }
      if (event === 'page_changed' && Router.getCurrentView() === 'kanban') UI.renderBoard();
    });

    Router.onNavigate((view) => {
      syncTopbarToView(view);
      UI.renderStats();
      updateFilterSummary();
    });

    bindEvents();
    updateFilterSummary();
    updateNotifDot();
    checkOverdueAlert();
  }

  // ── TOPBAR SYNC ────────────────────────────────────────────────────────────
  function syncTopbarToView(view) {
    const searchWrap     = document.getElementById('search-wrap');
    const subbar         = document.getElementById('subbar');
    const statusFilterNav = document.getElementById('status-filter-nav');
    const statusLabel    = document.getElementById('status-filter-label');
    const title          = document.querySelector('.topbar-title');
    const sub            = document.querySelector('.topbar-sub');
    const isKanban       = view === 'kanban';

    // search อยู่ใน topbar เสมอ แต่ซ่อนเมื่อไม่ใช่ kanban
    searchWrap.style.display = isKanban ? '' : 'none';

    // subbar (filter chips) ซ่อน/แสดงตาม view
    if (subbar) subbar.classList.toggle('hidden', !isKanban);

    // sidebar status filter
    statusFilterNav.style.display = isKanban ? '' : 'none';
    statusLabel.style.display     = isKanban ? '' : 'none';

    if (view === 'kanban')    { title.textContent = 'Kanban Board'; sub.textContent = 'FREELANCE WORKSPACE'; }
    if (view === 'dashboard') { title.textContent = 'Dashboard';    sub.textContent = 'ANALYTICS & OVERVIEW'; }
    if (view === 'calendar')  { title.textContent = 'Calendar';     sub.textContent = 'DEADLINE TRACKER'; }

    document.querySelectorAll('.nav-item[data-view]').forEach(el =>
      el.classList.toggle('active', el.dataset.view === view)
    );
    document.querySelectorAll('.view-btn[data-view]').forEach(el =>
      el.classList.toggle('active', el.dataset.view === view)
    );
  }

  // ── ACTIVE FILTER SUMMARY ─────────────────────────────────────────────────
  function updateFilterSummary() {
    const el = document.getElementById('active-filter-summary');
    if (!el) return;
    const { search, status, payment } = Store.filter;
    const parts = [];
    if (search)            parts.push(`"${search}"`);
    if (status !== 'all')  parts.push(status);
    if (payment !== 'all') {
      const map = { paid:'ชำระแล้ว', unpaid:'ค้างชำระ', overdue:'เกิน Deadline' };
      parts.push(map[payment] || payment);
    }
    const total = Store.getFilteredJobs().length;
    if (parts.length === 0) {
      el.innerHTML = `<span>${total} งาน</span>`;
    } else {
      el.innerHTML = `<span>กรอง: ${parts.join(' · ')} — ${total} งาน</span>`;
    }
  }

  // ── NOTIFICATION SYSTEM ───────────────────────────────────────────────────
  function buildNotifications() {
    const today = new Date(); today.setHours(0,0,0,0);
    // อ่าน jobs ทั้งหมดโดยไม่สนใจ filter ปัจจุบัน
    const rawJobs = JSON.parse(localStorage.getItem('crm_jobs') || '[]');
    const notifs = [];

    rawJobs.forEach(job => {
      if (!job.deadline || job.status === 'done') return;
      const dl = new Date(job.deadline); dl.setHours(0,0,0,0);
      const diff = Math.ceil((dl - today) / 86400000);
      const remaining = job.price - job.paid;

      // เกิน deadline
      if (diff < 0) {
        notifs.push({
          icon: '🚨', level: 'red', jobId: job.id,
          title: job.title,
          sub: `เกิน Deadline ${Math.abs(diff)} วัน · ${job.client}`,
        });
      // ใกล้ deadline ≤ 3 วัน
      } else if (diff <= 3) {
        notifs.push({
          icon: '⏰', level: 'amber', jobId: job.id,
          title: job.title,
          sub: `Deadline อีก ${diff === 0 ? 'วันนี้!' : diff + ' วัน'} · ${job.client}`,
        });
      }

      // ค้างชำระ + deadline ใน 7 วัน
      if (remaining > 0 && diff >= 0 && diff <= 7) {
        notifs.push({
          icon: '💰', level: 'amber', jobId: job.id,
          title: job.title,
          sub: `ค้างชำระ ฿${remaining.toLocaleString()} · ครบกำหนดใน ${diff}d`,
        });
      }
    });

    // เรียง overdue ก่อน
    return notifs.sort((a, b) => (a.level === 'red' ? -1 : 1));
  }

  function renderNotifPanel() {
    document.querySelector('.notif-panel')?.remove();
    const notifs = buildNotifications();

    const dot = document.getElementById('notif-dot');
    if (dot) dot.style.display = notifs.length > 0 ? 'block' : 'none';

    const panel = document.createElement('div');
    panel.className = 'notif-panel';
    panel.innerHTML = `
      <div class="notif-header">
        <div class="notif-title">🔔 การแจ้งเตือน ${notifs.length > 0 ? `<span style="background:var(--accent-red);color:#fff;font-size:9px;padding:1px 5px;border-radius:8px;margin-left:4px;">${notifs.length}</span>` : ''}</div>
        <button class="notif-clear" id="notif-close">✕ ปิด</button>
      </div>
      <div class="notif-list">
        ${notifs.length === 0
          ? '<div class="notif-empty">🎉 ไม่มีการแจ้งเตือน<br><span style="font-size:10px;">ทุกงานอยู่ในเกณฑ์ดี</span></div>'
          : notifs.map(n => `
            <div class="notif-item" data-open-job="${n.jobId}">
              <div class="notif-icon">${n.icon}</div>
              <div class="notif-body">
                <div class="notif-body-title">${n.title}</div>
                <div class="notif-body-sub ${n.level}">${n.sub}</div>
              </div>
            </div>
          `).join('')
        }
      </div>
    `;

    document.body.appendChild(panel);

    panel.querySelector('#notif-close').addEventListener('click', () => panel.remove());
    panel.querySelectorAll('[data-open-job]').forEach(el => {
      el.addEventListener('click', () => {
        panel.remove();
        UI.openJobDetail(el.dataset.openJob);
      });
    });
    setTimeout(() => document.addEventListener('click', (e) => {
      if (!panel.contains(e.target) && e.target.id !== 'notif-btn') panel.remove();
    }, { once: true }), 0);
  }

  function updateNotifDot() {
    const notifs = buildNotifications();
    const dot = document.getElementById('notif-dot');
    if (dot) dot.style.display = notifs.length > 0 ? 'block' : 'none';
  }

  // ── BIND EVENTS ───────────────────────────────────────────────────────────
  function bindEvents() {
    // ── View switcher (topbar tabs) ───────────────────────────────────────
    document.getElementById('view-switcher').addEventListener('click', (e) => {
      const btn = e.target.closest('.view-btn[data-view]');
      if (btn) Router.navigate(btn.dataset.view);
    });

    // ── View nav (sidebar) ────────────────────────────────────────────────
    document.querySelectorAll('.nav-item[data-view]').forEach(item => {
      item.addEventListener('click', () => {
        Router.navigate(item.dataset.view);
        closeMobileSidebar();
      });
    });

    // ── Status filter nav (sidebar, kanban only) ──────────────────────────
    document.querySelectorAll('#status-filter-nav .nav-item[data-status]').forEach(item => {
      item.addEventListener('click', () => {
        // Switch to kanban if not there
        if (Router.getCurrentView() !== 'kanban') Router.navigate('kanban');

        document.querySelectorAll('#status-filter-nav .nav-item').forEach(n => n.classList.remove('active'));
        item.classList.add('active');

        const val = item.dataset.status;
        Store.setFilter('status', val === 'all' ? 'all' : val);
        closeMobileSidebar();
      });
    });

    // ── Overdue nav item ──────────────────────────────────────────────────
    document.getElementById('nav-overdue-item').addEventListener('click', () => {
      if (Router.getCurrentView() !== 'kanban') Router.navigate('kanban');
      document.querySelectorAll('#status-filter-nav .nav-item').forEach(n => n.classList.remove('active'));
      // Filter to show only overdue (payment=overdue)
      document.querySelectorAll('.chip[data-filter="payment"]').forEach(c => c.classList.remove('active'));
      const chip = document.querySelector('.chip[data-filter="payment"][data-val="overdue"]');
      if (chip) chip.classList.add('active');
      Store.setFilter('payment', 'overdue');
      closeMobileSidebar();
    });

    // ── Logout (user badge) ────────────────────────────────────────────────
    document.getElementById('user-badge')?.addEventListener('click', async () => {
      if (confirm('ต้องการออกจากระบบ?')) {
        await Auth.signOut();
        localStorage.removeItem('crm_jobs');
        location.reload();
      }
    });

    // ── Search ─────────────────────────────────────────────────────────────
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
      let searchTimer;
      searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => Store.setFilter('search', e.target.value), 200);
      });
    }

    // ── Notification bell ──────────────────────────────────────────────────
    const notifBtn = document.getElementById('notif-btn');
    if (notifBtn) {
      notifBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (document.querySelector('.notif-panel')) {
          document.querySelector('.notif-panel').remove();
        } else {
          renderNotifPanel();
        }
      });
    }

    // ── Payment filter chips (subbar) ──────────────────────────────────────
    document.getElementById('filter-chips')?.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip[data-filter]');
      if (!chip) return;
      document.querySelectorAll(`.chip[data-filter="${chip.dataset.filter}"]`).forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      Store.setFilter(chip.dataset.filter, chip.dataset.val);
    });

    // ── New Job button ─────────────────────────────────────────────────────
    document.getElementById('btn-new-job')?.addEventListener('click', () => UI.openNewJobModal());

    // ── Board delegate (kanban clicks, pagination) ─────────────────────────
    document.getElementById('board-wrap')?.addEventListener('click', (e) => {
      const pageBtn = e.target.closest('.page-btn');
      if (pageBtn && !pageBtn.disabled) {
        const colId = pageBtn.dataset.col;
        const dir = Number(pageBtn.dataset.dir);
        const { page, totalPages } = Store.getPagedJobs(colId);
        Store.setPage(colId, Math.max(1, Math.min(totalPages, page + dir)));
        return;
      }
      const menuBtn = e.target.closest('button[data-action="menu"]');
      if (menuBtn) {
        e.stopPropagation();
        showCardMenu(menuBtn.dataset.jobId, menuBtn);
        return;
      }
      const card = e.target.closest('.job-card');
      if (card && !e.target.closest('button')) {
        UI.openJobDetail(card.dataset.jobId);
      }
    });

    // ── Job Type Manager ───────────────────────────────────────────────────
    document.getElementById('nav-job-types')?.addEventListener('click', () => {
      UI.openJobTypeManager();
      closeMobileSidebar();
    });

    // Update job type count badge
    function updateJtBadge() {
      const badge = document.getElementById('nav-jt-count');
      if (badge) badge.textContent = Object.keys(Store.jobTypes).length;
    }
    updateJtBadge();
    Store.subscribe((event) => {
      if (event === 'jobtypes_updated') updateJtBadge();
    });

    // ── Mobile sidebar ─────────────────────────────────────────────────────
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    document.getElementById('mobile-menu-btn')?.addEventListener('click', () => {
      sidebar?.classList.toggle('open');
      overlay?.classList.toggle('visible');
    });
    overlay?.addEventListener('click', closeMobileSidebar);

    // ── Keyboard shortcuts ─────────────────────────────────────────────────
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelector('.modal-overlay')?.remove();
        document.querySelector('.card-context-menu')?.remove();
        document.querySelector('.day-popup')?.remove();
        closeMobileSidebar();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        if (Router.getCurrentView() !== 'kanban') Router.navigate('kanban');
        const si = document.getElementById('search-input');
        si?.focus(); si?.select();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
        e.preventDefault();
        UI.openNewJobModal();
      }
      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
        if (e.key === '1') Router.navigate('kanban');
        if (e.key === '2') Router.navigate('dashboard');
        if (e.key === '3') Router.navigate('calendar');
      }
    });
  }

  function closeMobileSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-overlay').classList.remove('visible');
  }

  // ── OVERDUE ALERT ──────────────────────────────────────────────────────────
  function checkOverdueAlert() {
    const { overdueJobs } = Store.getSummary();
    updateNotifDot();
    if (overdueJobs > 0) {
      setTimeout(() => {
        toast(`⚠ มีงานเกิน Deadline ${overdueJobs} งาน — กดกระดิ่งเพื่อดู`, 'error');
      }, 1500);
    }
  }

  // ── CONTEXT MENU ──────────────────────────────────────────────────────────
  function showCardMenu(jobId, triggerEl) {
    document.querySelector('.card-context-menu')?.remove();
    const job = Store.getJob(jobId);
    if (!job) return;

    const menu = document.createElement('div');
    menu.className = 'card-context-menu';
    menu.style.cssText = `
      position:fixed;background:var(--bg-secondary);border:1px solid var(--border-bright);
      border-radius:var(--radius-sm);padding:4px;z-index:500;min-width:170px;
      box-shadow:0 8px 32px rgba(0,0,0,0.5);animation:fadeIn 0.15s ease;
    `;
    const rect = triggerEl.getBoundingClientRect();
    menu.style.top  = (rect.bottom + 4) + 'px';
    menu.style.right = (window.innerWidth - rect.right) + 'px';

    const statusMoves = [
      { status:'backlog',  icon:'📤', label:'ย้ายไป Backlog' },
      { status:'progress', icon:'⚡', label:'ย้ายไป In Progress' },
      { status:'review',   icon:'🔍', label:'ย้ายไป Review' },
      { status:'done',     icon:'✅', label:'ย้ายไป Done' },
    ].filter(x => x.status !== job.status);

    const actions = [
      { icon:'📋', label:'ดูรายละเอียด', fn: () => UI.openJobDetail(jobId) },
      null,
      ...statusMoves.map(x => ({
        icon: x.icon, label: x.label,
        fn: () => { Store.updateJobStatus(jobId, x.status); toast(`ย้ายไป ${x.status} แล้ว`, 'info'); }
      })),
      null,
      { icon:'🗑', label:'ลบงาน', style:'color:var(--accent-red)',
        fn: () => { if (confirm('ต้องการลบงานนี้?')) { Store.deleteJob(jobId); toast('ลบงานแล้ว', 'info'); } } },
    ];

    actions.forEach(action => {
      if (action === null) {
        const d = document.createElement('div');
        d.style.cssText = 'height:1px;background:var(--border);margin:4px 0;';
        menu.appendChild(d); return;
      }
      const item = document.createElement('div');
      item.style.cssText = `display:flex;align-items:center;gap:8px;padding:8px 10px;
        border-radius:4px;cursor:pointer;font-size:12px;font-weight:500;
        transition:background 0.1s;${action.style||''}`;
      item.innerHTML = `<span>${action.icon}</span>${action.label}`;
      item.addEventListener('mouseenter', () => item.style.background = 'var(--bg-hover)');
      item.addEventListener('mouseleave', () => item.style.background = '');
      item.addEventListener('click', () => { menu.remove(); action.fn(); });
      menu.appendChild(item);
    });

    document.body.appendChild(menu);
    setTimeout(() => document.addEventListener('click', () => menu.remove(), { once: true }), 0);
  }

  return { init };
})();

// ── BOOT ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => App.init());