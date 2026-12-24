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
import { MenusService } from './menus.service.js';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe.js';
import {
  CreateMenuSchema,
  QueryMenusSchema,
  SearchMenusSchema,
  UpdateMenuSchema,
  type CreateMenuDto,
  type QueryMenusDto,
  type SearchMenusDto,
  type UpdateMenuDto,
} from './schemas/menu.schema.js';

@Controller({ path: 'menus', version: '1' })
export class MenusController {
  constructor(private readonly menusService: MenusService) {}

  // GET /v1/menus?shop=&category=&maxPrice=&page=&limit=
  @Get()
  findAll(
    @Query(new ZodValidationPipe(QueryMenusSchema)) query: QueryMenusDto,
  ) {
    return this.menusService.findAll(
      { shop: query.shop, category: query.category, maxPrice: query.maxPrice },
      query.page,
      query.limit,
    );
  }

  // GET /v1/menus/search?q=คำค้น
  // ต้องประกาศก่อน ':id' เพื่อไม่ให้ 'search' ถูกมองเป็น id
  @Get('search')
  async search(
    @Query(new ZodValidationPipe(SearchMenusSchema)) query: SearchMenusDto,
  ) {
    return { data: await this.menusService.search(query.q) };
  }

  // GET /v1/menus/:id
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.menusService.findOne(id);
  }

  // POST /v1/menus → 201 Created
  @Post()
  create(@Body(new ZodValidationPipe(CreateMenuSchema)) dto: CreateMenuDto) {
    return this.menusService.create(dto);
  }

  // PATCH /v1/menus/:id แปลง id เป็นจำนวนเต็มและตรวจข้อมูลที่ขอแก้ด้วย UpdateMenuSchema
  // จากนั้นส่ง id และฟิลด์ที่ผ่านการตรวจให้ MenusService.update บันทึกลง MySQL
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(UpdateMenuSchema)) dto: UpdateMenuDto,
  ) {
    return this.menusService.update(id, dto);
  }

  // DELETE /v1/menus/:id → 204 No Content
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    await this.menusService.remove(id);
  }
}
