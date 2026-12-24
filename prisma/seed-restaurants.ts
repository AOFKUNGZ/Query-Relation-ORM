import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../src/generated/prisma/client.js';
 
const CHUNK = 1000;
 
type SeedRow = {
  tatPlaceId: string;
  nameTh: string;
  nameEn: string | null;
  address: string | null;
  postcode: string | null;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  facebook: string | null;
  highlight: string | null;
  recommendFood: string | null;
  openingNote: string | null;
  acceptsCredit: boolean;
  acceptsCash: boolean;
  region: string;
  province: string;
  district: string;
  foodTypes: string[];
  michelinAwards?: { year: number; level: string | null }[];
};
 
const url = process.env.DATABASE_URL;
if (!url) throw new Error('ต้องกำหนด DATABASE_URL');
const prisma = new PrismaClient({ adapter: new PrismaMariaDb(url) });
 
const file = new URL('../restaurants.json', import.meta.url);
const rows: SeedRow[] = JSON.parse(await readFile(file, 'utf8'));
console.log('อ่านไฟล์ได้', rows.length, 'ระเบียน');
try {
  // ตารางอ้างอิง ใส่ก่อนเสมอ เพราะแถวร้านต้องอ้างรหัสของตารางเหล่านี้
  await prisma.region.createMany({
    data: [...new Set(rows.map((r) => r.region))].sort().map((name) => ({ name })),
    skipDuplicates: true,
  });
  const regionId = new Map(
    (await prisma.region.findMany()).map((r) => [r.name, r.id]),
  );
 
  await prisma.foodType.createMany({
    data: [...new Set(rows.flatMap((r) => r.foodTypes))].sort().map((name) => ({ name })),
    skipDuplicates: true,
  });
  const foodTypeId = new Map(
    (await prisma.foodType.findMany()).map((f) => [f.name, f.id]),
  );
 
  const provincePairs = [...new Map(rows.map((r) => [r.province, r.region])).entries()];
  await prisma.province.createMany({
    data: provincePairs.map(([name, region]) => ({ name, regionId: regionId.get(region)! })),
    skipDuplicates: true,
  });
  const provinceId = new Map(
    (await prisma.province.findMany()).map((p) => [p.name, p.id]),
  );
 
  const existingDistricts = new Set(
    (await prisma.district.findMany({ include: { province: true } }))
      .map((d) => `${d.province.name}|${d.name}`),
  );
  const districtKeys = [...new Set(rows.map((r) => `${r.province}|${r.district}`))]
    .filter((key) => !existingDistricts.has(key));
  await prisma.district.createMany({
    data: districtKeys.map((key) => {
      const [province, name] = key.split('|');
      return { name, provinceId: provinceId.get(province)! };
    }),
    skipDuplicates: true,
  });
  const districtId = new Map(
    (await prisma.district.findMany({ include: { province: true } }))
      .map((d) => [`${d.province.name}|${d.name}`, d.id]),
  );
 
  console.log('ตารางอ้างอิง', regionId.size, provinceId.size, districtId.size, foodTypeId.size);
// แถวร้าน ใส่ทีละชุดละ 1000 แถว
  for (let i = 0; i < rows.length; i += CHUNK) {
    await prisma.restaurant.createMany({
      data: rows.slice(i, i + CHUNK).map((r) => ({
        tatPlaceId: r.tatPlaceId,
        nameTh: r.nameTh,
        nameEn: r.nameEn,
        address: r.address,
        postcode: r.postcode,
        latitude: r.latitude,
        longitude: r.longitude,
        phone: r.phone,
        email: r.email,
        website: r.website,
        facebook: r.facebook,
        highlight: r.highlight,
        recommendFood: r.recommendFood,
        openingNote: r.openingNote,
        acceptsCredit: r.acceptsCredit,
        acceptsCash: r.acceptsCash,
        districtId: districtId.get(`${r.province}|${r.district}`)!,
      })),
      skipDuplicates: true,
    });
  }
  // รหัสของร้านเกิดขึ้นตอนใส่ จึงต้องอ่านกลับมาก่อนใส่แถวลูก
  const restaurantId = new Map(
    (await prisma.restaurant.findMany({ select: { id: true, tatPlaceId: true } }))
      .map((r) => [r.tatPlaceId, r.id]),
  );
 
  const links = rows.flatMap((r) =>
    r.foodTypes.map((name) => ({
      restaurantId: restaurantId.get(r.tatPlaceId)!,
      foodTypeId: foodTypeId.get(name)!,
    })),
  );
  for (let i = 0; i < links.length; i += CHUNK) {
    await prisma.restaurantFoodType.createMany({
      data: links.slice(i, i + CHUNK),
      skipDuplicates: true,
    });
  }
 
  const awards = rows.flatMap((r) =>
    (r.michelinAwards ?? []).map((a) => ({
      restaurantId: restaurantId.get(r.tatPlaceId)!,
      year: a.year,
      level: a.level,
    })),
  );
  const awardKey = (award: { restaurantId: number; year: number; level: string | null }) =>
    JSON.stringify([award.restaurantId, award.year, award.level]);
  const existingAwards = new Set((await prisma.michelinAward.findMany()).map(awardKey));
  const newAwards = awards.filter((award) => {
    const key = awardKey(award);
    if (existingAwards.has(key)) return false;
    existingAwards.add(key);
    return true;
  });
  if (newAwards.length > 0) {
    await prisma.michelinAward.createMany({ data: newAwards });
  }
 
  console.log('ร้าน', rows.length, ' ประเภทอาหาร', links.length, ' รางวัล', awards.length);
} finally {
  await prisma.$disconnect();
}
