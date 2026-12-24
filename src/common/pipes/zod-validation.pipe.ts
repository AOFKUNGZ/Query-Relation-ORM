import {
  PipeTransform,
  Injectable,
  BadRequestException,
} from '@nestjs/common';

import type { ZodType } from 'zod';
@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private readonly schema: ZodType) {}
  transform(value: unknown) {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.length > 0 ? issue.path.join('.') : 'body',
        message: issue.message,
      }));
      throw new BadRequestException({
        statusCode: 400,
        message: 'ข้อมูลที่ส่งมาไม่ถูกต้อง',
        errors,
      });
    }
    // คืนค่าที่ผ่านการแปลงชนิด (coerce) และตัดเขตข้อมูลส่วนเกินแล้ว
    return result.data;
  }
}
