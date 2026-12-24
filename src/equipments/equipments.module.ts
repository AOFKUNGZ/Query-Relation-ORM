/**
 * Module: รวม Controller และ Service ของอุปกรณ์ไว้เป็นหน่วยเดียว
 * แล้วนำไป import ใน AppModule เพื่อเปิดใช้งานเส้นทาง /v1/equipments
 */

import { Module } from '@nestjs/common';
import { EquipmentsController } from './equipments.controller.js';
import { EquipmentsService } from './equipments.service.js';

@Module({
  controllers: [EquipmentsController], // จัดการ HTTP request
  providers: [EquipmentsService], // business logic + ข้อมูล
})
export class EquipmentsModule {}
