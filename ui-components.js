// ─── ui-components.js ─── UI Rendering Functions ────────────────────────────

const UI = (() => {

  // ── HELPERS ──────────────────────────────────────────────────────────────
  function deadlineInfo(dateStr) {
    const today = new Date(); today.setHours(0,0,0,0);
    const dl = new Date(dateStr);
    const diff = Math.ceil((dl - today) / 86400000);
    if (diff < 0) return { cls: 'overdue', text: `เกิน ${Math.abs(diff)}d` };
    if (diff <= 3) return { cls: 'soon', text: `เหลือ ${diff}d` };
    return { cls: 'ok', text: `${diff}d` };
  }

  function fmtMoney(n) {
    return '฿' + Number(n).toLocaleString('th-TH');
  }

  function getTypeClass(type) {
    return {
      design: 'badge-design',
      development: 'badge-development',
      marketing: 'badge-marketing',
      content: 'badge-content',
    }[type] || 'badge-design';
  }

  // ── MINI STEPPER ─────────────────────────────────────────────────────────
  function renderMiniStepper(job) {
    let steps = job.steps;
    try {
      if (typeof steps === 'string') steps = JSON.parse(steps);
    } catch { steps = []; }
    if (!Array.isArray(steps)) steps = [];
    if (steps.length === 0) return '';

    const current = job.currentStep ?? 0;

    const nodes = steps.map((step, i) => {
      let cls = '';
      if (i < current || step.completed) cls = 'done-step';
      else if (i === current) cls = 'active-step';

      const icon = cls === 'done-step' ? '✓' : (cls === 'active-step' ? '◆' : '');

      return `<div class="step-node ${cls}">
        <div class="step-dot">${icon}</div>
        <div class="step-name">${step.name}</div>
      </div>`;
    }).join('');

    return `<div class="card-stepper">
      <div class="stepper-label">Timeline</div>
      <div class="stepper-track">${nodes}</div>
    </div>`;
  }

  // ── JOB CARD ─────────────────────────────────────────────────────────────
  function renderJobCard(job) {
    const dl = deadlineInfo(job.deadline);
    const remaining = job.price - job.paid;
    const isPaid = remaining <= 0;
    const typeLabel = Store.jobTypes[job.type]?.label || job.type;

    const card = document.createElement('div');
    card.className = `job-card type-${job.type}`;
    card.dataset.jobId = job.id;
    card.draggable = true;

    card.innerHTML = `
      <div class="card-header">
        <span class="card-type-badge ${getTypeClass(job.type)}">${typeLabel}</span>
        <button class="card-menu-btn" data-action="menu" data-job-id="${job.id}">⋯</button>
      </div>
      <div class="card-title">${job.title}</div>
      <div class="card-client">
        <span>👤</span> ${job.client}
      </div>
      ${renderMiniStepper(job)}
      <div class="card-footer">
        <div class="money-info">
          <div class="money-total">${fmtMoney(job.price)}</div>
          <div class="money-remaining ${isPaid ? 'paid' : ''}">
            ${isPaid ? '✓ ชำระครบ' : `ค้างชำระ ${fmtMoney(remaining)}`}
          </div>
        </div>
        <div class="deadline-badge ${dl.cls}">${dl.text}</div>
      </div>
    `;

    return card;
  }

  // ── KANBAN COLUMN ─────────────────────────────────────────────────────────
  function renderColumn(col) {
    const { jobs, total, page, totalPages } = Store.getPagedJobs(col.id);

    const wrap = document.createElement('div');
    wrap.className = 'kanban-col';
    wrap.dataset.colId = col.id;

    wrap.innerHTML = `
      <div class="col-header">
        <div class="col-dot ${col.dotClass}"></div>
        <div class="col-title">${col.label}</div>
        <div class="col-count">${total}</div>
      </div>
      <div class="col-cards" data-col="${col.id}"></div>
      <div class="col-footer">
        <div style="font-size:10px;color:var(--text-muted);font-family:var(--font-mono);">
          ${total > 0 ? `${Math.min((page-1)*Store.PAGE_SIZE+1, total)}-${Math.min(page*Store.PAGE_SIZE, total)} / ${total}` : '—'}
        </div>
        <div class="col-pagination">
          <button class="page-btn" data-col="${col.id}" data-dir="-1" ${page <= 1 ? 'disabled' : ''}>‹</button>
          <span class="page-info">${page}/${totalPages}</span>
          <button class="page-btn" data-col="${col.id}" data-dir="1" ${page >= totalPages ? 'disabled' : ''}>›</button>
        </div>
      </div>
    `;

    const cardsEl = wrap.querySelector('.col-cards');

    if (jobs.length === 0) {
      cardsEl.innerHTML = `<div class="empty-col">
        <div class="empty-icon">📭</div>
        <div class="empty-text">ไม่มีงาน</div>
      </div>`;
    } else {
      jobs.forEach(job => {
        cardsEl.appendChild(renderJobCard(job));
      });
    }

    return wrap;
  }

  // ── FULL BOARD ────────────────────────────────────────────────────────────
  function renderBoard() {
    const board = document.getElementById('kanban-board');
    if (!board || typeof Store === 'undefined') return;
    board.innerHTML = '';
    Store.columns.forEach(col => {
      board.appendChild(renderColumn(col));
    });
    initDragDrop();
  }

  // ── REFRESH SINGLE COLUMN ─────────────────────────────────────────────────
  function refreshColumn(colId) {
    const board = document.getElementById('kanban-board');
    const existing = board.querySelector(`[data-col-id="${colId}"]`);
    const col = Store.columns.find(c => c.id === colId);
    if (!col) return;
    const newCol = renderColumn(col);
    if (existing) {
      board.replaceChild(newCol, existing);
    }
    initDragDrop();
  }

  // ── SIDEBAR STATS ─────────────────────────────────────────────────────────
  function renderStats() {
    const { totalRevenue, totalPaid, activeJobs, overdueJobs } = Store.getSummary();
    const remaining = totalRevenue - totalPaid;
    document.getElementById('stat-active').textContent = activeJobs;
    document.getElementById('stat-overdue').textContent = overdueJobs;
    document.getElementById('stat-revenue').textContent = fmtMoney(totalRevenue).replace('฿','');
    document.getElementById('stat-pending').textContent = fmtMoney(remaining).replace('฿','');

    // Nav badge
    const badge = document.getElementById('nav-overdue-badge');
    if (badge) {
      badge.textContent = overdueJobs;
      badge.style.display = overdueJobs > 0 ? 'block' : 'none';
    }
  }

  // ── DRAG & DROP ───────────────────────────────────────────────────────────
  function initDragDrop() {
    let draggedJobId = null;
    let draggedEl = null;
    let placeholder = null;

    const cards = document.querySelectorAll('.job-card');
    const cols = document.querySelectorAll('.kanban-col');

    // Touch & Mouse unified drag
    cards.forEach(card => {
      // Desktop drag
      card.addEventListener('dragstart', (e) => {
        draggedJobId = card.dataset.jobId;
        draggedEl = card;
        setTimeout(() => card.classList.add('dragging'), 0);
        e.dataTransfer.effectAllowed = 'move';
      });

      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        cols.forEach(c => c.classList.remove('drag-over'));
        if (placeholder) placeholder.remove();
        placeholder = null;
        draggedJobId = null;
        draggedEl = null;
      });

      // Touch drag
      let touchStartX, touchStartY, touchClone;

      card.addEventListener('touchstart', (e) => {
        if (e.target.closest('button')) return;
        const touch = e.touches[0];
        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
        draggedJobId = card.dataset.jobId;
        draggedEl = card;

        touchClone = card.cloneNode(true);
        touchClone.style.cssText = `position:fixed;opacity:0.8;pointer-events:none;z-index:9998;width:${card.offsetWidth}px;transform:rotate(2deg) scale(1.02);transition:none;`;
        touchClone.style.left = (touch.clientX - card.offsetWidth/2) + 'px';
        touchClone.style.top = (touch.clientY - 30) + 'px';
        document.body.appendChild(touchClone);
        card.style.opacity = '0.3';
      }, { passive: true });

      card.addEventListener('touchmove', (e) => {
        if (!touchClone) return;
        e.preventDefault();
        const touch = e.touches[0];
        touchClone.style.left = (touch.clientX - card.offsetWidth/2) + 'px';
        touchClone.style.top = (touch.clientY - 30) + 'px';

        // Highlight target column
        const el = document.elementFromPoint(touch.clientX, touch.clientY);
        const targetCol = el?.closest('.kanban-col');
        cols.forEach(c => c.classList.remove('drag-over'));
        if (targetCol) targetCol.classList.add('drag-over');
      }, { passive: false });

      card.addEventListener('touchend', (e) => {
        if (!touchClone) return;
        const touch = e.changedTouches[0];
        const el = document.elementFromPoint(touch.clientX, touch.clientY);
        const targetCol = el?.closest('.kanban-col');

        if (targetCol && draggedJobId) {
          const newStatus = targetCol.dataset.colId;
          const job = Store.getJob(draggedJobId);
          if (job && job.status !== newStatus) {
            Store.updateJobStatus(draggedJobId, newStatus);
            toast(`ย้ายงานไปยัง "${newStatus}" แล้ว`, 'success');
          }
        }

        touchClone.remove();
        touchClone = null;
        card.style.opacity = '';
        cols.forEach(c => c.classList.remove('drag-over'));
        draggedJobId = null;
        draggedEl = null;
      });
    });

    // Column drop targets
    cols.forEach(col => {
      col.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        cols.forEach(c => c.classList.remove('drag-over'));
        col.classList.add('drag-over');
      });

      col.addEventListener('dragleave', (e) => {
        if (!col.contains(e.relatedTarget)) {
          col.classList.remove('drag-over');
        }
      });

      col.addEventListener('drop', (e) => {
        e.preventDefault();
        col.classList.remove('drag-over');
        if (!draggedJobId) return;
        const newStatus = col.dataset.colId;
        const job = Store.getJob(draggedJobId);
        if (job && job.status !== newStatus) {
          Store.updateJobStatus(draggedJobId, newStatus);
          toast(`ย้ายงานไปยัง "${newStatus}" แล้ว`, 'success');
        }
      });
    });
  }

  // ── JOB DETAIL MODAL ──────────────────────────────────────────────────────
  function openJobDetail(jobId) {
    const job = Store.getJob(jobId);
    if (!job) return;

    const remaining = job.price - job.paid;
    const isPaid = remaining <= 0;
    const pct = Math.round((job.paid / job.price) * 100) || 0;
    const dl = deadlineInfo(job.deadline);
    const typeLabel = Store.jobTypes[job.type]?.label || job.type;

    const stepsHtml = job.steps.map((step, i) => {
      const isCurrent = i === job.currentStep;
      const isDone = step.completed || i < job.currentStep;

      const subtasksHtml = step.subtasks.map(sub => `
        <div class="subtask-item ${sub.done ? 'done' : ''}" 
             data-action="toggle-sub" data-step-id="${step.id}" data-sub-id="${sub.id}">
          <div class="subtask-check">${sub.done ? '✓' : ''}</div>
          <span>${sub.name}</span>
        </div>
      `).join('');

      return `
        <div class="detail-step-row">
          <div class="step-check ${isDone ? 'checked' : (isCurrent ? 'active' : '')}"
               data-action="set-step" data-step-idx="${i}">
            ${isDone ? '✓' : (i + 1)}
          </div>
          <div class="step-info">
            <div class="step-info-name ${isDone ? 'completed' : ''}">${step.name}</div>
            <div class="subtask-list">${subtasksHtml}</div>
            <button class="add-subtask-btn" data-action="add-sub" data-step-id="${step.id}">
              + เพิ่ม Subtask
            </button>
          </div>
        </div>
      `;
    }).join('');

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.id = 'detail-modal';

    overlay.innerHTML = `
      <div class="modal-box" style="max-width:640px;">
        <div class="modal-header">
          <div>
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
              <span class="card-type-badge ${getTypeClass(job.type)}">${typeLabel}</span>
              <span class="deadline-badge ${dl.cls}">${dl.text}</span>
            </div>
            <div class="modal-title">${job.title}</div>
            <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">👤 ${job.client}</div>
          </div>
          <button class="modal-close" id="close-detail">✕</button>
        </div>
        <div class="modal-body">
          
          <!-- Payment Section -->
          <div class="payment-section">
            <div class="payment-row">
              <span class="payment-label">ราคาทั้งหมด</span>
              <span class="payment-val">${fmtMoney(job.price)}</span>
            </div>
            <div class="payment-row">
              <span class="payment-label">ชำระแล้ว</span>
              <span class="payment-val" style="color:var(--accent-green)">${fmtMoney(job.paid)}</span>
            </div>
            <div class="payment-row" style="margin-bottom:0;">
              <span class="payment-label">ค้างชำระ</span>
              <span class="payment-val ${isPaid ? 'paid-full' : 'remaining'}">
                ${isPaid ? '✓ ครบแล้ว' : fmtMoney(remaining)}
              </span>
            </div>
            <div class="progress-bar-wrap">
              <div class="progress-bar-fill" style="width:${pct}%"></div>
            </div>
            ${!isPaid ? `
              <div style="display:flex;gap:8px;margin-top:12px;align-items:center;">
                <input type="number" id="pay-amount" class="form-input" 
                  placeholder="จำนวนเงินที่รับเพิ่ม" style="flex:1;" 
                  min="0" max="${remaining}" step="500">
                <button class="btn btn-primary" data-action="add-payment" style="white-space:nowrap;">
                  + บันทึกรับเงิน
                </button>
              </div>
            ` : ''}
          </div>

          <!-- Timeline Steps -->
          <div style="margin-top:16px;">
            <div style="font-size:10px;letter-spacing:1.5px;text-transform:uppercase;color:var(--text-muted);font-family:var(--font-mono);margin-bottom:8px;">
              Timeline Progress
            </div>
            <div class="detail-stepper">${stepsHtml}</div>
          </div>

          ${job.notes ? `
            <div style="margin-top:12px;padding:10px 12px;background:var(--bg-card);border:1px solid var(--border);border-radius:var(--radius-sm);">
              <div style="font-size:9px;letter-spacing:1.5px;text-transform:uppercase;color:var(--text-muted);font-family:var(--font-mono);margin-bottom:4px;">Notes</div>
              <div style="font-size:12px;color:var(--text-secondary);line-height:1.6;">${job.notes}</div>
            </div>
          ` : ''}
        </div>
        <div class="modal-footer">
          <button class="btn btn-danger" data-action="delete-job">ลบงาน</button>
          <button class="btn btn-secondary" id="close-detail-btn">ปิด</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    // Close handlers
    const closeModal = () => overlay.remove();
    overlay.querySelector('#close-detail').addEventListener('click', closeModal);
    overlay.querySelector('#close-detail-btn').addEventListener('click', closeModal);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });

    // Action handlers
    overlay.addEventListener('click', (e) => {
      const action = e.target.closest('[data-action]')?.dataset.action;
      if (!action) return;

      if (action === 'toggle-sub') {
        const el = e.target.closest('[data-action]');
        Store.toggleSubtask(jobId, el.dataset.stepId, el.dataset.subId);
        overlay.remove();
        openJobDetail(jobId);
      }

      if (action === 'set-step') {
        const idx = Number(e.target.closest('[data-action]').dataset.stepIdx);
        Store.updateJobStep(jobId, idx);
        overlay.remove();
        openJobDetail(jobId);
        toast('อัปเดต Step แล้ว', 'success');
      }

      if (action === 'add-sub') {
        const stepId = e.target.closest('[data-action]').dataset.stepId;
        const name = prompt('ชื่อ Subtask:');
        if (name) {
          Store.addSubtask(jobId, stepId, name);
          overlay.remove();
          openJobDetail(jobId);
          toast('เพิ่ม Subtask แล้ว', 'success');
        }
      }

      if (action === 'add-payment') {
        const input = overlay.querySelector('#pay-amount');
        const amount = Number(input.value);
        if (!amount || amount <= 0) { toast('กรุณาใส่จำนวนเงิน', 'error'); return; }
        const job = Store.getJob(jobId);
        Store.updatePayment(jobId, job.paid + amount);
        const newJob = Store.getJob(jobId);
        if (newJob.paid >= newJob.price) toast('ชำระเงินครบแล้ว! 🎉', 'success');
        else toast(`บันทึกรับเงิน ${fmtMoney(amount)} แล้ว`, 'success');
        overlay.remove();
        openJobDetail(jobId);
      }

      if (action === 'delete-job') {
        if (confirm('ต้องการลบงานนี้?')) {
          Store.deleteJob(jobId);
          closeModal();
          toast('ลบงานแล้ว', 'info');
        }
      }
    });
  }

  // ── NEW JOB MODAL ─────────────────────────────────────────────────────────
  function openNewJobModal() {
    const typeOptions = Object.values(Store.jobTypes)
      .map(t => `<option value="${t.id}">${t.label}</option>`)
      .join('');

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';

    overlay.innerHTML = `
      <div class="modal-box">
        <div class="modal-header">
          <div class="modal-title">➕ สร้างงานใหม่</div>
          <button class="modal-close" id="close-new-modal">✕</button>
        </div>
        <div class="modal-body">
          <div class="form-group">
            <label class="form-label">ชื่องาน *</label>
            <input type="text" id="new-title" class="form-input" placeholder="เช่น Logo Design for Brand X">
          </div>
          <div class="form-group">
            <label class="form-label">ชื่อลูกค้า *</label>
            <input type="text" id="new-client" class="form-input" placeholder="เช่น บริษัท ABC จำกัด">
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">ประเภทงาน</label>
              <select id="new-type" class="form-select">${typeOptions}</select>
            </div>
            <div class="form-group">
              <label class="form-label">Deadline</label>
              <input type="date" id="new-deadline" class="form-input" 
                value="${new Date(Date.now() + 30*86400000).toISOString().slice(0,10)}">
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">ราคางาน (฿)</label>
              <input type="number" id="new-price" class="form-input" placeholder="0" min="0" step="500">
            </div>
            <div class="form-group">
              <label class="form-label">รับมัดจำ (฿)</label>
              <input type="number" id="new-paid" class="form-input" placeholder="0" min="0" step="500">
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">หมายเหตุ</label>
            <textarea id="new-notes" class="form-textarea" placeholder="รายละเอียดเพิ่มเติม..."></textarea>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" id="cancel-new">ยกเลิก</button>
          <button class="btn btn-primary" id="confirm-new">✓ สร้างงาน</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const close = () => overlay.remove();
    overlay.querySelector('#close-new-modal').addEventListener('click', close);
    overlay.querySelector('#cancel-new').addEventListener('click', close);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

    overlay.querySelector('#confirm-new').addEventListener('click', () => {
      const title = overlay.querySelector('#new-title').value.trim();
      const client = overlay.querySelector('#new-client').value.trim();
      if (!title || !client) { toast('กรุณากรอกชื่องานและชื่อลูกค้า', 'error'); return; }

      Store.addJob({
        title, client,
        type: overlay.querySelector('#new-type').value,
        deadline: overlay.querySelector('#new-deadline').value,
        price: overlay.querySelector('#new-price').value,
        paid: overlay.querySelector('#new-paid').value,
        notes: overlay.querySelector('#new-notes').value,
      });

      close();
      toast('สร้างงานใหม่แล้ว! 🚀', 'success');
    });
  }

  // ── TOAST ─────────────────────────────────────────────────────────────────
  window.toast = function(msg, type = 'info') {
    const icons = { success: '✓', error: '✕', info: 'ℹ' };
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<span class="toast-icon">${icons[type]}</span> ${msg}`;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(20px)';
      el.style.transition = 'all 0.3s ease';
      setTimeout(() => el.remove(), 300);
    }, 3000);
  };

  return { renderBoard, renderStats, openJobDetail, openNewJobModal };
})();

// ── JOB TYPE MANAGER ─────────────────────────────────────────────────────────
UI.openJobTypeManager = function() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'jobtype-modal';
  document.body.appendChild(overlay);
  renderJobTypeManager(overlay);
};

function renderJobTypeManager(overlay) {
  const types = Store.jobTypes;

  const typeCards = Object.values(types).map(t => {
    const jobCount = Store.getFilteredJobs.call
      ? (() => { try { return Store.getJobsByColumn ? Object.values({backlog:1,progress:1,review:1,done:1}).reduce((acc) => acc, 0) : 0; } catch { return 0; } })()
      : 0;
    // นับจาก jobs จริง
    const cnt = Object.keys(Store.jobTypes).length >= 0
      ? (() => {
          try {
            const all = JSON.parse(localStorage.getItem('crm_jobs') || '[]');
            return all.filter(j => j.type === t.id).length;
          } catch { return 0; }
        })()
      : 0;

    return `
      <div class="jt-card" data-type-id="${t.id}">
        <div class="jt-card-left">
          <div class="jt-color-dot" style="background:${t.color};"></div>
          <div>
            <div class="jt-label">${t.label}</div>
            <div class="jt-meta">${t.steps.length} steps · ${cnt} งาน</div>
          </div>
        </div>
        <div class="jt-actions">
          <button class="btn btn-secondary" style="padding:5px 10px;font-size:11px;"
            data-action="edit-type" data-type-id="${t.id}">✏ แก้ไข</button>
          <button class="btn btn-danger" style="padding:5px 10px;font-size:11px;"
            data-action="delete-type" data-type-id="${t.id}">🗑</button>
        </div>
      </div>
    `;
  }).join('');

  overlay.innerHTML = `
    <div class="modal-box" style="max-width:620px;">
      <div class="modal-header">
        <div class="modal-title">🏷 จัดการประเภทงาน</div>
        <button class="modal-close" id="close-jt-modal">✕</button>
      </div>
      <div class="modal-body">
        <div style="display:flex;justify-content:flex-end;margin-bottom:12px;">
          <button class="btn btn-primary" data-action="new-type">+ สร้างประเภทใหม่</button>
        </div>
        <div id="jt-list" style="display:flex;flex-direction:column;gap:8px;">
          ${typeCards}
        </div>
      </div>
    </div>
  `;

  overlay.querySelector('#close-jt-modal').addEventListener('click', () => overlay.remove());
  overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });

  overlay.addEventListener('click', e => {
    const action = e.target.closest('[data-action]')?.dataset.action;
    const typeId = e.target.closest('[data-type-id]')?.dataset.typeId;

    if (action === 'new-type') openJobTypeEditor(null, overlay);
    if (action === 'edit-type') openJobTypeEditor(typeId, overlay);
    if (action === 'delete-type') {
      const result = Store.deleteJobType(typeId);
      if (result?.error) { toast(result.error, 'error'); return; }
      toast('ลบประเภทงานแล้ว', 'info');
      renderJobTypeManager(overlay);
    }
  });
}

function openJobTypeEditor(typeId, parentOverlay) {
  const existing = typeId ? Store.jobTypes[typeId] : null;
  const isNew = !existing;

  // Default steps for new type
  const steps = existing ? existing.steps : [
    { id: 's1', name: 'เริ่มงาน', subtasks: [] },
    { id: 's2', name: 'ดำเนินการ', subtasks: [] },
    { id: 's3', name: 'ส่งมอบ', subtasks: [] },
  ];

  const editorOverlay = document.createElement('div');
  editorOverlay.className = 'modal-overlay';
  editorOverlay.style.zIndex = '1100';
  document.body.appendChild(editorOverlay);

  function buildStepsHtml(stepsArr) {
    return stepsArr.map((s, i) => `
      <div class="step-editor-row" data-step-idx="${i}">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
          <div style="width:20px;height:20px;border-radius:50%;background:var(--border);
            display:flex;align-items:center;justify-content:center;
            font-size:10px;font-family:var(--font-mono);flex-shrink:0;">${i+1}</div>
          <input class="form-input step-name-input" value="${s.name}"
            placeholder="ชื่อขั้นตอน" style="flex:1;">
          <button class="btn btn-danger" data-action="remove-step" data-idx="${i}"
            style="padding:5px 8px;font-size:11px;">✕</button>
        </div>
        <div style="padding-left:28px;">
          <div style="font-size:10px;color:var(--text-muted);font-family:var(--font-mono);
            letter-spacing:1px;margin-bottom:4px;">SUBTASKS</div>
          <div class="subtask-editor-list">
            ${(s.subtasks||[]).map((sub, j) => {
              const name = typeof sub === 'string' ? sub : sub.name || '';
              return `
                <div style="display:flex;gap:6px;margin-bottom:4px;">
                  <input class="form-input subtask-input" value="${name}"
                    placeholder="ชื่อ subtask" style="flex:1;font-size:12px;padding:6px 8px;">
                  <button class="btn btn-secondary" data-action="remove-sub"
                    data-step="${i}" data-sub="${j}"
                    style="padding:4px 8px;font-size:11px;">✕</button>
                </div>
              `;
            }).join('')}
          </div>
          <button class="btn btn-secondary" data-action="add-sub" data-step="${i}"
            style="font-size:11px;padding:5px 10px;margin-top:4px;">+ Subtask</button>
        </div>
      </div>
    `).join('');
  }

  function rebuildEditor() {
    const current = collectSteps();
    editorOverlay.querySelector('#steps-container').innerHTML = buildStepsHtml(current);
  }

  function collectSteps() {
    const rows = editorOverlay.querySelectorAll('.step-editor-row');
    return Array.from(rows).map(row => {
      const name = row.querySelector('.step-name-input').value.trim() || 'ขั้นตอน';
      const subs = Array.from(row.querySelectorAll('.subtask-input'))
        .map(inp => inp.value.trim()).filter(Boolean);
      const idx = Number(row.dataset.stepIdx);
      return { ...steps[idx], name, subtasks: subs };
    });
  }

  const COLORS = ['#00d4ff','#ec4899','#f59e0b','#10d98a','#7c3aed','#ef4444','#06b6d4','#84cc16'];

  editorOverlay.innerHTML = `
    <div class="modal-box" style="max-width:560px;max-height:88vh;">
      <div class="modal-header">
        <div class="modal-title">${isNew ? '➕ สร้างประเภทงานใหม่' : '✏ แก้ไข: ' + existing.label}</div>
        <button class="modal-close" id="close-editor">✕</button>
      </div>
      <div class="modal-body">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">ชื่อประเภทงาน *</label>
            <input type="text" id="jt-label" class="form-input"
              value="${existing?.label || ''}" placeholder="เช่น Video Production">
          </div>
          <div class="form-group">
            <label class="form-label">สี</label>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
              ${COLORS.map(c => `
                <div class="color-swatch" data-color="${c}"
                  style="width:24px;height:24px;border-radius:50%;background:${c};cursor:pointer;
                  border:2px solid ${(existing?.color||'#00d4ff')===c?'white':'transparent'};
                  transition:border-color 0.15s;">
                </div>
              `).join('')}
            </div>
            <input type="hidden" id="jt-color" value="${existing?.color || '#00d4ff'}">
          </div>
        </div>

        <div style="margin-top:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <label class="form-label" style="margin:0;">ขั้นตอน (Steps)</label>
            <button class="btn btn-secondary" data-action="add-step"
              style="font-size:11px;padding:5px 12px;">+ เพิ่ม Step</button>
          </div>
          <div id="steps-container" style="display:flex;flex-direction:column;gap:12px;
            max-height:340px;overflow-y:auto;padding-right:4px;">
            ${buildStepsHtml(steps)}
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" id="cancel-editor">ยกเลิก</button>
        <button class="btn btn-primary" id="save-jt">✓ บันทึก</button>
      </div>
    </div>
  `;

  // Color swatches
  editorOverlay.querySelectorAll('.color-swatch').forEach(sw => {
    sw.addEventListener('click', () => {
      editorOverlay.querySelectorAll('.color-swatch').forEach(s => s.style.borderColor = 'transparent');
      sw.style.borderColor = 'white';
      editorOverlay.querySelector('#jt-color').value = sw.dataset.color;
    });
  });

  // Close
  const close = () => editorOverlay.remove();
  editorOverlay.querySelector('#close-editor').addEventListener('click', close);
  editorOverlay.querySelector('#cancel-editor').addEventListener('click', close);
  editorOverlay.addEventListener('click', e => { if (e.target === editorOverlay) close(); });

  // Dynamic step/subtask actions
  editorOverlay.addEventListener('click', e => {
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (!action) return;

    if (action === 'add-step') {
      const current = collectSteps();
      current.push({ id: 's_new_' + Date.now(), name: 'ขั้นตอนใหม่', subtasks: [] });
      steps.splice(0, steps.length, ...current);
      editorOverlay.querySelector('#steps-container').innerHTML = buildStepsHtml(steps);
    }

    if (action === 'remove-step') {
      const idx = Number(e.target.closest('[data-action]').dataset.idx);
      const current = collectSteps();
      current.splice(idx, 1);
      steps.splice(0, steps.length, ...current);
      editorOverlay.querySelector('#steps-container').innerHTML = buildStepsHtml(steps);
    }

    if (action === 'add-sub') {
      const stepIdx = Number(e.target.closest('[data-action]').dataset.step);
      const current = collectSteps();
      current[stepIdx].subtasks.push('');
      steps.splice(0, steps.length, ...current);
      editorOverlay.querySelector('#steps-container').innerHTML = buildStepsHtml(steps);
      // Focus new input
      const rows = editorOverlay.querySelectorAll('.step-editor-row');
      const subs = rows[stepIdx]?.querySelectorAll('.subtask-input');
      subs?.[subs.length - 1]?.focus();
    }

    if (action === 'remove-sub') {
      const stepIdx = Number(e.target.closest('[data-action]').dataset.step);
      const subIdx  = Number(e.target.closest('[data-action]').dataset.sub);
      const current = collectSteps();
      current[stepIdx].subtasks.splice(subIdx, 1);
      steps.splice(0, steps.length, ...current);
      editorOverlay.querySelector('#steps-container').innerHTML = buildStepsHtml(steps);
    }
  });

  // Save
  editorOverlay.querySelector('#save-jt').addEventListener('click', () => {
    const label = editorOverlay.querySelector('#jt-label').value.trim();
    if (!label) { toast('กรุณาใส่ชื่อประเภทงาน', 'error'); return; }
    const color = editorOverlay.querySelector('#jt-color').value;
    const finalSteps = collectSteps().filter(s => s.name);

    if (isNew) {
      Store.addJobType({ label, color, steps: finalSteps });
      toast(`สร้างประเภท "${label}" แล้ว 🎉`, 'success');
    } else {
      Store.updateJobType(typeId, { label, color, steps: finalSteps });
      toast(`อัปเดต "${label}" แล้ว`, 'success');
    }
    close();
    renderJobTypeManager(parentOverlay);
  });
}