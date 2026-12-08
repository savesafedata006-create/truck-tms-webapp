export type MasterKind =
  | "drivers"
  | "vehicles"
  | "containers"
  | "customers"
  | "loading"
  | "pickup"
  | "returns";

export type DriverStatus = "พร้อมวิ่งงาน" | "ลาหยุด" | "พักงาน" | "ลาออก";
export type DriverLicenseType = "ท.3 (รถพ่วง/หัวลาก)" | "ท.4 (วัตถุอันตราย)" | "ท.2 (รถบรรทุก)";

export type VehicleStatus =
  | "พร้อมใช้งาน"
  | "กำลังวิ่ง"
  | "วาง Drop หน้างาน"
  | "ซ่อมบำรุง"
  | "งดใช้";

export interface TireRecord {
  position: string; // เช่น หน้าซ้าย (FL), เพลา 1 ซ้ายนอก (A1-LO), ยางอะไหล่
  serialNo: string; // เบอร์ยาง / ซีเรียลยาง
  brand: string; // ยี่ห้อ เช่น Bridgestone, Michelin, Otani
  size: string; // ขนาดยาง เช่น 11R22.5
  installedDate?: string; // วันที่ใส่ยาง
  condition?: "ดี" | "พอใช้" | "ใกล้หมด/ควรเปลี่ยน";
}

export type MaintenanceCategory =
  | "เช็กระยะ PM"
  | "ซ่อมด่วน CM"
  | "ยาง & ช่วงล่าง"
  | "เบรก & ลม"
  | "ไฟฟ้า & แอร์"
  | "เครื่องเย็น / Genset"
  | "ต่อภาษี/ตรอ./ประกัน";

export type MaintenanceStatus =
  | "รับแจ้งซ่อม"
  | "กำลังซ่อม"
  | "รออะไหล่"
  | "ซ่อมเสร็จพร้อมวิ่ง";

export interface MaintenanceLog {
  id: string;
  workOrderNo?: string; // เลขใบแจ้งซ่อม เช่น WO-2612-01
  date: string;
  completedDate?: string; // วันที่ซ่อมเสร็จ
  category?: MaintenanceCategory;
  status?: MaintenanceStatus;
  garage: string; // อู่ / ศูนย์บริการ / ห้องซ่อมบริษัท
  mechanic?: string; // ช่างผู้รับผิดชอบ
  description: string; // รายการซ่อม / เปลี่ยนอะไหล่
  partsCost?: number; // ค่าอะไหล่ (บาท)
  laborCost?: number; // ค่าแรง (บาท)
  cost: number; // ค่าใช้จ่ายรวม (บาท)
  odometerKm?: number;
}

export const DRIVER_DOC_CATEGORIES = [
  "รูปถ่ายหน้าตรง พขร.",
  "สำเนาบัตรประชาชน",
  "สำเนาทะเบียนบ้าน",
  "วุฒิการศึกษา",
  "หน้าสมุดบัญชีธนาคาร (Book Bank)",
  "สำเนาใบขับขี่ ท.3 / ท.4",
  "สำเนาบัตรผ่านท่าเรือ",
  "ใบรับรองอบรมขับขี่ปลอดภัย / Safety",
  "ใบรับรองแพทย์ / ผลตรวจสารเสพติด",
  "ผลตรวจประวัติอาชญากรรม",
  "ใบสมัครงาน / สัญญาจ้าง / PDPA",
  "สัญญาค้ำประกัน & เอกสารผู้ค้ำ",
] as const;

export type DriverDocCategory = (typeof DRIVER_DOC_CATEGORIES)[number];

export const DRIVER_DISPATCH_ALLOWED_DOCS: DriverDocCategory[] = [
  "รูปถ่ายหน้าตรง พขร.",
  "สำเนาใบขับขี่ ท.3 / ท.4",
  "สำเนาบัตรผ่านท่าเรือ",
  "ใบรับรองอบรมขับขี่ปลอดภัย / Safety",
];

export interface DriverDocument {
  id: string;
  category: DriverDocCategory;
  fileName: string;
  fileDataUrl: string;
  note?: string;
  uploadedAt: string;
}

export interface CompanyProfile {
  name: string;
  address: string;
  taxId: string;
  phone: string;
  bankAccount: string; // เช่น ธ.กสิกรไทย เลขบัญชี xxx-x-xxxxx-x ชื่อบัญชี ...
}

export interface MasterEntry {
  id: string;
  name: string;
  phone?: string;
  // Driver-specific HR, License, Payroll & Emergency fields
  employeeCode?: string;
  nickname?: string;
  idCardNo?: string;
  lineId?: string;
  driverStatus?: DriverStatus;
  driverAffiliation?: "พขร. ประจำบริษัท" | "พขร. รถร่วม"; // แยก พขร. ประจำบริษัท vs พขร. รถร่วม
  subcontractCompany?: string; // ชื่อบริษัทรถร่วม (กรณี พขร. รถร่วม เช่น บจก. พีเอสพี ทรานสปอร์ต)
  hireDate?: string;
  assignedTractor?: string;
  licenseType?: DriverLicenseType;
  licenseNo?: string;
  licenseExpiry?: string;
  portPassNo?: string;
  portPassExpiry?: string;
  baseSalary?: number;
  bankName?: string;
  bankAccountNo?: string;
  emergencyContact?: string;
  emergencyPhone?: string;
  guarantorName?: string;
  guarantorPhone?: string;
  driverDocuments?: DriverDocument[];
  note?: string;
  // Vehicle (Tractor & Trailer) fields
  vehicleType?: "หัวลาก" | "หางพ่วง";
  plateNo?: string;
  fleetCode?: string; // เบอร์ข้างรถ เช่น TR-01, TL-01
  brandModel?: string; // ยี่ห้อ/รุ่น
  chassisNo?: string; // เลขตัวถัง
  engineNo?: string; // เลขเครื่อง (หัวลาก)
  vehicleStatus?: VehicleStatus;
  taxExpiry?: string; // วันหมดอายุภาษี/พ.ร.บ.
  inspection6mExpiry?: string; // วันครบกำหนดตรวจสภาพ 6 เดือน (ตรอ./กรมขนส่ง)
  insuranceExpiry?: string; // วันหมดอายุประกันภัย
  insuranceInfo?: string; // บริษัทประกัน/ชั้นประกัน
  tireSpec?: string; // สรุปจำนวนล้อ/ขนาดยาง
  wheelCount?: number; // จำนวนล้อ (6 / 8 / 10 / 12)
  tireSize?: string; // ขนาดยางมาตรฐาน เช่น 11R22.5
  tires?: TireRecord[]; // ทะเบียนยางรายตำแหน่งล้อ
  odometerKm?: number; // เลขไมล์ล่าสุด (หัวลาก)
  nextServiceKm?: number; // รอบเช็กระยะถัดไป (หัวลาก)
  gpsId?: string; // รหัส GPS (หัวลาก)
  fuelRateHeavy?: number; // กม./ลิตร ตู้หนัก
  fuelRateLight?: number; // กม./ลิตร ตู้เบา
  hasGenset?: boolean; // มีปลั๊ก/ชุดปั่นไฟตู้เย็น
  trailerType?: string; // ก้างปลา 40' 3 เพลา / พื้นเรียบ ฯลฯ
  supportedContainerSizes?: string; // รองรับตู้ 20'/40'/HC
  twistLockCount?: number; // จำนวน Twist Lock
  tareWeightKg?: number; // น้ำหนักตัวรถ/หาง (กก.)
  currentLocation?: string; // ตำแหน่งหาง/รถปัจจุบัน
  equipmentList?: string; // อุปกรณ์ติดรถ (แม่แรง, สายรัด, ถังดับเพลิง)
  maintenanceLogs?: MaintenanceLog[]; // ประวัติซ่อมบำรุงรายคัน
  // Customer, GPS & Receipt fields
  customerCode?: string;
  contactPerson?: string;
  email?: string;
  branch?: string;
  creditTermDays?: number;
  customerGrade?: "A" | "B" | "C";
  latitude?: string;
  longitude?: string;
  googleMapsUrl?: string;
  receiptName?: string;
  receiptAddress?: string;
  receiptPhone?: string;
  taxId?: string;
  province?: string;
  district?: string;
  zone?: string; // โซนภูมิภาค เช่น กลาง, ตะวันออก, ใต้, เหนือ, ตะวันออกเฉียงเหนือ
  address?: string;
  // Company / Leased Container Master (Cont List)
  containerSizeSpec?: string; // เช่น 40'RH, 40'HC, 20'GP, 45'HC
  reeferBrand?: string; // ยี่ห้อเครื่องเย็น เช่น DAIKIN, Carrier, Thermo King, ตู้แห้ง
  reeferModel?: string; // รุ่นเครื่องเย็น เช่น LXE10E-A10
  ownerCompany?: string; // เจ้าของตู้ / สังกัด เช่น รถบริษัท, เช่า, ICL, YNT
}

export type TripStage =
  | "รอบรรจุ"
  | "รับตู้แล้ว"
  | "ถึงหน้างาน"
  | "กำลังวิ่ง"
  | "คืนตู้";

export type IncidentType =
  | "คิวท่าเรือ / โรงงานช้า"
  | "รถเสีย / ยางแตกกลางทาง"
  | "ตู้ชำรุด / ซีลมีปัญหา"
  | "เอกสารไม่ครบ / ผิดพลาด"
  | "ติดเวลา / อุบัติเหตุ"
  | "ปัญหาอื่น ๆ";

export interface TripIncident {
  id: string;
  timestamp: string;
  issueType: IncidentType;
  detail: string;
  reportedBy: string;
  photoDataUrl?: string;
  resolved?: boolean;
}

export type DispatchLegKey =
  | "pickup"
  | "parkPickup"
  | "deliver"
  | "parkReturn"
  | "return";

export const DISPATCH_FIVE_LEGS: {
  key: DispatchLegKey;
  label: string;
  fullLabel: string;
  defaultRole: TripLegRole;
}[] = [
  {
    key: "pickup",
    label: "รับ",
    fullLabel: "ขา 1: รับตู้เปล่า/ตู้หนัก",
    defaultRole: "ทอยตู้เปล่า (ลาน→โรงงาน)",
  },
  {
    key: "parkPickup",
    label: "พักรับ",
    fullLabel: "ขา 2: ลากพักลานก่อนส่ง",
    defaultRole: "ทอยตู้เปล่า (ลาน→โรงงาน)",
  },
  {
    key: "deliver",
    label: "ส่ง",
    fullLabel: "ขา 3: วิ่งเข้าส่ง/บรรจุโรงงาน",
    defaultRole: "วิ่งเต็มเที่ยว (มือ 1)",
  },
  {
    key: "parkReturn",
    label: "พักคืน",
    fullLabel: "ขา 4: ลากพักลานรอคืนท่า",
    defaultRole: "ลากตู้เปล่าคืนลาน",
  },
  {
    key: "return",
    label: "คืน",
    fullLabel: "ขา 5: ลากคืนตู้ท่าเรือ/ลาน",
    defaultRole: "ลากตู้เปล่าคืนลาน",
  },
];

export interface TripActualTimestamps {
  pickupIn?: string; // 1. เวลาเข้ารับตู้
  pickupOut?: string; // 2. เวลาออกรับตู้
  factoryIn?: string; // 3. เวลาถึงโรงงาน
  factoryOut?: string; // 4. เวลาออกโรงงาน
  returnIn?: string; // 5. เวลาเข้าคืนตู้
  returnOut?: string; // 6. เวลาออกคืนตู้
  completedAt?: string; // 7. เวลาลงข้อมูลจบงาน
}

export type TripLegRole =
  | "วิ่งเต็มเที่ยว (มือ 1)"
  | "คนขับรอง (มือ 2 / คู่กะ)"
  | "ทอยตู้เปล่า (ลาน→โรงงาน)"
  | "วิ่งยาวส่งท่า (Linehaul)"
  | "ลากตู้เปล่าคืนลาน"
  | "สลับหัวฉุกเฉิน (รับช่วงต่อ)";

export interface TripLeg {
  id: string;
  legKey?: DispatchLegKey; // ผูกกับปุ่มจ่ายงานแยก 5 ขา (รับ/พักรับ/ส่ง/พักคืน/คืน)
  role: TripLegRole;
  driverRef?: string;
  driver: string;
  driverPhone?: string;
  tractor?: string;
  isSubcontract?: boolean; // จ่ายให้รถร่วมเฉพาะขานี้
  subcontractName?: string;
  routeSegment?: string;
  startAt?: string;
  endAt?: string;
  driverFee: number;
  allowance?: number;
  note?: string;
}

export interface StatusHistoryEntry {
  stage: TripStage;
  timestamp: string;
  by?: string;
}

export type ExpenseType =
  | "ค่า Gate Charge"
  | "ค่า Lift on-off"
  | "ค่าชั่งตู้หนัก"
  | "ค่าผ่านท่า"
  | "ค่ารับตู้"
  | "ค่าคืนตู้"
  | "ค่าทางด่วน"
  | "อื่น ๆ";

export type ExpenseStatus = "รอวางบิล" | "วางบิลแล้ว" | "รับเงินแล้ว";

export interface TripCost {
  heavy: number; // กม. ตู้หนัก
  light: number; // กม. ตู้เบา
  diesel: number; // บาท/ลิตร
  driverFee: number; // ค่าเที่ยวคนขับ (บาท)
  freightRevenue: number; // ค่าขนส่งเรียกเก็บลูกค้า (บาท)
  waitingFee?: number; // ค่ารอคอย / ค่าค้างคืน / ค่าบริการเสริม (บาท)
  waitingFeeHasVat?: boolean; // true = คิดเป็นบริการเสริม (VAT 7% + หัก 3%)
}

export interface TripExpense {
  id: string;
  type: ExpenseType;
  date: string;
  paid: number;
  billed: number;
  status: ExpenseStatus;
  receipt?: string; // Data URL (Local) or Storage URL (Supabase)
  note?: string;
}

export type TripPhotoSlot = "container" | "seal" | "eir" | "pod";

export interface TripPhotos {
  container?: string; // รูปสภาพตู้ & เบอร์ตู้
  seal?: string; // รูปซีลล็อกประตูตู้
  eir?: string; // รูปใบ EIR รับ/คืนตู้
  pod?: string; // รูปใบเซ็นรับสินค้า POD
}

export interface TripPreCheck {
  checkedAt: string;
  startOdometerKm?: number;
  tiresOk: boolean;
  brakesOk: boolean;
  twistLocksOk: boolean;
  lightsOk: boolean;
  documentsOk: boolean;
  note?: string;
}

export interface TripWaitingLog {
  id: string;
  startedAt: string;
  endedAt?: string;
  minutes?: number;
  location?: string;
}

export interface ContainerTrip {
  id: string;
  number: string; // เบอร์ตู้
  size: string; // 20 ฟุต / 40 ฟุต / 40'HC / 40'RF
  stage: TripStage;
  tractor?: string;
  trailer?: string;
  driver?: string;
  driverRef?: string;
  driverPhone?: string;
  dispatchCustomer?: string;
  dispatchCustomerRef?: string;
  loading?: string;
  loadingRef?: string;
  province?: string;
  district?: string;
  address?: string;
  pickup?: string; // datetime-local
  delivery?: string; // datetime-local
  returnDate?: string; // YYYY-MM-DD
  seal?: string;
  vgmKg?: number; // น้ำหนักรวมตู้สินค้า VGM (กก.) ตามกฎ SOLAS
  portTimeSlot?: string; // รหัสจองคิวเข้าท่าเรือ (e-Matching / Time Slot)
  driverAdvance?: number; // เงินทดรองจ่ายที่โอนให้ พขร. ก่อนออกรถ (บาท)
  isSubcontract?: boolean; // โหมดจ้างรถร่วม (Outsource / Subcontract)
  subcontractName?: string; // ชื่อบริษัทรถร่วม / เจ้าของรถร่วม
  subcontractCost?: number; // ค่าจ้างรถร่วม (หัก ณ ที่จ่าย 1% ท.ป.104/2544)
  extra?: string;
  cost?: TripCost;
  expenses: TripExpense[];
  legs?: TripLeg[]; // รองรับแบ่งขาวิ่ง (ทอยตู้/วิ่งยาว/มือ 1+มือ 2/สลับหัวฉุกเฉิน)
  statusHistory?: StatusHistoryEntry[];
  incidents?: TripIncident[];
  podImage?: string; // รูปใบ EIR / ใบเซ็นรับของ POD (Legacy mirror)
  photos?: TripPhotos; // รูปหลักฐาน 4 ช่องแยก (สภาพตู้ / ซีล / EIR / POD)
  preTripCheck?: TripPreCheck; // เช็กลิสต์ก่อนออกรถ 5 จุด + ไมล์เริ่มต้น
  waitingLogs?: TripWaitingLog[]; // บันทึกเวลารอคิวหน้าท่าเรือ/โรงงาน
  actualTimestamps?: TripActualTimestamps; // บันทึกเวลาเข้า-ออกจริง 7 จุด (KPI & Detention)
  isoCode?: string; // รหัส ISO ตู้ เช่น 22G1, 42G1, 45G1, 45R1
  fullWeightKg?: number; // น้ำหนักรวมตู้+สินค้า (กก.)
  tareWeightKg?: number; // น้ำหนักตู้เปล่า Tare Weight (กก.)
  dispatchNote?: string; // หมายเหตุด่วนสำหรับฝ่ายจัดรถ
}

export type JobType =
  | "Export"
  | "Import"
  | "ย้ายตู้เปล่า"
  | "งานในประเทศ"
  | "ข้ามแดน (Cross-Border)"
  | "วางหาง / Drop ตู้"
  | "เหมาคัน / รายวัน";

export type JobDocCategory =
  | "Booking / D/O"
  | "EIR (รับ-คืนตู้)"
  | "POD (ใบเซ็นรับสินค้า)"
  | "บิลน้ำมัน / ทางด่วน"
  | "ใบเสร็จค่าผ่านท่า / ยกตู้"
  | "ใบวางบิล / ใบเสร็จ (BN/RC)"
  | "หนังสือรับรอง 50 ทวิ (1%)"
  | "เอกสารอื่น ๆ";

export type JobBillingStatus =
  | "ยังไม่วางบิล"
  | "รอเอกสารครบ"
  | "วางบิลแล้ว"
  | "รับเงินแล้ว";

export type Wht50TawiStatus = "ยังไม่ได้รับ" | "ได้รับแล้ว" | "ไม่หัก";

export interface JobDocument {
  id: string;
  category: JobDocCategory;
  title: string;
  docNo?: string;
  docDate?: string;
  amount?: number;
  expenseScope?: "ต้นทุนบริษัท" | "เบิกคืนลูกค้า" | "เอกสารทั่วไป";
  tripId?: string;
  fileName?: string;
  fileDataUrl?: string;
  note?: string;
  uploadedAt: string;
}

export interface JobNoteEntry {
  id: string;
  timestamp: string;
  author: string;
  tag: "บัญชี/วางบิล" | "เอกสารขาด" | "ค่าใช้จ่ายเพิ่ม" | "ทั่วไป";
  content: string;
}

export interface Booking {
  id: string; // e.g. BK-0147
  jobType?: JobType;
  refDocNo?: string; // เลข Booking สายเรือ หรือเลข D/O
  customer: string;
  customerRef?: string;
  quantity: number;
  plannedPickup?: string; // YYYY-MM-DD
  cutoffDate?: string; // วันครบกำหนด Cut-off (Export) หรือ Free Time (Import)
  pickupYard?: string;
  pickupYardRef?: string;
  returnYard?: string;
  returnYardRef?: string;
  temperature?: string; // Set Temp °C (อุณหภูมิที่ตั้งตามลูกค้า)
  ventilationValue?: string; // ค่า Vent เช่น 0, 15, 25, 30
  ventilationUnit?: "%" | "CMH"; // หน่วยช่องระบายอากาศสายเรือ (% หรือ CMH)
  humidityPct?: string; // ความชื้นสัมพัทธ์ (%) สำหรับผักผลไม้
  preCooling?: boolean; // ทำความเย็นล่วงหน้าก่อนบรรจุ (Pre-Cooling)
  needGenset?: boolean; // ต้องใช้ชุดปั่นไฟ Genset ระหว่างขนส่ง
  cargoWeightTon?: number; // น้ำหนักสินค้าโดยประมาณ (ตัน)
  operationMode?:
    | "วิ่งรอโหลดกลับเลย (Live Load)"
    | "วางหางทิ้งไว้ (Drop Trailer)"
    | "สลับหาง / ชนหาง (Drop & Hook)"
    | "ทอยตู้ / ชัทเทิล (Shuttle)"
    | "แวะโหลดหลายจุด (Multi-Stop)"
    | "วางตู้ลงพื้น (Sideloader / Crane)"
    | "ลาก 2 ตู้ 20' พร้อมกัน (Twin-20)"
    | "ตีตู้เวียน (Street Turn)"
    | "ทอยตู้เปล่า / สลับหัว"; // legacy alias
  factoryRequirements?: string; // เงื่อนไขพิเศษหน้าโรงงาน (ชุดเซฟตี้/แจ้งทะเบียนล่วงหน้า)
  containerSize?: string; // ขนาดและประเภทตู้ เช่น 20'GP, 40'HC, 40'RH
  cargoCategory?: string; // หมวดสินค้า (General / Frozen / Chilled / DG / OOG)
  dgUnClass?: string; // เลข UN / IMO Class (กรณีวัตถุอันตราย DG)
  cargo?: string;
  shipper?: string;
  receiptName?: string;
  receiptAddress?: string;
  ship?: string;
  voyage?: string;
  shippingLine?: string; // สายเรือ เช่น Maersk, MSC, Evergreen, ONE
  terminalCode?: string; // รหัสท่าเรือ เช่น LCB-B4, ICD-M2, BKP-EAST
  demurrageDate?: string; // วันหมด Free Time ท่าเรือ (Import Demurrage)
  detentionDate?: string; // วันหมด Free Time คืนตู้เปล่า (Import Detention)
  freightRate?: number; // ค่าขนส่งมาตรฐานต่อตู้ (บาท)
  // Accounting & Job Document Vault
  billingStatus?: JobBillingStatus;
  billingNoteNo?: string;
  invoiceDueDate?: string; // วันครบกำหนดชำระ (YYYY-MM-DD)
  paidAmount?: number; // ยอดรับชำระจริงสะสม (รองรับรับบางส่วน)
  paidDate?: string; // วันที่ลูกค้าโอนเงินล่าสุด
  paidBank?: string; // ธนาคารที่รับโอน
  paidWhtAmount?: number; // ยอดหัก ณ ที่จ่าย 50 ทวิที่ลูกค้าหักไว้
  cancelled?: boolean;
  cancelledAt?: string;
  cancelReason?: string;
  dryRunFee?: number;
  wht50TawiStatus?: Wht50TawiStatus;
  documents?: JobDocument[];
  accountingNotes?: JobNoteEntry[];
  containers: ContainerTrip[];
}

export type AuditAction = "CREATE" | "UPDATE" | "DELETE";

export interface AuditFieldChange {
  field: string;
  before: string;
  after: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  entityType: MasterKind | "booking" | "trip";
  entityId: string;
  entityName: string;
  action: AuditAction;
  summary: string;
  changes?: AuditFieldChange[];
}

export type SalesStage =
  | "ลูกค้าใหม่"
  | "ขอราคา"
  | "ส่งใบเสนอราคาแล้ว"
  | "กำลังต่อรอง"
  | "ปิดดีลได้งาน"
  | "ไม่ผ่าน";

export interface SalesActivityLog {
  id: string;
  timestamp: string;
  channel: "โทร" | "LINE" | "เข้าพบ" | "อีเมล";
  note: string;
  by: string;
}

export interface SalesExpense {
  id: string;
  date: string;
  salesOwner: string;
  category: "ค่าน้ำมันพบลูกค้า" | "ค่าทางด่วน" | "ค่ารับรองลูกค้า" | "ค่าจอดรถ/อื่นๆ";
  amount: number;
  customerName?: string;
  note?: string;
  receiptDataUrl?: string;
  status: "รอตรวจบัญชี" | "อนุมัติจ่ายแล้ว";
}

export interface SalesLineItem {
  code: string; // เช่น TLC-1, TLC-2
  description: string; // รายละเอียดค่าบริการ
  unit: string; // เช่น ต่อตู้, ต่อเที่ยว
  qty: number;
  unitPrice: number;
}

export interface OceanFreightItem {
  goods: string; // ชื่อสินค้า เช่น ทุเรียนสด
  pol: string; // Port of Loading เช่น Laem Chabang
  pod: string; // Port of Delivery เช่น Nansha / Shekou
  sizeCont: string; // เช่น 40'RH
  etd: string; // วันที่เรือออก
  qty: number; // จำนวนตู้
  rateUsd: number; // อัตรา USD / ตู้
  remark?: string;
}

export interface SalesLead {
  id: string;
  quoteNo: string; // เช่น QT-202612-001
  companyName: string;
  customerCode?: string;
  customerTaxId?: string;
  contactPerson?: string;
  phone?: string;
  jobType: JobType;
  pickupYard?: string;
  loadingPlace?: string;
  returnYard?: string;
  containerSpec?: string; // เช่น 40' Reefer (-18°C)
  monthlyVolume?: number; // จำนวนตู้/เดือน
  quotedRate: number; // ราคาเสนอต่อตู้รวม (บาท)
  oceanFreightItems?: OceanFreightItem[]; // หมวด 1: Ocean Freight (USD)
  lineItems?: SalesLineItem[]; // หมวด 2: Thailand Local Charge (THB)
  validUntil?: string; // วันหมดอายุใบเสนอราคา YYYY-MM-DD
  estimatedCost?: number; // ต้นทุนประมาณการต่อตู้ (บาท)
  nextFollowUpDate?: string; // วันนัดโทร/ทัก LINE ติดตาม
  lostReason?: string; // เหตุผลกรณีปิดดีลไม่ผ่าน
  creditTermDays?: number;
  stage: SalesStage;
  ownerName?: string; // ชื่อเซลล์
  note?: string; // เงื่อนไขสำหรับแสดงบนใบเสนอราคาลูกค้า
  internalNote?: string; // โน้ตภายในบริษัท (ไม่แสดงบนใบเสนอราคา)
  convertedBookingId?: string;
  revision?: number; // รอบแก้ไขใบเสนอราคา เช่น Rev.1, Rev.2
  activities?: SalesActivityLog[]; // ประวัติการคุย/ติดตามลูกค้า
  createdAt: string;
}

export type DepartmentRole =
  | "admin"
  | "sales"
  | "dispatch"
  | "fleet_fuel"
  | "accounting"
  | "hr"
  | "it"
  | "driver";

export interface SystemUser {
  id: string;
  employeeCode: string;
  name: string;
  role: DepartmentRole;
  pin: string;
  active: boolean;
  phone?: string;
  baseSalary?: number;
  bankName?: string;
  bankAccountNo?: string;
}

export const ROLE_CODE_PREFIX: Record<DepartmentRole, string> = {
  admin: "ADM",
  sales: "SLS",
  dispatch: "DSP",
  fleet_fuel: "FLT",
  accounting: "ACC",
  hr: "HR",
  it: "IT",
  driver: "DRV",
};

export function generateNextEmployeeCode(
  role: DepartmentRole,
  existingCodes: Array<string | undefined>
): string {
  const prefix = ROLE_CODE_PREFIX[role] || "EMP";
  const regex = new RegExp(`^${prefix}-?(\\d+)$`, "i");
  let maxNum = 0;
  for (const raw of existingCodes) {
    if (!raw) continue;
    const match = raw.trim().match(regex);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${String(maxNum + 1).padStart(3, "0")}`;
}

export interface RealtimeAlert {
  id: string;
  timestamp: string;
  level: "urgent" | "success" | "info";
  title: string;
  message: string;
  href?: string;
  read?: boolean;
  targetRoles?: DepartmentRole[];
}

export interface DriverBlacklistEntry {
  id: string;
  fullName: string;
  idCardMasked: string; // ซ่อนเลขบัตรตาม PDPA เช่น 1-xxxx-xxxxx-12-3
  phone?: string;
  reason: string;
  incidentDate?: string;
  severity: "สูง" | "กลาง";
  addedBy?: string;
  createdAt: string;
}

export interface DeptRequest {
  id: string;
  fromRole: DepartmentRole;
  toRole: DepartmentRole;
  title: string;
  detail: string;
  bookingId?: string;
  status: "รออนุมัติ" | "อนุมัติแล้ว" | "ปฏิเสธ";
  expiresAt: string; // ISO timestamp
  responseData?: string;
  respondedBy?: string;
  createdAt: string;
}

export interface ModuleVisibility {
  consolidatedBilling: boolean; // ใบวางบิลรวมหลายเที่ยว + Line-Item VAT/WHT + CN/DN
  ocrScanner: boolean; // สแกนตรวจบิล OCR Anti-Hallucination
  thaiTaxCenter: boolean; // ศูนย์ภาษีไทย (ภ.พ.30 + RD Prep ภ.ง.ด.3/53)
  assetsAndBank: boolean; // ทะเบียนสินทรัพย์/ค่าเสื่อมราคา + กระทบยอดธนาคาร
  arAgingAndTruckPnl: boolean; // รายงานอายุหนี้ AR Aging 30/60/90 + กำไรรายคัน
  periodLock: boolean; // ล็อกงวดบัญชีป้องกันแก้ย้อนหลัง
}

export const DEFAULT_MODULE_VISIBILITY: ModuleVisibility = {
  consolidatedBilling: true,
  ocrScanner: false,
  thaiTaxCenter: true,
  assetsAndBank: false,
  arAgingAndTruckPnl: true,
  periodLock: true,
};

export interface ShorePayment {
  id: string;
  bookingId: string;
  tripId: string;
  containerNo: string;
  containerSize?: string;
  customer: string;
  shoreDate: string; // YYYY-MM-DD
  receiptNo: string;
  vessel: string;
  voyage: string;
  returnYard: string;
  amount: number;
  vatPct: number;
  whtPct: number;
  billingMode: "รายได้(วางบิลได้)" | "ต้นทุนบริษัท";
  receiptOwner: "ใบเสร็จลูกค้า" | "ใบเสร็จบริษัท";
  bankAccount: string;
  note?: string;
  confirmed: boolean;
  confirmedAt?: string;
}

export type SparePartCategory =
  | "ยางรถ (Tires)"
  | "น้ำมันเครื่อง & กรอง"
  | "เบรก ช่วงล่าง & สายลม"
  | "ไฟฟ้า แบต & แอร์"
  | "เครื่องเย็น / Genset"
  | "อะไหล่อื่นๆ";

export interface SparePartItem {
  id: string;
  sku: string;
  name: string;
  category: SparePartCategory;
  unit: string; // เส้น, ลิตร, ลูก, ชิ้น, ชุด
  quantity: number;
  minStock: number; // จุดสั่งซื้อขั้นต่ำ (Reorder Point)
  unitPrice: number; // ราคาเฉลี่ยต่อหน่วย (บาท)
  location?: string; // ตำแหน่งชั้นวางในคลัง
  note?: string;
}

export interface StockMovement {
  id: string;
  date: string; // YYYY-MM-DD
  partId: string;
  partName: string;
  type: "IN" | "OUT" | "ADJUST";
  qty: number;
  unitPrice: number;
  totalAmount: number;
  vehicleId?: string;
  vehiclePlate?: string;
  byPerson?: string; // ช่างผู้เบิก / ผู้รับเข้า
  vendorOrRef?: string; // ร้านค้า / เลขบิล
  note?: string;
}

export interface DailyExpenseEntry {
  id: string;
  date: string; // YYYY-MM-DD
  kind: "FUEL" | "DRIVER_CASH" | "CHECKPOINT" | "PETTY_IN" | "PETTY_OUT";
  tractor?: string;
  driver?: string;
  liters?: number;
  // Driver cash 6 categories (from ต้นแบบค่าใช้จ่าย.xlsx)
  thaiTrip?: number;
  laosTrip?: number;
  detention?: number;
  toll?: number;
  returnGenset?: number;
  other?: number;
  // Checkpoint / Petty cash
  checkpointZone?: string; // เช่น แหลมฉบัง / นครพนม / มุกดาหาร / ออฟฟิศ
  label?: string;
  unitPrice?: number;
  qty?: number;
  amount: number;
  note?: string;
}

export interface RouteRateRule {
  id: string;
  origin: string; // ต้นทาง เช่น แหลมฉบัง, ลานลาดกระบัง (ICD)
  destination: string; // ปลายทาง เช่น อมตะซิตี้ ชลบุรี, จันทบุรี, สมุทรปราการ
  containerSize: string; // เช่น 40'HC, 40'RH, 20'GP
  sellingRate: number; // ราคาขายมาตรฐาน (บาท/ตู้)
  ownTruckCost: number; // ต้นทุนมาตรฐานรถบริษัท (บาท)
  subcontractCost: number; // เรทจ้างรถร่วมมาตรฐาน (บาท)
  driverFee: number; // ค่าเที่ยว พขร. มาตรฐาน (บาท)
  distanceKm?: number;
  note?: string;
}

export interface TMSState {
  companyProfile?: CompanyProfile;
  masters: Record<MasterKind, MasterEntry[]>;
  jobs: Booking[];
  salesLeads?: SalesLead[];
  auditLogs?: AuditLogEntry[];
  users?: SystemUser[];
  driverBlacklist?: DriverBlacklistEntry[];
  deptRequests?: DeptRequest[];
  lockedPeriods?: string[]; // งวดบัญชีที่ล็อกปิดงบแล้ว เช่น ["2026-11"]
  salesExpenses?: SalesExpense[]; // บิลเบิกค่าใช้จ่ายงานขาย (น้ำมัน/ทางด่วน/รับรอง)
  shorePayments?: ShorePayment[]; // รายการค่าชอ (Shore / Port Lift-Off)
  spareParts?: SparePartItem[]; // คลังยาง & อะไหล่รถ
  stockMovements?: StockMovement[]; // ประวัติรับเข้า-เบิกออกคลังยาง/อะไหล่
  dailyExpenses?: DailyExpenseEntry[]; // สมุดค่าใช้จ่ายประจำวัน & เงินสดย่อย
  pettyCashOpening?: number; // เงินสดย่อยยกมาตั้งต้น (บาท)
  driverLeaveDates?: Record<string, string[]>; // map driverName -> ["YYYY-MM-DD", ...] วันลา "ล"
  routeRates?: RouteRateRule[]; // ตารางเรทราคา & ต้นทุนมาตรฐานต่อเส้นทาง (FreightRule + StandardCost)
}

export interface CatalogField {
  key: keyof MasterEntry;
  label: string;
  type?: "text" | "tel" | "textarea" | "select";
  options?: string[];
  required?: boolean;
}

export const MASTER_CATALOG: Record<
  MasterKind,
  { title: string; subtitle: string; fields: CatalogField[] }
> = {
  drivers: {
    title: "คนขับรถ",
    subtitle: "รายชื่อและเบอร์ติดต่อ พขร.",
    fields: [
      { key: "name", label: "ชื่อคนขับ", required: true },
      { key: "phone", label: "เบอร์โทรศัพท์", type: "tel" },
    ],
  },
  vehicles: {
    title: "รถหัวลาก / หางพ่วง",
    subtitle: "ทะเบียนรถในกองยานสำหรับเลือกจ่ายงาน",
    fields: [
      { key: "name", label: "ทะเบียนรถ", required: true },
      {
        key: "vehicleType",
        label: "ประเภท",
        type: "select",
        options: ["หัวลาก", "หางพ่วง"],
      },
    ],
  },
  containers: {
    title: "ทะเบียนตู้คอนเทนเนอร์ (Cont List)",
    subtitle: "ทะเบียนตู้บริษัท / ตู้เช่า พร้อมขนาดและยี่ห้อเครื่องเย็น (ใช้ดึงเบอร์ตู้อัตโนมัติ)",
    fields: [
      { key: "name", label: "เบอร์ตู้คอนเทนเนอร์ (Container No.)", required: true },
      {
        key: "containerSizeSpec",
        label: "ขนาด / ประเภทตู้",
        type: "select",
        options: ["40'RH (ตู้เย็นสูง)", "40'RF (ตู้เย็น)", "40'HC (ตู้แห้งสูง)", "20'GP (ตู้แห้ง)", "45'HC", "45'RH"],
      },
      {
        key: "reeferBrand",
        label: "ยี่ห้อเครื่องทำความเย็น",
        type: "select",
        options: ["DAIKIN", "Carrier", "Thermo King", "Star Cool", "ตู้แห้ง (ไม่มีเครื่องเย็น)"],
      },
      { key: "reeferModel", label: "รุ่นเครื่องเย็น (Model เช่น LXE10E)" },
      { key: "ownerCompany", label: "สังกัด / เจ้าของตู้ (เช่น รถบริษัท, ตู้เช่าสายเรือ)" },
      { key: "note", label: "หมายเหตุสภาพตู้", type: "textarea" },
    ],
  },
  customers: {
    title: "ลูกค้า",
    subtitle: "ผู้ว่าจ้างและข้อมูลออกใบเสร็จ/ใบกำกับภาษี",
    fields: [
      { key: "name", label: "ชื่อลูกค้า", required: true },
      { key: "taxId", label: "เลขผู้เสียภาษี" },
      { key: "receiptName", label: "ชื่อออกใบเสร็จ" },
      { key: "receiptAddress", label: "ที่อยู่ออกใบเสร็จ", type: "textarea" },
    ],
  },
  loading: {
    title: "สถานที่บรรจุ / ล้ง / โรงงาน",
    subtitle: "พิกัดล้ง–โรงงาน พร้อมผู้ติดต่อ เบอร์โทร และลิงก์ Google Maps (ดึงลงการ์ดส่ง พขร. อัตโนมัติ)",
    fields: [
      { key: "name", label: "ชื่อโรงงาน / ล้ง", required: true },
      {
        key: "zone",
        label: "โซนภูมิภาค",
        type: "select",
        options: ["ภาคกลาง", "ภาคตะวันออก", "ภาคใต้", "ภาคเหนือ", "ภาคตะวันออกเฉียงเหนือ", "ชายแดน / ข้ามประเทศ"],
      },
      { key: "province", label: "จังหวัด" },
      { key: "district", label: "อำเภอ / เขต" },
      { key: "contactPerson", label: "ชื่อผู้ติดต่อหน้างาน / หน้าล้ง" },
      { key: "phone", label: "เบอร์โทรหน้างาน", type: "tel" },
      { key: "googleMapsUrl", label: "ลิงก์พิกัด Google Maps (https://maps.app.goo.gl/...)" },
      { key: "address", label: "ที่อยู่สถานที่", type: "textarea" },
    ],
  },
  pickup: {
    title: "ลานรับตู้",
    subtitle: "จุดรับตู้เปล่า/ตู้หนัก พร้อมผู้ติดต่อ เบอร์โทร และพิกัด Google Maps",
    fields: [
      { key: "name", label: "ชื่อลานรับตู้", required: true },
      {
        key: "zone",
        label: "โซนภูมิภาค",
        type: "select",
        options: ["ภาคกลาง", "ภาคตะวันออก", "ภาคใต้", "ภาคเหนือ", "ภาคตะวันออกเฉียงเหนือ", "ชายแดน / ข้ามประเทศ"],
      },
      { key: "contactPerson", label: "ผู้ติดต่อหน้าลาน" },
      { key: "phone", label: "เบอร์โทรลานรับตู้", type: "tel" },
      { key: "googleMapsUrl", label: "ลิงก์พิกัด Google Maps (https://maps.app.goo.gl/...)" },
      { key: "address", label: "ที่อยู่", type: "textarea" },
    ],
  },
  returns: {
    title: "ลานคืนตู้ / ท่าเรือ",
    subtitle: "ท่าเรือ ด่านชายแดน และลานคืนตู้ พร้อมผู้ติดต่อ เบอร์โทร และพิกัด Google Maps",
    fields: [
      { key: "name", label: "ชื่อลานคืนตู้ / ท่าเรือ", required: true },
      {
        key: "zone",
        label: "โซนภูมิภาค",
        type: "select",
        options: ["ภาคกลาง", "ภาคตะวันออก", "ภาคใต้", "ภาคเหนือ", "ภาคตะวันออกเฉียงเหนือ", "ชายแดน / ข้ามประเทศ"],
      },
      { key: "contactPerson", label: "ผู้ติดต่อหน้าท่า/ลาน" },
      { key: "phone", label: "เบอร์โทร", type: "tel" },
      { key: "googleMapsUrl", label: "ลิงก์พิกัด Google Maps (https://maps.app.goo.gl/...)" },
      { key: "address", label: "ที่อยู่", type: "textarea" },
    ],
  },
};

export const VEHICLE_STATUSES: VehicleStatus[] = [
  "พร้อมใช้งาน",
  "กำลังวิ่ง",
  "วาง Drop หน้างาน",
  "ซ่อมบำรุง",
  "งดใช้",
];

export const TRAILER_TYPES = [
  "หางก้างปลา 40' (3 เพลา)",
  "หางก้างปลา 40' (2 เพลา)",
  "หางก้างปลา 20' (2 เพลา)",
  "หางพื้นเรียบ Flatbed (3 เพลา)",
  "หางโรเบท Lowbed",
];

export const COMMON_TIRE_SIZES = [
  "11R22.5",
  "295/80R22.5",
  "315/80R22.5",
  "12R22.5",
  "10.00R20",
  "11.00R20",
];

export function generateTirePositions(
  vehicleType: "หัวลาก" | "หางพ่วง",
  wheelCount: number,
  defaultSize = "11R22.5"
): TireRecord[] {
  const positions: string[] = [];
  if (vehicleType === "หัวลาก") {
    positions.push("หน้าซ้าย (FL)", "หน้าขวา (FR)");
    const rearAxles = wheelCount <= 6 ? 1 : 2;
    for (let a = 1; a <= rearAxles; a++) {
      positions.push(
        `เพลาขับ ${a} ซ้ายนอก (D${a}-LO)`,
        `เพลาขับ ${a} ซ้ายใน (D${a}-LI)`,
        `เพลาขับ ${a} ขวาใน (D${a}-RI)`,
        `เพลาขับ ${a} ขวานอก (D${a}-RO)`
      );
    }
  } else {
    const axles = wheelCount <= 8 ? 2 : 3;
    for (let a = 1; a <= axles; a++) {
      positions.push(
        `เพลา ${a} ซ้ายนอก (A${a}-LO)`,
        `เพลา ${a} ซ้ายใน (A${a}-LI)`,
        `เพลา ${a} ขวาใน (A${a}-RI)`,
        `เพลา ${a} ขวานอก (A${a}-RO)`
      );
    }
  }
  positions.push("ยางอะไหล่ (SPARE)");
  return positions.map((position) => ({
    position,
    serialNo: "",
    brand: "",
    size: defaultSize,
    installedDate: "",
    condition: "ดี",
  }));
}

export const DRIVER_STATUSES: DriverStatus[] = [
  "พร้อมวิ่งงาน",
  "ลาหยุด",
  "พักงาน",
  "ลาออก",
];

export const DRIVER_LICENSE_TYPES: DriverLicenseType[] = [
  "ท.3 (รถพ่วง/หัวลาก)",
  "ท.4 (วัตถุอันตราย)",
  "ท.2 (รถบรรทุก)",
];

export const THAI_BANKS = [
  "กสิกรไทย (KBANK)",
  "ไทยพาณิชย์ (SCB)",
  "กรุงไทย (KTB)",
  "กรุงเทพ (BBL)",
  "กรุงศรีอยุธยา (BAY)",
  "ทหารไทยธนชาต (ttb)",
  "ออมสิน (GSB)",
];

export const JOB_TYPES: JobType[] = [
  "Export",
  "Import",
  "ย้ายตู้เปล่า",
  "งานในประเทศ",
  "ข้ามแดน (Cross-Border)",
  "วางหาง / Drop ตู้",
  "เหมาคัน / รายวัน",
];

export const JOB_DOC_CATEGORIES: JobDocCategory[] = [
  "Booking / D/O",
  "EIR (รับ-คืนตู้)",
  "POD (ใบเซ็นรับสินค้า)",
  "บิลน้ำมัน / ทางด่วน",
  "ใบเสร็จค่าผ่านท่า / ยกตู้",
  "ใบวางบิล / ใบเสร็จ (BN/RC)",
  "หนังสือรับรอง 50 ทวิ (1%)",
  "เอกสารอื่น ๆ",
];

export const JOB_BILLING_STATUSES: JobBillingStatus[] = [
  "ยังไม่วางบิล",
  "รอเอกสารครบ",
  "วางบิลแล้ว",
  "รับเงินแล้ว",
];

export const WHT_STATUSES: Wht50TawiStatus[] = [
  "ยังไม่ได้รับ",
  "ได้รับแล้ว",
  "ไม่หัก",
];

export const SALES_STAGES: SalesStage[] = [
  "ลูกค้าใหม่",
  "ขอราคา",
  "ส่งใบเสนอราคาแล้ว",
  "กำลังต่อรอง",
  "ปิดดีลได้งาน",
  "ไม่ผ่าน",
];

export const DEPARTMENT_ROLES: Record<
  DepartmentRole,
  { label: string; shortLabel: string; description: string; defaultPath: string }
> = {
  admin: {
    label: "ผู้บริหาร / เจ้าของกิจการ",
    shortLabel: "ผู้บริหาร (Admin)",
    description: "เห็นภาพรวมกำไรสุทธิและควบคุมทุกแผนก 100%",
    defaultPath: "/",
  },
  sales: {
    label: "ฝ่ายขาย & CS (ประสานงานลูกค้า / เปิดงาน)",
    shortLabel: "ฝ่ายขาย & CS",
    description: "ใบเสนอราคา, คำนวณน้ำมัน, เปิดบุ๊กกิ้ง/แจ้งขอรถ, ติดตามสถานะ & ส่งทะเบียนรถให้ลูกค้า",
    defaultPath: "/sales",
  },
  dispatch: {
    label: "ฝ่ายจัดรถ & ปฏิบัติการ",
    shortLabel: "ฝ่ายจัดรถ (Dispatch)",
    description: "เปิดบุ๊กกิ้ง, จัดคิวรถ, สลับหัวฉุกเฉิน, ใบงาน A4, ประวัติ 360°",
    defaultPath: "/dispatch",
  },
  fleet_fuel: {
    label: "ฝ่ายซ่อมบำรุง & คุมน้ำมัน",
    shortLabel: "ซ่อมบำรุง & น้ำมัน",
    description: "ทะเบียนรถ/หาง/ทะเบียนยาง, ตรวจน้ำมันจริง vs เกณฑ์, ประวัติ 360°",
    defaultPath: "/masters/vehicles",
  },
  accounting: {
    label: "ฝ่ายบัญชี & การเงิน",
    shortLabel: "ฝ่ายบัญชี (Accounting)",
    description: "คลังเอกสารจ๊อบ, วางบิล BN, 50 ทวิ 1%, รายงาน & Export Excel",
    defaultPath: "/accounting",
  },
  hr: {
    label: "ฝ่ายบุคคล (HR)",
    shortLabel: "ฝ่ายบุคคล (HR)",
    description: "ฐานข้อมูล พขร., ใบขับขี่ ท.3/ท.4, บัตรผ่านท่า, เตือนหมดอายุ, ประวัติคนขับ",
    defaultPath: "/masters/drivers",
  },
  it: {
    label: "ฝ่ายไอที & ดูแลระบบ (IT)",
    shortLabel: "ฝ่ายไอที (IT)",
    description: "จัดการบัญชีผู้ใช้ 8 แผนก, สถานะ Cloud/DB, Backup/Restore, Audit Log",
    defaultPath: "/it",
  },
  driver: {
    label: "พนักงานขับรถ (พขร.)",
    shortLabel: "คนขับ (Driver)",
    description: "แอปมือถือเฉพาะคนขับ: ดูงาน, นำทาง Maps, อัปเดตสถานะ, แจ้งปัญหา",
    defaultPath: "/driver",
  },
};

export const TRIP_LEG_ROLES: TripLegRole[] = [
  "วิ่งเต็มเที่ยว (มือ 1)",
  "คนขับรอง (มือ 2 / คู่กะ)",
  "ทอยตู้เปล่า (ลาน→โรงงาน)",
  "วิ่งยาวส่งท่า (Linehaul)",
  "ลากตู้เปล่าคืนลาน",
  "สลับหัวฉุกเฉิน (รับช่วงต่อ)",
];

export const INCIDENT_TYPES: IncidentType[] = [
  "คิวท่าเรือ / โรงงานช้า",
  "รถเสีย / ยางแตกกลางทาง",
  "ตู้ชำรุด / ซีลมีปัญหา",
  "เอกสารไม่ครบ / ผิดพลาด",
  "ติดเวลา / อุบัติเหตุ",
  "ปัญหาอื่น ๆ",
];

export const TRIP_STAGES: TripStage[] = [
  "รอบรรจุ",
  "รับตู้แล้ว",
  "ถึงหน้างาน",
  "กำลังวิ่ง",
  "คืนตู้",
];

export const CONTAINER_SIZES = [
  "20'GP (ตู้แห้ง 20 ฟุต)",
  "40'GP (ตู้แห้ง 40 ฟุต)",
  "40'HC (ตู้แห้งสูง 40 ฟุต)",
  "45'HC (ตู้แห้งยาวพิเศษ 45 ฟุต)",
  "20'RF (ตู้เย็น 20 ฟุต)",
  "40'RH (ตู้เย็นสูง 40 ฟุต)",
  "45'RH (ตู้เย็นยาวพิเศษ 45 ฟุต)",
  "20'OT (เปิดหลังคา 20 ฟุต)",
  "40'OT (เปิดหลังคา 40 ฟุต)",
  "20'FR (Flat Rack 20 ฟุต)",
  "40'FR (Flat Rack 40 ฟุต)",
  "20'ISO Tank (ตู้แทงค์)",
];

export const EXPENSE_TYPES: ExpenseType[] = [
  "ค่า Gate Charge",
  "ค่า Lift on-off",
  "ค่าชั่งตู้หนัก",
  "ค่าผ่านท่า",
  "ค่ารับตู้",
  "ค่าคืนตู้",
  "ค่าทางด่วน",
  "อื่น ๆ",
];

export const EXPENSE_STATES: ExpenseStatus[] = [
  "รอวางบิล",
  "วางบิลแล้ว",
  "รับเงินแล้ว",
];
