(function (global) {
  'use strict';

  const DEFAULT_WAREHOUSE_OPTIONS = ['W1', 'W2', 'W3', 'W4', 'W5', 'C1', 'อื่นๆ'];
  function defaultIsOverdue(item) {
    return Boolean(
      item && item.status !== 'closed' && item.caseMode !== 'record_only'
      && item.dueAt && new Date(item.dueAt).getTime() < Date.now()
    );
  }

  function createCaseDashboardDemoStore(options = {}) {
    const isOverdue = typeof options.isOverdue === 'function' ? options.isOverdue : defaultIsOverdue;
    const WAREHOUSE_OPTIONS = Array.isArray(options.warehouseOptions) && options.warehouseOptions.length
      ? options.warehouseOptions
      : DEFAULT_WAREHOUSE_OPTIONS;
    const now = Date.now();
    const isoOffset = (hours) => new Date(now + hours * 3600_000).toISOString();
    const cases = [
      {
        code: 'CASE-0001',
        title: 'ลูกค้าสั่งลูกเกดแคนยอน 1 กก. แต่เปิดบิลเป็นลูกเกดดำเม็ดเล็ก',
        description: 'คุณสมชายโทรแจ้งว่าได้รับลูกเกดดำเม็ดเล็กแทนลูกเกดแคนยอน 1 กก. (5 ถุง) จากบิลรอบเช้า ต้องการเปลี่ยนให้ตรงตามที่สั่งภายในรอบพรุ่งนี้',
        warehouse: 'W1',
        category: 'เปิดบิลผิดสินค้า',
        status: 'open',
        caseType: 'customer',
        caseMode: 'follow_up',
        customerName: 'คุณสมชาย · ร้านเบเกอรี่สุขุมวิท',
        product: 'ลูกเกดแคนยอน 1 กก. (5 ถุง)',
        occurredOn: new Date(now - 36 * 3600_000).toISOString().slice(0, 10),
        referenceCode: null,
        billRef: 'INV-6911-0814',
        orderItems: 'ลูกเกดแคนยอน 1 กก. × 5 ถุง',
        billItems: 'ลูกเกดดำเม็ดเล็ก 1 กก. × 5 ถุง',
        pickedItems: 'ลูกเกดดำเม็ดเล็ก 1 กก. × 5 ถุง (จัดตรงตามบิลที่เปิด)',
        checkedItems: 'ลูกเกดดำเม็ดเล็ก 1 กก. × 5 ถุง',
        deliveredItems: 'ลูกเกดดำเม็ดเล็ก 1 กก. × 5 ถุง',
        cashierName: 'คุณบี',
        pickerName: 'คุณโต้ง',
        checkerName: 'คุณเมย์',
        rootCause: 'แคชเชียร์เลือก SKU ลูกเกดดำแทนลูกเกดแคนยอน เนื่องจากชื่อค้นหาใกล้เคียงกันและยังไม่มีคำย่อในระบบ',
        causeConfirmed: true,
        ownerName: 'คุณพิมพ์ (หน้าร้าน)',
        dueAt: isoOffset(-18),
        followUpCondition: null,
        waitingOn: 'ลูกค้ายืนยันเวลารับเปลี่ยนสินค้า',
        prevention: 'เพิ่มคำย่อ "ลูกเกดแคนยอน" และตรวจชื่อรุ่นทวนซ้ำกับลูกค้าก่อนบันทึกบิล',
        people: [{ role: 'owner', name: 'คุณพิมพ์ (หน้าร้าน)' }, { role: 'involved', name: 'คุณบี' }],
        summary: 'ลูกค้าได้รับลูกเกดผิดรุ่นจากขั้นเปิดบิล รอคุณพิมพ์นัดเวลานำลูกเกดแคนยอนไปเปลี่ยน',
        createdAt: isoOffset(-34),
        updatedAt: isoOffset(-16),
        version: 2
      },
      {
        code: 'CASE-0002',
        title: 'พาเลทซอสปรุงรสกระแทกชั้นวางคลัง W3 แตกเสียหาย 4 ขวด',
        description: 'ระหว่างลงสินค้าซอสปรุงรสเข้าล็อก W3 พาเลทกระแทกเสาชั้นวาง ทำให้ขวดแก้วแตก 4 ขวด เก็บกวาดพื้นที่เรียบร้อยแล้ว รอประสาน Vendor เคลมสินค้า',
        warehouse: 'W3',
        category: 'สินค้าเสียหาย',
        status: 'in_progress',
        caseType: 'internal',
        caseMode: 'follow_up',
        customerName: null,
        product: 'ซอสปรุงรสฝาเขียว 1 ลิตร',
        occurredOn: new Date(now - 48 * 3600_000).toISOString().slice(0, 10),
        referenceCode: null,
        billRef: null,
        rootCause: 'รถลากพาเลทเลี้ยวแคบบริเวณทางแยกโซน W3',
        causeConfirmed: false,
        ownerName: 'คุณก้อง (คลัง W3)',
        dueAt: isoOffset(-4),
        followUpCondition: null,
        waitingOn: 'รอ Vendor ตอบรับใบเคลมสินค้า',
        prevention: 'ติดกันกระแทกมุมชั้นวาง W3 และตีเส้นแนวเลี้ยวรถลาก',
        people: [{ role: 'owner', name: 'คุณก้อง (คลัง W3)' }, { role: 'reported_actor', name: 'พนักงานจัดส่งภายนอก' }],
        summary: 'เกิดเหตุพาเลทซอสปรุงรสแตก 4 ขวดที่คลัง W3 อยู่ระหว่างรอ Vendor ยืนยันเคลม',
        createdAt: isoOffset(-46),
        updatedAt: isoOffset(-6),
        version: 3
      },
      {
        code: 'CASE-0003',
        title: 'เคสคืนสินค้า ลูกเกดแคนยอน แพ็คสุญญากาศไม่สนิท',
        description: 'ลูกค้าแจ้งพบลูกเกดแคนยอน 2 ถุงซีลหลวม จึงนำมาเปลี่ยนที่หน้าร้าน ตรวจสอบวันหมดอายุและเปลี่ยนล็อตใหม่ให้ลูกค้าเรียบร้อยแล้ว',
        warehouse: 'W1',
        category: 'บริการลูกค้า',
        status: 'closed',
        caseType: 'customer',
        caseMode: 'record_only',
        customerName: 'ร้านขนมบ้านครู',
        product: 'ลูกเกดแคนยอน 500 กรัม (2 ถุง)',
        occurredOn: new Date(now - 72 * 3600_000).toISOString().slice(0, 10),
        billRef: 'INV-6911-0755',
        orderItems: 'ลูกเกดแคนยอน 500 ก. × 2 ถุง',
        billItems: 'ลูกเกดแคนยอน 500 ก. × 2 ถุง',
        pickedItems: 'ลูกเกดแคนยอน 500 ก. × 2 ถุง (ล็อตเก่า)',
        checkedItems: 'ผ่าน',
        deliveredItems: 'ซีลหลวม 2 ถุง',
        rootCause: 'ซีลโรงงานบางล็อตหลวมจากการขนส่งทับซ้อน',
        causeConfirmed: true,
        ownerName: null,
        dueAt: null,
        waitingOn: null,
        resolution: 'เปลี่ยนลูกเกดแคนยอนล็อตใหม่ 2 ถุงที่ซีลสมบูรณ์ให้ลูกค้าเรียบร้อยแล้ว และคัดล็อตที่มีปัญหาออกจากชั้นวางทั้งหมด',
        prevention: 'บีบตรวจความแน่นของถุงสุญญากาศทุกครั้งในขั้นตรวจเช็ค (Checker) ก่อนส่งมอบ',
        noPending: true,
        closedAt: isoOffset(-48),
        createdAt: isoOffset(-50),
        updatedAt: isoOffset(-48),
        version: 1
      },
      {
        code: 'CASE-0004',
        title: 'วางกลิ่น สีสลับที่ บนชั้นวางสินค้าเบเกอรี่ คลัง W2',
        description: 'ตรวจพบขวดกลิ่นวานิลลาและสีผสมอาหารสีแดงวางสลับช่องกันบนเชลฟ์ W2-B4 ระหว่างรอบตรวจนับสต็อกประจำสัปดาห์',
        warehouse: 'W2',
        category: 'สต๊อก/จัดเก็บ',
        status: 'closed',
        caseType: 'internal',
        caseMode: 'record_only',
        product: 'กลิ่นวานิลลา / สีผสมอาหาร 30 มล.',
        occurredOn: new Date(now - 28 * 3600_000).toISOString().slice(0, 10),
        rootCause: 'ป้ายบาร์โค้ดหน้ารางมีขนาดเล็กและไม่มีตัวกั้นช่องระหว่างกลิ่นกับสี',
        causeConfirmed: true,
        ownerName: null,
        dueAt: null,
        waitingOn: null,
        resolution: 'ย้ายจัดเรียงขวดกลิ่นและสีกลับเข้าตำแหน่งที่ถูกต้อง ตรวจนับสต็อกตรงตามระบบทั้ง 2 SKU และติดป้ายสีแยกหมวดหมู่แล้ว',
        prevention: 'ติดตั้งตัวกั้นช่องพลาสติกและขยายป้ายชื่อสินค้าหน้าเชลฟ์ พร้อมให้ผู้จัดสแกนบาร์โค้ดยืนยันทุกครั้ง',
        noPending: true,
        closedAt: isoOffset(-24),
        createdAt: isoOffset(-26),
        updatedAt: isoOffset(-24),
        version: 1
      },
      {
        code: 'CASE-0005',
        title: 'จัดส่งน้ำตาลทรายขาวขาด 2 ถุงจากบิลส่งภาคบ่าย',
        description: 'ลูกค้าตรวจรับหน้างานพบว่าน้ำตาลทรายขาดไป 2 ถุงจากที่เปิดบิล 10 ถุง ตรวจสอบกล้องพบวางตกหล่นที่จุดพักสินค้า C1',
        warehouse: 'C1',
        category: 'สินค้าไม่ครบ/ค้างส่ง',
        status: 'in_progress',
        caseType: 'customer',
        caseMode: 'follow_up',
        customerName: 'คาเฟ่ใบชา',
        product: 'น้ำตาลทรายขาว 1 กก. (ค้าง 2 ถุง)',
        occurredOn: new Date(now - 10 * 3600_000).toISOString().slice(0, 10),
        billRef: 'INV-6911-0891',
        orderItems: 'น้ำตาลทรายขาว 1 กก. × 10 ถุง',
        billItems: 'น้ำตาลทรายขาว 1 กก. × 10 ถุง',
        pickedItems: 'น้ำตาลทรายขาว 1 กก. × 10 ถุง',
        checkedItems: 'นับได้ 8 ถุง (ตกหล่น 2 ถุงที่ C1)',
        deliveredItems: '8 ถุง',
        cashierName: 'คุณฝ้าย',
        pickerName: 'คุณต้น',
        checkerName: 'คุณมด',
        rootCause: 'แยกถุงวางคนละตะกร้าตอนรอขึ้นรถ',
        causeConfirmed: true,
        ownerName: 'คุณแนน (จัดส่ง)',
        dueAt: isoOffset(18),
        waitingOn: 'จัดส่งเพิ่ม 2 ถุงรอบรถเช้าพรุ่งนี้',
        prevention: 'รวมสินค้าบิลเดียวกันในตะกร้าสีเดียวกันและติดป้ายจำนวนถุงรวม',
        people: [{ role: 'owner', name: 'คุณแนน (จัดส่ง)' }],
        createdAt: isoOffset(-9),
        updatedAt: isoOffset(-3),
        version: 2
      },
      {
        code: 'CASE-0006',
        title: 'เครื่องสแกนบาร์โค้ดจุดเช็ค C1 แบตเสื่อม 1 เครื่อง',
        description: 'เครื่องสแกนหมายเลข #04 จุดเช็คสินค้า C1 ชาร์จไม่เข้า ทำให้ต้องสลับใช้เครื่องสำรอง',
        warehouse: 'C1',
        category: 'การประสานงาน',
        status: 'open',
        caseType: 'internal',
        caseMode: 'follow_up',
        product: 'เครื่องสแกนบาร์โค้ดไร้สาย #04',
        occurredOn: new Date(now - 15 * 3600_000).toISOString().slice(0, 10),
        ownerName: 'รอระบุ',
        dueAt: null,
        followUpCondition: 'รอฝ่ายไอทีตรวจสภาพและเบิกแบตเตอรี่ใหม่',
        waitingOn: 'ฝ่ายไอทีตรวจเช็ค',
        createdAt: isoOffset(-15),
        updatedAt: isoOffset(-15),
        version: 1
      }
    ];

    const updatesByCode = {
      'CASE-0001': [
        { id: 'u1', kind: 'created', actorName: 'คุณบี', note: 'เปิดเคสจากสายแจ้งลูกค้า', createdAt: isoOffset(-34) },
        {
          id: 'u2', kind: 'updated', actorName: 'คุณพิมพ์ (หน้าร้าน)',
          note: 'ตรวจสอบบิล INV-6911-0814 และเตรียมลูกเกดแคนยอนสำรองไว้แล้ว รอลูกค้านัดเวลารับ',
          before: { rootCause: null, causeConfirmed: false },
          after: { rootCause: cases[0].rootCause, causeConfirmed: true },
          createdAt: isoOffset(-16)
        }
      ],
      'CASE-0002': [
        { id: 'u3', kind: 'created', actorName: 'คุณก้อง (คลัง W3)', note: 'แจ้งเหตุสินค้าเสียหายขณะลงพาเลท', createdAt: isoOffset(-46) },
        {
          id: 'u4', kind: 'status', actorName: 'คุณก้อง (คลัง W3)',
          note: 'ถ่ายรูปส่งให้ Vendor พิจารณาเคลมแล้ว',
          before: { status: 'open' }, after: { status: 'in_progress' },
          createdAt: isoOffset(-6)
        }
      ],
      'CASE-0003': [
        { id: 'u5', kind: 'recorded', actorName: 'ผู้จัดการทดสอบ (Demo)', note: 'บันทึกเคสปิดจบแล้ว', createdAt: isoOffset(-48) }
      ],
      'CASE-0004': [
        { id: 'u6', kind: 'recorded', actorName: 'คุณก้อง (คลัง W3)', note: 'บันทึกเคสปิดจบแล้ว', createdAt: isoOffset(-24) }
      ]
    };

    const sops = [
      {
        id: 1, code: 'SOP-0001', groupId: 'demo-group',
        title: 'ขั้นตอนรับคืนและเปลี่ยนสินค้าให้ลูกค้า (Return & Exchange)',
        category: 'บริการลูกค้า',
        keywords: ['รับคืน', 'เปลี่ยนสินค้า', 'บิลผิด', 'ลูกเกด'],
        content: 'วัตถุประสงค์\nใช้เมื่อลูกค้าแจ้งได้รับสินค้าผิดรุ่น ชำรุด หรือไม่ครบ\n\n1. ตรวจสอบเลขบิลและรายการสินค้า 5 ขั้น (สั่ง → บิล → จัด → เช็ค → ส่งมอบ)\n2. ถ่ายรูปสินค้าที่ลูกค้าได้รับเทียบกับใบเสร็จ\n3. หากผิดพลาดจากร้าน ให้จัดสินค้าที่ถูกต้องส่งเปลี่ยนทันทีภายใน 24 ชม.\n4. บันทึกใน Case-Bot ด้วยคำสั่ง บันทึกเคส เมื่อเปลี่ยนจบแล้ว หรือ เปิดเคส หากยังรอส่ง',
        sourceUrl: 'https://akra-web.github.io/SOP/',
        status: 'active', version: 2,
        createdAt: isoOffset(-240), updatedAt: isoOffset(-40),
        createdByName: 'ผู้จัดการร้าน', updatedByName: 'คุณพิมพ์ (หน้าร้าน)'
      },
      {
        id: 2, code: 'SOP-0002', groupId: 'demo-group',
        title: 'มาตรฐานจัดวางกลุ่มกลิ่นและสีผสมอาหาร (W2)',
        category: 'สต๊อก/จัดเก็บ',
        keywords: ['วางกลิ่น', 'สีผสมอาหาร', 'W2', 'จัดเรียง'],
        content: '1. แยกโซน "กลิ่นผสมอาหาร" (แถบสีน้ำเงิน) กับ "สีผสมอาหาร" (แถบสีส้ม) ด้วยแผ่นกั้นช่องเสมอ\n2. ตรวจสอบรหัส SKU และสแกนบาร์โค้ดหน้ารางทุกครั้งก่อนเติมสต็อก\n3. ห้ามวางขวดรุ่นเดียวกันแต่คนละสีติดกันโดยไม่มีป้ายกั้น\n\nข้อควรระวัง:\n- ก่อนปิดกะ ให้หัวหน้าคลังเดินตรวจเชลฟ์ W2-B4 วันละ 1 ครั้ง',
        sourceUrl: null,
        status: 'active', version: 1,
        createdAt: isoOffset(-180), updatedAt: isoOffset(-24),
        createdByName: 'คุณก้อง (คลัง W3)', updatedByName: 'คุณก้อง (คลัง W3)'
      },
      {
        id: 3, code: 'SOP-0003', groupId: 'demo-group',
        title: 'เช็กลิสต์ตรวจบิล 5 ขั้นก่อนปล่อยรถส่งสินค้า',
        category: 'จัดส่ง/จัดบิล',
        keywords: ['เช็คบิล', 'checker', 'ปล่อยรถ', 'C1'],
        content: '1. แคชเชียร์ทวนชื่อรุ่นและหน่วยนับกับลูกค้าก่อนออกบิล\n2. ผู้จัด (Picker) นับจำนวนรวมวางลงตะกร้าเดียวกันทั้งบิล\n3. ผู้ตรวจ (Checker) ตรวจจำนวนและวันหมดอายุเทียบใบจัด\n4. ติดสติกเกอร์เลขบิลและจำนวนตะกร้ารวมไว้ด้านบนสุด',
        sourceUrl: null,
        status: 'active', version: 3,
        createdAt: isoOffset(-400), updatedAt: isoOffset(-72),
        createdByName: 'หัวหน้าคลัง', updatedByName: 'ผู้จัดการร้าน'
      },
      {
        id: 4, code: 'SOP-0004', groupId: 'demo-group',
        title: 'แบบฟอร์มจดบันทึกเคสกระดาษ (ฉบับเดิม)',
        category: 'ทั่วไป',
        keywords: ['แบบฟอร์มเดิม'],
        content: '1. จดบันทึกปัญหาลงสมุดประจำจุด\n2. ส่งรูปถ่ายเข้ากลุ่มไลน์ท้ายวัน\nหมายเหตุ: ยกเลิกใช้แล้ว เปลี่ยนไปใช้ Case-Bot แทน',
        sourceUrl: null,
        status: 'archived', version: 1,
        createdAt: isoOffset(-800), updatedAt: isoOffset(-300),
        createdByName: 'ผู้ดูแลระบบ', updatedByName: 'ผู้ดูแลระบบ'
      }
    ];

    const aliases = [
      { alias: 'ลูกเกดแคนยอน', target: 'ลูกเกดดำเม็ดเล็ก แคนยอน', note: 'ชื่อที่ลูกค้าชอบเรียกสั้นๆ', createdBy: 'คุณพิมพ์', updatedAt: isoOffset(-20) },
      { alias: 'เนยแท่ง', target: 'เนยสดแท้ ชนิดแท่ง', note: 'สินค้าเบเกอรี่กลุ่มแช่เย็น', createdBy: 'ผู้จัดการร้าน', updatedAt: isoOffset(-48) },
      { alias: 'วิปแดรี่', target: 'วิปปิ้งครีม แดรี่โกลด์', note: 'ลูกค้าเบเกอรี่นิยมถามราคาต่อกล่อง', createdBy: 'คุณบี', updatedAt: isoOffset(-90) },
      { alias: 'sp', target: 'สารเสริม เอสพี', note: 'คำย่อที่ทีมหน้าร้านพิมพ์ถามบ่อย', createdBy: 'คุณพิมพ์', updatedAt: isoOffset(-110) },
      { alias: 'ดาวฟ้า', target: 'แป้งสาลี ดาวฟ้า', note: 'แป้งทำเค้ก/ซาลาเปา 1 กก. และ 22.5 กก.', createdBy: 'คุณก้อง', updatedAt: isoOffset(-140) },
      { alias: 'บัวแดง', target: 'แป้งสาลี บัวแดง', note: null, createdBy: 'คุณก้อง', updatedAt: isoOffset(-160) }
    ];

    const reviews = [
      { id: '11111111-1111-4111-8111-111111111101', question: '@Case-Bot กล่องเค้ก 2 ปอนด์ ฝาใส แบบแพ็คกี่บาท', answer: 'ยังไม่พบข้อมูลสินค้า "กล่องเค้ก 2 ปอนด์ ฝาใส" ใน BUYMORETH DATA ครับ ลองระบุรุ่นหรือ SKU เพิ่มเติม', createdAt: isoOffset(-2), marked: false },
      { id: '11111111-1111-4111-8111-111111111102', question: 'กล่องเค้ก 2 ปอนด์ ฝาใส ราคาเท่าไร', answer: 'ยังไม่พบสินค้าที่ตรงเงื่อนไขใน BUYMORETH DATA ครับ', createdAt: isoOffset(-4), marked: true },
      { id: '11111111-1111-4111-8111-111111111103', question: '@Case-Bot เนยออร์คิดเค็ม 5 กก. อยู่คลังไหน', answer: 'พบสินค้า เนยสดออร์คิด ชนิดเค็ม 5 กก. โซนตู้เย็น C1-R02 ราคาขายตาม DATA 1,180.00 บาท', createdAt: isoOffset(-5), marked: false },
      { id: '11111111-1111-4111-8111-111111111104', question: '@Case-Bot ผงโกโก้ทิวลิปสีเข้มมีแบบลังไหม', answer: 'ยังไม่ยืนยันจำนวนบรรจุลังของผงโกโก้ทิวลิปสีเข้มไม่ได้ครับ', createdAt: isoOffset(-8), marked: false },
      { id: '11111111-1111-4111-8111-111111111105', question: '@Case-Bot ช็อกชิพ ตราแกรนด์ กี่บาท', answer: 'ยังไม่พบสินค้าที่ตรงเงื่อนไขใน BUYMORETH DATA ครับ ลองระบุชื่อรุ่นหรือ SKU เพิ่มเติม', createdAt: isoOffset(-14), marked: true },
      { id: '11111111-1111-4111-8111-111111111106', question: '@Case-Bot ถุงจีบพับข้าง 6x9 ยกแพ็กมีกี่ใบ', answer: 'ยังไม่พบข้อมูลสินค้า "ถุงจีบพับข้าง 6x9" ใน BUYMORETH DATA ครับ', createdAt: isoOffset(-22), marked: false }
    ];

    const demoMembers = [
      {
        id: 'mem-1', code: 'M-0108', name: 'คุณนนท์ วัฒนา', storeName: 'ร้านเค้กหน้าตลาด',
        aliases: ['พี่นนท์', 'ร้านเค้กพี่นนท์'], customerTags: ['Baker'],
        deliveryAddress: '123/4 ถ.สุขุมวิท ต.บางปลาสร้อย อ.เมือง ชลบุรี',
        province: 'ชลบุรี', mapsUrl: 'https://maps.app.goo.gl/demoNonShop', carrier: 'รถคอกชลบุรี (ออกอังคาร/ศุกร์)',
        notes: 'ขอใบกำกับภาษีเต็มรูปทุกครั้ง ไม่รับของวันอาทิตย์',
        cadence: {
          distinctShoppingDays: 42, billsPerWeek: 6.5, billsPerMonth: 27, typicalGapDays: 1,
          daysSinceLast: 2, lastPurchaseDate: isoOffset(-48).slice(0, 10), overdueAfterDays: 2,
          statusCode: 'overdue', statusSummary: 'ปกติซื้อทุกวัน · หายไป 2 วัน'
        },
        points: {
          balance: 1840, balanceFetchedAt: isoOffset(-1), balanceStale: false,
          coverageFrom: '2025-01-01', coverageTo: isoOffset(-48).slice(0, 10),
          totalEarnedPoints: 3420,
          byYear: [
            { year: 2026, bills: 88, earnedPoints: 1940, netSatang: 4865000 },
            { year: 2025, bills: 71, earnedPoints: 1480, netSatang: 3715000 }
          ],
          byMonth: [
            { month: '2026-12', bills: 2, earnedPoints: 96, netSatang: 241500 },
            { month: '2026-11', bills: 26, earnedPoints: 910, netSatang: 2285000 },
            { month: '2026-10', bills: 28, earnedPoints: 934, netSatang: 2338500 }
          ]
        }
      },
      {
        id: 'mem-2', code: 'M-0245', name: 'คุณสมชาย เบเกอรี่', storeName: 'ร้านบ้านขนมปัง',
        aliases: ['ร้านบ้านขนม', 'พี่สมชาย'], customerTags: ['Baker', 'Re-seller'],
        deliveryAddress: '88 ตลาดสตาร์ อ.เมือง ระยอง',
        province: 'ระยอง', mapsUrl: null, carrier: 'ขนส่งเอกชน PL', notes: 'ใช้แป้งว่าวเป็นหลัก',
        cadence: {
          distinctShoppingDays: 30, billsPerWeek: 1.0, billsPerMonth: 4.3, typicalGapDays: 7,
          daysSinceLast: 11, lastPurchaseDate: isoOffset(-264).slice(0, 10), overdueAfterDays: 13,
          statusCode: 'warning', statusSummary: 'ปกติซื้ออาทิตย์ละ 1 ครั้ง · หายไป 11 วัน'
        },
        points: {
          balance: 920, balanceFetchedAt: isoOffset(-2), balanceStale: false,
          coverageFrom: '2025-03-01', coverageTo: isoOffset(-264).slice(0, 10),
          totalEarnedPoints: 1680,
          byYear: [
            { year: 2026, bills: 34, earnedPoints: 1120, netSatang: 2810000 },
            { year: 2025, bills: 18, earnedPoints: 560, netSatang: 1412000 }
          ],
          byMonth: [
            { month: '2026-11', bills: 4, earnedPoints: 184, netSatang: 462000 },
            { month: '2026-10', bills: 5, earnedPoints: 220, netSatang: 551000 }
          ]
        }
      },
      {
        id: 'mem-3', code: 'M-0312', name: 'เจ๊หมวย ขนมไทย', storeName: 'ครัวเจ๊หมวย',
        aliases: ['เจ๊หมวย'], customerTags: ['ร้านขนมไทย'],
        deliveryAddress: null, province: 'กรุงเทพมหานคร',
        mapsUrl: null, carrier: 'รับเองหน้าร้าน W1', notes: 'โทรแจ้งก่อนของเข้า',
        cadence: {
          distinctShoppingDays: 24, billsPerWeek: 2.5, billsPerMonth: 10, typicalGapDays: 3,
          daysSinceLast: 1, lastPurchaseDate: isoOffset(-24).slice(0, 10), overdueAfterDays: 5,
          statusCode: 'active', statusSummary: 'ปกติซื้อทุก 3 วัน · ล่าสุดเมื่อวาน'
        },
        points: {
          balance: 540, balanceFetchedAt: isoOffset(-1), balanceStale: false,
          coverageFrom: '2025-06-01', coverageTo: isoOffset(-24).slice(0, 10),
          totalEarnedPoints: 890,
          byYear: [
            { year: 2026, bills: 40, earnedPoints: 620, netSatang: 1554000 },
            { year: 2025, bills: 19, earnedPoints: 270, netSatang: 678000 }
          ],
          byMonth: [
            { month: '2026-12', bills: 2, earnedPoints: 64, netSatang: 161000 },
            { month: '2026-11', bills: 10, earnedPoints: 312, netSatang: 782000 }
          ]
        }
      },
      {
        id: 'mem-4', code: 'M-0419', name: 'ร้านสุขใจค้าส่ง', storeName: 'สุขใจเบเกอรี่ซัพพลาย',
        aliases: ['เจ๊นุช สุขใจ'], customerTags: ['Re-seller'],
        deliveryAddress: '45/9 ถ.สุขุมวิท อ.ศรีราชา ชลบุรี', province: 'ชลบุรี',
        mapsUrl: null, carrier: 'รถร้านส่งรอบบ่าย', notes: 'สั่งยกลังเป็นหลัก',
        cadence: {
          distinctShoppingDays: 14, billsPerWeek: 0.5, billsPerMonth: 2, typicalGapDays: 14,
          daysSinceLast: 36, lastPurchaseDate: isoOffset(-864).slice(0, 10), overdueAfterDays: 25,
          statusCode: 'lapsed_1m', statusSummary: 'ปกติซื้อทุก 2 สัปดาห์ · หายไป 36 วัน'
        },
        points: {
          balance: 2150, balanceFetchedAt: isoOffset(-36), balanceStale: true,
          coverageFrom: '2025-01-15', coverageTo: isoOffset(-864).slice(0, 10),
          totalEarnedPoints: 2980,
          byYear: [
            { year: 2026, bills: 18, earnedPoints: 1900, netSatang: 4755000 },
            { year: 2025, bills: 12, earnedPoints: 1080, netSatang: 2704000 }
          ],
          byMonth: [
            { month: '2026-10', bills: 2, earnedPoints: 240, netSatang: 601000 },
            { month: '2026-09', bills: 3, earnedPoints: 380, netSatang: 951500 }
          ]
        }
      },
      {
        id: 'mem-5', code: 'M-0502', name: 'คุณแพรว คาเฟ่', storeName: 'Praew Bake & Brew',
        aliases: ['แพรวคาเฟ่'], customerTags: ['Baker'],
        deliveryAddress: '19 ซ.พระรามเก้า 41 กรุงเทพฯ', province: 'กรุงเทพมหานคร',
        mapsUrl: null, carrier: 'Lalamove / Grab', notes: 'ชอบทดลองวัตถุดิบใหม่',
        cadence: {
          distinctShoppingDays: 3, billsPerWeek: 0.3, billsPerMonth: 1.5, typicalGapDays: 18,
          daysSinceLast: 5, lastPurchaseDate: isoOffset(-120).slice(0, 10), overdueAfterDays: 32,
          statusCode: 'new_or_sparse', statusSummary: 'ลูกค้าใหม่ · ซื้อล่าสุด 5 วันที่แล้ว'
        },
        points: {
          balance: 145, balanceFetchedAt: isoOffset(-3), balanceStale: false,
          coverageFrom: '2026-10-01', coverageTo: isoOffset(-120).slice(0, 10),
          totalEarnedPoints: 145,
          byYear: [{ year: 2026, bills: 4, earnedPoints: 145, netSatang: 364000 }],
          byMonth: [
            { month: '2026-11', bills: 2, earnedPoints: 85, netSatang: 213000 },
            { month: '2026-10', bills: 2, earnedPoints: 60, netSatang: 151000 }
          ]
        }
      }
    ];
    const demoMemberProducts = {
      'mem-1': [
        { sku: 'FL02031703', productName: 'Z/แป้ง มงกุฏม่วง (ลัง10x1kg)', unit: 'ลัง', totalQty: 64, billCount: 18, firstBoughtDate: '2025-04-10', lastBoughtDate: isoOffset(-48).slice(0, 10), recent30dQty: 14, prev60dAvg30dQty: 13, trendTag: 'regular' },
        { sku: 'DT01010102', productName: 'เนยสดแท้ ออคิด ชนิดเค็ม (5kg)', unit: 'ก้อน', totalQty: 28, billCount: 11, firstBoughtDate: '2025-05-01', lastBoughtDate: isoOffset(-960).slice(0, 10), recent30dQty: 0, prev60dAvg30dQty: 4, trendTag: 'dropped' },
        { sku: 'CH03020101', productName: 'ช็อกโกแลตโค้ตติ้ง ทิวลิป ดาร์ก (1kg)', unit: 'ถุง', totalQty: 45, billCount: 12, firstBoughtDate: '2025-06-12', lastBoughtDate: isoOffset(-120).slice(0, 10), recent30dQty: 2, prev60dAvg30dQty: 6, trendTag: 'declining' }
      ],
      'mem-2': [
        { sku: 'FL01010103', productName: 'Z/แป้ง ว่าว (ลัง10x1kg)', unit: 'ลัง', totalQty: 80, billCount: 16, firstBoughtDate: '2025-03-01', lastBoughtDate: isoOffset(-264).slice(0, 10), recent30dQty: 10, prev60dAvg30dQty: 10, trendTag: 'regular' },
        { sku: 'SG01010501', productName: 'น้ำตาลทรายขาว มิตรผล (25kg)', unit: 'กระสอบ', totalQty: 14, billCount: 7, firstBoughtDate: '2025-04-15', lastBoughtDate: isoOffset(-720).slice(0, 10), recent30dQty: 0, prev60dAvg30dQty: 2, trendTag: 'dropped' }
      ],
      'mem-3': [
        { sku: 'CM01020101', productName: 'กะทิอัมพวา 1000ml (ลัง 12 กล่อง)', unit: 'ลัง', totalQty: 48, billCount: 15, firstBoughtDate: '2025-06-01', lastBoughtDate: isoOffset(-24).slice(0, 10), recent30dQty: 8, prev60dAvg30dQty: 7, trendTag: 'regular' }
      ],
      'mem-4': [
        { sku: 'OL02010101', productName: 'น้ำมันปาล์มมรกต ปี๊บ 18 ลิตร', unit: 'ปี๊บ', totalQty: 30, billCount: 10, firstBoughtDate: '2025-02-01', lastBoughtDate: isoOffset(-864).slice(0, 10), recent30dQty: 0, prev60dAvg30dQty: 5, trendTag: 'dropped' }
      ],
      'mem-5': [
        { sku: 'CR05010101', productName: 'วิปปิ้งครีม Anchor 1L', unit: 'กล่อง', totalQty: 12, billCount: 3, firstBoughtDate: '2026-10-01', lastBoughtDate: isoOffset(-120).slice(0, 10), recent30dQty: 6, prev60dAvg30dQty: 0, trendTag: 'new' }
      ]
    };
    const demoPreorders = [
      {
        id: 'po-1', code: 'HOLD-0001', memberId: 'mem-1', memberLabel: 'คุณนนท์ วัฒนา', memberCode: 'M-0108',
        memberName: 'คุณนนท์ วัฒนา', sku: 'FL15052603',
        itemName: 'Z/แป้ง ขนมครก ช้างสามเศียร (ลัง10x1kg)', quantity: 5, unit: 'ลัง',
        note: 'ลูกค้าฝากสั่งไว้รอบส่งวันศุกร์', status: 'open',
        orderedAt: isoOffset(-180), nextRemindAt: isoOffset(12), remindCount: 1, closedAt: null
      },
      {
        id: 'po-2', code: 'HOLD-0002', memberId: 'mem-3', memberLabel: 'เจ๊หมวย ขนมไทย', memberCode: 'M-0312',
        memberName: 'เจ๊หมวย ขนมไทย', sku: null,
        itemName: 'กะทิอัมพวา 1000ml ยกลัง', quantity: 3, unit: 'ลัง',
        note: null, status: 'open',
        orderedAt: isoOffset(-48), nextRemindAt: isoOffset(120), remindCount: 0, closedAt: null
      },
      {
        id: 'po-3', code: 'HOLD-0003', memberId: 'mem-2', memberLabel: 'คุณสมชาย เบเกอรี่', memberCode: 'M-0245',
        memberName: 'คุณสมชาย เบเกอรี่', sku: 'FL01010103',
        itemName: 'Z/แป้ง ว่าว (ลัง10x1kg)', quantity: 10, unit: 'ลัง',
        note: 'มารับเรียบร้อยแล้ว', status: 'picked_up',
        orderedAt: isoOffset(-360), nextRemindAt: null, remindCount: 1, closedAt: isoOffset(-200)
      }
    ];
    const demoInquiries = [
      {
        id: 'inq-1', memberId: 'mem-5', memberCode: 'M-0502', memberLabel: 'คุณแพรว คาเฟ่',
        itemName: 'วิปปิ้งครีม Richs Gold Label 907g', specNote: 'แช่แข็ง สูตรตีขึ้นฟู', qtyNote: '2 ลัง / สัปดาห์',
        status: 'open', notes: 'ลูกค้ารีบใช้ปลายสัปดาห์นี้', createdBy: 'พนักงานหน้าร้าน',
        createdAt: isoOffset(-18), updatedAt: isoOffset(-18)
      },
      {
        id: 'inq-2', memberId: 'mem-1', memberCode: 'M-0108', memberLabel: 'คุณนนท์ วัฒนา',
        itemName: 'กล่องเค้ก 2 ปอนด์ ฝาใส ฐานทอง', specNote: 'แพ็ก 20 ชุด', qtyNote: '5 แพ็ก',
        status: 'sourced', notes: 'เจอซัพพลายเออร์แล้ว รอยืนยันราคาส่ง', createdBy: 'DEMO01',
        createdAt: isoOffset(-72), updatedAt: isoOffset(-12)
      },
      {
        id: 'inq-3', memberId: 'mem-4', memberCode: 'M-0419', memberLabel: 'ร้านสุขใจค้าส่ง',
        itemName: 'ผงชาไทย ตรามือ สีทอง (12x400g)', specNote: 'ยกลัง', qtyNote: '3 ลัง',
        status: 'converted_to_preorder', notes: 'เปลี่ยนเป็นฝากสั่งรอบศุกร์', createdBy: 'DEMO01',
        createdAt: isoOffset(-120), updatedAt: isoOffset(-48)
      }
    ];
    let nextDemoHoldSeq = 4;
    let nextDemoInqSeq = 4;

    const system = {
      oaName: 'Case-Bot',
      oaId: '@829dnwur',
      lineConfigured: true,
      lineConnected: true,
      targetGroupName: 'Test case',
      targetGroupJoined: true,
      remindersEnabled: true,
      lastWebhookAt: isoOffset(-1),
      pairingCode: null,
      aiConfigured: true,
      aiReady: true,
      aiProvider: 'gemini',
      aiEnabled: true,
      aiModel: 'gemini-2.5-flash',
      aiVerifiedAt: isoOffset(-12),
      aiLastCheckAt: isoOffset(-12),
      aiLastErrorCode: null
    };

    const closeTokens = new Map();
    let nextCaseSeq = 7;
    let nextSopSeq = 5;

    function computeMetrics() {
      let open = 0, in_progress = 0, closed = 0, overdue = 0;
      for (const c of cases) {
        if (c.status === 'open') open++;
        else if (c.status === 'in_progress') in_progress++;
        else if (c.status === 'closed') closed++;
        if (isOverdue(c)) overdue++;
      }
      return { open, in_progress, closed, overdue };
    }

    function buildDemoVerifiedSession(actor = {}) {
      const roles = Array.isArray(actor?.roles) && actor.roles.length
        ? actor.roles.map(r => String(r).trim()).filter(Boolean)
        : ['ADMIN'];
      return {
        id: String(actor?.id || 'DEMO01'),
        name: String(actor?.name || 'Demo'),
        roles,
        identityId: '00000000-0000-4000-8000-000000000001',
        sessionVersion: 1,
        authorizationRevision: 'demo-rev-1',
        mustChangePassword: false,
        isAdmin: roles.map(r => r.toUpperCase()).includes('ADMIN')
      };
    }

    function handleAdmin(action, payload = {}, actor = { id: 'demo', name: 'Demo', roles: ['ADMIN'] }) {
      const ts = new Date().toISOString();
      if (action === 'dashboard') {
        return {
          cases: [...cases],
          metrics: computeMetrics(),
          system: { ...system },
          warehouses: [...WAREHOUSE_OPTIONS],
          people: [],
          verifiedSession: buildDemoVerifiedSession(actor)
        };
      }
      if (action === 'case_detail') {
        const c = cases.find(x => x.code === payload.code);
        if (!c) throw new Error('ไม่พบเคสนี้ในระบบตัวอย่าง');
        return { case: { ...c }, updates: [...(updatesByCode[c.code] || [])], people: [...(c.people || [])], evidence: [] };
      }
      if (action === 'create_case') {
        const code = `CASE-${String(nextCaseSeq++).padStart(4, '0')}`;
        const recordOnly = payload.caseMode === 'record_only';
        const rec = {
          id: nextCaseSeq,
          code,
          title: payload.title,
          description: payload.description || payload.title,
          warehouse: payload.warehouse || null,
          category: payload.category || 'ทั่วไป',
          status: recordOnly ? 'closed' : (payload.status || 'open'),
          caseType: payload.caseType || 'internal',
          caseMode: payload.caseMode || 'follow_up',
          customerName: payload.customerName || null,
          product: payload.product || null,
          occurredOn: payload.occurredOn || null,
          referenceCode: payload.referenceCode || null,
          billRef: payload.billRef || null,
          orderItems: payload.orderItems || null,
          billItems: payload.billItems || null,
          pickedItems: payload.pickedItems || null,
          checkedItems: payload.checkedItems || null,
          deliveredItems: payload.deliveredItems || null,
          cashierName: payload.cashierName || null,
          pickerName: payload.pickerName || null,
          checkerName: payload.checkerName || null,
          rootCause: payload.rootCause || null,
          causeConfirmed: Boolean(payload.causeConfirmed),
          ownerName: recordOnly ? (payload.ownerName || null) : (payload.ownerName || 'รอระบุ'),
          dueAt: recordOnly ? null : (payload.dueAt || null),
          followUpCondition: recordOnly ? null : (payload.followUpCondition || null),
          waitingOn: recordOnly ? null : (payload.waitingOn || null),
          resolution: recordOnly ? payload.resolution : null,
          prevention: payload.prevention || null,
          noPending: recordOnly ? true : undefined,
          people: Array.isArray(payload.people) ? payload.people : [],
          closedAt: recordOnly ? ts : null,
          createdAt: ts,
          updatedAt: ts,
          version: 1
        };
        cases.unshift(rec);
        updatesByCode[code] = [{ id: 'u-' + Date.now(), kind: recordOnly ? 'recorded' : 'created', actorName: actor.name, note: recordOnly ? 'บันทึกเคสปิดจบ (Demo)' : 'เปิดเคสจาก Dashboard (Demo)', createdAt: ts }];
        return { case: rec };
      }
      if (action === 'update_case') {
        const idx = cases.findIndex(x => x.code === payload.code);
        if (idx < 0) throw new Error('ไม่พบเคสที่ต้องการแก้ไข');
        const prev = cases[idx];
        if (prev.status === 'closed') throw new Error('เคสนี้ปิดแล้ว');
        const next = { ...prev, ...payload, code: prev.code, caseType: prev.caseType, caseMode: prev.caseMode, updatedAt: ts, version: (prev.version || 1) + 1 };
        delete next.note; delete next.reason; delete next.rescheduleReason;
        cases[idx] = next;
        updatesByCode[prev.code] = [...(updatesByCode[prev.code] || []), { id: 'u-' + Date.now(), kind: 'updated', actorName: actor.name, note: payload.note || 'อัปเดตข้อมูลเคส', createdAt: ts }];
        return { case: next };
      }
      if (action === 'request_close') {
        const c = cases.find(x => x.code === payload.code);
        if (!c) throw new Error('ไม่พบเคส');
        if (!payload.resolution || payload.resolution.trim().length < 5) throw new Error('กรุณาระบุผลการแก้ไขให้ชัดเจน');
        if (/(?:ยังรอ|ค้างส่ง|ค้างคืน|ยังไม่ได้ส่ง)/u.test(payload.resolution)) throw new Error('ข้อความยังระบุงานค้าง กรุณาติดตามต่อจนเสร็จก่อนปิดเคส');
        const token = 'demo-tok-' + Math.random().toString(36).slice(2, 10);
        closeTokens.set(c.code, { token, resolution: payload.resolution.trim() });
        return { confirmationToken: token, case: { ...c } };
      }
      if (action === 'confirm_close') {
        const idx = cases.findIndex(x => x.code === payload.code);
        const savedTok = closeTokens.get(payload.code);
        if (idx < 0 || !savedTok || savedTok.token !== payload.confirmationToken) throw new Error('คำยืนยันปิดเคสไม่ถูกต้องหรือหมดอายุ');
        const prev = cases[idx];
        const closedCase = { ...prev, status: 'closed', resolution: savedTok.resolution, waitingOn: null, closedAt: ts, updatedAt: ts, version: (prev.version || 1) + 1 };
        cases[idx] = closedCase;
        closeTokens.delete(payload.code);
        updatesByCode[prev.code] = [...(updatesByCode[prev.code] || []), { id: 'u-' + Date.now(), kind: 'closed', actorName: actor.name, note: `ปิดเคส: ${savedTok.resolution}`, createdAt: ts }];
        return { case: closedCase };
      }
      if (action === 'sop_list' || action === 'sop_search') {
        const q = String(payload.query || '').trim().toLowerCase();
        const st = payload.status || 'active';
        const filtered = sops.filter(s => {
          if (st !== 'all' && s.status !== st) return false;
          if (!q) return true;
          return `${s.code} ${s.title} ${s.category} ${(s.keywords || []).join(' ')} ${s.content}`.toLowerCase().includes(q);
        });
        return { items: filtered, total: filtered.length, limit: 100 };
      }
      if (action === 'sop_detail') {
        const sop = sops.find(s => s.code === payload.code);
        if (!sop) throw new Error('ไม่พบ SOP');
        return { sop: { ...sop } };
      }
      if (action === 'sop_history') {
        const sop = sops.find(s => s.code === payload.code);
        if (!sop) throw new Error('ไม่พบ SOP');
        return {
          revisions: [{
            title: sop.title, category: sop.category, keywords: sop.keywords, content: sop.content,
            sourceUrl: sop.sourceUrl, version: sop.version, status: sop.status,
            createdAt: sop.updatedAt, actorName: sop.updatedByName, changeKind: sop.version > 1 ? 'updated' : 'created'
          }],
          total: 1
        };
      }
      if (action === 'sop_create') {
        const code = `SOP-${String(nextSopSeq++).padStart(4, '0')}`;
        const sop = {
          id: nextSopSeq, code, groupId: 'demo-group',
          title: payload.title, category: payload.category || 'ทั่วไป',
          keywords: payload.keywords || [], content: payload.content, sourceUrl: payload.sourceUrl || null,
          status: 'active', version: 1, createdAt: ts, updatedAt: ts,
          createdByName: actor.name, updatedByName: actor.name
        };
        sops.unshift(sop);
        return { sop };
      }
      if (action === 'sop_update') {
        const idx = sops.findIndex(s => s.code === payload.code);
        if (idx < 0) throw new Error('ไม่พบ SOP');
        if (sops[idx].version !== payload.expectedVersion) throw new Error('SOP นี้ถูกแก้ไขจากที่อื่นแล้ว กรุณาโหลดฉบับล่าสุด');
        const sop = {
          ...sops[idx], ...payload, version: sops[idx].version + 1,
          updatedAt: ts, updatedByName: actor.name
        };
        sops[idx] = sop;
        return { sop };
      }
      if (action === 'sop_archive') {
        const idx = sops.findIndex(s => s.code === payload.code);
        if (idx < 0) throw new Error('ไม่พบ SOP');
        if (sops[idx].version !== payload.expectedVersion) throw new Error('SOP นี้ถูกแก้ไขจากที่อื่นแล้ว');
        const sop = { ...sops[idx], status: payload.archived ? 'archived' : 'active', version: sops[idx].version + 1, updatedAt: ts, updatedByName: actor.name };
        sops[idx] = sop;
        return { sop };
      }
      if (action === 'ai_verify') {
        system.aiVerifiedAt = ts;
        system.aiLastCheckAt = ts;
        system.aiLastErrorCode = null;
        system.aiReady = true;
        system.aiEnabled = true;
        return { ok: true, ...system, message: 'ทดสอบการเชื่อมต่อแล้ว ผู้ช่วย AI พร้อมใช้งานครับ (Demo)' };
      }
      if (action === 'list_product_aliases') return { items: [...aliases], total: aliases.length };
      if (action === 'upsert_product_alias') {
        const a = String(payload.alias || '').trim().toLowerCase();
        const t = String(payload.target || '').trim();
        const n = payload.note ? String(payload.note).trim() : null;
        if (!a || !t) throw new Error('กรุณาระบุคำย่อและคำค้นจริง');
        const existing = aliases.find(x => x.alias === a);
        if (existing) { existing.target = t; existing.note = n; existing.updatedAt = ts; return existing; }
        const row = { alias: a, target: t, note: n, createdBy: actor.name, updatedAt: ts };
        aliases.unshift(row);
        return row;
      }
      if (action === 'delete_product_alias') {
        const idx = aliases.findIndex(x => x.alias === String(payload.alias || '').toLowerCase());
        if (idx >= 0) aliases.splice(idx, 1);
        return { deleted: idx >= 0, alias: payload.alias };
      }
      if (action === 'question_review_list') {
        const base = payload.markedOnly ? reviews.filter(r => r.marked) : [...reviews];
        const limit = Number.isSafeInteger(payload.limit) ? Math.max(1, Math.min(50, payload.limit)) : 30;
        let start = 0;
        if (payload.before) {
          const curIdx = base.findIndex(r => r.id === payload.before);
          start = curIdx >= 0 ? curIdx + 1 : base.length;
        }
        const slice = base.slice(start, start + limit);
        const hasMore = start + limit < base.length;
        return { items: slice.map(r => ({ ...r })), nextCursor: hasMore && slice.length ? slice[slice.length - 1].id : null };
      }
      if (action === 'question_review_mark') {
        const item = reviews.find(r => r.id === payload.id);
        if (item) item.marked = Boolean(payload.marked);
        return { ok: Boolean(item) };
      }
      if (action === 'question_review_clear') {
        const idx = reviews.findIndex(r => r.id === payload.id);
        if (idx >= 0) reviews.splice(idx, 1);
        return { ok: idx >= 0 };
      }
      if (action === 'unanswered_review_summary') {
        const base = payload.markedOnly ? reviews.filter(r => r.marked) : [...reviews];
        const grouped = new Map();
        let unansweredTotal = 0;
        for (const r of base) {
          const cleanQ = r.question.replace(/^@Case-Bot\s*/i, '').trim();
          const norm = cleanQ.toLowerCase();
          const unanswered = /ยังไม่พบ|ยังไม่ยืนยัน|ไม่พบสินค้า/.test(r.answer);
          if (unanswered) unansweredTotal++;
          const prev = grouped.get(norm);
          if (!prev) {
            grouped.set(norm, {
              question: cleanQ,
              normalizedQuestion: norm,
              count: 1,
              unanswered,
              unansweredCount: unanswered ? 1 : 0,
              markedCount: r.marked ? 1 : 0,
              latestAt: r.createdAt,
              sampleAnswer: r.answer
            });
          } else {
            prev.count++;
            if (unanswered) { prev.unanswered = true; prev.unansweredCount++; }
            if (r.marked) prev.markedCount++;
            if (Date.parse(r.createdAt) > Date.parse(prev.latestAt)) {
              prev.latestAt = r.createdAt;
              prev.sampleAnswer = r.answer;
            }
          }
        }
        const items = [...grouped.values()].sort((a, b) => Number(b.unanswered) - Number(a.unanswered) || b.unansweredCount - a.unansweredCount);
        return { total: base.length, uniqueCount: items.length, unansweredCount: unansweredTotal, items, nextCursor: null };
      }
      if (action === 'member_search') {
        const q = String(payload.query || '').trim().toLowerCase();
        const list = demoMembers.map(m => ({
          id: m.id, code: m.code, name: m.name, storeName: m.storeName,
          aliases: m.aliases || [], customerTags: m.customerTags || [],
          cadence: m.cadence,
          pointsBalance: m.points?.balance ?? null,
          pointsFetchedAt: m.points?.balanceFetchedAt ?? null,
          pointsStale: Boolean(m.points?.balanceStale),
          productCount: (demoMemberProducts[m.id] || []).length,
          openPreorderCount: demoPreorders.filter(po => po.memberId === m.id && po.status === 'open').length,
          openInquiryCount: demoInquiries.filter(iq => iq.memberId === m.id && (iq.status === 'open' || iq.status === 'sourced')).length
        })).filter(m => !q || `${m.code} ${m.name} ${m.storeName || ''} ${(m.aliases || []).join(' ')} ${(m.customerTags || []).join(' ')}`.toLowerCase().includes(q));
        return { total: list.length, items: list };
      }
      if (action === 'member_upsert_profile') {
        const m = demoMembers.find(x => x.id === payload.memberId);
        if (!m) throw new Error('ไม่พบสมาชิก');
        if (Array.isArray(payload.aliases)) m.aliases = payload.aliases;
        if (Array.isArray(payload.customerTags)) m.customerTags = payload.customerTags;
        if (payload.addAlias && !m.aliases.includes(payload.addAlias)) m.aliases.push(payload.addAlias);
        if (Object.hasOwn(payload, 'deliveryAddress')) m.deliveryAddress = payload.deliveryAddress;
        if (Object.hasOwn(payload, 'province')) m.province = payload.province;
        if (Object.hasOwn(payload, 'mapsUrl')) m.mapsUrl = payload.mapsUrl;
        if (Object.hasOwn(payload, 'carrier')) m.carrier = payload.carrier;
        if (Object.hasOwn(payload, 'notes')) m.notes = payload.notes;
        return { memberId: m.id, aliases: m.aliases, customerTags: m.customerTags || [], deliveryAddress: m.deliveryAddress, province: m.province, mapsUrl: m.mapsUrl, carrier: m.carrier, notes: m.notes, updatedAt: ts };
      }
      if (action === 'member_preorder_list') {
        const st = payload.status || 'open';
        const list = demoPreorders.filter(po => (st === 'all' || (st === 'closed' ? po.status !== 'open' : po.status === st)) && (!payload.memberId || po.memberId === payload.memberId));
        return { items: list.map(po => ({ ...po })) };
      }
      if (action === 'member_preorder_create') {
        const m = demoMembers.find(x => x.id === payload.memberId);
        if (!m) throw new Error('ไม่พบสมาชิก');
        const code = `HOLD-${String(nextDemoHoldSeq++).padStart(4, '0')}`;
        const rec = {
          id: 'po-' + Date.now(), code, memberId: m.id, memberLabel: m.name, memberCode: m.code,
          memberName: m.name, sku: payload.sku || null, itemName: payload.itemName,
          quantity: payload.quantity || null, unit: payload.unit || null,
          note: payload.note || null, status: 'open', orderedAt: ts, nextRemindAt: isoOffset(168), remindCount: 0, closedAt: null
        };
        demoPreorders.unshift(rec);
        return rec;
      }
      if (action === 'member_preorder_close') {
        const po = demoPreorders.find(x => (payload.code && x.code === payload.code) || (payload.id && x.id === payload.id));
        if (!po || po.status !== 'open') return { closed: false };
        po.status = payload.status === 'cancelled' ? 'cancelled' : 'picked_up';
        po.closedAt = ts;
        return { closed: true, preorder: po };
      }
      throw new Error(`ไม่รองรับคำสั่ง ${action}`);
    }
    function handleHub(endpoint, payload = {}, actor = { id: 'demo', name: 'Demo', roles: ['ADMIN'] }) {
      const ts = new Date().toISOString();
      const roles = Array.isArray(actor?.roles) ? actor.roles.map(r => String(r).toUpperCase()) : [];
      const isExactAdmin = roles.includes('ADMIN');
      const canEdit = roles.some(r => ['ADMIN', 'MANAGER', 'SUPERVISOR'].includes(r));

      const computeDemoSpendMetrics = (m) => {
        const byMonth = Array.isArray(m.points?.byMonth) ? m.points.byMonth : [];
        const sorted = [...byMonth].sort((a, b) => String(b.month).localeCompare(String(a.month)));
        const currentMonth = sorted[0]?.month || ts.slice(0, 7);
        const prevMonth = sorted[1]?.month || '2026-11';
        const currentMonthNetSatang = Number(sorted[0]?.netSatang || 0);
        const prevMonthNetSatang = Number(sorted[1]?.netSatang || 0);
        const prevMonthMtdNetSatang = prevMonthNetSatang > 0 ? Math.round(prevMonthNetSatang * 0.4) : 0;
        const total90d = byMonth.reduce((acc, r) => acc + Number(r.netSatang || 0), 0);
        const avgMonthlyNetSatang90d = Math.round(total90d / Math.max(1, Math.min(3, byMonth.length || 1)));
        const momMtdDeltaPct = prevMonthMtdNetSatang > 0
          ? Math.round(((currentMonthNetSatang - prevMonthMtdNetSatang) / prevMonthMtdNetSatang) * 1000) / 10
          : null;
        const momFullDeltaPct = prevMonthNetSatang > 0
          ? Math.round(((currentMonthNetSatang - prevMonthNetSatang) / prevMonthNetSatang) * 1000) / 10
          : null;
        return {
          currentMonth,
          prevMonth,
          mtdCutoffDay: Math.max(1, Math.min(31, Number(ts.slice(8, 10)) || 4)),
          avgMonthlyNetSatang90d,
          currentMonthNetSatang,
          prevMonthMtdNetSatang,
          prevMonthNetSatang,
          momMtdDeltaPct,
          momFullDeltaPct
        };
      };

      const enrichMember = (m) => {
        const prods = demoMemberProducts[m.id] || [];
        const dropped = prods.filter(p => p.trendTag === 'dropped');
        const openPreorders = demoPreorders.filter(po => po.memberId === m.id && po.status === 'open');
        const openInquiries = demoInquiries.filter(iq => iq.memberId === m.id && (iq.status === 'open' || iq.status === 'sourced'));
        const spend = isExactAdmin ? computeDemoSpendMetrics(m) : null;
        return {
          memberId: m.id,
          memberCode: m.code,
          displayName: m.name,
          storeName: m.storeName || null,
          aliases: m.aliases || [],
          customerTags: m.customerTags || [],
          memberType: 'VIP',
          priceLevel: 'ราคาส่ง',
          cadence: { ...m.cadence },
          pointsBalance: m.points?.balance ?? null,
          pointsFetchedAt: m.points?.balanceFetchedAt ?? null,
          pointsStale: Boolean(m.points?.balanceStale),
          openPreorderCount: openPreorders.length,
          openInquiryCount: openInquiries.length,
          hasDroppedSku: dropped.length > 0,
          droppedSkuCount: dropped.length,
          droppedSkusPreview: dropped.slice(0, 3).map(p => ({ sku: p.sku, productName: p.productName, unit: p.unit, lastBoughtDate: p.lastBoughtDate })),
          ...(spend ? {
            adminMetrics: {
              avgMonthlyNetSatang90d: spend.avgMonthlyNetSatang90d,
              currentMonthNetSatang: spend.currentMonthNetSatang,
              prevMonthMtdNetSatang: spend.prevMonthMtdNetSatang,
              prevMonthNetSatang: spend.prevMonthNetSatang,
              momMtdDeltaPct: spend.momMtdDeltaPct,
              momFullDeltaPct: spend.momFullDeltaPct
            }
          } : {})
        };
      };

      if (endpoint === 'members-hub') {
        if (!isExactAdmin && payload.minMonthlyBaht !== undefined && payload.minMonthlyBaht !== null) {
          throw Object.assign(new Error('บัญชีนี้ไม่มีสิทธิ์ใช้งานตัวกรองยอดซื้อ (ADMIN)'), { status: 403, code: 'forbidden' });
        }
        const view = String(payload.view || 'members');
        const q = String(payload.query || '').trim().toLowerCase();
        const offset = Number.isSafeInteger(payload.offset) && payload.offset >= 0 ? payload.offset : 0;
        const limit = Number.isSafeInteger(payload.limit) && payload.limit > 0 ? Math.min(payload.limit, 50) : 20;

        const demoCoverage = {
          billsFrom: '2026-06-10',
          billsTo: '2026-12-04',
          billsCount: 16888,
          pointsHistoryFrom: '2026-04-07',
          pointsHistoryTo: '2026-12-04',
          financialsCount: 23581,
          pointsBalanceAt: ts,
          pointsBalanceStale: false,
          billsSyncedAt: ts,
          membersSyncedAt: ts,
          cacheRefreshedAt: ts
        };

        if (view === 'preorders') {
          const st = String(payload.preorderStatus || 'open');
          const filtered = demoPreorders.filter(po => {
            if (st === 'open' && po.status !== 'open') return false;
            if (st === 'closed' && po.status === 'open') return false;
            if (st !== 'all' && st !== 'open' && st !== 'closed' && po.status !== st) return false;
            if (q && !`${po.code} ${po.memberLabel || ''} ${po.memberName || ''} ${po.memberCode || ''} ${po.itemName} ${po.sku || ''}`.toLowerCase().includes(q)) return false;
            return true;
          });
          const slice = filtered.slice(offset, offset + limit).map(po => ({ ...po }));
          return {
            view: 'preorders',
            total: filtered.length,
            limit,
            offset,
            nextOffset: offset + limit < filtered.length ? offset + limit : null,
            items: slice,
            dataCoverage: demoCoverage,
            verifiedSession: buildDemoVerifiedSession(actor)
          };
        }

        const statusTag = String(payload.statusTag || 'all');
        const customerTag = String(payload.customerTag || '').trim();
        const sortBy = String(payload.sortBy || 'default');
        const sortDir = String(payload.sortDir || 'asc').toLowerCase() === 'desc' ? 'desc' : 'asc';
        const hasPreorder = payload.hasPreorder;
        const hasInquiry = payload.hasInquiry;
        const minMonthlyBaht = isExactAdmin && Number.isFinite(Number(payload.minMonthlyBaht)) && Number(payload.minMonthlyBaht) >= 1
          ? Number(payload.minMonthlyBaht)
          : null;
        const minDaysAbsent = isExactAdmin && Number.isFinite(Number(payload.minDaysAbsent)) && Number(payload.minDaysAbsent) >= 1
          ? Number(payload.minDaysAbsent)
          : null;
        const allEnriched = demoMembers.map(enrichMember);
        const availableCustomerTags = [...new Set(allEnriched.flatMap(m => m.customerTags || []))].sort();
        const counts = {
          all: allEnriched.length,
          active: allEnriched.filter(m => m.cadence.statusCode === 'active').length,
          warning: allEnriched.filter(m => m.cadence.statusCode === 'warning').length,
          overdue: allEnriched.filter(m => m.cadence.statusCode === 'overdue').length,
          lapsed_1m: allEnriched.filter(m => m.cadence.statusCode === 'lapsed_1m').length,
          lapsed_2m: allEnriched.filter(m => m.cadence.statusCode === 'lapsed_2m').length,
          new_or_sparse: allEnriched.filter(m => m.cadence.statusCode === 'new_or_sparse').length,
          withPreorder: allEnriched.filter(m => m.openPreorderCount > 0).length,
          withInquiry: allEnriched.filter(m => m.openInquiryCount > 0).length,
          droppedSku: allEnriched.filter(m => m.hasDroppedSku).length,
          followup: allEnriched.filter(m => ['overdue', 'warning', 'lapsed_1m', 'lapsed_2m'].includes(m.cadence.statusCode) || m.hasDroppedSku).length
        };

        const rankMap = { overdue: 0, warning: 1, lapsed_1m: 2, lapsed_2m: 3, active: 4, new_or_sparse: 5 };
        let baseList = view === 'followup'
          ? allEnriched.filter(m => ['overdue', 'warning', 'lapsed_1m', 'lapsed_2m'].includes(m.cadence.statusCode) || m.hasDroppedSku)
          : [...allEnriched];

        const filtered = baseList.filter(m => {
          if (q) {
            const hay = `${m.memberCode} ${m.displayName} ${m.storeName || ''} ${(m.aliases || []).join(' ')} ${(m.customerTags || []).join(' ')}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          if (customerTag && !(m.customerTags || []).includes(customerTag)) return false;
          if (hasPreorder === true && m.openPreorderCount === 0) return false;
          if (hasInquiry === true && m.openInquiryCount === 0) return false;
          if (statusTag === 'dropped_sku' && !m.hasDroppedSku) return false;
          if (statusTag === 'lapsed' && !['lapsed_1m', 'lapsed_2m'].includes(m.cadence.statusCode)) return false;
          if (!['all', 'dropped_sku', 'lapsed'].includes(statusTag) && m.cadence.statusCode !== statusTag) return false;
          if (minMonthlyBaht !== null && Number(m.adminMetrics?.avgMonthlyNetSatang90d ?? 0) < minMonthlyBaht * 100) return false;
          if (minDaysAbsent !== null && Number(m.cadence?.daysSinceLast ?? -1) < minDaysAbsent) return false;
          return true;
        });

        filtered.sort((a, b) => {
          const dir = sortDir === 'desc' ? -1 : 1;
          if (sortBy === 'name') {
            return dir * a.displayName.localeCompare(b.displayName, 'th');
          }
          if (sortBy === 'status') {
            return dir * ((rankMap[a.cadence.statusCode] ?? 9) - (rankMap[b.cadence.statusCode] ?? 9));
          }
          if (sortBy === 'points') {
            return dir * ((a.pointsBalance ?? -1) - (b.pointsBalance ?? -1));
          }
          if (sortBy === 'days_absent') {
            return dir * ((a.cadence.daysSinceLast ?? -1) - (b.cadence.daysSinceLast ?? -1));
          }
          if (sortBy === 'last_purchase') {
            return dir * String(a.cadence.lastPurchaseDate || '').localeCompare(String(b.cadence.lastPurchaseDate || ''));
          }
          if (sortBy === 'pending_actions') {
            const sa = a.openPreorderCount * 10 + a.openInquiryCount * 5 + (a.hasDroppedSku ? 1 : 0);
            const sb = b.openPreorderCount * 10 + b.openInquiryCount * 5 + (b.hasDroppedSku ? 1 : 0);
            return dir * (sa - sb);
          }
          if (view === 'followup') {
            return (rankMap[a.cadence.statusCode] ?? 9) - (rankMap[b.cadence.statusCode] ?? 9) || (b.cadence.daysSinceLast ?? 0) - (a.cadence.daysSinceLast ?? 0);
          }
          return ((b.openPreorderCount + b.openInquiryCount) - (a.openPreorderCount + a.openInquiryCount)) || a.displayName.localeCompare(b.displayName, 'th');
        });

        return {
          view,
          total: filtered.length,
          limit,
          offset,
          nextOffset: offset + limit < filtered.length ? offset + limit : null,
          sortBy,
          sortDir,
          asOfDate: ts.slice(0, 10),
          availableCustomerTags,
          counts,
          items: filtered.slice(offset, offset + limit),
          lastSyncedAt: ts,
          freshness: 'fresh',
          dataCoverage: demoCoverage,
          verifiedSession: buildDemoVerifiedSession(actor)
        };
      }

      if (endpoint === 'member-detail') {
        const m = demoMembers.find(x => x.id === payload.memberId || (payload.memberCode && x.code === payload.memberCode));
        if (!m) throw Object.assign(new Error('ไม่พบข้อมูลสมาชิก'), { status: 404 });
        const basePoints = m.points || { balance: null, balanceFetchedAt: null, balanceStale: false, coverageFrom: null, coverageTo: null, totalEarnedPoints: 0, byYear: [], byMonth: [] };
        const staffPoints = {
          balance: basePoints.balance,
          balanceFetchedAt: basePoints.balanceFetchedAt,
          balanceStale: basePoints.balanceStale,
          coverageFrom: basePoints.coverageFrom,
          coverageTo: basePoints.coverageTo,
          totalEarnedPoints: basePoints.totalEarnedPoints,
          byYear: (basePoints.byYear || []).map(y => ({ year: y.year, bills: y.bills, earnedPoints: y.earnedPoints })),
          byMonth: (basePoints.byMonth || []).map(mo => ({ month: mo.month, bills: mo.bills, earnedPoints: mo.earnedPoints }))
        };
        const adminSpend = isExactAdmin ? {
          totalNetSatang: (basePoints.byYear || []).reduce((acc, y) => acc + (y.netSatang || 0), 0),
          byYear: (basePoints.byYear || []).map(y => ({ year: y.year, bills: y.bills, earnedPoints: y.earnedPoints, netSatang: y.netSatang || 0 })),
          byMonth: (basePoints.byMonth || []).map(mo => ({ month: mo.month, bills: mo.bills, earnedPoints: mo.earnedPoints, netSatang: mo.netSatang || 0 })),
          momComparison: computeDemoSpendMetrics(m)
        } : undefined;
        return {
          member: {
            memberId: m.id,
            memberCode: m.code,
            displayName: m.name,
            storeName: m.storeName || null,
            customerTags: m.customerTags || [],
            memberType: 'VIP',
            priceLevel: 'ราคาส่ง',
            phone: canEdit ? (m.phone || '081-234-5678') : null,
            email: canEdit ? (m.email || null) : null,
            address: canEdit ? (m.deliveryAddress || null) : null
          },
          profile: {
            aliases: m.aliases || [],
            deliveryAddress: canEdit ? m.deliveryAddress : null,
            province: m.province,
            mapsUrl: canEdit ? m.mapsUrl : null,
            carrier: m.carrier,
            notes: m.notes,
            updatedBy: 'Demo',
            updatedAt: ts
          },
          permissions: {
            canViewAdminSpend: isExactAdmin,
            canEditProfile: canEdit,
            canManagePreorders: canEdit,
            canWriteInquiries: true
          },
          cadence: { ...m.cadence },
          productHistory: [...(demoMemberProducts[m.id] || [])],
          points: staffPoints,
          preorders: demoPreorders.filter(po => po.memberId === m.id).map(po => ({ ...po })),
          inquiries: demoInquiries.filter(iq => iq.memberId === m.id).map(iq => ({ ...iq })),
          cases: canEdit ? cases.filter(c => c.customerName && `${m.name} ${m.storeName || ''} ${(m.aliases || []).join(' ')}`.toLowerCase().includes(c.customerName.toLowerCase())).slice(0, 10) : [],
          ...(adminSpend ? { adminSpend } : {})
        };
      }

      if (endpoint === 'member-inquiries') {
        const act = payload.action || 'list';
        if (act === 'list') {
          const st = payload.status || 'all';
          const q = String(payload.query || '').trim().toLowerCase();
          const offset = Number.isSafeInteger(payload.offset) && payload.offset >= 0 ? payload.offset : 0;
          const limit = Number.isSafeInteger(payload.limit) && payload.limit > 0 ? Math.min(payload.limit, 50) : 20;
          const list = demoInquiries.filter(iq => {
            if (st !== 'all' && iq.status !== st) return false;
            if (payload.memberId && iq.memberId !== payload.memberId) return false;
            if (q && !`${iq.itemName} ${iq.specNote || ''} ${iq.memberLabel || ''} ${iq.memberCode || ''} ${iq.notes || ''}`.toLowerCase().includes(q)) return false;
            return true;
          });
          return {
            total: list.length,
            limit,
            offset,
            nextOffset: offset + limit < list.length ? offset + limit : null,
            items: list.slice(offset, offset + limit).map(iq => ({ ...iq }))
          };
        }
        if (act === 'create') {
          const m = demoMembers.find(x => x.id === payload.memberId);
          if (!m) throw new Error('ไม่พบลูกค้าสมาชิก');
          const rec = {
            id: 'inq-' + (nextDemoInqSeq++),
            memberId: m.id,
            memberCode: m.code,
            memberName: m.name,
            memberLabel: m.name,
            itemName: String(payload.itemName || '').trim(),
            specNote: payload.specNote ? String(payload.specNote).trim() : null,
            qtyNote: payload.qtyNote ? String(payload.qtyNote).trim() : null,
            status: 'open',
            notes: payload.notes ? String(payload.notes).trim() : null,
            createdBy: actor?.name || 'Demo',
            updatedBy: actor?.name || 'Demo',
            createdAt: ts,
            updatedAt: ts
          };
          demoInquiries.unshift(rec);
          return { inquiry: rec };
        }
        if (act === 'update' || act === 'close') {
          const iq = demoInquiries.find(x => x.id === payload.id);
          if (!iq) throw new Error('ไม่พบรายการสินค้าถามหา');
          iq.status = act === 'close' ? 'closed' : (payload.status || iq.status);
          if (Object.hasOwn(payload, 'notes')) iq.notes = payload.notes;
          if (Object.hasOwn(payload, 'itemName') && payload.itemName) iq.itemName = payload.itemName;
          if (Object.hasOwn(payload, 'specNote')) iq.specNote = payload.specNote;
          if (Object.hasOwn(payload, 'qtyNote')) iq.qtyNote = payload.qtyNote;
          iq.updatedBy = actor?.name || 'Demo';
          iq.updatedAt = ts;
          return { inquiry: { ...iq } };
        }
        if (act === 'convert_to_preorder') {
          const iq = demoInquiries.find(x => x.id === payload.id);
          if (!iq) throw new Error('ไม่พบรายการสินค้าถามหา');
          const code = `HOLD-${String(nextDemoHoldSeq++).padStart(4, '0')}`;
          const po = {
            id: 'po-' + Date.now(),
            code,
            memberId: iq.memberId,
            memberCode: iq.memberCode,
            memberName: iq.memberName || iq.memberLabel,
            memberLabel: iq.memberLabel,
            sku: payload.sku || null,
            itemName: iq.itemName,
            quantity: payload.quantity || null,
            unit: payload.unit || null,
            note: payload.note || iq.notes || null,
            status: 'open',
            orderedAt: ts,
            nextRemindAt: isoOffset(168),
            closedAt: null
          };
          demoPreorders.unshift(po);
          iq.status = 'converted_to_preorder';
          iq.updatedBy = actor?.name || 'Demo';
          iq.updatedAt = ts;
          return { inquiry: { ...iq }, preorder: po };
        }
        throw new Error(`ไม่รองรับคำสั่ง ${act}`);
      }

      if (endpoint === 'member-product-bills') {
        if (payload.checkOnly) {
          return { allowed: true, isAdmin: isExactAdmin, canEditProfile: canEdit };
        }
        const m = demoMembers.find(x => x.id === payload.memberId);
        if (!m) throw Object.assign(new Error('ไม่พบข้อมูลสมาชิก'), { status: 404 });

        const buildDemoMemberBills = (member) => {
          const prods = demoMemberProducts[member.id] || [];
          const extraPool = [
            { sku: 'SG01010501', productName: 'น้ำตาลทรายขาว มิตรผล (25kg)', unit: 'กระสอบ', baseSatang: 58000 },
            { sku: 'EG01010101', productName: 'ไข่ไก่เบอร์ 2 (แผง 30 ฟอง)', unit: 'แผง', baseSatang: 12500 },
            { sku: 'PK01010201', productName: 'ถุงหิ้วใส 8x16 (แพ็ก 500g)', unit: 'แพ็ก', baseSatang: 4200 }
          ];
          const codeSuffix = String(member.code || '0000').replace(/[^0-9A-Za-z]/g, '').slice(-4) || '0000';
          const bills = [];
          prods.forEach((p, pIdx) => {
            const count = Math.min(4, Math.max(2, Number(p.billCount || 3)));
            for (let i = 0; i < count; i++) {
              const hoursAgo = 24 * (2 + pIdx * 5 + i * 7);
              const soldAt = isoOffset(-hoursAgo);
              const soldDateBkk = soldAt.slice(0, 10);
              const billCode = `INV-2612-${codeSuffix}-${String(pIdx * 10 + i + 1).padStart(2, '0')}`;
              const mainQty = Math.max(1, Math.round((Number(p.totalQty || 6) / Math.max(1, Number(p.billCount || 3))) + (i % 2)));
              const companion = extraPool[(pIdx + i) % extraPool.length];
              const items = [
                { lineNo: 1, sku: p.sku || null, productName: p.productName, qty: mainQty, unit: p.unit || 'ชิ้น' },
                { lineNo: 2, sku: companion.sku, productName: companion.productName, qty: 1 + ((pIdx + i) % 3), unit: companion.unit }
              ];
              if (prods.length > 1 && i === 0) {
                const other = prods[(pIdx + 1) % prods.length];
                items.push({ lineNo: 3, sku: other.sku || null, productName: other.productName, qty: 2, unit: other.unit || 'ชิ้น' });
              }
              const netSatang = mainQty * 45000 + companion.baseSatang * (1 + ((pIdx + i) % 3)) + (items.length > 2 ? 32000 : 0);
              const earnedPoints = Math.max(1, Math.floor(netSatang / 2500));
              bills.push({ billCode, soldAt, soldDateBkk, earnedPoints, netSatang, items });
            }
          });
          bills.sort((a, b) => b.soldAt.localeCompare(a.soldAt) || b.billCode.localeCompare(a.billCode));
          return bills;
        };

        const memberBills = buildDemoMemberBills(m);
        const act = String(payload.action || 'product_bills');

        if (act === 'product_bills') {
          const normSku = String(payload.sku || '').trim().toUpperCase();
          const normName = String(payload.productName || '').trim().replace(/\s+/g, ' ').toLowerCase();
          if (!normSku && !normName) {
            throw Object.assign(new Error('กรุณาระบุรหัส SKU หรือชื่อสินค้า'), { status: 400 });
          }
          const limit = Number.isSafeInteger(payload.limit) && payload.limit > 0 ? Math.min(payload.limit, 100) : 50;
          const offset = Number.isSafeInteger(payload.offset) && payload.offset >= 0 ? payload.offset : 0;
          const matched = [];
          for (const b of memberBills) {
            const hits = b.items.filter(it => {
              if (normSku) return String(it.sku || '').trim().toUpperCase() === normSku;
              return String(it.productName || '').trim().replace(/\s+/g, ' ').toLowerCase() === normName;
            });
            if (!hits.length) continue;
            const itemQty = hits.reduce((sum, it) => sum + Number(it.qty || 0), 0);
            const itemUnit = hits[0].unit || null;
            matched.push({
              billCode: b.billCode,
              soldAt: b.soldAt,
              soldDateBkk: b.soldDateBkk,
              itemQty,
              itemUnit,
              totalLines: b.items.length,
              earnedPoints: b.earnedPoints,
              ...(isExactAdmin ? { netSatang: b.netSatang } : {})
            });
          }
          const slice = matched.slice(offset, offset + limit);
          return {
            total: matched.length,
            limit,
            offset,
            nextOffset: offset + limit < matched.length ? offset + limit : null,
            canViewAdminSpend: isExactAdmin,
            items: slice
          };
        }

        if (act === 'bill_detail') {
          const billCode = String(payload.billCode || '').trim();
          if (!billCode) throw Object.assign(new Error('กรุณาระบุเลขที่บิล'), { status: 400 });
          const found = memberBills.find(b => b.billCode === billCode);
          if (!found) throw Object.assign(new Error('ไม่พบบิลนี้ของสมาชิก'), { status: 404 });
          return {
            canViewAdminSpend: isExactAdmin,
            bill: {
              billCode: found.billCode,
              soldAt: found.soldAt,
              soldDateBkk: found.soldDateBkk,
              earnedPoints: found.earnedPoints,
              ...(isExactAdmin ? { netSatang: found.netSatang } : {}),
              lineCount: found.items.length,
              items: found.items.map(it => ({ ...it }))
            }
          };
        }
        throw new Error(`ไม่รองรับคำสั่ง ${act}`);
      }
      throw new Error(`ไม่รองรับ endpoint ${endpoint}`);
    }

    const DEMO_ADMIN_DM_CAPABILITIES = [
      'store_read',
      'ai_tool_router',
      'pospos_stock',
      'pospos_member_history',
      'test_case_full_analytics',
      'unrestricted_owner'
    ];
    const DEMO_ADMIN_DM_CAP_SET = new Set(DEMO_ADMIN_DM_CAPABILITIES);
    const CROCKFORD_B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
    function generateDemoPairingCode() {
      let chars = '';
      if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        const bytes = new Uint8Array(8);
        crypto.getRandomValues(bytes);
        for (let i = 0; i < 8; i++) chars += CROCKFORD_B32[bytes[i] & 31];
      } else {
        for (let i = 0; i < 8; i++) chars += CROCKFORD_B32[Math.floor(Math.random() * 32)];
      }
      return `${chars.slice(0, 4)}-${chars.slice(4)}`;
    }

    const demoAdminDmUsers = [
      {
        mainUserId: 'demo-admin-1',
        username: 'DEMO01',
        displayName: 'ผู้จัดการทดสอบ (Demo)',
        dmBinding: {
          bound: true,
          dmEnabled: true,
          capabilities: [
            'store_read',
            'ai_tool_router',
            'pospos_stock',
            'pospos_member_history',
            'test_case_full_analytics'
          ],
          lineDisplayName: 'Boss Demo LINE',
          lineUserIdMasked: 'U4a9c…7e2f',
          verifiedAt: isoOffset(-72),
          verifiedByName: 'ผู้จัดการทดสอบ (Demo)',
          lastActiveAt: isoOffset(-2)
        },
        activePairing: null
      },
      {
        mainUserId: 'demo-admin-2',
        username: 'ADMIN02',
        displayName: 'คุณอรรถพล (ผู้บริหาร)',
        dmBinding: {
          bound: true,
          dmEnabled: false,
          capabilities: [
            'store_read',
            'ai_tool_router',
            'pospos_stock',
            'pospos_member_history',
            'test_case_full_analytics',
            'unrestricted_owner'
          ],
          lineDisplayName: 'Attapon AKRA',
          lineUserIdMasked: 'U8b1d…3c4a',
          verifiedAt: isoOffset(-120),
          verifiedByName: 'คุณอรรถพล (ผู้บริหาร)',
          lastActiveAt: isoOffset(-26)
        },
        activePairing: null
      },
      {
        mainUserId: 'demo-admin-3',
        username: 'ADMIN03',
        displayName: 'คุณวิภา (ผู้อำนวยการ)',
        dmBinding: null,
        activePairing: null
      }
    ];

    function handleAdminDm(body = {}, actor = { id: 'DEMO01', name: 'ผู้จัดการทดสอบ (Demo)', roles: ['ADMIN'] }) {
      const roles = Array.isArray(actor?.roles)
        ? actor.roles.map(r => String(r).trim().toUpperCase())
        : [];
      if (!roles.includes('ADMIN')) {
        throw Object.assign(
          new Error('เฉพาะบัญชี ADMIN เท่านั้นที่จัดการ DM ส่วนตัวได้'),
          { status: 403, code: 'admin_only', error: 'admin_only' }
        );
      }

      const nowMs = Date.now();
      const ts = new Date(nowMs).toISOString();
      const actorRawId = String(actor?.id || 'DEMO01').trim();
      const actorUser = demoAdminDmUsers.find(
        u => u.mainUserId === actorRawId || u.username.toUpperCase() === actorRawId.toUpperCase()
      ) || demoAdminDmUsers[0];
      const actorUserId = actorUser.mainUserId;
      const actorDisplayName = actor?.name || actorUser.displayName;
      const action = String(body?.action || '').trim();

      const pruneExpiredPairing = (u) => {
        if (u.activePairing && Date.parse(u.activePairing.expiresAt) <= nowMs) {
          u.activePairing = null;
        }
      };

      if (action === 'list') {
        const admins = demoAdminDmUsers.map(u => {
          pruneExpiredPairing(u);
          return {
            mainUserId: u.mainUserId,
            username: u.username,
            displayName: u.displayName,
            isSelf: u.mainUserId === actorUserId,
            dmBinding: u.dmBinding
              ? {
                  ...u.dmBinding,
                  capabilities: [...u.dmBinding.capabilities]
                }
              : null,
            activePairing: u.activePairing ? { ...u.activePairing } : null
          };
        });
        return {
          actorUserId,
          admins,
          availableCapabilities: [...DEMO_ADMIN_DM_CAPABILITIES],
          serverNow: ts
        };
      }

      const targetId = String(body?.targetMainUserId || '').trim();
      const target = demoAdminDmUsers.find(u => u.mainUserId === targetId);
      if (!target) {
        throw Object.assign(
          new Error('ไม่พบบัญชี ADMIN ที่เปิดใช้งานอยู่'),
          { status: 400, code: 'target_not_active_admin', error: 'target_not_active_admin' }
        );
      }
      pruneExpiredPairing(target);

      if (action === 'issue_code') {
        if (target.dmBinding && target.dmBinding.bound !== false) {
          throw Object.assign(
            new Error('ผู้ดูแลรายนี้เชื่อมต่อ LINE DM อยู่แล้ว กรุณายกเลิกสิทธิ์เดิมก่อนออกรหัสใหม่'),
            { status: 409, code: 'already_bound', error: 'already_bound' }
          );
        }
        const pairingCode = generateDemoPairingCode();
        const ttlSeconds = 600;
        const expiresAt = new Date(nowMs + ttlSeconds * 1000).toISOString();
        target.activePairing = {
          issuedAt: ts,
          expiresAt,
          issuedByName: actorDisplayName,
          attemptsUsed: 0,
          maxAttempts: 5
        };
        return {
          pairingCode,
          redeemCommand: `ยืนยันตัวตน ${pairingCode}`,
          targetMainUserId: target.mainUserId,
          targetDisplayName: target.displayName,
          isSelf: target.mainUserId === actorUserId,
          issuedAt: ts,
          expiresAt,
          ttlSeconds,
          oneTimeOnly: true
        };
      }

      if (action === 'update_binding') {
        if (!target.dmBinding || target.dmBinding.bound === false) {
          throw Object.assign(
            new Error('ไม่พบการเชื่อมต่อ DM ของผู้ดูแลรายนี้'),
            { status: 404, code: 'binding_not_found', error: 'binding_not_found' }
          );
        }
        if (Object.hasOwn(body, 'capabilities')) {
          if (!Array.isArray(body.capabilities)) {
            throw Object.assign(
              new Error('สิทธิ์ความสามารถที่เลือกไม่ถูกต้อง'),
              { status: 400, code: 'invalid_capabilities', error: 'invalid_capabilities' }
            );
          }
          const cleanCaps = [];
          for (const raw of body.capabilities) {
            const cap = String(raw || '').trim();
            if (!DEMO_ADMIN_DM_CAP_SET.has(cap)) {
              throw Object.assign(
                new Error('สิทธิ์ความสามารถที่เลือกไม่ถูกต้อง'),
                { status: 400, code: 'invalid_capabilities', error: 'invalid_capabilities' }
              );
            }
            if (!cleanCaps.includes(cap)) cleanCaps.push(cap);
          }
          target.dmBinding.capabilities = cleanCaps;
        }
        if (typeof body.dmEnabled === 'boolean') {
          target.dmBinding.dmEnabled = body.dmEnabled;
        }
        return {
          ok: true,
          targetMainUserId: target.mainUserId,
          dmBinding: {
            ...target.dmBinding,
            capabilities: [...target.dmBinding.capabilities]
          }
        };
      }

      if (action === 'revoke') {
        target.dmBinding = null;
        target.activePairing = null;
        return {
          ok: true,
          targetMainUserId: target.mainUserId,
          revoked: true
        };
      }

      throw Object.assign(
        new Error(`ไม่รองรับคำสั่ง ${action || '(empty)'}`),
        { status: 400, code: 'invalid_action', error: 'invalid_action' }
      );
    }

    return { handleAdmin, handleHub, handleAdminDm };
  }

  global.createCaseDashboardDemoStore = createCaseDashboardDemoStore;
})(typeof window !== 'undefined' ? window : globalThis);
