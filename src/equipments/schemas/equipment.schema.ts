import { z } from 'zod';
import {
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_STATUSES,
} from '../equipments.data.js';

// ค่าจำกัด (enum) ตามรายการที่กำหนดไว้ในใบงานที่ 2

export const EquipmentCategorySchema = z.enum(EQUIPMENT_CATEGORIES, {
  error: `category ต้องเป็นหนึ่งใน ${EQUIPMENT_CATEGORIES.join(', ')}`,
});

export const EquipmentStatusSchema = z.enum(EQUIPMENT_STATUSES, {
  error: `status ต้องเป็นหนึ่งใน ${EQUIPMENT_STATUSES.join(', ')}`,
});

// กฎข้ามเขตข้อมูล: อุปกรณ์ที่กำลังซ่อม (repair) ต้องมีราคาเช่า 0 เท่านั้น
// ใช้ร่วมกันทั้ง Schema (POST / PATCH) และ Service (ตรวจข้อมูลหลังรวมกับของเดิม)

export const REPAIR_PRICE_MESSAGE =
  "อุปกรณ์ที่มีสถานะ 'repair' ต้องมี pricePerDay เป็น 0 เท่านั้น";

export function isRepairPriceValid(data: {
  status?: string;
  pricePerDay?: number;
}): boolean {
  return (
    data.status !== 'repair' ||
    data.pricePerDay === undefined ||
    data.pricePerDay === 0
  );
}

const repairPriceRule = {
  message: REPAIR_PRICE_MESSAGE,
  path: ['pricePerDay'],
};

// เขตข้อมูลพื้นฐาน (ยังไม่มี refine เพื่อให้นำไป .partial() ได้)
// ไม่มีเขตข้อมูล id: ระบบเป็นผู้กำหนด id เอง

const EquipmentFields = z.strictObject(
  {
    name: z
      .string({ error: 'name ต้องเป็นข้อความ' })
      .trim()
      .min(1, 'name ต้องมีความยาว 1 ถึง 120 อักขระ')
      .max(120, 'name ต้องมีความยาว 1 ถึง 120 อักขระ'),
    category: EquipmentCategorySchema,
    status: EquipmentStatusSchema,
    pricePerDay: z
      .number({ error: 'pricePerDay ต้องเป็นตัวเลข' })
      .int('pricePerDay ต้องเป็นจำนวนเต็ม')
      .min(0, 'pricePerDay ต้องอยู่ระหว่าง 0 ถึง 5000')
      .max(5000, 'pricePerDay ต้องอยู่ระหว่าง 0 ถึง 5000'),
    year: z
      .number({ error: 'year ต้องเป็นตัวเลข' })
      .int('year ต้องเป็นจำนวนเต็ม')
      .min(2550, 'year ต้องอยู่ระหว่าง 2550 ถึง 2569')
      .max(2569, 'year ต้องอยู่ระหว่าง 2550 ถึง 2569'),
  },
  // strict: เขตข้อมูลที่ไม่รู้จัก (เช่น id) จะถูกปฏิเสธด้วยรหัส 400
  {
    error: (issue) =>
      issue.code === 'unrecognized_keys'
        ? `ไม่อนุญาตให้ส่งเขตข้อมูล: ${issue.keys.join(', ')}`
        : undefined,
  },
);

// POST /v1/equipments: ต้องมีครบทุกเขตข้อมูล

export const CreateEquipmentSchema = EquipmentFields.refine(
  isRepairPriceValid,
  repairPriceRule,
);

// PATCH /v1/equipments/:id: ส่งบางเขตข้อมูลได้ แต่ห้ามส่ง {} ว่าง

export const UpdateEquipmentSchema = EquipmentFields.partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'ต้องระบุข้อมูลที่ต้องการแก้ไขอย่างน้อย 1 เขตข้อมูล',
  })
  .refine(isRepairPriceValid, repairPriceRule);

// GET /v1/equipments?category=&status=&page=&limit=

export const QueryEquipmentsSchema = z.object({
  category: EquipmentCategorySchema.optional(),
  status: EquipmentStatusSchema.optional(),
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

// GET /v1/equipments/search?q=

export const SearchEquipmentsSchema = z.object({
  q: z
    .string({ error: 'ต้องระบุคำค้น q ใน Query String' })
    .trim()
    .min(1, 'ต้องระบุคำค้น q ใน Query String'),
});

export type CreateEquipmentDto = z.infer<typeof CreateEquipmentSchema>;
export type UpdateEquipmentDto = z.infer<typeof UpdateEquipmentSchema>;
export type QueryEquipmentsDto = z.infer<typeof QueryEquipmentsSchema>;
export type SearchEquipmentsDto = z.infer<typeof SearchEquipmentsSchema>;
