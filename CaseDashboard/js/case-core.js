'use strict';


const CURRENT_VERSION = '20261217.02';
const CASE_DASHBOARD_FORBIDDEN = 'บัญชีนี้ไม่มีสิทธิ์เข้า CaseDashboard';
const MAIN_PORTAL_URL = 'https://akra-web.github.io/Main/';
const AUTH_API_URL = 'https://hgxrrskztbpejirrdpbq.supabase.co/functions/v1/auth-api';
const DEFAULT_CASEBOT_ADMIN_URL = 'https://hgxrrskztbpejirrdpbq.supabase.co/functions/v1/case-bot/admin';

const WAREHOUSE_OPTIONS = ['W1', 'W2', 'W3', 'W4', 'W5', 'C1', 'อื่นๆ'];
const CATEGORY_OPTIONS = [
  'เปิดบิลผิดสินค้า', 'จัดสินค้าผิด', 'สลับบิล/สลับลูกค้า', 'สินค้าไม่ครบ/ค้างส่ง',
  'จำนวนเกิน', 'หน่วยหรือขนาดผิด', 'ราคา/ส่วนลดผิด', 'วันหมดอายุไม่ตรงที่แจ้ง',
  'สินค้าหมดอายุ', 'สินค้าเสียหาย', 'ไม่กันสินค้าที่จอง', 'มีสต๊อกแต่หน้าชั้นว่าง',
  'จำนวน/หน่วยไม่ตรง', 'จัดส่ง/จัดบิล', 'สต๊อก/จัดเก็บ', 'บริการลูกค้า',
  'ความสะอาด/พื้นที่', 'การประสานงาน', 'อื่นๆ'
];
const STATUS_LABELS = { open: 'ยังไม่ดำเนินการ', in_progress: 'กำลังดำเนินการ', closed: 'ปิดแล้ว' };
const CASE_TYPE_LABELS = { customer: 'เคสลูกค้า', internal: 'งานภายใน / คลัง' };
const CASE_MODE_LABELS = { follow_up: 'ติดตามงาน', record_only: 'บันทึกเคสปิดจบ' };
const ROLE_LABELS = { owner: 'ผู้รับผิดชอบแก้ไข', reported_actor: 'ผู้ถูกระบุในเหตุการณ์', involved: 'ผู้เกี่ยวข้อง', reporter: 'ผู้แจ้งเรื่อง' };
const BILL_STAGES = [
  { key: 'orderItems', label: 'ลูกค้าสั่ง' },
  { key: 'billItems', label: 'รายการที่เปิดบิล' },
  { key: 'pickedItems', label: 'สินค้าที่จัด' },
  { key: 'checkedItems', label: 'สินค้าที่ตรวจเช็ค' },
  { key: 'deliveredItems', label: 'สินค้าที่ลูกค้าได้รับ' }
];
const AI_ERRORS = {
  billing_inactive: { label: 'รอตรวจสอบ Billing', desc: 'การเรียกเก็บเงินของบริการ AI ยังไม่พร้อม ให้ผู้ดูแลตรวจสอบแล้วทดสอบอีกครั้ง', studio: true },
  quota_exceeded: { label: 'โควตา API ไม่เพียงพอ', desc: 'โควตาหรือเครดิต API ไม่เพียงพอ ให้ผู้ดูแลตรวจสอบการใช้งานแล้วทดสอบอีกครั้ง', studio: true },
  authentication_failed: { label: 'ข้อมูลเชื่อมต่อไม่ผ่าน', desc: 'ผู้ให้บริการ AI ไม่ยอมรับคีย์เชื่อมต่อ ให้ผู้ดูแลตรวจสอบการตั้งค่า API', studio: true },
  permission_denied: { label: 'สิทธิ์ยังไม่พร้อม', desc: 'บัญชี API ยังไม่มีสิทธิ์เรียกใช้งานนี้ ให้ผู้ดูแลตรวจสอบสิทธิ์', studio: true },
  rate_limited: { label: 'รอลองใหม่', desc: 'ผู้ให้บริการจำกัดจำนวนคำขอชั่วคราว รอสักครู่แล้วทดสอบอีกครั้ง' },
  model_unavailable: { label: 'โมเดลยังใช้งานไม่ได้', desc: 'โมเดลที่ตั้งไว้ยังเรียกใช้ไม่ได้ ให้ผู้ดูแลตรวจสอบโมเดล', studio: true },
  timeout: { label: 'การทดสอบหมดเวลา', desc: 'ยังไม่ได้รับผลภายในเวลาที่กำหนด กรุณาทดสอบอีกครั้ง' },
  network_error: { label: 'เชื่อมต่อไม่สำเร็จ', desc: 'ระบบติดต่อบริการ AI ไม่สำเร็จ กรุณาทดสอบอีกครั้งภายหลัง' },
  invalid_response: { label: 'ผลทดสอบยังใช้ไม่ได้', desc: 'AI ส่งผลที่ระบบนำไปใช้ไม่ได้ จึงยังไม่เปิดใช้' },
  refusal: { label: 'AI ยังไม่ประมวลผล', desc: 'AI ไม่ประมวลผลคำขอทดสอบครั้งนี้ จึงยังไม่เปิดใช้' },
  provider_error: { label: 'บริการ AI ขัดข้อง', desc: 'บริการ AI ตอบกลับไม่สำเร็จ กรุณาทดสอบอีกครั้งภายหลัง' },
  configuration_error: { label: 'การตั้งค่ายังไม่ครบ', desc: 'การตั้งค่าบริการ AI ยังไม่ครบ ให้ผู้ดูแลตรวจสอบก่อนทดสอบอีกครั้ง', studio: true }
};

const LINE_COMMANDS = [
  { cat: 'เปิดและบันทึกเคส', cmd: 'เปิดเคส <เรื่องและรายละเอียด>\nคลัง: W3\nผู้รับผิดชอบ: คุณก้อง\nกำหนด: 2026-11-26 17:00', desc: 'แจ้งเรื่องใหม่ที่ต้องติดตามต่อในกลุ่ม' },
  { cat: 'ปิดจบใน 1 ขั้นตอน', cmd: 'บันทึกเคส เคสวางกลิ่น สีสลับที่\nคลัง: W2\nเหตุการณ์: พบขวดกลิ่นวางสลับช่องกับสี\nสาเหตุ: ป้ายตำแหน่งใกล้เคียงกัน\nการแก้ไข: ย้ายกลับช่องและติดป้ายสีชัดเจนแล้ว\nแนวทางป้องกัน: ตรวจเช็คก่อนปิดกะ', desc: 'บันทึกเคสที่แก้ไขเสร็จสมบูรณ์แล้วโดยไม่มีงานค้าง' },
  { cat: 'ปิดจบเคสลูกค้า', cmd: 'บันทึกเคส เคสคืนสินค้า ลูกเกดแคนยอน\nลูกค้า: คุณสมชาย\nสินค้า: ลูกเกดแคนยอน 1 กก.\nการแก้ไข: เปลี่ยนสินค้าที่ถูกต้องให้ลูกค้าเรียบร้อยแล้ว', desc: 'บันทึกเคสลูกค้าที่ดำเนินการเปลี่ยน/คืนเสร็จสิ้นแล้ว' },
  { cat: 'อัปเดตและปิดเคส', cmd: 'อัปเดต CASE-0001 สถานะ: กำลังดำเนินการ; ติดต่อลูกค้ายืนยันวันส่งรอบใหม่แล้ว', desc: 'อัปเดตความคืบหน้าหรือเปลี่ยนวันนัดติดตาม' },
  { cat: 'ปิดเคสพร้อมผล', cmd: 'ปิดเคส CASE-0001 ส่งมอบสินค้าทดแทนให้ลูกค้าครบถ้วนแล้ว', desc: 'ปิดเคสพร้อมระบุผลที่ทำเสร็จแล้วในข้อความเดียว' },
  { cat: 'เรียกดูข้อมูล', cmd: 'ดูเคส CASE-0001', desc: 'เปิดดูการ์ดสรุปและรายละเอียดเคสย้อนหลัง' },
  { cat: 'ดูต้นฉบับ', cmd: 'ดูต้นฉบับ CASE-0001', desc: 'เรียกดูข้อความต้นฉบับที่แจ้งเข้ามาในวันแรก' },
  { cat: 'ดูภาพรวมงาน', cmd: 'เคสค้าง', desc: 'ดูรายการเคสที่ยังไม่ปิดทั้งหมดในกลุ่ม' },
  { cat: 'สรุปประจำวัน', cmd: 'สรุปงานวันนี้', desc: 'สรุปเคสที่มีความเคลื่อนไหวในวันนี้' },
  { cat: 'ถามผู้ช่วย AI', cmd: '@Case-Bot สรุปเคส CASE-0001', desc: 'ให้ AI สรุปสถานะ สาเหตุ และสิ่งที่ต้องติดตามต่อ' },
  { cat: 'ฐานข้อมูลบอต (Bot KB)', cmd: 'ดู SOP-0001', desc: 'เรียกอ่านขั้นตอนมาตรฐานการทำงานในกลุ่ม LINE' },
  { cat: 'คำย่อ & คำถาม', cmd: '@Case-Bot ดูคำย่อ', desc: 'ตรวจสอบคำย่อสินค้าที่บันทึกไว้ (Admin เพิ่ม/ลบผ่าน LINE ได้)' },
  { cat: 'ข้อมูลสมาชิก', cmd: '@Case-Bot ในร้านมีสมาชิกชื่อ พี่นนท์ ไหม', desc: 'ค้นหาสมาชิก เบอร์โทร ที่อยู่จัดส่ง สินค้าประจำ และประวัติเคส' },
  { cat: 'ฝากสั่งสินค้า', cmd: '@Case-Bot พี่นนท์ฝากสั่ง แป้งขนมครก 5 ลัง', desc: 'บันทึกรายการฝากสั่ง พร้อมเด้งเตือนทุก 7 วัน 09:00 น.' },
  { cat: 'คิดน้ำหนักบิล', cmd: 'คิดน้ำหนักบิล', desc: 'ส่งรูปบิลแล้วกด Reply พิมพ์ คิดน้ำหนักบิล เพื่อรวมน้ำหนักเป็น กก.' }
];

const SOP_STARTER_TEMPLATES = {
  wrong_delivery: {
    title: 'ขั้นตอนจัดการเคสส่งสินค้าผิด / สลับบิล',
    category: 'จัดส่ง/จัดบิล',
    keywords: ['ส่งสินค้าผิด', 'สลับบิล', 'เปลี่ยนสินค้า', 'ตรวจบิล 5 ขั้น'],
    content: [
      'วัตถุประสงค์',
      'ใช้เมื่อลูกค้าแจ้งได้รับสินค้าผิดรุ่น ผิดขนาด ผิดยี่ห้อ หรือสลับบิลกับลูกค้ารายอื่น เพื่อเร่งแก้ไขและป้องกันการเกิดซ้ำ',
      '',
      '1. รับเรื่องและตรวจสอบเส้นทางบิล 5 ขั้นทันที (ลูกค้าสั่ง → เปิดบิล → จัดสินค้า → ตรวจเช็ค → ส่งมอบ)',
      '2. ขอรูปถ่ายสินค้าจริงที่ลูกค้าได้รับเทียบกับเลขบิล (เช่น INV-...) เพื่อยืนยันความผิดพลาด',
      '3. ตรวจสอบสต็อกสินค้าที่ถูกต้องในระบบ DATA และจัดเตรียมสินค้าเปลี่ยนให้ลูกค้าภายในรอบส่งถัดไปหรือภายใน 24 ชม.',
      '4. ประสานงานรับสินค้าที่ส่งผิดคืน (หรือรับคืนจากลูกค้าที่สลับบิล) พร้อมอัปเดตสถานะใน Case-Bot',
      '5. เมื่อส่งเปลี่ยนครบถ้วนและตรวจยอดบิลตรงกันแล้ว ให้ปิดเคสพร้อมระบุสาเหตุที่แท้จริง (แคชเชียร์ / จัด / เช็ค)',
      '',
      'ข้อควรระวัง:',
      '- ห้ามปิดเคสจนกว่าสินค้าที่ถูกต้องจะถึงมือลูกค้าและตรวจรับเรียบร้อยแล้ว',
      '- หากเป็นความผิดจากชื่อสินค้าคล้ายกัน ให้เพิ่มคำย่อสินค้าในระบบเพื่อป้องกันเปิดบิลผิดซ้ำ'
    ].join('\n')
  },
  damaged_claim: {
    title: 'ขั้นตอนรับแจ้งเคลมและจัดการสินค้าชำรุดเสียหาย',
    category: 'บริการลูกค้า',
    keywords: ['เคลมสินค้า', 'สินค้าชำรุด', 'แตกเสียหาย', 'ซีลหลวม', 'Vendor'],
    content: [
      'วัตถุประสงค์',
      'ใช้สำหรับเคสสินค้าชำรุด แตกหัก ซีลหลวม หรือเสื่อมสภาพ ทั้งกรณีลูกค้าแจ้งเคลมและพบความเสียหายภายในคลัง',
      '',
      '1. ถ่ายภาพสินค้าที่ชำรุด ฉลากบาร์โค้ด เลขล็อตการผลิต (Lot) และวันหมดอายุ (EXP) เก็บเป็นหลักฐาน',
      '2. ตรวจสอบสินค้าล็อตเดียวกันบนชั้นวางทันที เพื่อคัดแยกสินค้าที่มีความเสี่ยงออกจากพื้นที่ขาย',
      '3. กรณีเคสลูกค้า: พิจารณาเปลี่ยนสินค้าล็อตใหม่ที่สมบูรณ์ให้ลูกค้าทันที หรือทำเรื่องคืนยอดตามเงื่อนไขร้าน',
      '4. กรณีต้องเคลมกับ Vendor / ผู้ผลิต: เปิดเคสติดตามใน Case-Bot ระบุจำนวน มูลค่า และกำหนดติดตามผลเคลม',
      '5. บันทึกผลการชดเชยหรือลดหนี้จาก Vendor เมื่อดำเนินการเสร็จสิ้นก่อนกดปิดเคส',
      '',
      'ข้อควรระวัง:',
      '- การส่งเรื่องแจ้ง Vendor ยังไม่ถือว่าปิดเคส ต้องรอจนได้สินค้าทดแทนหรือใบลดหนี้ครบถ้วน',
      '- เก็บสินค้าชำรุดแยกไว้ในโซนรอเคลม ติดป้ายเลขเคส (CASE-XXXX) ให้ชัดเจน'
    ].join('\n')
  },
  w1_transfer: {
    title: 'ขั้นตอนเบิก-โอนสินค้าจากคลังเข้าหน้าร้าน (W1)',
    category: 'สต๊อก/จัดเก็บ',
    keywords: ['เบิกโอน', 'คลังสินค้า', 'หน้าร้าน', 'W1', 'FEFO'],
    content: [
      'วัตถุประสงค์',
      'มาตรฐานการเบิก-โอนสินค้าจากคลังหลัก (W2–W5) เข้าจุดจำหน่ายหน้าร้าน (W1) ให้จำนวนและล็อตถูกต้องตรงระบบ',
      '',
      '1. ตรวจสอบยอดคงเหลือและตำแหน่งจัดเก็บในระบบ DATA ก่อนออกใบเบิก-โอนสินค้าเข้า W1',
      '2. จัดหยิบสินค้าตามหลัก FEFO / FIFO (นำล็อตที่หมดอายุก่อนหรือเข้าก่อนออกมาจำหน่ายก่อนเสมอ)',
      '3. ตรวจนับจำนวน หน่วยนับ (ชิ้น / แพ็ก / ลัง) และสแกนบาร์โค้ดยืนยัน SKU ก่อนเคลื่อนย้ายออกจากคลังต้นทาง',
      '4. เมื่อสินค้าถึงหน้าร้าน W1 ให้ผู้รับตรวจนับทวนซ้ำ จัดวางให้ตรงป้ายราคาและรหัส SKU บนชั้นวาง',
      '5. บันทึกเอกสารโอนย้ายในระบบให้เสร็จสิ้นภายในกะ หากพบสินค้าขาด/เกินหรือชำรุดให้เปิดเคสใน Case-Bot ทันที',
      '',
      'ข้อควรระวัง:',
      '- ห้ามวางสินค้าคนละขนาดหรือต่างรสชาติปะปนในช่องเดียวกันโดยไม่มีตัวกั้นช่องและป้ายชื่อชัดเจน',
      '- กลุ่มสินค้าแช่เย็น/เบเกอรี่ต้องนำเข้าตู้แช่ W1 ทันทีเพื่อรักษาอุณหภูมิ'
    ].join('\n')
  }
};

// ===== Safe Storage & URL Helpers =====
const safeStorage = (function () {
  const mem = new Map();
  return {
    getItem(key) {
      try { return window.localStorage.getItem(key); } catch (_) { return mem.get(key) ?? null; }
    },
    setItem(key, val) {
      const s = String(val);
      try { window.localStorage.setItem(key, s); mem.delete(key); } catch (_) { mem.set(key, s); }
    },
    removeItem(key) {
      try { window.localStorage.removeItem(key); mem.delete(key); } catch (_) { mem.delete(key); }
    }
  };
})();

function isLocalHost() {
  return ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
}

function isLocalDemo() {
  if (window.AkraModule?.embedded) return false;
  const p = new URLSearchParams(window.location.search);
  return isLocalHost() && (p.get('demo') === '1' || p.get('fixture') === '1' || p.get('mock') === '1') && !p.has('sso');
}

function resolveCaseBotAdminUrl() {
  if (isLocalHost()) {
    const override = new URLSearchParams(window.location.search).get('api');
    if (override) {
      try {
        const u = new URL(override);
        if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
      } catch (_) {}
    }
  }
  return DEFAULT_CASEBOT_ADMIN_URL;
}

const CASEBOT_ADMIN_URL = resolveCaseBotAdminUrl();
const CASEBOT_MEMBERS_HUB_URL = new URL('./staff/members-hub', CASEBOT_ADMIN_URL).href;
const CASEBOT_MEMBER_DETAIL_URL = new URL('./staff/member-detail', CASEBOT_ADMIN_URL).href;
const CASEBOT_MEMBER_PRODUCT_BILLS_URL = new URL('./staff/member-product-bills', CASEBOT_ADMIN_URL).href;
const CASEBOT_MEMBER_INQUIRIES_URL = new URL('./staff/member-inquiries', CASEBOT_ADMIN_URL).href;
const CASEBOT_LOW_STOCK_URL = new URL('./staff/low-stock', CASEBOT_ADMIN_URL).href;
const CASEBOT_DAMAGE_CLAIMS_URL = new URL('./staff/damage-claims', CASEBOT_ADMIN_URL).href;
const CASEBOT_ADMIN_DM_URL = new URL('./admin/dm', CASEBOT_ADMIN_URL).href;

const ADMIN_DM_CAPABILITY_DEFS = [
  {
    key: 'store_read',
    label: 'ค้นหาสินค้า / ตำแหน่ง / SOP',
    desc: 'ดูข้อมูลสินค้า ตำแหน่งจัดเก็บ เอกสาร SOP และสถานะระบบแบบอ่านอย่างเดียว'
  },
  {
    key: 'ai_tool_router',
    label: 'ผู้ช่วย AI อ่านข้อมูล (Q&A + รูปภาพ)',
    desc: 'ตอบคำถามอัจฉริยะและอ่านรูปภาพสินค้า/บิลแบบอ่านอย่างเดียวในแชต 1:1'
  },
  {
    key: 'pospos_stock',
    label: 'สต็อก POSPOS & DOH',
    desc: 'ตรวจสอบสต็อกคงเหลือ ประวัติรับเข้า (PO/GR) และจำนวนวันคงเหลือ'
  },
  {
    key: 'pospos_member_history',
    label: 'ประวัติสมาชิก / คะแนน',
    desc: 'ดูประวัติการซื้อ คะแนนสะสม และรายการสั่งจองของสมาชิก'
  },
  {
    key: 'test_case_full_analytics',
    label: 'ยอดขายบาท & ราคาขายจริงในบิล',
    desc: 'ค่าเริ่มต้น: เปิด · ดูยอดขายบาทและราคาขายจริงในบิล (ไม่รวมต้นทุน/กำไร/GP)'
  },
  {
    key: 'dm_cost_profit',
    label: 'ต้นทุน / กำไร / GP (1:1)',
    desc: 'ค่าเริ่มต้น: เปิด · ดูต้นทุนสินค้า แจ้งเตือนต้นทุน PO กำไรขั้นต้น และ %GP เฉพาะแชต 1:1'
  },
  {
    key: 'unrestricted_owner',
    label: 'ข้อมูลติดต่อลูกค้า (PII)',
    desc: 'ค่าเริ่มต้น: ปิด · อนุญาตให้แสดงเบอร์โทร ที่อยู่จัดส่ง และพิกัดแผนที่ของลูกค้า',
    warningBadge: 'PII · ระวัง'
  }
];
const ADMIN_DM_DEFAULT_CAPABILITIES = [
  'store_read',
  'ai_tool_router',
  'pospos_stock',
  'pospos_member_history',
  'test_case_full_analytics',
  'dm_cost_profit'
];
const ADMIN_DM_CAPABILITY_ALLOWLIST = new Set(ADMIN_DM_CAPABILITY_DEFS.map(c => c.key));

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);
}

function safeHttpUrl(value, allowRelative = false) {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.username || u.password) return null;
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.href;
  } catch (_) {}
  return null;
}

function makeIdempotencyKey(intentRef, payload) {
  const fp = JSON.stringify(payload);
  if (!intentRef.current || intentRef.current.fp !== fp) {
    const id = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `web-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    intentRef.current = { fp, key: id };
  }
  return intentRef.current.key;
}

const thDateTimeFormat = new Intl.DateTimeFormat('th-TH', {
  timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});
const thTimeOnlyFormat = new Intl.DateTimeFormat('th-TH', {
  timeZone: 'Asia/Bangkok',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});
const thLongDateTimeFormat = new Intl.DateTimeFormat('th-TH', {
  timeZone: 'Asia/Bangkok',
  day: 'numeric', month: 'short', year: 'numeric',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});
const thShortDateFormat = new Intl.DateTimeFormat('th-TH', {
  timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', year: 'numeric'
});
const svBangkokInputFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Bangkok',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});
const bkkYearFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Bangkok', year: 'numeric'
});
const bkkYearMonthFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit'
});
const thPointsFormat = new Intl.NumberFormat('th-TH', { maximumFractionDigits: 2 });
const thBahtFormat = new Intl.NumberFormat('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function formatDate(iso, timeOnly = false) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return (timeOnly ? thTimeOnlyFormat : thDateTimeFormat).format(d);
}

function formatLongDate(iso) {
  if (!iso) return 'ไม่ระบุเวลา';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'ไม่ระบุเวลา';
  return thLongDateTimeFormat.format(d);
}

function formatIncidentDate(val) {
  if (!val) return 'ยังไม่ระบุ';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return String(val);
  const d = new Date(`${val}T00:00:00+07:00`);
  if (Number.isNaN(d.getTime())) return val;
  return thShortDateFormat.format(d);
}

function toBangkokInputDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return svBangkokInputFormat.format(d).replace(' ', 'T');
}

function fromBangkokInputDate(val) {
  if (!val) return null;
  const d = new Date(`${val}:00+07:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function isOverdue(item) {
  if (!item || item.status === 'closed' || item.caseMode === 'record_only' || !item.dueAt) return false;
  const dueMs = typeof item._dueMs === 'number' ? item._dueMs : Date.parse(item.dueAt);
  return Number.isFinite(dueMs) && dueMs < Date.now();
}

function overdueDaysLabel(item) {
  if (!isOverdue(item)) return '';
  const dueMs = typeof item._dueMs === 'number' ? item._dueMs : Date.parse(item.dueAt);
  const diffHours = Math.max(1, Math.floor((Date.now() - dueMs) / 3600000));
  if (diffHours < 24) return `เกิน ${diffHours} ชม.`;
  return `เกิน ${Math.floor(diffHours / 24)} วัน`;
}

function caseStatusBadgeText(item) {
  if (item.caseMode === 'record_only' && item.status === 'closed') return 'บันทึกเคสปิดจบแล้ว';
  return STATUS_LABELS[item.status] || item.status;
}

function hasAdminRole(user) {
  const roles = Array.isArray(user?.roles) ? user.roles.map(r => String(r).trim().toUpperCase()) : [];
  return roles.some(r => ['ADMIN', 'MANAGER', 'SUPERVISOR'].includes(r));
}

function isExactAdminUser(user) {
  const roles = Array.isArray(user?.roles) ? user.roles.map(r => String(r).trim().toUpperCase()) : [];
  return roles.includes('ADMIN');
}

function aiStatusView(sys) {
  const providerLabel = sys?.aiProvider === 'gemini' ? 'Gemini' : sys?.aiProvider === 'openai' ? 'OpenAI' : null;
  if (!sys) return { ready: false, label: 'กำลังตรวจสอบ', desc: 'รอโหลดสถานะ AI', providerLabel, helpHref: null };
  if (!sys.aiConfigured) return { ready: false, label: 'รอตั้งค่า AI', desc: 'ยังไม่ได้ตั้งค่าการเชื่อมต่อ AI สำหรับ Case-Bot', providerLabel, helpHref: null };
  const errCode = sys.aiLastErrorCode && Object.hasOwn(AI_ERRORS, sys.aiLastErrorCode) ? sys.aiLastErrorCode : null;
  if (sys.aiReady === true && sys.aiEnabled === true && !sys.aiLastErrorCode) {
    return { ready: true, label: 'พร้อมใช้งาน', desc: 'เชื่อมต่อและทดสอบสำเร็จ พร้อมสรุปเคสและตอบคำถามในกลุ่ม LINE', providerLabel, helpHref: null };
  }
  if (errCode) {
    const info = AI_ERRORS[errCode];
    let helpHref = null;
    if (info.studio && providerLabel === 'Gemini') helpHref = 'https://aistudio.google.com/apikey';
    if (errCode === 'billing_inactive' && providerLabel === 'OpenAI') helpHref = 'https://platform.openai.com/settings/organization/billing';
    return { ready: false, label: info.label, desc: info.desc, providerLabel, helpHref };
  }
  return {
    ready: false,
    label: sys.aiEnabled ? 'รอตรวจการเชื่อมต่อ' : 'รอทดสอบและเปิดใช้',
    desc: 'ตั้งค่าแล้ว กรุณากดทดสอบการเชื่อมต่อเพื่อเปิดใช้งาน AI',
    providerLabel, helpHref: null
  };
}

// ===== Version Guard =====
const AppVersionGuard = (function () {
  const MIN_CHECK_INTERVAL_MS = 60 * 1000;
  let stale = false, started = false, inFlight = null, lastCheckedAt = 0;
  async function fetchRemoteVersion() {
    if (isLocalDemo() || window.location.protocol === 'file:') return null;
    try {
      const res = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) return null;
      const data = await res.json();
      return data?.version ? String(data.version) : null;
    } catch (_) { return null; }
  }
  function showBanner() {
    if (document.getElementById('avg-banner')) return;
    const bar = document.createElement('div');
    bar.id = 'avg-banner';
    bar.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:9998;background:#ea580c;color:#fff;padding:10px 16px;display:flex;gap:12px;align-items:center;justify-content:center;font-weight:700;font-size:13px;box-shadow:0 4px 16px rgba(0,0,0,.2)';
    const msg = document.createElement('span');
    msg.textContent = 'พบ CaseDashboard เวอร์ชันใหม่ กดอัปเดตเมื่อพร้อม';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'รีโหลดอัปเดต';
    btn.style.cssText = 'border:0;border-radius:8px;padding:6px 14px;background:#fff;color:#ea580c;font-weight:800;cursor:pointer';
    btn.addEventListener('click', () => {
      const u = new URL(window.location.href);
      u.searchParams.set('update', String(Date.now()));
      window.location.replace(u.toString());
    });
    bar.append(msg, btn);
    document.body.appendChild(bar);
  }
  function check({ force = false } = {}) {
    if (stale) return Promise.resolve(false);
    if (inFlight) return inFlight;
    const now = Date.now();
    if (!force && lastCheckedAt && (now - lastCheckedAt) < MIN_CHECK_INTERVAL_MS) {
      return Promise.resolve(true);
    }
    inFlight = (async () => {
      lastCheckedAt = Date.now();
      const remote = await fetchRemoteVersion();
      if (remote && remote !== CURRENT_VERSION) { stale = true; showBanner(); return false; }
      return true;
    })().finally(() => { inFlight = null; });
    return inFlight;
  }
  function start() {
    if (started || isLocalDemo() || window.location.protocol === 'file:') return;
    started = true;
    const scheduleWakeCheck = () => {
      if (document.visibilityState === 'visible') void check();
    };
    window.setTimeout(() => void check({ force: true }), 10000);
    window.setInterval(() => void check(), 5 * 60 * 1000);
    document.addEventListener('visibilitychange', scheduleWakeCheck);
    window.addEventListener('focus', scheduleWakeCheck);
  }
  return { start, check };
})();

// ===== Demo Mock Store (?demo=1 on localhost ONLY — lazy-loaded) =====
let demoStore = null;
let demoStorePromise = null;
function ensureDemoStore() {
  if (demoStore) return Promise.resolve(demoStore);
  if (typeof window.createCaseDashboardDemoStore === 'function') {
    demoStore = window.createCaseDashboardDemoStore({ isOverdue, warehouseOptions: WAREHOUSE_OPTIONS });
    return Promise.resolve(demoStore);
  }
  if (demoStorePromise) return demoStorePromise;
  demoStorePromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `js/demo-store.js?v=${encodeURIComponent(CURRENT_VERSION)}`;
    script.async = true;
    script.onload = () => {
      if (typeof window.createCaseDashboardDemoStore !== 'function') {
        demoStorePromise = null;
        reject(new Error('โหลดชุดข้อมูลทดสอบไม่สำเร็จ'));
        return;
      }
      demoStore = window.createCaseDashboardDemoStore({ isOverdue, warehouseOptions: WAREHOUSE_OPTIONS });
      resolve(demoStore);
    };
    script.onerror = () => {
      demoStorePromise = null;
      reject(new Error('ไม่สามารถโหลดไฟล์ js/demo-store.js ได้'));
    };
    document.head.appendChild(script);
  });
  return demoStorePromise;
}

// ===== App State =====
const mobileMq = typeof window.matchMedia === 'function'
  ? window.matchMedia('(max-width: 767px)')
  : { matches: window.innerWidth < 768 };
const CASES_WINDOW_STEP = 50;
const MEMBER_PRODUCTS_WINDOW_STEP = 40;

const state = {
  token: '',
  user: null,
  demo: false,
  activeTab: 'cases',
  loading: false,
  error: null,
  refreshedAt: null,
  dashboard: null,
  filters: {
    query: '',
    status: 'all',
    caseType: 'all',
    caseMode: 'all',
    warehouse: 'all',
    category: 'all',
    sort: 'updated_desc'
  },
  casesVisibleLimit: CASES_WINDOW_STEP,
  casesFilterKey: '',
  casesViewDirty: false,
  viewMode: mobileMq.matches ? 'cards' : 'table',
  viewModeTouched: false,
  detailCode: null,
  detailData: null,
  detailLoading: false,
  detailError: null,
  detailController: null,
  detailSeq: 0,
  sops: { items: [], total: 0, query: '', status: 'active', category: 'all', loading: false, loaded: false, error: null, controller: null, requestSeq: 0 },
  review: { mode: 'all', items: [], summary: null, nextCursor: null, loading: false, loaded: false, error: null, controller: null, summaryController: null, requestSeq: 0 },
  aliases: { items: [], query: '', loading: false, loaded: false, error: null, controller: null, suggestController: null, requestSeq: 0 },
  members: {
    view: 'all',
    query: '',
    statusTag: 'all',
    customerTag: 'all',
    sortBy: 'default',
    sortDir: 'asc',
    openHeaderFilter: null,
    preorderStatus: 'open',
    inquiryStatus: 'all',
    offset: 0,
    limit: 20,
    nextOffset: null,
    allTotal: 0,
    total: 0,
    items: [],
    optionItems: [],
    followupItems: [],
    availableTags: [],
    preorders: [],
    inquiries: [],
    lastSyncedAt: null,
    freshness: 'unknown',
    dataCoverage: null,
    showAdminSpend: false,
    minMonthlyBaht: null,
    minDaysAbsent: null,
    churnBarOpen: false,
    lastFetchedChurnKey: '|',
    toolbarDirty: false,
    loading: false,
    loaded: false,
    loadedView: null,
    error: null,
    detailId: null,
    detailTab: 'overview',
    productFilter: 'all',
    productSearch: '',
    productVisibleLimit: MEMBER_PRODUCTS_WINDOW_STEP,
    productFilterKey: '',
    detail: null,
    detailLoading: false,
    detailError: null,
    productBills: {
      open: false,
      view: 'list',
      memberId: null,
      memberLabel: '',
      sku: null,
      productName: '',
      unit: null,
      items: [],
      total: 0,
      offset: 0,
      limit: 50,
      nextOffset: null,
      loading: false,
      error: null,
      canViewAdminSpend: false,
      billCode: null,
      billDetail: null,
      detailLoading: false,
      detailError: null
    },
    hubController: null,
    detailController: null,
    pbListController: null,
    pbDetailController: null,
    requestSeq: 0,
    detailSeq: 0,
    pbListSeq: 0,
    pbDetailSeq: 0
  },
  lowStock: {
    status: 'all',
    query: '',
    page: 1,
    pageSize: 20,
    total: 0,
    readOnly: true,
    sourceSyncedAt: null,
    sourceFresh: null,
    maxAgeMinutes: null,
    counts: { all: 0, out: 0, low: 0, clear: 0, unresolved: 0 },
    items: [],
    loading: false,
    loaded: false,
    viewDirty: false,
    error: null,
    errorKind: null,
    controller: null,
    requestSeq: 0
  },
  damageClaims: {
    subtab: 'damaged',
    damagedQuery: '',
    damagedVendor: '',
    damagedStatus: 'all',
    claimsQuery: '',
    claimFilter: 'all',
    policyQuery: '',
    asOfBkk: null,
    canWrite: false,
    kpi: null,
    damagedItems: [],
    claimBills: [],
    vendorPolicies: [],
    loading: false,
    loaded: false,
    viewDirty: false,
    error: null,
    errorKind: null,
    controller: null,
    requestSeq: 0,
    epoch: 0,
    openForm: null,
    expanded: new Set(),
    saving: false,
    editingPolicyId: null
  },
  adminDm: {
    actorUserId: null,
    admins: [],
    availableCapabilities: [],
    serverNow: null,
    clockOffsetMs: 0,
    loading: false,
    loaded: false,
    error: null,
    forbidden: false,
    controller: null,
    requestSeq: 0,
    generation: 0,
    savingTargetIds: new Set(),
    ephemeralPairing: null,
    countdownTimer: null
  },
  accessGeneration: 0,
  dashboardRequest: 0,
  dashboardController: null,
  editingCase: null,
  closingCase: null,
  closeToken: null,
  closeResolution: '',
  editingSop: null,
  editingAlias: null,
  confirmAction: null,
  sopDetailCode: null,
  sopDetailData: null,
  sopHistoryData: null,
  sopDetailTab: 'content',
  sopDetailController: null,
  sopDetailSeq: 0,
  sopHistoryController: null,
  sopHistorySeq: 0,
  recordTemplate: 'customer',
  lastFocused: null
};

const intents = {
  caseForm: { current: null },
  recordForm: { current: null },
  closeReq: { current: null },
  closeConfirm: { current: null },
  sopForm: { current: null },
  sopArchive: { current: null }
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
let caseSearchTimer = null;
let aliasSearchTimer = null;
let mdProductSearchTimer = null;
let memberSearchTimer = null;
let memberChurnTimer = null;
let lowStockSearchTimer = null;
