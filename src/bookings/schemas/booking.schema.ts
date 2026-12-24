import { z } from 'zod';
import { BOOKING_ROOMS } from '../bookings.data.js';

// ค่าจำกัด (enum) ของห้องประชุม: R301, R302, R401, R402

export const BookingRoomSchema = z.enum(BOOKING_ROOMS, {
  error: `room ต้องเป็นหนึ่งใน ${BOOKING_ROOMS.join(', ')}`,
});

// วันที่: ตรวจรูปแบบด้วย .regex() ก่อน แล้วจึงตรวจว่ามีอยู่จริงด้วย .refine()
// วิธีตรวจ: สร้าง Date จากข้อความ แล้วแปลงกลับเป็น YYYY-MM-DD ต้องได้ค่าเดิม
// เช่น '2026-02-31' จะถูก Date เลื่อนเป็น '2026-03-03' จึงไม่ตรงกัน → ปฏิเสธ

export function isRealDate(value: string): boolean {
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export const DateSchema = z
  .string({ error: 'date ต้องเป็นข้อความ' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'date ต้องอยู่ในรูปแบบ YYYY-MM-DD')
  .refine(isRealDate, 'date ต้องเป็นวันที่ที่มีอยู่จริงตามปฏิทิน');

// กฎข้ามเขตข้อมูล: เวลาสิ้นสุด (startHour + hours) ต้องไม่เกิน 20 นาฬิกา
// ใช้ร่วมกันทั้ง Schema (POST / PATCH) และ Service (ตรวจข้อมูลหลังรวมกับของเดิม)

export const CLOSING_HOUR = 20;

export const END_HOUR_MESSAGE = `เวลาสิ้นสุดการจอง (startHour + hours) ต้องไม่เกิน ${CLOSING_HOUR} นาฬิกา`;

export function isEndHourValid(data: {
  startHour?: number;
  hours?: number;
}): boolean {
  return (
    data.startHour === undefined ||
    data.hours === undefined ||
    data.startHour + data.hours <= CLOSING_HOUR
  );
}

const endHourRule = {
  message: END_HOUR_MESSAGE,
  path: ['hours'],
};

// เขตข้อมูลพื้นฐาน (ยังไม่มี refine เพื่อให้นำไป .partial() ได้)
// ไม่มีเขตข้อมูล id: ระบบเป็นผู้กำหนด id เอง

const BookingFields = z.strictObject(
  {
    room: BookingRoomSchema,
    bookedBy: z
      .string({ error: 'bookedBy ต้องเป็นข้อความ' })
      .trim()
      .min(1, 'bookedBy ต้องมีความยาว 1 ถึง 80 อักขระ')
      .max(80, 'bookedBy ต้องมีความยาว 1 ถึง 80 อักขระ'),
    date: DateSchema,
    startHour: z
      .number({ error: 'startHour ต้องเป็นตัวเลข' })
      .int('startHour ต้องเป็นจำนวนเต็ม')
      .min(8, 'startHour ต้องอยู่ระหว่าง 8 ถึง 18')
      .max(18, 'startHour ต้องอยู่ระหว่าง 8 ถึง 18'),
    hours: z
      .number({ error: 'hours ต้องเป็นตัวเลข' })
      .int('hours ต้องเป็นจำนวนเต็ม')
      .min(1, 'hours ต้องอยู่ระหว่าง 1 ถึง 4')
      .max(4, 'hours ต้องอยู่ระหว่าง 1 ถึง 4'),
  },
  // strict: เขตข้อมูลที่ไม่รู้จัก (เช่น id) จะถูกปฏิเสธด้วยรหัส 400
  {
    error: (issue) =>
      issue.code === 'unrecognized_keys'
        ? `ไม่อนุญาตให้ส่งเขตข้อมูล: ${issue.keys.join(', ')}`
        : undefined,
  },
);

// POST /v1/bookings: ต้องมีครบทุกเขตข้อมูล

export const CreateBookingSchema = BookingFields.refine(
  isEndHourValid,
  endHourRule,
);

// PATCH /v1/bookings/:id: ส่งบางเขตข้อมูลได้ แต่ห้ามส่ง {} ว่าง

export const UpdateBookingSchema = BookingFields.partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'ต้องระบุข้อมูลที่ต้องการแก้ไขอย่างน้อย 1 เขตข้อมูล',
  })
  .refine(isEndHourValid, endHourRule);

// GET /v1/bookings?room=&date=&page=&limit=

export const QueryBookingsSchema = z.object({
  room: BookingRoomSchema.optional(),
  date: DateSchema.optional(),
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

// GET /v1/bookings/search?q=

export const SearchBookingsSchema = z.object({
  q: z
    .string({ error: 'ต้องระบุคำค้น q ใน Query String' })
    .trim()
    .min(1, 'ต้องระบุคำค้น q ใน Query String'),
});

export type CreateBookingDto = z.infer<typeof CreateBookingSchema>;
export type UpdateBookingDto = z.infer<typeof UpdateBookingSchema>;
export type QueryBookingsDto = z.infer<typeof QueryBookingsSchema>;
export type SearchBookingsDto = z.infer<typeof SearchBookingsSchema>;
