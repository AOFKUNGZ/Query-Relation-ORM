import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { BookingsService } from './bookings.service.js';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe.js';
import {
  CreateBookingSchema,
  QueryBookingsSchema,
  SearchBookingsSchema,
  UpdateBookingSchema,
  type CreateBookingDto,
  type QueryBookingsDto,
  type SearchBookingsDto,
  type UpdateBookingDto,
} from './schemas/booking.schema.js';

/**
 * Controller ไม่มีคำสั่ง if ตรวจข้อมูลนำเข้า:
 * - @Body() / @Query() ตรวจด้วย ZodValidationPipe + Zod Schema
 * - Route Parameter :id ใช้ ParseIntPipe (รูปแบบข้อผิดพลาดมาตรฐานของ NestJS)
 */
@Controller({ path: 'bookings', version: '1' })
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  // GET /v1/bookings?room=&date=&page=&limit=
  @Get()
  findAll(
    @Query(new ZodValidationPipe(QueryBookingsSchema)) query: QueryBookingsDto,
  ) {
    return this.bookingsService.findAll(
      { room: query.room, date: query.date },
      query.page,
      query.limit,
    );
  }

  // GET /v1/bookings/search?q=คำค้น
  // ต้องประกาศก่อน ':id' เพื่อไม่ให้ 'search' ถูกมองเป็น id
  @Get('search')
  search(
    @Query(new ZodValidationPipe(SearchBookingsSchema))
    query: SearchBookingsDto,
  ) {
    return { data: this.bookingsService.search(query.q) };
  }

  // GET /v1/bookings/:id
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.bookingsService.findOne(id);
  }

  // POST /v1/bookings → 201 Created
  @Post()
  create(
    @Body(new ZodValidationPipe(CreateBookingSchema)) dto: CreateBookingDto,
  ) {
    return this.bookingsService.create(dto);
  }

  // PATCH /v1/bookings/:id
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(UpdateBookingSchema)) dto: UpdateBookingDto,
  ) {
    return this.bookingsService.update(id, dto);
  }

  // DELETE /v1/bookings/:id → 204 No Content
  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number): void {
    this.bookingsService.remove(id);
  }
}
