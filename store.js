// ─── store.js ─── Global State & Data Management ───────────────────────────

const Store = (() => {
  // ── JOB TYPE DEFAULTS ────────────────────────────────────────────────────
  const DEFAULT_JOB_TYPES = {
    design: {
      id: 'design', label: 'Design', color: '#ec4899',
      steps: [
        { id: 's1', name: 'บรีฟ',    subtasks: ['รับ Requirement', 'วิเคราะห์ Target', 'สรุป Brief'] },
        { id: 's2', name: 'ร่างแบบ', subtasks: ['Sketch', 'Wireframe', 'Mockup'] },
        { id: 's3', name: 'แก้ไข',   subtasks: ['รับ Feedback', 'ปรับแก้', 'ส่ง Preview'] },
        { id: 's4', name: 'ส่งมอบ',  subtasks: ['Export Files', 'ส่ง Source', 'ปิดงาน'] },
      ]
    },
    development: {
      id: 'development', label: 'Development', color: '#00d4ff',
      steps: [
        { id: 's1', name: 'วิเคราะห์', subtasks: ['รับ Spec', 'ออกแบบ DB', 'วางแผน Sprint'] },
        { id: 's2', name: 'เขียนโค้ด', subtasks: ['Frontend', 'Backend', 'API Integration'] },
        { id: 's3', name: 'ทดสอบ',    subtasks: ['Unit Test', 'UAT', 'Bug Fix'] },
        { id: 's4', name: 'ขึ้นระบบ', subtasks: ['Deploy Staging', 'Deploy Production', 'Handover'] },
      ]
    },
    marketing: {
      id: 'marketing', label: 'Marketing', color: '#f59e0b',
      steps: [
        { id: 's1', name: 'วางแผน',      subtasks: ['กำหนดเป้าหมาย', 'วิเคราะห์ Audience', 'วางงบ'] },
        { id: 's2', name: 'สร้าง Content', subtasks: ['เขียนคอนเทนต์', 'ออกแบบภาพ', 'ทำวิดีโอ'] },
        { id: 's3', name: 'เผยแพร่',     subtasks: ['โพสต์ Social', 'ยิง Ads', 'ส่ง Email'] },
        { id: 's4', name: 'วิเคราะห์',   subtasks: ['ดู Report', 'สรุปผล', 'ปรับปรุง'] },
      ]
    },
    content: {
      id: 'content', label: 'Content', color: '#10d98a',
      steps: [
        { id: 's1', name: 'รับโจทย์', subtasks: ['กำหนด Topic', 'Research', 'Outline'] },
        { id: 's2', name: 'เขียน',   subtasks: ['Draft', 'Edit', 'Proofread'] },
        { id: 's3', name: 'ส่งมอบ',  subtasks: ['ส่ง Content', 'รับ Feedback', 'ปิดงาน'] },
      ]
    }
  };

  // ── KANBAN COLUMNS ──────────────────────────────────────────────────────
  const COLUMNS = [
    { id: 'backlog', label: 'Backlog', dotClass: 'backlog' },
    { id: 'progress', label: 'In Progress', dotClass: 'progress' },
    { id: 'review', label: 'Review', dotClass: 'review' },
    { id: 'done', label: 'Done', dotClass: 'done' },
  ];

  // ── MOCK DATA ────────────────────────────────────────────────────────────
  function genId() {
    return 'job_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function buildJobSteps(typeId) {
    const typeDef = (state?.jobTypes?.[typeId]) || DEFAULT_JOB_TYPES[typeId];
    if (!typeDef) return [];
    return typeDef.steps.map(step => ({
      ...step,
      id: step.id + '_' + Math.random().toString(36).slice(2, 6),
      subtasks: (step.subtasks || []).map((sub, i) => ({
        id: 'sub_' + i + '_' + Math.random().toString(36).slice(2, 5),
        name: typeof sub === 'string' ? sub : sub.name || '',
        done: false,
      })),
      completed: false,
    }));
  }

  // ── HELPERS ──────────────────────────────────────────────────────────────
  function sanitizeLocalJobs(jobs) {
    if (!Array.isArray(jobs)) return [];
    return jobs.map(job => {
      let steps = job.steps;
      try { if (typeof steps === 'string') steps = JSON.parse(steps); } catch { steps = []; }
      if (!Array.isArray(steps)) steps = [];
      return { ...job, steps, currentStep: job.currentStep ?? 0 };
    });
  }

  // buildJobSteps ใช้ DEFAULT_JOB_TYPES โดยตรง (ก่อน state init)
  function buildJobStepsFromDefaults(typeId) {
    const typeDef = DEFAULT_JOB_TYPES[typeId];
    if (!typeDef) return [];
    return typeDef.steps.map(step => ({
      ...step,
      id: step.id + '_' + Math.random().toString(36).slice(2, 6),
      subtasks: step.subtasks.map((name, i) => ({
        id: 'sub_' + i + '_' + Math.random().toString(36).slice(2, 5),
        name: typeof name === 'string' ? name : name.name || '',
        done: false,
      })),
      completed: false,
    }));
  }

  function getMockJobs() {
    const b = buildJobStepsFromDefaults;
    return [
      {
        id: genId(), title: 'Rebranding Logo & Brand Identity',
        client: 'Artisano Co., Ltd', type: 'design', status: 'progress',
        price: 35000, paid: 17500,
        deadline: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
        createdAt: new Date(Date.now() - 10 * 86400000).toISOString(),
        currentStep: 1, steps: b('design'), notes: 'ลูกค้าต้องการโทนสีน้ำเงิน-ทอง ให้ดูพรีเมียม',
      },
      {
        id: genId(), title: 'E-Commerce Website Full Stack',
        client: 'ShopNow Thailand', type: 'development', status: 'progress',
        price: 120000, paid: 60000,
        deadline: new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10),
        createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
        currentStep: 1, steps: b('development'), notes: 'ระบบ Payment Gateway กับ SCB และ KBank',
      },
      {
        id: genId(), title: 'Social Media Content Pack (30 Posts)',
        client: 'Healthy Life Clinic', type: 'content', status: 'backlog',
        price: 15000, paid: 0,
        deadline: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
        createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        currentStep: 0, steps: b('content'), notes: 'รูปแบบ Infographic + Short-form video',
      },
      {
        id: genId(), title: 'Facebook Ads Campaign Q4',
        client: 'MegaMart Group', type: 'marketing', status: 'review',
        price: 28000, paid: 28000,
        deadline: new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10),
        createdAt: new Date(Date.now() - 30 * 86400000).toISOString(),
        currentStep: 3,
        steps: (() => { const s = b('marketing'); s[0].completed=true; s[1].completed=true; s[2].completed=true; return s; })(),
        notes: 'Budget ทั้งหมด 150,000 บาท',
      },
      {
        id: genId(), title: 'Mobile App UI/UX Design',
        client: 'FinTech Startup XYZ', type: 'design', status: 'backlog',
        price: 55000, paid: 0,
        deadline: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
        createdAt: new Date(Date.now() - 1 * 86400000).toISOString(),
        currentStep: 0, steps: b('design'), notes: 'iOS + Android, ต้องทำ Prototype ด้วย Figma',
      },
      {
        id: genId(), title: 'Company Portfolio Website',
        client: 'Arch Studio 3D', type: 'development', status: 'done',
        price: 45000, paid: 45000,
        deadline: new Date(Date.now() - 10 * 86400000).toISOString().slice(0, 10),
        createdAt: new Date(Date.now() - 45 * 86400000).toISOString(),
        currentStep: 4,
        steps: (() => { const s = b('development'); s.forEach(x => x.completed=true); return s; })(),
        notes: 'ปิดงานแล้ว ลูกค้าพอใจมาก',
      },
      {
        id: genId(), title: 'Brand Guideline Document',
        client: 'Nova Cosmetics', type: 'design', status: 'progress',
        price: 18000, paid: 9000,
        deadline: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
        createdAt: new Date(Date.now() - 8 * 86400000).toISOString(),
        currentStep: 2,
        steps: (() => { const s = b('design'); s[0].completed=true; s[1].completed=true; return s; })(),
        notes: 'ต้องส่งก่อนวันที่ 10 ของเดือน',
      },
      {
        id: genId(), title: 'SEO Content Writing (20 Articles)',
        client: 'Tourism Thailand Blog', type: 'content', status: 'review',
        price: 22000, paid: 11000,
        deadline: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
        createdAt: new Date(Date.now() - 20 * 86400000).toISOString(),
        currentStep: 2,
        steps: (() => { const s = b('content'); s[0].completed=true; s[1].completed=true; return s; })(),
        notes: 'Keyword focus: ท่องเที่ยวไทย, โรงแรมราคาถูก',
      },
    ];
  }

  // ── STATE ────────────────────────────────────────────────────────────────
  let state = {
    jobs: sanitizeLocalJobs(JSON.parse(localStorage.getItem('crm_jobs') || 'null') || getMockJobs()),
    jobTypes: JSON.parse(localStorage.getItem('crm_job_types') || 'null') || DEFAULT_JOB_TYPES,
    columns: COLUMNS,
    filter: { search: '', status: 'all', payment: 'all' },
    pagination: { backlog: 1, progress: 1, review: 1, done: 1 },
    PAGE_SIZE: 5,
    listeners: [],
  };

  // ── PERSISTENCE ──────────────────────────────────────────────────────────
  function persist() {
    localStorage.setItem('crm_jobs', JSON.stringify(state.jobs));
  }
  function persistJobTypes() {
    localStorage.setItem('crm_job_types', JSON.stringify(state.jobTypes));
  }

  // ── รับข้อมูลจาก Supabase ────────────────────────────────────────────────
  function loadRemoteJobs(jobs) {
    state.jobs = sanitizeLocalJobs(jobs);
    persist();
  }

  // ── SUBSCRIBE / NOTIFY ───────────────────────────────────────────────────
  function subscribe(fn) { state.listeners.push(fn); }

  function notify(event, payload) {
    state.listeners.forEach(fn => fn(event, payload));
  }

  // ── GETTERS ──────────────────────────────────────────────────────────────
  function getFilteredJobs() {
    const { search, status, payment } = state.filter;
    return state.jobs.filter(job => {
      // Search
      const matchSearch = !search ||
        job.title.toLowerCase().includes(search.toLowerCase()) ||
        job.client.toLowerCase().includes(search.toLowerCase());

      // Status
      const matchStatus = status === 'all' || job.status === status;

      // Payment / Deadline filter
      const remaining = job.price - job.paid;
      const isPastDeadline = new Date(job.deadline) < new Date() && job.status !== 'done';
      const matchPayment =
        payment === 'all'     ? true :
        payment === 'paid'    ? remaining <= 0 :
        payment === 'unpaid'  ? remaining > 0 :
        payment === 'overdue' ? isPastDeadline : true;

      return matchSearch && matchStatus && matchPayment;
    });
  }

  function getJobsByColumn(colId) {
    return getFilteredJobs().filter(j => j.status === colId);
  }

  function getPagedJobs(colId) {
    const all = getJobsByColumn(colId);
    const page = state.pagination[colId] || 1;
    const start = (page - 1) * state.PAGE_SIZE;
    return {
      jobs: all.slice(start, start + state.PAGE_SIZE),
      total: all.length,
      page,
      totalPages: Math.ceil(all.length / state.PAGE_SIZE) || 1,
    };
  }

  function getJob(id) {
    return state.jobs.find(j => j.id === id);
  }

  function getSummary() {
    const jobs = state.jobs;
    const totalRevenue = jobs.reduce((s, j) => s + j.price, 0);
    const totalPaid = jobs.reduce((s, j) => s + j.paid, 0);
    const activeJobs = jobs.filter(j => j.status !== 'done').length;
    const overdueJobs = jobs.filter(j => {
      return new Date(j.deadline) < new Date() && j.status !== 'done' && (j.price - j.paid) > 0;
    }).length;
    return { totalRevenue, totalPaid, activeJobs, overdueJobs };
  }

  // ── MUTATIONS ────────────────────────────────────────────────────────────
  function addJob(data) {
    const type = data.type || 'design';
    const job = {
      id: genId(),
      title: data.title,
      client: data.client,
      type,
      status: 'backlog',
      price: Number(data.price) || 0,
      paid: Number(data.paid) || 0,
      deadline: data.deadline || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
      currentStep: 0,
      steps: buildJobSteps(type),
      notes: data.notes || '',
    };
    state.jobs.unshift(job);
    persist();
    // ── sync to Supabase ──
    if (typeof API !== 'undefined') API.upsertJob(job);
    notify('jobs_updated', {});
    return job;
  }

  function updateJobStatus(jobId, newStatus) {
    const job = getJob(jobId);
    if (!job) return;
    const oldStatus = job.status;
    job.status = newStatus;
    state.pagination[oldStatus] = 1;
    state.pagination[newStatus] = 1;
    persist();
    // ── sync to Supabase ──
    if (typeof API !== 'undefined') API.updateJob(jobId, { status: newStatus });
    notify('jobs_updated', { jobId, oldStatus, newStatus });
  }

  function updateJobStep(jobId, stepIndex) {
    const job = getJob(jobId);
    if (!job) return;
    job.currentStep = stepIndex;
    job.steps.forEach((s, i) => { s.completed = i < stepIndex; });
    persist();
    // ── sync to Supabase ──
    if (typeof API !== 'undefined') API.updateJob(jobId, { currentStep: stepIndex, steps: job.steps });
    notify('job_updated', { jobId });
  }

  function toggleSubtask(jobId, stepId, subtaskId) {
    const job = getJob(jobId);
    if (!job) return;
    const step = job.steps.find(s => s.id === stepId);
    if (!step) return;
    const sub = step.subtasks.find(s => s.id === subtaskId);
    if (!sub) return;
    sub.done = !sub.done;
    step.completed = step.subtasks.every(s => s.done);
    persist();
    // ── sync to Supabase ──
    if (typeof API !== 'undefined') API.updateJob(jobId, { steps: job.steps });
    notify('job_updated', { jobId });
  }

  function addSubtask(jobId, stepId, name) {
    const job = getJob(jobId);
    if (!job || !name.trim()) return;
    const step = job.steps.find(s => s.id === stepId);
    if (!step) return;
    step.subtasks.push({
      id: 'sub_' + Date.now().toString(36),
      name: name.trim(),
      done: false,
    });
    persist();
    // ── sync to Supabase ──
    if (typeof API !== 'undefined') API.updateJob(jobId, { steps: job.steps });
    notify('job_updated', { jobId });
  }

  function updatePayment(jobId, amount) {
    const job = getJob(jobId);
    if (!job) return;
    job.paid = Math.min(job.price, Math.max(0, Number(amount)));
    persist();
    // ── sync to Supabase ──
    if (typeof API !== 'undefined') API.updateJob(jobId, { paid: job.paid });
    notify('job_updated', { jobId });
  }

  function deleteJob(jobId) {
    const idx = state.jobs.findIndex(j => j.id === jobId);
    if (idx === -1) return;
    state.jobs.splice(idx, 1);
    persist();
    // ── sync to Supabase ──
    if (typeof API !== 'undefined') API.deleteJob(jobId);
    notify('jobs_updated', {});
  }

  function setFilter(key, val) {
    state.filter[key] = val;
    Object.keys(state.pagination).forEach(k => state.pagination[k] = 1);
    notify('filter_changed', {});
  }

  function setPage(colId, page) {
    state.pagination[colId] = page;
    notify('page_changed', { colId });
  }

  // ── JOB TYPE CRUD ─────────────────────────────────────────────────────────
  function addJobType(data) {
    const id = data.label.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '') + '_' + Date.now().toString(36);
    const jobType = {
      id,
      label: data.label.trim(),
      color: data.color || '#00d4ff',
      steps: (data.steps || []).map((s, i) => ({
        id: 's' + (i + 1) + '_' + Math.random().toString(36).slice(2, 5),
        name: s.name.trim(),
        subtasks: (s.subtasks || []).map((name, j) => ({
          id: 'sub_' + j + '_' + Math.random().toString(36).slice(2, 5),
          name: typeof name === 'string' ? name.trim() : name,
          done: false,
        })),
        completed: false,
      })),
    };
    state.jobTypes[id] = jobType;
    persistJobTypes();
    notify('jobtypes_updated', {});
    return jobType;
  }

  function updateJobType(id, data) {
    if (!state.jobTypes[id]) return;
    if (data.label) state.jobTypes[id].label = data.label.trim();
    if (data.color) state.jobTypes[id].color = data.color;
    if (data.steps) {
      state.jobTypes[id].steps = data.steps.map((s, i) => ({
        id: s.id || ('s' + (i + 1) + '_' + Math.random().toString(36).slice(2, 5)),
        name: s.name.trim(),
        subtasks: (s.subtasks || []).map((sub, j) => ({
          id: sub.id || ('sub_' + j + '_' + Math.random().toString(36).slice(2, 5)),
          name: typeof sub === 'string' ? sub.trim() : sub.name?.trim() || sub,
          done: false,
        })),
        completed: false,
      }));
    }
    persistJobTypes();
    notify('jobtypes_updated', {});
  }

  function deleteJobType(id) {
    // ห้ามลบถ้ามีงานใช้อยู่
    const inUse = state.jobs.some(j => j.type === id);
    if (inUse) return { error: 'มีงานที่ใช้ประเภทนี้อยู่ ไม่สามารถลบได้' };
    delete state.jobTypes[id];
    persistJobTypes();
    notify('jobtypes_updated', {});
    return { ok: true };
  }

  // ── PUBLIC API ───────────────────────────────────────────────────────────
  return {
    getFilteredJobs, getJobsByColumn, getPagedJobs, getJob, getSummary,
    addJob, updateJobStatus, updateJobStep, toggleSubtask, addSubtask,
    updatePayment, deleteJob, loadRemoteJobs,
    addJobType, updateJobType, deleteJobType,
    setFilter, setPage, subscribe,
    get filter() { return state.filter; },
    get columns() { return COLUMNS; },
    get jobTypes() { return state.jobTypes; },
    get pagination() { return state.pagination; },
    get PAGE_SIZE() { return state.PAGE_SIZE; },
  };
})();