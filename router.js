// ─── router.js ─── View Switcher (Kanban / Dashboard / Calendar) ──────────────

const Router = (() => {

  const VIEWS = ['kanban', 'dashboard', 'calendar'];
  let currentView = 'kanban';
  let listeners = [];

  // ── NAVIGATE ──────────────────────────────────────────────────────────────
  function navigate(view) {
    if (!VIEWS.includes(view)) return;
    currentView = view;

    // Update URL hash
    history.replaceState(null, '', `#${view}`);

    // Update nav active state
    document.querySelectorAll('[data-view]').forEach(el => {
      el.classList.toggle('active', el.dataset.view === view);
    });

    // Swap content area
    renderView(view);

    // Notify listeners
    listeners.forEach(fn => fn(view));
  }

  function renderView(view) {
    const boardWrap = document.getElementById('board-wrap');
    boardWrap.innerHTML = '';

    if (view === 'kanban') {
      boardWrap.style.cssText = 'flex:1;overflow-x:auto;overflow-y:hidden;padding:20px 24px;';
      boardWrap.innerHTML = '<div id="kanban-board" style="display:flex;gap:16px;height:100%;min-width:max-content;"></div>';
      UI.renderBoard();
    } else if (view === 'dashboard') {
      boardWrap.style.cssText = 'flex:1;overflow-y:auto;padding:20px 24px;';
      DashboardView.render(boardWrap);
    } else if (view === 'calendar') {
      boardWrap.style.cssText = 'flex:1;overflow-y:auto;padding:20px 24px;';
      CalendarView.render(boardWrap);
    }
  }

  function onNavigate(fn) { listeners.push(fn); }

  function getCurrentView() { return currentView; }

  // ── INIT ──────────────────────────────────────────────────────────────────
  function init() {
    const hash = location.hash.replace('#', '');
    if (VIEWS.includes(hash)) currentView = hash;
    renderView(currentView);

    // Mark active nav
    document.querySelectorAll('[data-view]').forEach(el => {
      el.classList.toggle('active', el.dataset.view === currentView);
    });
  }

  return { navigate, init, onNavigate, getCurrentView };
})();

// ════════════════════════════════════════════════════════════════════════════
// ── DASHBOARD VIEW ────────────────────────────────────────────────────────
// ════════════════════════════════════════════════════════════════════════════

const DashboardView = (() => {

  function fmtMoney(n) {
    return '฿' + Number(n).toLocaleString('th-TH');
  }

  function deadlineDiff(dateStr) {
    const today = new Date(); today.setHours(0,0,0,0);
    return Math.ceil((new Date(dateStr) - today) / 86400000);
  }

  function render(container) {
    const jobs = Store.getFilteredJobs();

    // Compute stats
    const totalRevenue = jobs.reduce((s,j) => s + j.price, 0);
    const totalPaid = jobs.reduce((s,j) => s + j.paid, 0);
    const totalPending = totalRevenue - totalPaid;
    const doneJobs = jobs.filter(j => j.status === 'done');
    const overdueJobs = jobs.filter(j => deadlineDiff(j.deadline) < 0 && j.status !== 'done');
    const urgentJobs = jobs.filter(j => {
      const d = deadlineDiff(j.deadline);
      return d >= 0 && d <= 5 && j.status !== 'done';
    });

    // Type breakdown
    const typeCount = {};
    const typeRevenue = {};
    jobs.forEach(j => {
      typeCount[j.type] = (typeCount[j.type] || 0) + 1;
      typeRevenue[j.type] = (typeRevenue[j.type] || 0) + j.price;
    });

    // Status breakdown
    const statusCount = { backlog: 0, progress: 0, review: 0, done: 0 };
    jobs.forEach(j => { if (statusCount[j.status] !== undefined) statusCount[j.status]++; });

    // Monthly revenue (last 6 months mock from createdAt)
    const monthlyData = getMonthlyData(jobs);

    container.innerHTML = `
      <div class="dashboard-root">

        <!-- KPI CARDS -->
        <div class="kpi-grid">
          ${kpiCard('💰', 'Total Revenue', fmtMoney(totalRevenue), '', 'cyan')}
          ${kpiCard('✅', 'รับเงินแล้ว', fmtMoney(totalPaid), `${Math.round(totalPaid/totalRevenue*100)||0}% ของทั้งหมด`, 'green')}
          ${kpiCard('⏳', 'ค้างชำระ', fmtMoney(totalPending), `${jobs.filter(j=>j.paid<j.price).length} งาน`, 'amber')}
          ${kpiCard('⚠', 'เกิน Deadline', overdueJobs.length + ' งาน', overdueJobs.length > 0 ? 'ต้องติดตามด่วน!' : 'ทุกอย่าง OK', overdueJobs.length > 0 ? 'red' : 'green')}
          ${kpiCard('🔥', 'ใกล้ Deadline', urgentJobs.length + ' งาน', 'ภายใน 5 วัน', 'amber')}
          ${kpiCard('📦', 'งานทั้งหมด', jobs.length + ' งาน', `${doneJobs.length} เสร็จแล้ว`, 'violet')}
        </div>

        <!-- CHARTS ROW -->
        <div class="dash-row">
          <!-- Monthly Revenue Chart -->
          <div class="dash-card dash-card-wide">
            <div class="dash-card-header">
              <div class="dash-card-title">📈 Revenue รายเดือน</div>
            </div>
            <div class="chart-wrap">
              ${renderBarChart(monthlyData)}
            </div>
          </div>

          <!-- Status Donut -->
          <div class="dash-card">
            <div class="dash-card-header">
              <div class="dash-card-title">📊 สถานะงาน</div>
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;padding:4px 0;">
              ${renderStatusBars(statusCount)}
            </div>
          </div>
        </div>

        <!-- SECOND ROW -->
        <div class="dash-row">

          <!-- Type Breakdown -->
          <div class="dash-card">
            <div class="dash-card-header">
              <div class="dash-card-title">🏷 ประเภทงาน</div>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;padding:4px 0;">
              ${renderTypeBreakdown(typeCount, typeRevenue)}
            </div>
          </div>

          <!-- Overdue / Urgent List -->
          <div class="dash-card dash-card-wide">
            <div class="dash-card-header">
              <div class="dash-card-title">🚨 งานที่ต้องติดตาม</div>
              <span style="font-size:10px;color:var(--text-muted);font-family:var(--font-mono);">${overdueJobs.length + urgentJobs.length} รายการ</span>
            </div>
            ${renderAlertList([...overdueJobs.map(j=>({...j,_alert:'overdue'})), ...urgentJobs.map(j=>({...j,_alert:'urgent'}))])}
          </div>
        </div>

        <!-- RECENT JOBS TABLE -->
        <div class="dash-card" style="margin-top:0;">
          <div class="dash-card-header">
            <div class="dash-card-title">📋 รายการงานล่าสุด</div>
            <button class="btn btn-secondary" style="font-size:11px;padding:5px 10px;" 
              onclick="Router.navigate('kanban')">ดูทั้งหมด →</button>
          </div>
          ${renderJobTable(jobs.slice(0, 8))}
        </div>

      </div>
    `;

    // Animate bars after render
    setTimeout(() => {
      container.querySelectorAll('.bar-fill').forEach(el => {
        el.style.width = el.dataset.width;
      });
      container.querySelectorAll('.chart-bar-inner').forEach(el => {
        el.style.height = el.dataset.height;
      });
    }, 50);

    // Job click handler
    container.querySelectorAll('[data-open-job]').forEach(el => {
      el.addEventListener('click', () => UI.openJobDetail(el.dataset.openJob));
    });
  }

  function kpiCard(icon, label, value, sub, color) {
    const colors = {
      cyan: 'var(--accent-cyan)', green: 'var(--accent-green)',
      amber: 'var(--accent-amber)', red: 'var(--accent-red)',
      violet: 'var(--accent-violet)',
    };
    const c = colors[color] || colors.cyan;
    return `
      <div class="kpi-card">
        <div class="kpi-icon" style="color:${c};">${icon}</div>
        <div class="kpi-label">${label}</div>
        <div class="kpi-value" style="color:${c};">${value}</div>
        ${sub ? `<div class="kpi-sub">${sub}</div>` : ''}
      </div>
    `;
  }

  function getMonthlyData(jobs) {
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      months.push({
        label: d.toLocaleString('th-TH', { month: 'short' }),
        year: d.getFullYear(),
        month: d.getMonth(),
        revenue: 0,
        paid: 0,
      });
    }
    jobs.forEach(job => {
      const d = new Date(job.createdAt);
      const m = months.find(x => x.year === d.getFullYear() && x.month === d.getMonth());
      if (m) { m.revenue += job.price; m.paid += job.paid; }
    });
    return months;
  }

  function renderBarChart(data) {
    const maxVal = Math.max(...data.map(d => d.revenue), 1);
    const bars = data.map(d => {
      const h = Math.round((d.revenue / maxVal) * 100);
      const hp = Math.round((d.paid / maxVal) * 100);
      return `
        <div class="chart-bar-group">
          <div class="chart-bar-pair">
            <div class="chart-bar-inner" data-height="${h}%" 
              style="height:0%;background:var(--accent-cyan);opacity:0.7;" title="Revenue: ฿${d.revenue.toLocaleString()}"></div>
            <div class="chart-bar-inner" data-height="${hp}%"
              style="height:0%;background:var(--accent-green);opacity:0.8;" title="Paid: ฿${d.paid.toLocaleString()}"></div>
          </div>
          <div class="chart-bar-label">${d.label}</div>
        </div>
      `;
    }).join('');

    return `
      <div class="bar-chart">
        <div class="bar-chart-legend">
          <span><span style="display:inline-block;width:10px;height:10px;background:var(--accent-cyan);border-radius:2px;margin-right:4px;opacity:0.7;"></span>Revenue</span>
          <span><span style="display:inline-block;width:10px;height:10px;background:var(--accent-green);border-radius:2px;margin-right:4px;"></span>Paid</span>
        </div>
        <div class="bar-chart-body">${bars}</div>
      </div>
    `;
  }

  function renderStatusBars(counts) {
    const total = Object.values(counts).reduce((a,b)=>a+b,0) || 1;
    const items = [
      { key: 'backlog', label: 'Backlog', color: 'var(--text-muted)' },
      { key: 'progress', label: 'In Progress', color: 'var(--accent-cyan)' },
      { key: 'review', label: 'Review', color: 'var(--accent-amber)' },
      { key: 'done', label: 'Done', color: 'var(--accent-green)' },
    ];
    return items.map(item => {
      const count = counts[item.key] || 0;
      const pct = Math.round(count / total * 100);
      return `
        <div>
          <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
            <span style="font-size:11px;color:var(--text-secondary);">${item.label}</span>
            <span style="font-size:11px;font-family:var(--font-mono);color:${item.color};">${count}</span>
          </div>
          <div style="height:5px;background:var(--border);border-radius:3px;overflow:hidden;">
            <div class="bar-fill" data-width="${pct}%" 
              style="height:100%;width:0%;background:${item.color};border-radius:3px;transition:width 0.6s ease;"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderTypeBreakdown(counts, revenues) {
    const typeColors = {
      design: 'var(--accent-pink)',
      development: 'var(--accent-cyan)',
      marketing: 'var(--accent-amber)',
      content: 'var(--accent-green)',
    };
    const typeLabels = {
      design: 'Design', development: 'Development',
      marketing: 'Marketing', content: 'Content',
    };
    const total = Object.values(counts).reduce((a,b)=>a+b,0) || 1;

    return Object.entries(counts).sort((a,b)=>b[1]-a[1]).map(([type, count]) => {
      const pct = Math.round(count / total * 100);
      const rev = revenues[type] || 0;
      const color = typeColors[type] || 'var(--accent-cyan)';
      return `
        <div style="padding:8px 0;border-bottom:1px solid var(--border);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
            <div style="display:flex;align-items:center;gap:6px;">
              <div style="width:8px;height:8px;border-radius:50%;background:${color};"></div>
              <span style="font-size:12px;font-weight:600;">${typeLabels[type]||type}</span>
            </div>
            <div style="text-align:right;">
              <div style="font-family:var(--font-mono);font-size:12px;color:${color};">฿${rev.toLocaleString()}</div>
              <div style="font-size:10px;color:var(--text-muted);">${count} งาน · ${pct}%</div>
            </div>
          </div>
          <div style="height:4px;background:var(--border);border-radius:2px;overflow:hidden;">
            <div class="bar-fill" data-width="${pct}%"
              style="height:100%;width:0%;background:${color};border-radius:2px;transition:width 0.6s ease;"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderAlertList(jobs) {
    if (jobs.length === 0) {
      return `<div style="text-align:center;padding:24px;color:var(--text-muted);font-size:13px;">
        🎉 ไม่มีงานที่ต้องติดตามด่วน
      </div>`;
    }
    return `<div style="display:flex;flex-direction:column;gap:6px;max-height:280px;overflow-y:auto;">
      ${jobs.map(job => {
        const diff = deadlineDiff(job.deadline);
        const remaining = job.price - job.paid;
        const isOverdue = job._alert === 'overdue';
        const color = isOverdue ? 'var(--accent-red)' : 'var(--accent-amber)';
        const label = isOverdue ? `เกิน ${Math.abs(diff)} วัน` : `เหลือ ${diff} วัน`;

        return `
          <div class="alert-row" data-open-job="${job.id}" style="cursor:pointer;">
            <div style="width:4px;border-radius:2px;background:${color};flex-shrink:0;align-self:stretch;"></div>
            <div style="flex:1;min-width:0;">
              <div style="font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${job.title}</div>
              <div style="font-size:10px;color:var(--text-muted);">👤 ${job.client}</div>
            </div>
            <div style="text-align:right;flex-shrink:0;">
              <div style="font-family:var(--font-mono);font-size:11px;color:${color};font-weight:700;">${label}</div>
              ${remaining > 0 ? `<div style="font-size:10px;color:var(--accent-amber);">ค้าง ฿${remaining.toLocaleString()}</div>` : ''}
            </div>
          </div>
        `;
      }).join('')}
    </div>`;
  }

  function renderJobTable(jobs) {
    if (jobs.length === 0) return `<div style="text-align:center;padding:20px;color:var(--text-muted);">ไม่มีงาน</div>`;

    const statusLabel = { backlog:'Backlog', progress:'In Progress', review:'Review', done:'Done' };
    const statusColor = { backlog:'var(--text-muted)', progress:'var(--accent-cyan)', review:'var(--accent-amber)', done:'var(--accent-green)' };
    const typeColors = { design:'var(--accent-pink)', development:'var(--accent-cyan)', marketing:'var(--accent-amber)', content:'var(--accent-green)' };

    return `
      <div style="overflow-x:auto;">
        <table class="job-table">
          <thead>
            <tr>
              <th>งาน</th>
              <th>ลูกค้า</th>
              <th>ประเภท</th>
              <th>สถานะ</th>
              <th>ราคา</th>
              <th>ค้างชำระ</th>
              <th>Deadline</th>
            </tr>
          </thead>
          <tbody>
            ${jobs.map(job => {
              const remaining = job.price - job.paid;
              const diff = deadlineDiff(job.deadline);
              const dlColor = diff < 0 ? 'var(--accent-red)' : diff <= 3 ? 'var(--accent-amber)' : 'var(--text-muted)';
              const dlText = diff < 0 ? `เกิน ${Math.abs(diff)}d` : `${diff}d`;
              return `
                <tr data-open-job="${job.id}" style="cursor:pointer;">
                  <td style="font-weight:600;max-width:180px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${job.title}</td>
                  <td style="color:var(--text-secondary);font-size:12px;">${job.client}</td>
                  <td><span style="font-size:10px;font-weight:700;color:${typeColors[job.type]||'var(--accent-cyan)'};text-transform:uppercase;letter-spacing:0.5px;">${job.type}</span></td>
                  <td><span style="font-size:11px;color:${statusColor[job.status]||'var(--text-muted)'};">${statusLabel[job.status]||job.status}</span></td>
                  <td style="font-family:var(--font-mono);font-size:12px;">฿${job.price.toLocaleString()}</td>
                  <td style="font-family:var(--font-mono);font-size:12px;color:${remaining>0?'var(--accent-amber)':'var(--accent-green)'};">
                    ${remaining > 0 ? '฿'+remaining.toLocaleString() : '✓ ครบ'}
                  </td>
                  <td style="font-family:var(--font-mono);font-size:11px;color:${dlColor};">${dlText}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  return { render };
})();

// ════════════════════════════════════════════════════════════════════════════
// ── CALENDAR VIEW ─────────────────────────────────────────────────────────
// ════════════════════════════════════════════════════════════════════════════

const CalendarView = (() => {

  let currentMonth = new Date();

  function render(container) {
    currentMonth = new Date();
    currentMonth.setDate(1);
    renderMonth(container);
  }

  function renderMonth(container) {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const today = new Date();

    const jobs = Store.getFilteredJobs();

    // Group jobs by deadline date
    const jobsByDate = {};
    jobs.forEach(job => {
      const key = job.deadline?.slice(0, 10);
      if (key) {
        if (!jobsByDate[key]) jobsByDate[key] = [];
        jobsByDate[key].push(job);
      }
    });

    // Calendar grid
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const monthName = new Date(year, month).toLocaleString('th-TH', { month: 'long', year: 'numeric' });

    let calCells = '';

    // Weekday headers
    const dayHeaders = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'].map(d =>
      `<div class="cal-day-header">${d}</div>`
    ).join('');

    // Empty cells before first day
    for (let i = 0; i < firstDay; i++) {
      calCells += `<div class="cal-cell cal-empty"></div>`;
    }

    // Day cells
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const dayJobs = jobsByDate[dateStr] || [];
      const isToday = today.getDate()===d && today.getMonth()===month && today.getFullYear()===year;

      const jobDots = dayJobs.slice(0, 3).map(job => {
        const typeColors = { design:'var(--accent-pink)', development:'var(--accent-cyan)', marketing:'var(--accent-amber)', content:'var(--accent-green)' };
        const diff = Math.ceil((new Date(dateStr) - today) / 86400000);
        const color = diff < 0 ? 'var(--accent-red)' : typeColors[job.type] || 'var(--accent-cyan)';
        return `<div class="cal-job-dot" style="background:${color};" title="${job.title}"></div>`;
      }).join('');

      const moreCount = dayJobs.length > 3 ? `<span class="cal-more">+${dayJobs.length-3}</span>` : '';

      calCells += `
        <div class="cal-cell ${isToday ? 'cal-today' : ''} ${dayJobs.length > 0 ? 'cal-has-jobs' : ''}"
             data-date="${dateStr}">
          <div class="cal-day-num">${d}</div>
          <div class="cal-dots">${jobDots}${moreCount}</div>
        </div>
      `;
    }

    // Sidebar: upcoming deadlines
    const upcoming = jobs
      .filter(j => j.status !== 'done')
      .map(j => ({ ...j, diff: Math.ceil((new Date(j.deadline) - today) / 86400000) }))
      .sort((a,b) => a.diff - b.diff)
      .slice(0, 12);

    container.innerHTML = `
      <div class="calendar-root">
        <div class="cal-main">
          <div class="cal-nav">
            <button class="btn btn-secondary" id="cal-prev" style="padding:7px 12px;">‹</button>
            <div class="cal-month-title">${monthName}</div>
            <button class="btn btn-secondary" id="cal-next" style="padding:7px 12px;">›</button>
            <button class="btn btn-secondary" id="cal-today-btn" style="padding:7px 12px;font-size:11px;">วันนี้</button>
          </div>

          <div class="cal-grid-header">${dayHeaders}</div>
          <div class="cal-grid">${calCells}</div>
        </div>

        <div class="cal-sidebar">
          <div class="dash-card-header" style="padding:0 0 12px;border-bottom:1px solid var(--border);margin-bottom:12px;">
            <div class="dash-card-title">⏰ Upcoming Deadlines</div>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${upcoming.length === 0 ? '<div style="color:var(--text-muted);font-size:12px;text-align:center;padding:20px;">ไม่มี Deadline ที่ใกล้มา</div>' :
              upcoming.map(job => {
                const typeColors = { design:'var(--accent-pink)', development:'var(--accent-cyan)', marketing:'var(--accent-amber)', content:'var(--accent-green)' };
                const color = job.diff < 0 ? 'var(--accent-red)' : job.diff <= 3 ? 'var(--accent-amber)' : typeColors[job.type] || 'var(--accent-cyan)';
                const label = job.diff < 0 ? `เกิน ${Math.abs(job.diff)} วัน` : job.diff === 0 ? 'วันนี้!' : `${job.diff} วัน`;

                return `
                  <div class="alert-row" data-open-job="${job.id}" style="cursor:pointer;">
                    <div style="width:3px;border-radius:2px;background:${color};flex-shrink:0;align-self:stretch;min-height:32px;"></div>
                    <div style="flex:1;min-width:0;">
                      <div style="font-size:11px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${job.title}</div>
                      <div style="font-size:10px;color:var(--text-muted);">${job.client}</div>
                    </div>
                    <div style="font-family:var(--font-mono);font-size:10px;color:${color};font-weight:700;white-space:nowrap;">${label}</div>
                  </div>
                `;
              }).join('')
            }
          </div>
        </div>
      </div>
    `;

    // Nav buttons
    container.querySelector('#cal-prev').addEventListener('click', () => {
      currentMonth.setMonth(currentMonth.getMonth() - 1);
      renderMonth(container);
    });
    container.querySelector('#cal-next').addEventListener('click', () => {
      currentMonth.setMonth(currentMonth.getMonth() + 1);
      renderMonth(container);
    });
    container.querySelector('#cal-today-btn').addEventListener('click', () => {
      currentMonth = new Date(); currentMonth.setDate(1);
      renderMonth(container);
    });

    // Job click from sidebar
    container.querySelectorAll('[data-open-job]').forEach(el => {
      el.addEventListener('click', () => UI.openJobDetail(el.dataset.openJob));
    });

    // Date cell click
    container.querySelectorAll('.cal-cell.cal-has-jobs').forEach(cell => {
      cell.addEventListener('click', () => {
        const date = cell.dataset.date;
        const dayJobs = jobs.filter(j => j.deadline?.slice(0,10) === date);
        if (dayJobs.length === 1) {
          UI.openJobDetail(dayJobs[0].id);
        } else if (dayJobs.length > 1) {
          showDayPopup(dayJobs, cell);
        }
      });
    });
  }

  function showDayPopup(jobs, anchorEl) {
    document.querySelector('.day-popup')?.remove();
    const popup = document.createElement('div');
    popup.className = 'day-popup';
    popup.style.cssText = `
      position:fixed;background:var(--bg-secondary);border:1px solid var(--border-bright);
      border-radius:var(--radius-sm);padding:8px;z-index:400;min-width:200px;
      box-shadow:0 8px 32px rgba(0,0,0,0.5);animation:fadeIn 0.15s ease;
    `;

    const rect = anchorEl.getBoundingClientRect();
    popup.style.top = (rect.bottom + 4) + 'px';
    popup.style.left = rect.left + 'px';

    popup.innerHTML = jobs.map(job => `
      <div data-open-job="${job.id}" style="padding:7px 8px;border-radius:4px;cursor:pointer;font-size:12px;font-weight:500;"
        onmouseenter="this.style.background='var(--bg-hover)'" onmouseleave="this.style.background=''">
        ${job.title}
      </div>
    `).join('');

    document.body.appendChild(popup);
    popup.querySelectorAll('[data-open-job]').forEach(el => {
      el.addEventListener('click', () => { popup.remove(); UI.openJobDetail(el.dataset.openJob); });
    });
    setTimeout(() => document.addEventListener('click', () => popup.remove(), { once: true }), 0);
  }

  return { render };
})();