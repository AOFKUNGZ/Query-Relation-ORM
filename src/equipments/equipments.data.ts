/**
 * equipments.data.ts
 * ------------------------------------------------------------------
 * ไฟล์นิยาม "ข้อมูล" ของอุปกรณ์:
 *   - ค่าคงที่ที่ใช้เป็นตัวเลือก (ประเภท / สถานะ)
 *   - ชนิดข้อมูล (type) ของอุปกรณ์
 *   - ข้อมูลตั้งต้น (seed data) ที่ใช้แทนฐานข้อมูลจริง
 */

// ค่าคงที่: รายการค่าที่อนุญาต
// ใช้ `as const` เพื่อให้ TypeScript มองเป็นค่าคงที่ (readonly tuple)
// และนำไปสร้าง union type ด้านล่างได้

/** ประเภทอุปกรณ์ที่ระบบรองรับ */
export const EQUIPMENT_CATEGORIES = [
  'camera',
  'laptop',
  'sensor',
  'projector',
] as const;

/** สถานะของอุปกรณ์: ว่าง / ถูกยืม / ซ่อม */
export const EQUIPMENT_STATUSES = ['available', 'borrowed', 'repair'] as const;

// ชนิดข้อมูล (Types)

/** union type ของประเภท (category) เช่น 'camera' | 'laptop' | ... */
export type EquipmentCategory = (typeof EQUIPMENT_CATEGORIES)[number];

/** union type ของสถานะ เช่น 'available' | 'borrowed' | 'repair' */
export type EquipmentStatus = (typeof EQUIPMENT_STATUSES)[number];

/** โครงสร้างข้อมูลอุปกรณ์ 1 รายการ */
export type Equipment = {
  id: number; // รหัสอุปกรณ์ (ไม่ซ้ำกัน)
  name: string; // ชื่ออุปกรณ์
  category: EquipmentCategory; // ประเภทอุปกรณ์
  status: EquipmentStatus; // สถานะปัจจุบัน
  pricePerDay: number; // ค่าเช่าต่อวัน (บาท)
  year: number; // ปีที่ซื้อ (พ.ศ.)
};

// ข้อมูลตั้งต้น (Seed data)
// Service จะคัดลอกข้อมูลชุดนี้ไปใช้ จึงไม่ถูกแก้ไขโดยตรง
// (prettier-ignore: คงรูปแบบ 1 แถว = 1 รายการ ให้อ่านเหมือนตาราง)

// prettier-ignore
export const equipments: Equipment[] = [
  // --- กล้อง ---
  { id: 1, name: 'Canon EOS R6', category: 'camera', status: 'available', pricePerDay: 800, year: 2564 },
  { id: 2, name: 'Sony A7 IV', category: 'camera', status: 'borrowed', pricePerDay: 900, year: 2565 },

  // --- โน้ตบุ๊ก ---
  { id: 3, name: 'MacBook Pro 14', category: 'laptop', status: 'available', pricePerDay: 600, year: 2566 },
  { id: 4, name: 'ThinkPad X1 Carbon', category: 'laptop', status: 'repair', pricePerDay: 0, year: 2563 },
  { id: 5, name: 'Dell XPS 13', category: 'laptop', status: 'borrowed', pricePerDay: 500, year: 2565 },

  // --- เซนเซอร์ ---
  { id: 6, name: 'DHT22 Temperature Sensor', category: 'sensor', status: 'available', pricePerDay: 20, year: 2562 },
  { id: 7, name: 'Ultrasonic Distance Sensor', category: 'sensor', status: 'available', pricePerDay: 15, year: 2561 },

  // --- โปรเจกเตอร์ ---
  { id: 8, name: 'Epson EB-X51 Projector', category: 'projector', status: 'available', pricePerDay: 350, year: 2564 },
  { id: 9, name: 'BenQ MW560 Projector', category: 'projector', status: 'repair', pricePerDay: 0, year: 2560 },

  // --- กล้อง (เพิ่มเติม) ---
  { id: 10, name: 'GoPro Hero 12', category: 'camera', status: 'available', pricePerDay: 400, year: 2567 },
];
