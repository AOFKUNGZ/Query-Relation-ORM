import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { QueryRestaurantsDto } from './restaurant.schema.js';

@Injectable()
export class RestaurantsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: QueryRestaurantsDto) {
    const { page, limit } = query;
    const where = this.buildWhere(query);
 
    const total = await this.prisma.restaurant.count({ where });
    const totalPages = Math.ceil(total / limit);
    const data = page > totalPages ? [] : await this.prisma.restaurant.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { id: 'asc' },
      select: {
        id: true,
        nameTh: true,
        nameEn: true,
        district: { select: { name: true, province: { select: { name: true } } } },
        foodTypes: { select: { foodType: { select: { name: true } } } },
        _count: { select: { michelinAwards: true } },
      },
    });
 
    return {
      data: data.map((r) => ({
        id: r.id,
        nameTh: r.nameTh,
        nameEn: r.nameEn,
        district: r.district.name,
        province: r.district.province.name,
        foodTypes: r.foodTypes.map((f) => f.foodType.name),
        michelinCount: r._count.michelinAwards,
      })),
      meta: { page, limit, total, totalPages },
    };
  }

  // ค้นจากตารางร้านอาหารเป็นหลัก จึงได้ร้านละหนึ่งรายการแม้ได้รับรางวัลหลายปี
  async findMichelin() {
    return this.prisma.restaurant.findMany({
      // some ต้องพบรางวัลอย่างน้อยหนึ่งรายการ ส่วน {} หมายถึงไม่จำกัดปีหรือระดับรางวัล
      where: { michelinAwards: { some: {} } },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        nameTh: true,
        nameEn: true,
        // select ซ้อนกันเพื่อส่งรางวัลทั้งหมดของแต่ละร้านเป็นอาร์เรย์ โดยดึงเฉพาะปีและระดับ
        michelinAwards: {
          select: { year: true, level: true },
          // เรียงรางวัลของแต่ละร้านจากปีล่าสุด หากปีเดียวกันให้เรียงตามรหัสรางวัล
          orderBy: [{ year: 'desc' }, { id: 'asc' }],
        },
      },
    });
  }

  async findOne(id: number) {
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id },
      include: {
        district: {
          select: {
            name: true,
            province: { select: { name: true, region: { select: { name: true } } } },
          },
        },
      },
    });
    if (!restaurant) throw new NotFoundException(`ไม่พบร้านอาหารรหัส ${id}`);
 
    const { district, ...rest } = restaurant;
    return {
      ...rest,
      district: district.name,
      province: district.province.name,
      region: district.province.region.name,
    };
  }

  async remove(id: number): Promise<void> {
    try {
      await this.prisma.restaurant.delete({ where: { id } });
    } catch (error) {
      throw this.toHttpError(error, id);
    }
  }

// แบบที่หนึ่ง  เขียนคำสั่งเอง
  async searchRaw(keyword: string) {
    return this.prisma.$queryRaw<{ id: number; nameTh: string }[]>`
      SELECT id, nameTh
      FROM restaurants
      WHERE LOCATE(CAST(${keyword} AS BINARY), CAST(nameTh AS BINARY)) > 0
      ORDER BY id ASC
      LIMIT 20
    `;
  }
 
  // แบบที่สอง  เขียนผ่าน ORM
  async searchOrm(keyword: string) {
    return this.prisma.restaurant.findMany({
      where: { nameTh: { contains: keyword } },
      select: { id: true, nameTh: true },
      orderBy: { id: 'asc' },
      take: 20,
    });
  }


  private toHttpError(error: unknown, id: number): unknown {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2003') {
        return new ConflictException({
          statusCode: 409,
          message: 'ลบไม่ได้เพราะมีข้อมูลอื่นอ้างถึงอยู่',
          errors: [{ field: 'id', message: 'ยังมีข้อมูลในตารางอื่นอ้างถึงแถวนี้' }],
        });
      }
      if (error.code === 'P2025') {
        return new NotFoundException(`ไม่พบร้านอาหารรหัส ${id}`);
      }
    }
    return error;
  }

  private buildWhere({ province, foodType, q, michelinOnly }: QueryRestaurantsDto) {
    return {
      ...(province ? { district: { province: { name: province } } } : {}),
      ...(foodType ? { foodTypes: { some: { foodType: { name: foodType } } } } : {}),
      ...(q ? { nameTh: { startsWith: q } } : {}),
      ...(michelinOnly ? { michelinAwards: { some: {} } } : {}),
    };
  }

}
