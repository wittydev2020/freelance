# Project Name: Freelance Mini CRM (SPA Vanilla JS)

## 1. Project Overview
ระบบจัดการคิวงาน (Mini CRM) สำหรับ Freelance เพื่อติดตามสถานะงาน, ขั้นตอนการทำงาน (Timeline), และสถานะการเงิน โดยเน้นความง่ายในการใช้งานผ่านระบบ Kanban Board

### Key Goals:
- เป็น Single Page Application (SPA) ด้วย Vanilla JavaScript (No Framework)
- รองรับ Responsive Design และ Touch Event สำหรับมือถือ/แท็บเล็ต
- ระบบ Workflow/Timeline ปรับเปลี่ยนตามประเภทงาน (Customizable Steps)
- ติดตามการจ่ายเงิน (Price vs Paid) และระบบแจ้งเตือน Deadline

---

## 2. Technical Stack
- **Frontend:** HTML5, Tailwind CSS (via CDN), Vanilla JavaScript (ES6+)
- **Storage/Database:** Supabase (PostgreSQL) - *เตรียมโครงสร้างเผื่อไว้*
- **Libraries:** SortableJS (สำหรับ Drag & Drop ที่รองรับ Touch)

---

## 3. System Architecture & File Structure
แอปพลิเคชันจะถูกแบ่งเป็นโมดูลเพื่อความง่ายในการบำรุงรักษา:
- `index.html`: Main container และจุดเชื่อมต่อไฟล์ทั้งหมด
- `app.js`: Main controller และ App Initialization
- `store.js`: Global State Management (เก็บข้อมูลงาน, เงื่อนไขการค้นหา, และ Config)
- `api.js`: ฟังก์ชันสำหรับการเชื่อมต่อฐานข้อมูล (CRUD Operations)
- `router.js`: จัดการการเปลี่ยนหน้า/มุมมอง (View Switching Logic)
- `ui-components.js`: ฟังก์ชัน Render UI ต่างๆ (Kanban, Timeline, Modal, SearchBar)
- `style.css`: Custom styles เพิ่มเติมจาก Tailwind

---

## 4. Development Rules (Strict Guidelines)
**กรุณาปฏิบัติตามกฎนี้อย่างเคร่งครัดในทุกขั้นตอน:**
1. **Pre-Coding Brief:** ก่อนการแก้ไขหรือสร้างโค้ดใหม่ ให้ระบุว่า "ไฟล์ไหนจะถูกแก้ไข" และ "ไฟล์ไหนจะถูกสร้างใหม่"
2. **Post-Coding Summary:** หลังส่งโค้ดเสร็จ ให้สรุปว่า "เพิ่มฟังก์ชันอะไรไปบ้าง" และ "กระทบส่วนไหนของแอปเดิม"
3. **Preserve Code:** ห้ามลบโค้ดเดิมโดยไม่จำเป็น หากต้องเปลี่ยน Logic ให้ใช้การคอมเมนต์โค้ดเก่าหรืออธิบายเหตุผล
4. **Responsive First:** โค้ด UI ทั้งหมดต้องรองรับมือถือ (Mobile-friendly)

---

## 5. Implementation Phases

### Phase 1: Foundation & State Setup
- สร้าง `index.html` พร้อม Layout หลัก (Sidebar, Search Area, Main Content Area)
- สร้าง `store.js` พร้อม Mockup Data ของ **Job Types** และ **Job Items**
    - *Default Job Types:*
        - 'Design': [บรีฟ, ร่างแบบ, แก้ไข, ส่งมอบ]
        - 'Development': [วิเคราะห์, เขียนโค้ด, ทดสอบ, ขึ้นระบบ]

### Phase 2: Search, Filter & Pagination
- สร้างระบบ **Search Bar** ที่กรองข้อมูลจาก `store.js` ได้แบบ Real-time
- เพิ่มเงื่อนไข Filter ตามสถานะการเงิน (จ่ายครบ/ค้างชำระ)
- ทำระบบ Pagination หรือ "Load More" เมื่อจำนวนงานในการ์ดมีมากเกินไป

### Phase 3: Kanban & Timeline Progress
- สร้างหน้า Kanban Board ที่แยก Column ตามสถานะ (To-Do, Doing, Done)
- ในแต่ละการ์ดงาน (Job Card) ให้แสดง:
    - ชื่อลูกค้า, ความคืบหน้า (Progress Bar), ยอดเงินคงค้าง, และ Deadline
- พัฒนา **Timeline Stepper** ภายในรายละเอียดงานที่เปลี่ยนไปตาม `job_type`

### Phase 4: Job Management & Sub-tasks
- ระบบเพิ่มงานใหม่ (Add Job Modal)
- ระบบจัดการ Sub-tasks ย่อยๆ ในแต่ละขั้นของ Timeline
- Logic การอัปเดตสถานะงานเมื่อ Sub-tasks เสร็จสิ้น

### Phase 5: Touch-friendly Interaction
- ติดตั้ง SortableJS เพื่อให้การลากวางการ์ดใน Kanban รองรับระบบสัมผัส (Touch Screen)

---

## 6. Initial Command
