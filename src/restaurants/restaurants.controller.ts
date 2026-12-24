import { Controller, Get, Param, Query } from '@nestjs/common';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe.js';
import { RestaurantsService } from './restaurants.service.js';
import { QueryRestaurantsSchema, RestaurantIdParamSchema } from './restaurant.schema.js';
import type { QueryRestaurantsDto, RestaurantIdParamDto } from './restaurant.schema.js';
 
@Controller({ path: 'restaurants', version: '1' })
export class RestaurantsController {
  constructor(private readonly restaurantsService: RestaurantsService) {}
 
  @Get()
  findAll(
    @Query(new ZodValidationPipe(QueryRestaurantsSchema)) query: QueryRestaurantsDto,
  ) {
    return this.restaurantsService.findAll(query);
  }
 
  // ข้อ 6.4 GET /v1/restaurants/michelin
  // วางไว้ก่อน :id เพื่อป้องกันไม่ให้ระบบนำคำว่า michelin ไปตรวจเป็นรหัสร้าน
  @Get('michelin')
  findMichelin() {
    return this.restaurantsService.findMichelin();
  }

  @Get(':id')
  findOne(
    @Param(new ZodValidationPipe(RestaurantIdParamSchema)) { id }: RestaurantIdParamDto,
  ) {
    return this.restaurantsService.findOne(id);
  }
}
