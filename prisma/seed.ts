import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { books } from '../src/books/books.data.js';
import { menus } from '../src/menus/menus.data.js';
 
const url = process.env.DATABASE_URL;
if (!url) throw new Error('ต้องกำหนด DATABASE_URL');
const prisma = new PrismaClient({ adapter: new PrismaMariaDb(url) });
 
try {
  // บันทึกทีละรายการเพื่อหลีกเลี่ยง transaction ขนาดใหญ่ที่อาจ timeout
  for (const book of books) {
    await prisma.book.upsert({
      where: { id: book.id },
      create: book,
      update: {},
    });
  }
  
  for (const menu of menus) {
    // เมื่อรัน seed จะเพิ่มเมนูที่ยังไม่มี id นี้ ส่วน update: {} จะคงค่าเดิมของเมนูที่มีอยู่แล้ว
    await prisma.menu.upsert({
      where: { id: menu.id },
      create: menu,
      update: {},
    });
  }
  console.log('ข้อมูลตั้งต้นพร้อมแล้ว', books.length, 'หนังสือ และ', menus.length, 'เมนู');
} finally {
  await prisma.$disconnect();
}
