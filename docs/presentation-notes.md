# สรุปเตรียมนำเสนอ: ใบงาน ตอนที่ 6 — ตรวจสอบข้อมูลด้วย ZodValidationPipe + Zod Schema

> ครอบคลุมทั้ง 3 โจทย์: **equipments** (โจทย์ 1), **menus** (โจทย์ 2), **bookings** (โจทย์ 3)
> ทั้ง 3 โจทย์ใช้ **โครงสร้างและแพทเทิลเดียวกัน** ต่างกันแค่เขตข้อมูลและกฎข้ามเขตข้อมูล

---

## 1. ภาพรวม: เปลี่ยนจากอะไร → เป็นอะไร

| ก่อน (ใบงานที่ 2) | หลัง (ตอนที่ 6) |
|---|---|
| ตรวจข้อมูลด้วย `if` ใน Controller ทีละเขตข้อมูล | ตรวจด้วย **Zod Schema** ผ่าน **ZodValidationPipe** |
| DTO เป็น class ว่าง ๆ (`dto/create-*.dto.ts`) ไม่ได้ตรวจอะไรจริง | DTO ได้จาก `z.infer<typeof Schema>` — ชนิดข้อมูลกับกฎตรวจอยู่ที่เดียวกัน |
| ส่ง `id` มาใน Body ก็ทับได้ (Mass Assignment) | `z.strictObject` ปฏิเสธเขตข้อมูลที่ไม่รู้จัก รวมถึง `id` |
| PATCH `{}` ผ่านได้ | `.refine()` บังคับต้องมีอย่างน้อย 1 เขตข้อมูล |
| ข้อผิดพลาดแต่ละเส้นทางหน้าตาไม่เหมือนกัน | ทุกเส้นทางคืน `{ statusCode, message, errors[] }` รูปแบบเดียว |

### การไหลของคำขอ (Request flow)

```
HTTP Request
   │
   ├── @Param('id', ParseIntPipe) ──► ไม่ใช่ตัวเลข → 400 (รูปแบบมาตรฐาน NestJS)
   │
   ├── @Body()/@Query( new ZodValidationPipe(Schema) )
   │        │
   │        ├─ schema.safeParse(value)
   │        ├─ ไม่ผ่าน → 400 { statusCode, message, errors:[{field, message}] }
   │        └─ ผ่าน   → ส่งค่าที่ "ทำความสะอาดแล้ว" (trim / coerce / default) เข้า Controller
   │
   ▼
Controller (ไม่มี if ตรวจข้อมูล) ──► Service (business logic + ตรวจกฎข้ามเขตข้อมูลกับข้อมูลเดิมตอน PATCH)
```

### โครงสร้างไฟล์ (เหมือนกันทั้ง 3 โมดูล)

```
src/
├── common/pipes/zod-validation.pipe.ts     ← Pipe กลาง ใช้ร่วมกันทุกโมดูล
├── equipments/
│   ├── schemas/equipment.schema.ts         ← กฎตรวจทั้งหมด + DTO types
│   ├── equipments.controller.ts            ← ผูก Pipe กับ @Body/@Query
│   ├── equipments.service.ts               ← ตรวจกฎข้ามเขตข้อมูลหลังรวมข้อมูล (PATCH)
│   ├── equipments.data.ts                  ← ค่าคงที่ enum + seed data
│   ├── equipments.controller.spec.ts       ← ชุดทดสอบ
│   └── equipments.http                     ← API Contract
├── menus/      (โครงสร้างเดียวกัน, schemas/menu.schema.ts)
└── bookings/   (โครงสร้างเดียวกัน, schemas/booking.schema.ts)
```

---

## 2. ส่วนที่ใช้ร่วมกันทุกโจทย์

### 2.1 ZodValidationPipe (`src/common/pipes/zod-validation.pipe.ts`)

```ts
transform(value: unknown) {
  const result = this.schema.safeParse(value);
  if (!result.success) {
    const errors = result.error.issues.map((issue) => ({
      field: issue.path.length > 0 ? issue.path.join('.') : 'body',
      message: issue.message,
    }));
    throw new BadRequestException({ statusCode: 400, message: 'ข้อมูลที่ส่งมาไม่ถูกต้อง', errors });
  }
  return result.data;   // ค่าที่ผ่านการ trim / coerce / default แล้ว
}
```

**จุดที่ควรพูด:**
- ใช้ `safeParse` (ไม่ throw) แล้วแปลง `issues` ของ Zod เป็น `errors[]` ที่อ่านง่าย
- ถ้า issue ไม่มี path (เช่น Body ว่าง หรือมีเขตข้อมูลเกิน) จะใช้ `field: 'body'`
- **คืน `result.data`** ไม่ใช่ `value` เดิม → Controller ได้ค่าที่ trim แล้ว / แปลงเป็นตัวเลขแล้ว / ใส่ค่าเริ่มต้นแล้ว

### 2.2 การใช้งานใน Controller

```ts
@Get()
findAll(@Query(new ZodValidationPipe(QueryEquipmentsSchema)) query: QueryEquipmentsDto) { ... }

@Post()
create(@Body(new ZodValidationPipe(CreateEquipmentSchema)) dto: CreateEquipmentDto) { ... }

@Patch(':id')
update(
  @Param('id', ParseIntPipe) id: number,                              // ← รูปแบบมาตรฐาน NestJS
  @Body(new ZodValidationPipe(UpdateEquipmentSchema)) dto: UpdateEquipmentDto,
) { ... }
```

### 2.3 ตารางเทียบข้อกำหนด ↔ วิธีที่ทำ

| ข้อกำหนด | ทำอย่างไร |
|---|---|
| ใช้ ZodValidationPipe ทุก `@Body()` และ `@Query()` | ทุกเส้นทาง รวมถึง `/search?q=` ใช้ `new ZodValidationPipe(Schema)` |
| ห้ามมี `if` ตรวจชนิด/ขอบเขตใน Controller | Controller เหลือแค่เรียก Service ไม่มี `if` เลย |
| ห้ามกำหนด/แก้ `id` ผ่าน Body | `z.strictObject(...)` → ส่ง `id` มาได้ 400 `"ไม่อนุญาตให้ส่งเขตข้อมูล: id"` และ Service วาง `id` ไว้ **หลัง** spread (`{ ...input, id: this.nextId++ }`) กันไว้อีกชั้น |
| PATCH ต้องปฏิเสธ `{}` | `.refine((data) => Object.keys(data).length > 0)` |
| 400 พร้อม `statusCode`, `message`, `errors` | ZodValidationPipe สร้างรูปแบบนี้ |
| ParseIntPipe คงรูปแบบมาตรฐาน | `:id` ยังใช้ `ParseIntPipe` ตามเดิม ไม่ได้ห่อด้วย Zod |
| `.http` ครบทุกเส้นทาง + กรณีผิด ≥ 6 | equipments 16 กรณี, menus 17 กรณี, bookings 18 กรณี |

### 2.4 ตัวอย่างผลลัพธ์จริง (ดึงจากเซิร์ฟเวอร์ที่รันจริง)

**Zod (Body/Query) — มีหลายข้อผิดพลาดพร้อมกันได้:**
```json
{
  "statusCode": 400,
  "message": "ข้อมูลที่ส่งมาไม่ถูกต้อง",
  "errors": [
    { "field": "category", "message": "category ต้องเป็นหนึ่งใน camera, laptop, sensor, projector" },
    { "field": "limit",    "message": "limit ต้องเป็นจำนวนเต็มระหว่าง 1 ถึง 50" }
  ]
}
```

**PATCH `{}`:**
```json
{ "statusCode": 400, "message": "ข้อมูลที่ส่งมาไม่ถูกต้อง",
  "errors": [{ "field": "body", "message": "ต้องระบุข้อมูลที่ต้องการแก้ไขอย่างน้อย 1 เขตข้อมูล" }] }
```

**ส่ง `id` มาเอง + ผิดกฎข้ามเขตข้อมูล (menus):**
```json
{ "statusCode": 400, "message": "ข้อมูลที่ส่งมาไม่ถูกต้อง",
  "errors": [
    { "field": "body", "message": "ไม่อนุญาตให้ส่งเขตข้อมูล: id" },
    { "field": "spicyLevel", "message": "เมนูหมวด 'drink' หรือ 'dessert' ต้องมี spicyLevel เป็น 0 เท่านั้น" }
  ] }
```

**ParseIntPipe (`GET /v1/menus/abc`) — รูปแบบมาตรฐาน NestJS ไม่มี `errors`:**
```json
{ "message": "Validation failed (numeric string is expected)", "error": "Bad Request", "statusCode": 400 }
```

---

## 3. เทคนิคสำคัญที่ใช้ (จุดที่น่าอธิบายตอนนำเสนอ)

### 3.1 ทำไมต้องแยก "เขตข้อมูลพื้นฐาน" ออกจาก `.refine()`

ใน Zod 4 ถ้าเรียก `.partial()` บน schema ที่มี `.refine()` แล้ว จะ error:
`.partial() cannot be used on object schemas containing refinements`

จึงเขียนแบบนี้:

```ts
const EquipmentFields = z.strictObject({ ...ทุกเขตข้อมูล... });       // ไม่มี refine

export const CreateEquipmentSchema = EquipmentFields                 // POST: ครบทุกเขตข้อมูล
  .refine(isRepairPriceValid, repairPriceRule);

export const UpdateEquipmentSchema = EquipmentFields.partial()      // PATCH: บางเขตข้อมูล
  .refine((d) => Object.keys(d).length > 0, { message: '...' })      //   ห้าม {}
  .refine(isRepairPriceValid, repairPriceRule);                      //   กฎข้ามเขตข้อมูล
```

→ เขียนกฎแต่ละเขตข้อมูล **ครั้งเดียว** แล้วใช้ซ้ำทั้ง POST และ PATCH

### 3.2 Query String ใช้ `z.coerce` + `.default()`

ค่าใน Query String เป็น **ข้อความเสมอ** (`?page=2` ได้ `"2"`) จึงใช้ `z.coerce.number()` แปลงก่อนตรวจ

```ts
page:  z.coerce.number().int().min(1).default(1),
limit: z.coerce.number().int().min(1).max(50).default(10),
```

แต่ใน **Body** ใช้ `z.number()` ธรรมดา (ไม่ coerce) → ส่ง `"50"` เป็นข้อความมาจะถูกปฏิเสธ เพราะ JSON ส่งตัวเลขได้อยู่แล้ว

### 3.3 กฎข้ามเขตข้อมูลตอน PATCH ต้องตรวจ 2 ชั้น

ปัญหา: PATCH ส่งมาแค่บางเขตข้อมูล เช่น `PATCH /equipments/1 { "status": "repair" }`
→ ใน Body **ไม่มี** `pricePerDay` Schema จึงตัดสินไม่ได้ แต่อุปกรณ์รหัส 1 ราคา 800 อยู่แล้ว

วิธีแก้:
1. **ชั้น Schema** — ถ้า Body มีทั้งสองเขตข้อมูล ตรวจได้ทันที
2. **ชั้น Service** — รวมข้อมูลเดิมกับข้อมูลใหม่ แล้วตรวจด้วยฟังก์ชันเดียวกัน

```ts
// equipments.service.ts
const merged = { ...item, ...changes };
if (!isRepairPriceValid(merged)) {
  throw new BadRequestException({ statusCode: 400, message: '...', errors: [{ field: 'pricePerDay', ... }] });
}
```

- ใช้ฟังก์ชัน `isRepairPriceValid` **ตัวเดียวกัน** กับใน Schema → กฎไม่ซ้ำซ้อน ไม่หลุดกัน
- อยู่ใน **Service ไม่ใช่ Controller** → ไม่ผิดข้อห้าม "ห้ามมี if ใน Controller"
- เป็นกฎทางธุรกิจที่ต้องใช้ข้อมูลในระบบ ซึ่ง Pipe ไม่มีสิทธิ์เข้าถึง

### 3.4 `z.strictObject` กับข้อความภาษาไทย

```ts
z.strictObject({ ... }, {
  error: (issue) => issue.code === 'unrecognized_keys'
    ? `ไม่อนุญาตให้ส่งเขตข้อมูล: ${issue.keys.join(', ')}`
    : undefined,
});
```

---

## 4. โจทย์ที่ 1 — ระบบยืมอุปกรณ์ (equipments)

ไฟล์: `src/equipments/schemas/equipment.schema.ts`

| เขตข้อมูล | กฎใน Zod |
|---|---|
| `name` | `z.string().trim().min(1).max(120)` |
| `category` | `z.enum(['camera','laptop','sensor','projector'])` |
| `status` | `z.enum(['available','borrowed','repair'])` |
| `pricePerDay` | `z.number().int().min(0).max(5000)` |
| `year` | `z.number().int().min(2550).max(2569)` |
| **กฎข้ามเขตข้อมูล** | `status === 'repair'` → `pricePerDay` ต้องเป็น `0` |
| **Query** | `category?`, `status?` (เพิ่มเติม), `page` (default 1, ≥1), `limit` (default 10, 1–50) |

```ts
export function isRepairPriceValid(data: { status?: string; pricePerDay?: number }) {
  return data.status !== 'repair' || data.pricePerDay === undefined || data.pricePerDay === 0;
}
```

**สิ่งที่เปลี่ยนจากใบงานที่ 2 (ควรแจ้งตอนนำเสนอ):**
- เปลี่ยนชื่อเขตข้อมูล `type` → `category` ให้ตรงตามโจทย์
- seed data รหัส 4 และ 9 (สถานะ repair) เดิมมีราคา 450 / 300 → ปรับเป็น `0` ให้สอดคล้องกฎใหม่

**กรณีเด่นสำหรับเดโม:**
| คำขอ | ผล |
|---|---|
| `POST { status:"repair", pricePerDay:700 }` | 400 — ผิดกฎข้ามเขตข้อมูล |
| `PATCH /equipments/1 { status:"repair" }` (ราคาเดิม 800) | 400 — ตรวจชั้น Service |
| `PATCH /equipments/4 { pricePerDay:200 }` (กำลังซ่อม) | 400 — ตรวจชั้น Service |
| `PATCH /equipments/2 { status:"repair", pricePerDay:0 }` | 200 |

---

## 5. โจทย์ที่ 2 — ระบบรายการอาหาร (menus)

ไฟล์: `src/menus/schemas/menu.schema.ts`

| เขตข้อมูล | กฎใน Zod |
|---|---|
| `name` | `z.string().trim().min(1).max(120)` |
| `shop` | `z.string().trim().min(1).max(60)` |
| `category` | `z.enum(['rice','noodle','drink','dessert'])` |
| `price` | `z.number().int().min(10).max(500)` |
| `spicyLevel` | `z.number().int().min(0).max(5)` |
| **กฎข้ามเขตข้อมูล** | `category` เป็น `'drink'` หรือ `'dessert'` → `spicyLevel` ต้องเป็น `0` |
| **Query** | `category?`, `maxPrice?` (จำนวนเต็ม ≥ 0), `shop?` (เพิ่มเติม), `page`, `limit` |

```ts
const NON_SPICY_CATEGORIES = ['drink', 'dessert'];
export function isSpicyLevelValid(data: { category?: string; spicyLevel?: number }) {
  return data.category === undefined || !NON_SPICY_CATEGORIES.includes(data.category)
      || data.spicyLevel === undefined || data.spicyLevel === 0;
}

maxPrice: z.coerce.number().int().min(0).optional(),
```

**กรณีเด่นสำหรับเดโม:**
| คำขอ | ผล |
|---|---|
| `POST { category:"drink", spicyLevel:3 }` | 400 |
| `POST { category:"dessert", spicyLevel:2 }` | 400 |
| `PATCH /menus/4 { category:"drink" }` (เดิมเผ็ดระดับ 4) | 400 — ตรวจชั้น Service |
| `PATCH /menus/9 { spicyLevel:2 }` (เป็นของหวาน) | 400 — ตรวจชั้น Service |
| `GET /menus?maxPrice=-5` / `?maxPrice=abc` | 400 |

---

## 6. โจทย์ที่ 3 — ระบบจองห้องประชุม (bookings)

ไฟล์: `src/bookings/schemas/booking.schema.ts`

| เขตข้อมูล | กฎใน Zod |
|---|---|
| `room` | `z.enum(['R301','R302','R401','R402'])` |
| `bookedBy` | `z.string().trim().min(1).max(80)` |
| `date` | `.regex(/^\d{4}-\d{2}-\d{2}$/)` แล้ว `.refine(isRealDate)` |
| `startHour` | `z.number().int().min(8).max(18)` |
| `hours` | `z.number().int().min(1).max(4)` |
| **กฎข้ามเขตข้อมูล** | `startHour + hours <= 20` |
| **Query** | `room?`, `date?` (ใช้ DateSchema เดียวกับ Body), `page`, `limit` |

### การตรวจวันที่มีอยู่จริง (ตามคำใบ้ข้อ 3.6: regex ก่อน แล้ว refine)

```ts
export function isRealDate(value: string): boolean {
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export const DateSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'date ต้องอยู่ในรูปแบบ YYYY-MM-DD')     // 1) ตรวจรูปแบบ
  .refine(isRealDate, 'date ต้องเป็นวันที่ที่มีอยู่จริงตามปฏิทิน');       // 2) ตรวจว่ามีจริง
```

**อธิบาย:** JavaScript `Date` จะ "เลื่อน" วันที่ที่ไม่มีจริงไปวันถัดไป
`new Date('2026-02-31')` → กลายเป็น `2026-03-03` เมื่อแปลงกลับเป็นข้อความจึง **ไม่ตรงกับค่าเดิม** → ปฏิเสธ

| ค่า | regex | refine | ผล |
|---|---|---|---|
| `15/12/2026` | ✗ | — | 400 รูปแบบผิด |
| `2026-02-31` | ✓ | ✗ | 400 ไม่มีจริง |
| `2026-02-29` | ✓ | ✗ | 400 (2026 ไม่ใช่ปีอธิกสุรทิน) |
| `2028-02-29` | ✓ | ✓ | ผ่าน |

### กฎเวลาสิ้นสุด

```ts
export const CLOSING_HOUR = 20;
export function isEndHourValid(data: { startHour?: number; hours?: number }) {
  return data.startHour === undefined || data.hours === undefined
      || data.startHour + data.hours <= CLOSING_HOUR;
}
```

**กรณีเด่นสำหรับเดโม:**
| คำขอ | ผล |
|---|---|
| `POST { startHour:16, hours:4 }` (สิ้นสุด 20 พอดี) | 201 — ขอบเขตยอมรับได้ |
| `POST { startHour:18, hours:3 }` (สิ้นสุด 21) | 400 |
| `PATCH /bookings/10 { hours:4 }` (เริ่ม 18 → สิ้นสุด 22) | 400 — ตรวจชั้น Service |
| `PATCH /bookings/4 { startHour:17 }` (ใช้ 4 ชม. → สิ้นสุด 21) | 400 — ตรวจชั้น Service |
| `POST { date:"2026-02-31", startHour:18, hours:3 }` | 400 — แสดงทั้ง 2 errors พร้อมกัน |

---

## 7. ลำดับการเดโม (แนะนำ ~5 นาทีต่อโจทย์)

1. เปิด `schemas/*.schema.ts` — ชี้ให้เห็นว่ากฎทั้งหมดอยู่ที่ไฟล์เดียว
2. เปิด `*.controller.ts` — ชี้ว่า **ไม่มี if** มีแค่ `new ZodValidationPipe(...)`
3. รัน `npm run start:dev` แล้วเปิดไฟล์ `.http` **รันจากบนลงล่าง** (ข้อ 8 สร้าง id 11 ที่จะถูกลบในข้อ 13)
4. กดรันกรณีถูก 2–3 ข้อ → แล้วกรณีผิดที่เด่น:
   - enum ผิด → แสดง `errors[]`
   - Mass Assignment (ส่ง `id`)
   - PATCH `{}`
   - กฎข้ามเขตข้อมูลตอน POST
   - กฎข้ามเขตข้อมูลตอน PATCH (ตรวจกับข้อมูลเดิม) ← จุดที่เหนือกว่าการตรวจแค่ Schema
   - `:id` = `abc` → เทียบให้เห็นว่ารูปแบบเป็นมาตรฐาน NestJS
5. ปิดด้วยผลทดสอบ `npm test`

---

## 8. ผลการทดสอบ

```
npm test
 Test Files  4 passed (4)
      Tests  93 passed (93)
```

| ไฟล์ทดสอบ | ครอบคลุม |
|---|---|
| `equipments.controller.spec.ts` | 28 กรณี |
| `menus.controller.spec.ts` | 34 กรณี |
| `bookings.controller.spec.ts` | 30 กรณี |

ทดสอบผ่าน HTTP จริง (supertest) ตรวจทั้งรหัส 400 รูปแบบ `{statusCode, message, errors}`, ค่า `field` ที่ผิด, การ trim, ค่าเริ่มต้นของ page/limit, การปฏิเสธ `id`, `{}` และกฎข้ามเขตข้อมูลทั้งตอน POST และ PATCH

---

## 9. คำถามที่อาจถูกถาม (เตรียมคำตอบ)

**Q: ทำไมไม่ตรวจกฎข้ามเขตข้อมูลใน Schema อย่างเดียว?**
A: ตอน PATCH Body มีแค่บางเขตข้อมูล Schema ไม่รู้ค่าเดิมในระบบ เช่น ส่งแค่ `{status:"repair"}` Schema ตัดสินไม่ได้ว่าราคาเป็น 0 หรือไม่ จึงต้องตรวจซ้ำใน Service หลังรวมกับข้อมูลเดิม โดยใช้ฟังก์ชันตรวจตัวเดียวกัน

**Q: แบบนี้ผิดข้อ "ห้ามมี if ใน Controller" ไหม?**
A: ไม่ผิด เพราะ `if` อยู่ใน Service และเป็นการตรวจกฎธุรกิจกับข้อมูลในระบบ ไม่ใช่การตรวจชนิด/ขอบเขตของข้อมูลนำเข้า

**Q: ทำไม Query ใช้ `z.coerce` แต่ Body ไม่ใช้?**
A: Query String เป็นข้อความเสมอจึงต้องแปลง ส่วน JSON Body ส่งตัวเลขได้จริง ถ้าส่ง `"50"` มาแปลว่าผู้เรียกส่งชนิดผิด ควรปฏิเสธ

**Q: กันการแก้ `id` ไว้กี่ชั้น?**
A: 2 ชั้น — (1) `z.strictObject` ปฏิเสธ `id` ด้วย 400 (2) Service เขียน `{ ...input, id: nextId++ }` ให้ `id` ของระบบทับเสมอ

**Q: strict กับ strip ต่างกันอย่างไร ทำไมเลือก strict?**
A: strip (ค่าเริ่มต้นของ `z.object`) จะตัดเขตข้อมูลเกินทิ้งเงียบ ๆ ผู้เรียกไม่รู้ตัวว่าส่งผิด ส่วน strict ตอบ 400 พร้อมบอกชื่อเขตข้อมูล ทำให้ผู้เรียกรู้ทันที

**Q: ทำไม ParseIntPipe ไม่เปลี่ยนเป็น Zod ด้วย?**
A: โจทย์กำหนดให้คงรูปแบบมาตรฐานของ NestJS สำหรับ Route Parameter

**Q: ถ้ามีหลายข้อผิดพลาดพร้อมกันจะเป็นอย่างไร?**
A: Zod รวบรวมทุก issue แล้ว Pipe คืนเป็น `errors[]` ทั้งหมดในครั้งเดียว ผู้เรียกแก้ได้ครบในรอบเดียว

**Q: ทำไมสร้าง Schema ฐานแยก แล้วค่อย `.partial()`?**
A: Zod 4 ไม่ยอมให้ `.partial()` บน schema ที่มี `.refine()` แล้ว จึงแยกเขตข้อมูลพื้นฐานไว้ก่อน แล้วต่อ refine ทีหลังทั้งฝั่ง Create และ Update
