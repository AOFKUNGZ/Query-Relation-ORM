/**
 * menus.data.ts
 * ระบบรายการอาหารของโรงอาหาร: ค่าคงที่ ชนิดข้อมูล และข้อมูลตั้งต้น
 */

/** หมวดอาหารที่รองรับ */
export const MENU_CATEGORIES = ['rice', 'noodle', 'drink', 'dessert'] as const;

export type MenuCategory = (typeof MENU_CATEGORIES)[number];

/** โครงสร้างข้อมูลเมนู 1 รายการ */
export type Menu = {
  id: number;
  name: string; // 1–120 อักขระ
  shop: string; // 1–60 อักขระ
  sku: string; // 1–20 อักขระ และห้ามซ้ำ
  category: MenuCategory;
  price: number; // จำนวนเงินไม่ติดลบ รองรับทศนิยมไม่เกิน 2 ตำแหน่ง
  spicyLevel: number; // จำนวนเต็ม 0–5
};

// prettier-ignore
const menuRecords: Omit<Menu, 'sku'>[] = [
  { id: 1, name: 'ข้าวกะเพราหมูสับไข่ดาว', shop: 'ร้านป้าแดง', category: 'rice', price: 50, spicyLevel: 3 },
  { id: 2, name: 'ข้าวมันไก่', shop: 'ร้านป้าแดง', category: 'rice', price: 45, spicyLevel: 0 },
  { id: 3, name: 'ข้าวผัดปู', shop: 'ครัวคุณหมวย', category: 'rice', price: 70, spicyLevel: 1 },
  { id: 4, name: 'ก๋วยเตี๋ยวต้มยำหมูน้ำตก', shop: 'ก๋วยเตี๋ยวลุงสมชาย', category: 'noodle', price: 55, spicyLevel: 4 },
  { id: 5, name: 'ผัดไทยกุ้งสด', shop: 'ครัวคุณหมวย', category: 'noodle', price: 65, spicyLevel: 1 },
  { id: 6, name: 'บะหมี่เกี๊ยวหมูแดง', shop: 'ก๋วยเตี๋ยวลุงสมชาย', category: 'noodle', price: 50, spicyLevel: 0 },
  { id: 7, name: 'ชาไทยเย็น', shop: 'น้ำปั่นพี่นุ่น', category: 'drink', price: 30, spicyLevel: 0 },
  { id: 8, name: 'น้ำมะนาวโซดา', shop: 'น้ำปั่นพี่นุ่น', category: 'drink', price: 25, spicyLevel: 0 },
  { id: 9, name: 'ข้าวเหนียวมะม่วง', shop: 'ขนมหวานแม่ศรี', category: 'dessert', price: 60, spicyLevel: 0 },
  { id: 10, name: 'บัวลอยไข่หวาน', shop: 'ขนมหวานแม่ศรี', category: 'dessert', price: 35, spicyLevel: 0 },
];

// สร้าง SKU จาก id เพื่อให้ข้อมูลตัวอย่างแต่ละรายการมีรหัสไม่ซ้ำกัน
export const menus: Menu[] = menuRecords.map((menu) => ({
  ...menu,
  sku: `MENU-${String(menu.id).padStart(4, '0')}`,
}));
