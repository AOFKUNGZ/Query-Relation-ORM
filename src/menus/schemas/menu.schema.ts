import { z } from 'zod';
import { MENU_CATEGORIES } from '../menus.data.js';

// ประเภทเมนู (category) ต้องเป็นหนึ่งใน MENU_CATEGORIES
export const MenuCategorySchema = z.enum(MENU_CATEGORIES, {
  error: `category ต้องเป็นหนึ่งใน ${MENU_CATEGORIES.join(', ')}`,
});

// กฎธุรกิจ: เครื่องดื่มและของหวานห้ามมีความเผ็ด

const NON_SPICY_CATEGORIES: readonly string[] = ['drink', 'dessert'];

export const NON_SPICY_MESSAGE =
  "เมนูหมวด 'drink' หรือ 'dessert' ต้องมี spicyLevel เป็น 0 เท่านั้น";

// แยกเป็นฟังก์ชันเพื่อให้ Create และ Update ใช้กฎเดียวกัน
export function isSpicyLevelValid(data: {
  category?: string;
  spicyLevel?: number;
}): boolean {
  return (
    data.category === undefined ||
    !NON_SPICY_CATEGORIES.includes(data.category) ||
    data.spicyLevel === undefined ||
    data.spicyLevel === 0
  );
}

const spicyLevelRule = {
  message: NON_SPICY_MESSAGE,
  path: ['spicyLevel'],
};

// ฟิลด์ที่ใช้ร่วมกันระหว่าง CreateMenuSchema และ UpdateMenuSchema
const MenuFields = z.strictObject(
  {
    name: z
      .string({ error: 'name ต้องเป็นข้อความ' })
      .trim()
      .min(1, 'name ต้องมีความยาว 1 ถึง 120 อักขระ')
      .max(120, 'name ต้องมีความยาว 1 ถึง 120 อักขระ'),
    sku: z
      .string({ error: 'sku ต้องเป็นข้อความ' })
      .trim()
      .min(1, 'sku ต้องไม่เป็นข้อความว่าง')
      .max(20, 'sku ต้องยาวไม่เกิน 20 อักขระ'),
    shop: z
      .string({ error: 'shop ต้องเป็นข้อความ' })
      .trim()
      .min(1, 'shop ต้องมีความยาว 1 ถึง 60 อักขระ')
      .max(60, 'shop ต้องมีความยาว 1 ถึง 60 อักขระ'),
    category: z
      .string({ error: 'category ต้องเป็นข้อความ' })
      .trim()
      .min(1, 'category ต้องไม่เป็นข้อความว่าง')
      .max(30, 'category ต้องยาวไม่เกิน 30 อักขระ'),
    price: z
      .number({ error: 'price ต้องเป็นตัวเลข' })
      // DECIMAL(10,2) รองรับได้สูงสุด 2 ตำแหน่งทศนิยม และราคาห้ามติดลบ
      .nonnegative('price ต้องไม่ติดลบ')
      .refine(
        (value) => Number.isInteger(value * 100),
        'price มีทศนิยมได้ไม่เกิน 2 ตำแหน่ง',
      ),
    spicyLevel: z
      .number({ error: 'spicyLevel ต้องเป็นตัวเลข' })
      .int('spicyLevel ต้องเป็นจำนวนเต็ม')
      .min(0, 'spicyLevel ต้องอยู่ระหว่าง 0 ถึง 5')
      .max(5, 'spicyLevel ต้องอยู่ระหว่าง 0 ถึง 5'),
  },
  
  // strict: เขตข้อมูลที่ไม่รู้จัก (เช่น id) จะถูกปฏิเสธด้วยรหัส 400
  {
    error: (issue) =>
      issue.code === 'unrecognized_keys'
        ? `ไม่อนุญาตให้ส่งเขตข้อมูล: ${issue.keys.join(', ')}`
        : undefined,
  },
);

// ตอนสร้างต้องส่งทุกฟิลด์ที่กำหนด และตรวจเงื่อนไขเรื่องระดับความเผ็ด

export const CreateMenuSchema = MenuFields.refine(
  isSpicyLevelValid,
  spicyLevelRule,
);

// ตอนแก้ไขรับเฉพาะฟิลด์ที่เปลี่ยน แต่ปฏิเสธ body ว่างและใช้กฎเผ็ดชุดเดียวกัน

export const UpdateMenuSchema = MenuFields.partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'ต้องระบุข้อมูลที่ต้องการแก้ไขอย่างน้อย 1 เขตข้อมูล',
  })
  .refine(isSpicyLevelValid, spicyLevelRule);

// Query string เป็นข้อความ จึงใช้ z.coerce แปลง page, limit และ maxPrice ก่อนตรวจช่วงค่า

export const QueryMenusSchema = z.object({
  shop: z.string().trim().min(1, 'shop ต้องไม่เป็นค่าว่าง').optional(),
  category: MenuCategorySchema.optional(),
  maxPrice: z.coerce
    .number({ error: 'maxPrice ต้องเป็นตัวเลข' })
    .int('maxPrice ต้องเป็นจำนวนเต็ม')
    .min(0, 'maxPrice ต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป')
    .optional(),
  page: z.coerce
    .number({ error: 'page ต้องเป็นตัวเลข' })
    .int('page ต้องเป็นจำนวนเต็ม')
    .min(1, 'page ต้องเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป')
    .default(1),
  limit: z.coerce
    .number({ error: 'limit ต้องเป็นตัวเลข' })
    .int('limit ต้องเป็นจำนวนเต็ม')
    .min(1, 'limit ต้องเป็นจำนวนเต็มระหว่าง 1 ถึง 50')
    .max(50, 'limit ต้องเป็นจำนวนเต็มระหว่าง 1 ถึง 50')
    .default(10),
});

// q ต้องเป็นข้อความที่ไม่ว่างหลังตัดช่องว่าง

export const SearchMenusSchema = z.object({
  q: z
    .string({ error: 'ต้องระบุคำค้น q ใน Query String' })
    .trim()
    .min(1, 'ต้องระบุคำค้น q ใน Query String'),
});

export type CreateMenuDto = z.infer<typeof CreateMenuSchema>;
export type UpdateMenuDto = z.infer<typeof UpdateMenuSchema>;
export type QueryMenusDto = z.infer<typeof QueryMenusSchema>;
export type SearchMenusDto = z.infer<typeof SearchMenusSchema>;
