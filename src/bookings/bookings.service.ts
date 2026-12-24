import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Booking, BookingRoom, bookings } from './bookings.data.js';
import {
  END_HOUR_MESSAGE,
  isEndHourValid,
  type CreateBookingDto,
  type UpdateBookingDto,
} from './schemas/booking.schema.js';

/** เงื่อนไขการกรอง (ไม่ระบุ = ไม่กรองด้วยเงื่อนไขนั้น) */
export type BookingFilter = {
  room?: BookingRoom;
  date?: string;
};

@Injectable()
export class BookingsService {
  private items: Booking[] = bookings.map((b) => ({ ...b }));
  private nextId = 11;

  // กรองด้วย room และ date ได้พร้อมกัน (ต้องตรงทั้งสองเงื่อนไข) แล้วแบ่งหน้า
  findAll(filter: BookingFilter, page: number, limit: number) {
    const filtered = this.items.filter(
      (b) =>
        (filter.room === undefined || b.room === filter.room) &&
        (filter.date === undefined || b.date === filter.date),
    );
    const start = (page - 1) * limit;
    return {
      data: filtered.slice(start, start + limit),
      meta: {
        page,
        limit,
        total: filtered.length,
        totalPages: Math.ceil(filtered.length / limit),
      },
    };
  }

  // ค้นหาจากชื่อผู้จอง โดยไม่แยกตัวพิมพ์ใหญ่-เล็ก
  search(keyword: string): Booking[] {
    const k = keyword.toLowerCase();
    return this.items.filter((b) => b.bookedBy.toLowerCase().includes(k));
  }

  findOne(id: number): Booking {
    const item = this.items.find((b) => b.id === id);
    if (!item) {
      throw new NotFoundException(`ไม่พบการจองรหัส ${id}`);
    }
    return item;
  }

  // สร้างรายการใหม่ โดยระบบกำหนด id ให้เอง (Schema ไม่รับ id จาก Body)
  create(input: CreateBookingDto): Booking {
    const item: Booking = { ...input, id: this.nextId++ };
    this.items.push(item);
    return item;
  }

  // แก้ไขบางเขตข้อมูล — ถ้าไม่พบ id จะโยน 404 (ผ่าน findOne)
  update(id: number, changes: UpdateBookingDto): Booking {
    const item = this.findOne(id);

    // กฎข้ามเขตข้อมูลต้องตรวจกับ "ข้อมูลหลังแก้ไข" ด้วย
    // เช่น PATCH { hours: 4 } กับการจองที่เริ่ม 18 นาฬิกา (สิ้นสุด 22) ต้องถูกปฏิเสธ
    const merged = { ...item, ...changes };
    if (!isEndHourValid(merged)) {
      throw new BadRequestException({
        statusCode: 400,
        message: 'ข้อมูลที่ส่งมาไม่ถูกต้อง',
        errors: [{ field: 'hours', message: END_HOUR_MESSAGE }],
      });
    }

    Object.assign(item, changes);
    return item;
  }

  remove(id: number): void {
    const item = this.findOne(id);
    this.items.splice(this.items.indexOf(item), 1);
  }
}
