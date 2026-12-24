import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Equipment,
  EquipmentCategory,
  EquipmentStatus,
  equipments,
} from './equipments.data.js';
import {
  REPAIR_PRICE_MESSAGE,
  isRepairPriceValid,
  type CreateEquipmentDto,
  type UpdateEquipmentDto,
} from './schemas/equipment.schema.js';

/** เงื่อนไขการกรองรายการ (ไม่ระบุ = ไม่กรองด้วยเงื่อนไขนั้น) */
export type EquipmentFilter = {
  category?: EquipmentCategory;
  status?: EquipmentStatus;
};

@Injectable()
export class EquipmentsService {
  // คัดลอกข้อมูลตั้งต้นทีละรายการ เพื่อไม่ให้การแก้ไขไปกระทบ seed data
  private items: Equipment[] = equipments.map((e) => ({ ...e }));

  // รหัสถัดไปสำหรับรายการที่สร้างใหม่ (ข้อมูลตั้งต้นมี id 1–10)
  private nextId = 11;

  // อ่านรายการทั้งหมด พร้อมกรองและแบ่งหน้า (pagination)
  findAll(filter: EquipmentFilter, page: number, limit: number) {
    const filtered = this.items.filter(
      (e) =>
        (!filter.category || e.category === filter.category) &&
        (!filter.status || e.status === filter.status),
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

  // ค้นหาจากชื่อ (ไม่แยกตัวพิมพ์ใหญ่-เล็ก)
  search(keyword: string): Equipment[] {
    const k = keyword.toLowerCase();
    return this.items.filter((e) => e.name.toLowerCase().includes(k));
  }

  // อ่านรายการเดียวตาม id — ถ้าไม่พบจะโยน 404
  findOne(id: number): Equipment {
    const item = this.items.find((e) => e.id === id);
    if (!item) {
      throw new NotFoundException(`ไม่พบอุปกรณ์รหัส ${id}`);
    }
    return item;
  }

  // สร้างรายการใหม่ โดยระบบกำหนด id ให้เอง (Schema ไม่รับ id จาก Body)
  create(input: CreateEquipmentDto): Equipment {
    const item: Equipment = { ...input, id: this.nextId++ };
    this.items.push(item);
    return item;
  }

  // แก้ไขบางเขตข้อมูล — ถ้าไม่พบ id จะโยน 404 (ผ่าน findOne)
  update(id: number, changes: UpdateEquipmentDto): Equipment {
    const item = this.findOne(id);

    // กฎข้ามเขตข้อมูลต้องตรวจกับ "ข้อมูลหลังแก้ไข" ด้วย
    // เช่น PATCH { status: 'repair' } กับอุปกรณ์ที่ราคาเช่า 800 ต้องถูกปฏิเสธ
    const merged = { ...item, ...changes };
    if (!isRepairPriceValid(merged)) {
      throw new BadRequestException({
        statusCode: 400,
        message: 'ข้อมูลที่ส่งมาไม่ถูกต้อง',
        errors: [{ field: 'pricePerDay', message: REPAIR_PRICE_MESSAGE }],
      });
    }

    Object.assign(item, changes);
    return item;
  }

  // ลบรายการ — ถ้าไม่พบ id จะโยน 404 (ผ่าน findOne)
  remove(id: number): void {
    const item = this.findOne(id);
    this.items.splice(this.items.indexOf(item), 1);
  }
}
