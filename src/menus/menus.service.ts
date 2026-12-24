import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type Menu } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { isSpicyLevelValid, NON_SPICY_MESSAGE, type CreateMenuDto, type UpdateMenuDto } from './schemas/menu.schema.js';

export type MenuFilter = { shop?: string; category?: string; maxPrice?: number };

@Injectable()
export class MenusService {
  constructor(private readonly prisma: PrismaService) {}

  // สร้างเงื่อนไขค้นหาเฉพาะค่าที่ผู้ใช้ส่งมา แล้วนับจำนวนและดึงหน้าปัจจุบัน
  // ใน transaction เดียวกันเพื่อให้ total และ data สอดคล้องกัน
  async findAll(filter: MenuFilter, page: number, limit: number) {
    const where = {
      ...(filter.shop !== undefined && { shop: filter.shop }),
      ...(filter.category !== undefined && { category: filter.category }),
      ...(filter.maxPrice !== undefined && { price: { lte: filter.maxPrice } }),
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.menu.count({ where }),
      this.prisma.menu.findMany({ where, skip: (page - 1) * limit, take: limit, orderBy: { id: 'asc' } }),
    ]);
    return { data: rows.map(this.toResponse), meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  // ค้นในชื่อเมนูหรือชื่อร้าน และเรียงตาม id ให้ผลลัพธ์มีลำดับคงที่
  async search(keyword: string) {
    const rows = await this.prisma.menu.findMany({
      where: { OR: [{ name: { contains: keyword } }, { shop: { contains: keyword } }] },
      orderBy: { id: 'asc' },
    });
    return rows.map(this.toResponse);
  }

  // ค้นด้วย primary key; Prisma คืน null เมื่อไม่พบ จึงแปลงเป็น HTTP 404
  async findOne(id: number) {
    const menu = await this.prisma.menu.findUnique({ where: { id } });
    if (!menu) throw new NotFoundException(`ไม่พบเมนูรหัส ${id}`);
    return this.toResponse(menu);
  }

  // บันทึกข้อมูลที่ผ่าน Zod แล้ว; unique constraint ในฐานข้อมูลเป็นด่านสุดท้าย
  // สำหรับ SKU ซ้ำ และ toHttpError แปลงข้อผิดพลาด Prisma เป็น HTTP response
  async create(data: CreateMenuDto) {
    try {
      return this.toResponse(await this.prisma.menu.create({ data }));
    } catch (error) {
      throw this.toHttpError(error);
    }
  }

  // ตรวจค่าหลังรวมของเดิมกับค่าที่แก้ เพื่อจับกรณีเปลี่ยน category อย่างเดียว
  // แล้วทำให้เมนูเครื่องดื่มหรือของหวานมีระดับความเผ็ดที่ไม่ใช่ 0
  async update(id: number, changes: UpdateMenuDto) {
    const item = await this.findOne(id);
    if (!isSpicyLevelValid({ ...item, ...changes })) {
      throw new BadRequestException({ statusCode: 400, message: 'ข้อมูลที่ส่งมาไม่ถูกต้อง', errors: [{ field: 'spicyLevel', message: NON_SPICY_MESSAGE }] });
    }
    try {
      // จุดที่ Prisma เขียนข้อมูลลงตาราง menus ใน MySQL
      // where เลือกแถวตาม id ส่วน data แก้เฉพาะฟิลด์ที่ส่งมา เช่น ส่งแค่ price ก็เปลี่ยนเฉพาะราคา
      return this.toResponse(await this.prisma.menu.update({ where: { id }, data: changes }));
    } catch (error) {
      throw this.toHttpError(error, id);
    }
  }

  // ลบตาม id; Prisma P2025 เมื่อไม่มีแถวจะถูกแปลงเป็น 404
  async remove(id: number): Promise<void> {
    try {
      await this.prisma.menu.delete({ where: { id } });
    } catch (error) {
      throw this.toHttpError(error, id);
    }
  }

  // Prisma Decimal ส่งออกเป็นสตริงได้ จึงแปลงเป็น number ให้ API ใช้รูปแบบเดียวกัน
  private toResponse(menu: Menu) {
    return { ...menu, price: menu.price.toNumber() };
  }

  // แปลงเฉพาะรหัสข้อผิดพลาดที่รู้ความหมาย ส่วนข้อผิดพลาดอื่นส่งต่อให้ Nest จัดการ
  private toHttpError(error: unknown, id?: number): unknown {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2025' && id !== undefined) return new NotFoundException(`ไม่พบเมนูรหัส ${id}`);
      if (error.code === 'P2002') return new ConflictException({ statusCode: 409, message: 'ข้อมูลซ้ำกับรายการที่มีอยู่แล้ว', errors: [{ field: 'sku', message: 'SKU นี้ถูกใช้งานแล้ว' }] });
    }
    return error;
  }
}
