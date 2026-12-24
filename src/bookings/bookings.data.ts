/**
 * bookings.data.ts
 * ระบบจองห้องประชุม: ค่าคงที่ ชนิดข้อมูล และข้อมูลตั้งต้น
 */

/** ห้องประชุมที่รองรับ */
export const BOOKING_ROOMS = ['R301', 'R302', 'R401', 'R402'] as const;

export type BookingRoom = (typeof BOOKING_ROOMS)[number];

/** โครงสร้างข้อมูลการจอง 1 รายการ */
export type Booking = {
  id: number;
  room: BookingRoom;
  bookedBy: string; // 1–80 อักขระ
  date: string; // รูปแบบ YYYY-MM-DD
  startHour: number; // จำนวนเต็ม 8–18
  hours: number; // จำนวนเต็ม 1–4
};

// prettier-ignore
export const bookings: Booking[] = [
  { id: 1, room: 'R301', bookedBy: 'ธนกฤต วงศ์เรือง', date: '2026-12-10', startHour: 9, hours: 2 },
  { id: 2, room: 'R301', bookedBy: 'ปวีณา สุขเจริญ', date: '2026-12-10', startHour: 13, hours: 3 },
  { id: 3, room: 'R302', bookedBy: 'อนุชา พรหมมา', date: '2026-12-10', startHour: 10, hours: 1 },
  { id: 4, room: 'R302', bookedBy: 'สิรินทร์ ใจงาม', date: '2026-12-11', startHour: 8, hours: 4 },
  { id: 5, room: 'R401', bookedBy: 'ธนกฤต วงศ์เรือง', date: '2026-12-11', startHour: 14, hours: 2 },
  { id: 6, room: 'R401', bookedBy: 'Somchai Dee', date: '2026-12-12', startHour: 9, hours: 3 },
  { id: 7, room: 'R402', bookedBy: 'ปวีณา สุขเจริญ', date: '2026-12-12', startHour: 15, hours: 2 },
  { id: 8, room: 'R402', bookedBy: 'Alice Smith', date: '2026-12-13', startHour: 11, hours: 1 },
  { id: 9, room: 'R301', bookedBy: 'อนุชา พรหมมา', date: '2026-12-13', startHour: 16, hours: 2 },
  { id: 10, room: 'R302', bookedBy: 'somchai dee', date: '2026-12-14', startHour: 18, hours: 1 },
];
