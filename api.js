// ─── api.js ─── Supabase Integration ─────────────────────────────────────────
// วิธีเปิดใช้: เปลี่ยน USE_SUPABASE: true แล้วใส่ URL + KEY

const API = (() => {

  const CONFIG = {
    USE_SUPABASE: true,
    SUPABASE_URL: 'https://qmthluystqegljagumgg.supabase.co',  // ← ใส่ของคุณ
    SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFtdGhsdXlzdHFlZ2xqYWd1bWdnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc4MTAyMjEsImV4cCI6MjA5MzM4NjIyMX0.xdjEnkR6XATHnBIV1EvQXb1uCyNmVEWo2LHQRdP_5vY',               // ← ใส่ของคุณ
    TABLE: 'jobs',
  };

  let isOnline = false;
  let syncQueue = JSON.parse(localStorage.getItem('crm_sync_queue') || '[]');

  // ── HEADERS ───────────────────────────────────────────────────────────────
  function headers(extra = {}) {
    // ใช้ token จาก Auth ถ้า login แล้ว มิฉะนั้นใช้ anon key
    const token = (typeof Auth !== 'undefined' && Auth.getToken())
      ? Auth.getToken()
      : CONFIG.SUPABASE_ANON_KEY;
    return {
      'Content-Type': 'application/json',
      'apikey': CONFIG.SUPABASE_ANON_KEY,
      'Authorization': `Bearer ${token}`,
      ...extra,
    };
  }
 
  const BASE = () => `${CONFIG.SUPABASE_URL}/rest/v1/${CONFIG.TABLE}`;
 
  // ── FIELD MAPPING ─────────────────────────────────────────────────────────
  // JS camelCase → Supabase column names (ตรงกับ SQL ที่สร้างไว้)
  function toRow(job) {
    const userId = (typeof Auth !== 'undefined' && Auth.getUser())
      ? (Auth.getUser().user?.id || Auth.getUser().id || null)
      : null;
    return {
      id:           job.id,
      title:        job.title,
      client:       job.client,
      type:         job.type,
      status:       job.status,
      price:        job.price,
      paid:         job.paid,
      deadline:     job.deadline || null,
      notes:        job.notes || '',
      currentStep:  job.currentStep ?? 0,
      steps:        JSON.stringify(job.steps || []),
      createdAt:    job.createdAt || new Date().toISOString(),
      user_id:      userId,
    };
  }
 
  // Supabase row → JS object
  function fromRow(row) {
    let steps = row.steps;
    try {
      if (typeof steps === 'string') steps = JSON.parse(steps);
    } catch { steps = []; }
    if (!Array.isArray(steps)) steps = [];
    return {
      ...row,
      steps,
      currentStep: row.currentStep ?? row["currentStep"] ?? 0,
    };
  }
 
  // สำหรับ PATCH — แปลงเฉพาะ fields ที่ส่งมา
  function toPartialRow(changes) {
    const map = {
      status:      changes.status,
      paid:        changes.paid,
      currentStep: changes.currentStep,
      notes:       changes.notes,
      title:       changes.title,
      client:      changes.client,
      price:       changes.price,
      deadline:    changes.deadline,
      steps:       changes.steps !== undefined ? JSON.stringify(changes.steps) : undefined,
    };
    // ลบ key ที่เป็น undefined ออก
    return Object.fromEntries(Object.entries(map).filter(([, v]) => v !== undefined));
  }
 
  // ── STATUS UI ─────────────────────────────────────────────────────────────
  function setStatus(status) {
    isOnline = status === 'connected';
    const el = document.getElementById('sync-status');
    if (!el) return;
    const map = {
      connected: { color: 'var(--accent-green)', icon: '⬡', text: 'Synced' },
      syncing:   { color: 'var(--accent-amber)', icon: '↻', text: 'Syncing...' },
      offline:   { color: 'var(--text-muted)',   icon: '◌', text: 'Local Mode' },
      error:     { color: 'var(--accent-red)',   icon: '⚠', text: 'Sync Error' },
    };
    const s = map[status] || map.offline;
    el.innerHTML = `
      <span style="width:7px;height:7px;border-radius:50%;background:${s.color};
        display:inline-block;${status==='syncing'?'animation:spin 1s linear infinite':''}">
      </span>
      <span style="color:${s.color}">${s.icon} ${s.text}</span>
    `;
  }
 
  // ── CONNECTION TEST ────────────────────────────────────────────────────────
  async function testConnection() {
    if (!CONFIG.USE_SUPABASE) return false;
    try {
      const res = await fetch(`${BASE()}?limit=1`, {
        headers: headers(),
        signal: AbortSignal.timeout(6000),
      });
      if (res.ok) {
        setStatus('connected');
        return true;
      }
      // 404 = table not found
      const body = await res.text();
      console.error('[API] testConnection failed:', res.status, body);
      setStatus('error');
      if (res.status === 404) {
        toast('ไม่พบตาราง jobs — กรุณารัน SQL Schema ใน Supabase ก่อน', 'error');
      }
      return false;
    } catch (err) {
      console.error('[API] testConnection error:', err);
      setStatus('offline');
      return false;
    }
  }
 
  // ── FETCH ALL ──────────────────────────────────────────────────────────────
  async function fetchJobs() {
    if (!isOnline) return null;
    try {
      setStatus('syncing');
      const res = await fetch(`${BASE()}?select=*&order=createdAt.desc`, {
        headers: headers(),
      });
      if (!res.ok) throw new Error(await res.text());
      const rows = await res.json();
      setStatus('connected');
      return rows.map(fromRow);
    } catch (err) {
      console.error('[API] fetchJobs:', err);
      setStatus('error');
      return null;
    }
  }
 
  // ── UPSERT (INSERT or UPDATE by id) ───────────────────────────────────────
  async function upsertJob(job) {
    const row = toRow(job);
 
    if (!isOnline) {
      queueOp({ type: 'upsert', row });
      return job;
    }
 
    try {
      setStatus('syncing');
      const res = await fetch(BASE(), {
        method: 'POST',
        headers: headers({
          'Prefer': 'resolution=merge-duplicates,return=minimal',
        }),
        body: JSON.stringify(row),
      });
 
      if (!res.ok) {
        const errBody = await res.text();
        console.error('[API] upsertJob error:', res.status, errBody);
        throw new Error(errBody);
      }
 
      setStatus('connected');
      return job;
    } catch (err) {
      console.error('[API] upsertJob failed:', err);
      queueOp({ type: 'upsert', row });
      setStatus('error');
      return job;
    }
  }
 
  // ── PATCH (partial update) ─────────────────────────────────────────────────
  async function updateJob(jobId, changes) {
    const partialRow = toPartialRow(changes);
    if (Object.keys(partialRow).length === 0) return;
 
    if (!isOnline) {
      queueOp({ type: 'update', id: jobId, partialRow });
      return;
    }
 
    try {
      setStatus('syncing');
      const res = await fetch(`${BASE()}?id=eq.${jobId}`, {
        method: 'PATCH',
        headers: headers({ 'Prefer': 'return=minimal' }),
        body: JSON.stringify(partialRow),
      });
 
      if (!res.ok) {
        const errBody = await res.text();
        console.error('[API] updateJob error:', res.status, errBody);
        throw new Error(errBody);
      }
 
      setStatus('connected');
    } catch (err) {
      console.error('[API] updateJob failed:', err);
      queueOp({ type: 'update', id: jobId, partialRow });
      setStatus('error');
    }
  }
 
  // ── DELETE ─────────────────────────────────────────────────────────────────
  async function deleteJob(jobId) {
    if (!isOnline) {
      queueOp({ type: 'delete', id: jobId });
      return;
    }
 
    try {
      setStatus('syncing');
      const res = await fetch(`${BASE()}?id=eq.${jobId}`, {
        method: 'DELETE',
        headers: headers({ 'Prefer': 'return=minimal' }),
      });
 
      if (!res.ok) throw new Error(await res.text());
      setStatus('connected');
    } catch (err) {
      console.error('[API] deleteJob failed:', err);
      queueOp({ type: 'delete', id: jobId });
      setStatus('error');
    }
  }
 
  // ── OFFLINE QUEUE ──────────────────────────────────────────────────────────
  function queueOp(op) {
    syncQueue.push({ ...op, ts: Date.now() });
    localStorage.setItem('crm_sync_queue', JSON.stringify(syncQueue));
    console.warn('[API] Queued offline op:', op.type, op.id || '');
  }
 
  async function flushSyncQueue() {
    if (!isOnline || syncQueue.length === 0) return;
    console.log(`[API] Flushing ${syncQueue.length} queued ops...`);
    const queue = [...syncQueue];
    syncQueue = [];
    localStorage.setItem('crm_sync_queue', '[]');
 
    for (const op of queue) {
      try {
        if (op.type === 'upsert') await upsertJob(op.row);
        if (op.type === 'update') await updateJob(op.id, op.partialRow);
        if (op.type === 'delete') await deleteJob(op.id);
      } catch {
        syncQueue.push(op);
      }
    }
 
    if (syncQueue.length > 0) {
      localStorage.setItem('crm_sync_queue', JSON.stringify(syncQueue));
      toast(`⚠ ยังค้าง sync ${syncQueue.length} รายการ`, 'error');
    } else {
      toast('ซิงค์ข้อมูลสำเร็จ ✓', 'success');
    }
  }
 
  // ── INIT ──────────────────────────────────────────────────────────────────
  async function init() {
    if (!CONFIG.USE_SUPABASE) {
      setStatus('offline');
      return null;
    }
 
    setStatus('syncing');
    const ok = await testConnection();
    if (!ok) return null;
 
    // Flush any queued offline ops first
    await flushSyncQueue();
 
    // Then pull latest data from Supabase
    const jobs = await fetchJobs();
    return jobs; // null = use localStorage
  }
 
  // ── SQL SCHEMA (reference) ─────────────────────────────────────────────────
  // รัน SQL นี้ใน Supabase > SQL Editor:
  /*
  CREATE TABLE IF NOT EXISTS jobs (
    id           TEXT PRIMARY KEY,
    title        TEXT NOT NULL,
    client       TEXT NOT NULL,
    type         TEXT NOT NULL DEFAULT 'design',
    status       TEXT NOT NULL DEFAULT 'backlog',
    price        NUMERIC DEFAULT 0,
    paid         NUMERIC DEFAULT 0,
    deadline     DATE,
    notes        TEXT DEFAULT '',
    "currentStep" INTEGER DEFAULT 0,
    steps        JSONB,
    "createdAt"  TIMESTAMPTZ DEFAULT NOW(),
    "updatedAt"  TIMESTAMPTZ DEFAULT NOW()
  );
 
  ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
  CREATE POLICY "allow_all" ON jobs FOR ALL USING (true) WITH CHECK (true);
 
  CREATE OR REPLACE FUNCTION update_updated_at()
  RETURNS TRIGGER AS $$ BEGIN NEW."updatedAt" = NOW(); RETURN NEW; END; $$ LANGUAGE plpgsql;
  CREATE TRIGGER jobs_updated_at BEFORE UPDATE ON jobs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();
  */
 
  return {
    init, fetchJobs, upsertJob, updateJob, deleteJob,
    flushSyncQueue, setStatus,
    get isOnline() { return isOnline; },
    get config() { return CONFIG; },
  };
})();