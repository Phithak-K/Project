import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { OrdersExportService } from './orders-export.service';
import { PrismaService } from '../prisma/prisma.service';
import { OrderStatus } from '@prisma/client';
import { PassThrough } from 'stream';
import { Response } from 'express';
import * as fs from 'fs';

const mockPrismaService = {
  order: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
  },
};

function createMockPdfResponse(): {
  res: Response;
  setHeader: jest.Mock;
  getBuffer: () => Promise<Buffer>;
} {
  const stream = new PassThrough();
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    stream.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.on('error', reject);
  });
  const setHeader = jest.fn();
  (stream as any).setHeader = setHeader;
  return {
    res: stream as unknown as Response,
    setHeader,
    getBuffer: () => done,
  };
}

describe('OrdersExportService', () => {
  let service: OrdersExportService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersExportService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<OrdersExportService>(OrdersExportService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('resolveFontPath()', () => {
    it('[TC-OE01] ควรหาไฟล์ฟอนต์ Kanit-Regular.ttf และ Kanit-Bold.ttf เจอจริงบนดิสก์', () => {
      const regularPath = service.resolveFontPath('Kanit-Regular.ttf');
      const boldPath = service.resolveFontPath('Kanit-Bold.ttf');

      expect(regularPath).not.toBeNull();
      expect(boldPath).not.toBeNull();
      expect(fs.existsSync(regularPath!)).toBe(true);
      expect(fs.existsSync(boldPath!)).toBe(true);
    });

    it('[TC-OE02] ควรคืนค่า null เมื่อไม่พบไฟล์ฟอนต์ที่ระบุ', () => {
      expect(service.resolveFontPath('NonExistentFont.ttf')).toBeNull();
    });
  });

  describe('exportOrdersCsv()', () => {
    it('[TC-OE03] ควรคืนค่าเฉพาะแถว Header เมื่อร้านค้าไม่มีออเดอร์', async () => {
      mockPrismaService.order.findMany.mockResolvedValue([]);

      const csv = await service.exportOrdersCsv(1);
      const lines = csv.split('\n');

      expect(lines).toHaveLength(1);
      expect(lines[0]).toContain('Tracking Number');
      expect(lines[0]).toContain('ราคาสุทธิ (บาท)');
      expect(mockPrismaService.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { merchantId: 1 },
        }),
      );
    });

    it('[TC-OE04] ควรสร้าง CSV ถูกต้อง รองรับ escape เครื่องหมายคำพูดในที่อยู่ และ fallback ค่า null', async () => {
      mockPrismaService.order.findMany.mockResolvedValue([
        {
          trackingNumber: 'SP202600001',
          createdAt: new Date('2026-05-10T03:00:00.000Z'),
          productName: 'กาแฟเย็น',
          items: [{ id: 1 }, { id: 2 }],
          totalPrice: 250.5,
          price: 200,
          status: OrderStatus.DELIVERED,
          receiverName: 'คุณสมชาย',
          receiverPhone: '0812345678',
          address: '123 ถนน "สุขุมวิท" กรุงเทพฯ',
          driver: { name: 'สมศักดิ์', vehiclePlate: 'กข 1234' },
        },
        {
          trackingNumber: 'SP202600002',
          createdAt: new Date('2026-05-11T03:00:00.000Z'),
          productName: null,
          items: [],
          totalPrice: null,
          price: 120,
          status: OrderStatus.PENDING,
          receiverName: 'คุณสมหญิง',
          receiverPhone: '0898765432',
          address: '456 ลาดพร้าว',
          driver: null,
        },
      ]);

      const csv = await service.exportOrdersCsv(1);
      const lines = csv.split('\n');

      expect(lines).toHaveLength(3);
      expect(lines[1]).toContain('SP202600001');
      expect(lines[1]).toContain(',2,250.50,DELIVERED,');
      expect(lines[1]).toContain('"123 ถนน ""สุขุมวิท"" กรุงเทพฯ"');
      expect(lines[1]).toContain(',สมศักดิ์,กข 1234');

      expect(lines[2]).toContain('SP202600002');
      expect(lines[2]).toContain(',-,1,120.00,PENDING,');
      expect(lines[2]).toContain(',-,-');
    });

    it('[TC-OE05] ควรกรองช่วงวันที่ตามเวลาไทย (UTC+7) เมื่อระบุ dateFrom และ dateTo', async () => {
      mockPrismaService.order.findMany.mockResolvedValue([]);

      await service.exportOrdersCsv(5, '2026-05-01', '2026-05-31');

      expect(mockPrismaService.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            merchantId: 5,
            createdAt: {
              gte: new Date('2026-05-01T00:00:00.000+07:00'),
              lte: new Date('2026-05-31T23:59:59.999+07:00'),
            },
          },
        }),
      );
    });
  });

  describe('exportOrderPdf()', () => {
    const baseOrder = {
      id: 10,
      trackingNumber: 'SP-PDF-0001',
      productName: 'เค้กช็อกโกแลต',
      quantity: 1,
      price: 350,
      totalPrice: 400,
      receiverName: 'คุณมานี',
      receiverPhone: '0811112222',
      address: '99 สีลม กรุงเทพฯ',
      merchantId: 1,
      customerId: 2,
      driverId: 3,
      createdAt: new Date('2026-05-10T05:00:00.000Z'),
      merchant: { storeName: 'ร้านขนมหวาน', phone: '029999999' },
      customer: { name: 'คุณมานี' },
      driver: { name: 'ไรเดอร์หนึ่ง' },
      items: [
        { productName: 'เค้กช็อกโกแลต', quantity: 2, totalPrice: 300 },
        { productName: 'ชาเขียว', quantity: 1, totalPrice: 100 },
      ],
    };

    it('[TC-OE06] ควร throw BadRequestException เมื่อไม่พบออเดอร์', async () => {
      mockPrismaService.order.findUnique.mockResolvedValue(null);
      const { res } = createMockPdfResponse();

      await expect(
        service.exportOrderPdf(999, 1, 'Merchant', res),
      ).rejects.toThrow(BadRequestException);
    });

    it('[TC-OE07] ควร throw ForbiddenException เมื่อ Merchant ไม่ใช่เจ้าของออเดอร์', async () => {
      mockPrismaService.order.findUnique.mockResolvedValue(baseOrder);
      const { res } = createMockPdfResponse();

      await expect(
        service.exportOrderPdf(10, 99, 'Merchant', res),
      ).rejects.toThrow(ForbiddenException);
    });

    it('[TC-OE08] ควร throw ForbiddenException เมื่อ Customer ไม่ใช่เจ้าของออเดอร์', async () => {
      mockPrismaService.order.findUnique.mockResolvedValue(baseOrder);
      const { res } = createMockPdfResponse();

      await expect(
        service.exportOrderPdf(10, 88, 'Customer', res),
      ).rejects.toThrow(ForbiddenException);
    });

    it('[TC-OE09] ควร throw ForbiddenException เมื่อ Driver ไม่ใช่คนขับที่ได้รับมอบหมาย', async () => {
      mockPrismaService.order.findUnique.mockResolvedValue({
        ...baseOrder,
        driverId: null,
      });
      const { res } = createMockPdfResponse();

      await expect(
        service.exportOrderPdf(10, 3, 'Driver', res),
      ).rejects.toThrow(ForbiddenException);
    });

    it('[TC-OE10] ควรสร้างไฟล์ PDF สำเร็จพร้อม Header ที่ถูกต้องเมื่อมีรายการสินค้าหลายรายการ', async () => {
      mockPrismaService.order.findUnique.mockResolvedValue(baseOrder);
      const { res, setHeader, getBuffer } = createMockPdfResponse();

      await service.exportOrderPdf(10, 1, 'Merchant', res);
      const buffer = await getBuffer();

      expect(setHeader).toHaveBeenCalledWith('Content-Type', 'application/pdf');
      expect(setHeader).toHaveBeenCalledWith(
        'Content-Disposition',
        'attachment; filename="delivery-order-SP-PDF-0001.pdf"',
      );
      expect(buffer.length).toBeGreaterThan(500);
      expect(buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    });

    it('[TC-OE11] ควรสร้างไฟล์ PDF สำเร็จแม้ไม่มีรายการ items[] (fallback ใช้ข้อมูลหลักของออเดอร์) และอนุญาตสิทธิ์ Admin', async () => {
      mockPrismaService.order.findUnique.mockResolvedValue({
        ...baseOrder,
        items: [],
        merchant: null,
        totalPrice: null,
      });
      const { res, setHeader, getBuffer } = createMockPdfResponse();

      await service.exportOrderPdf(10, 999, 'Admin', res);
      const buffer = await getBuffer();

      expect(setHeader).toHaveBeenCalledWith('Content-Type', 'application/pdf');
      expect(buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    });
  });
});
