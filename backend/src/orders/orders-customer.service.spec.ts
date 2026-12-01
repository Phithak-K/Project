import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { OrdersCustomerService } from './orders-customer.service';
import { PrismaService } from '../prisma/prisma.service';
import { OrderStatus, Prisma, UserRole } from '@prisma/client';

const mockPrismaService = {
  order: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    count: jest.fn(),
    aggregate: jest.fn(),
  },
  rating: {
    findUnique: jest.fn(),
    create: jest.fn(),
  },
};

describe('OrdersCustomerService', () => {
  let service: OrdersCustomerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersCustomerService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<OrdersCustomerService>(OrdersCustomerService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getCustomerOrders()', () => {
    it('[TC-OC01] ควรดึงรายการออเดอร์ของลูกค้าแบบแบ่งหน้าได้ถูกต้อง', async () => {
      mockPrismaService.order.findMany.mockResolvedValue([{ id: 101 }]);
      mockPrismaService.order.count.mockResolvedValue(12);

      const result = await service.getCustomerOrders(50, 2, 5);

      expect(result).toEqual({
        data: [{ id: 101 }],
        total: 12,
        page: 2,
        limit: 5,
        totalPages: 3,
      });
      expect(mockPrismaService.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { customerId: 50 },
          skip: 5,
          take: 5,
        }),
      );
    });

    it('[TC-OC02] ควรคืนค่า data ว่างและ totalPages = 0 เมื่อลูกค้ายังไม่มีออเดอร์', async () => {
      mockPrismaService.order.findMany.mockResolvedValue([]);
      mockPrismaService.order.count.mockResolvedValue(0);

      const result = await service.getCustomerOrders(50);

      expect(result.data).toEqual([]);
      expect(result.totalPages).toBe(0);
    });
  });

  describe('getPublicOrderTracking()', () => {
    it('[TC-OC03] ควร throw BadRequestException เมื่อไม่ระบุหมายเลขพัสดุหรือรูปแบบไม่ถูกต้อง', async () => {
      await expect(service.getPublicOrderTracking('')).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.getPublicOrderTracking('INVALID123')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('[TC-OC04] ควร throw BadRequestException เมื่อไม่พบข้อมูลพัสดุ', async () => {
      mockPrismaService.order.findUnique.mockResolvedValue(null);

      await expect(
        service.getPublicOrderTracking('SP1A2B3C4D5E'),
      ).rejects.toThrow(BadRequestException);
    });

    it('[TC-OC05] ควรคืนข้อมูลติดตามพัสดุพร้อมเบลอพิกัด lat/lng เหลือทศนิยม 2 ตำแหน่ง (~1km)', async () => {
      mockPrismaService.order.findUnique.mockResolvedValue({
        id: 1,
        trackingNumber: 'SP1A2B3C4D5E',
        productName: 'หนังสือ',
        status: OrderStatus.SHIPPING,
        lat: 13.746678,
        lng: 100.534912,
        trackingLogs: [
          { id: 1, status: 'SHIPPING', lat: 13.726789, lng: 100.510745 },
          { id: 2, status: 'PENDING', lat: null, lng: null },
        ],
      });

      const result = await service.getPublicOrderTracking('SP1A2B3C4D5E');

      expect(result.lat).toBe(13.75);
      expect(result.lng).toBe(100.53);
      expect(result.trackingLogs[0].lat).toBe(13.73);
      expect(result.trackingLogs[0].lng).toBe(100.51);
      expect(result.trackingLogs[1].lat).toBeNull();
      expect(result.trackingLogs[1].lng).toBeNull();
    });
  });

  describe('getCustomerHistory()', () => {
    it('[TC-OC06] ควรคืนค่าจำนวนงานสำเร็จ ยอดใช้จ่ายรวม และรายการประวัติของลูกค้า', async () => {
      mockPrismaService.order.count.mockResolvedValue(3);
      mockPrismaService.order.aggregate.mockResolvedValue({
        _sum: { totalPrice: new Prisma.Decimal(920) },
      });
      mockPrismaService.order.findMany.mockResolvedValue([{ id: 10 }]);

      const result = await service.getCustomerHistory(50);

      expect(result.stats).toEqual({ totalDelivered: 3, totalSpent: 920 });
      expect(result.orders).toHaveLength(1);
    });

    it('[TC-OC07] ควรคืนค่า totalSpent = 0 เมื่อไม่มีประวัติ และกรองช่วงวันที่ได้ถูกต้อง', async () => {
      mockPrismaService.order.count.mockResolvedValue(0);
      mockPrismaService.order.aggregate.mockResolvedValue({
        _sum: { totalPrice: null },
      });
      mockPrismaService.order.findMany.mockResolvedValue([]);

      const result = await service.getCustomerHistory(
        50,
        '2026-06-01',
        '2026-06-30',
      );

      expect(result.stats).toEqual({ totalDelivered: 0, totalSpent: 0 });
      expect(mockPrismaService.order.count).toHaveBeenCalledWith({
        where: expect.objectContaining({
          customerId: 50,
          status: OrderStatus.DELIVERED,
          updatedAt: {
            gte: new Date('2026-06-01T00:00:00.000+07:00'),
            lte: new Date('2026-06-30T23:59:59.999+07:00'),
          },
        }),
      });
    });
  });

  describe('rateOrder()', () => {
    it('[TC-OC08] ควร throw BadRequestException เมื่อ orderId ไม่ใช่ตัวเลข หรือคะแนนอยู่นอกช่วง 1-5', async () => {
      await expect(
        service.rateOrder(NaN, 50, 'Customer', 5),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.rateOrder(1, 50, 'Customer', 0),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.rateOrder(1, 50, 'Customer', 6),
      ).rejects.toThrow(BadRequestException);
    });

    it('[TC-OC09] ควร throw BadRequestException เมื่อออเดอร์ยังจัดส่งไม่สำเร็จหรือไม่มีคนขับ', async () => {
      mockPrismaService.order.findUnique.mockResolvedValueOnce({
        id: 1,
        driverId: null,
        status: OrderStatus.DELIVERED,
      });
      await expect(
        service.rateOrder(1, 50, 'Customer', 5),
      ).rejects.toThrow(BadRequestException);

      mockPrismaService.order.findUnique.mockResolvedValueOnce({
        id: 1,
        driverId: 10,
        customerId: 50,
        status: OrderStatus.SHIPPING,
      });
      await expect(
        service.rateOrder(1, 50, 'Customer', 5),
      ).rejects.toThrow(BadRequestException);
    });

    it('[TC-OC10] ควร throw ForbiddenException เมื่อลูกค้าหรือร้านค้าไม่ใช่เจ้าของออเดอร์', async () => {
      mockPrismaService.order.findUnique.mockResolvedValue({
        id: 1,
        driverId: 10,
        customerId: 50,
        merchantId: 20,
        status: OrderStatus.DELIVERED,
      });

      await expect(
        service.rateOrder(1, 999, 'Customer', 5),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        service.rateOrder(1, 888, 'Merchant', 5),
      ).rejects.toThrow(ForbiddenException);
    });

    it('[TC-OC11] ควร throw BadRequestException เมื่อออเดอร์ถูกให้คะแนนไปแล้ว', async () => {
      mockPrismaService.order.findUnique.mockResolvedValue({
        id: 1,
        driverId: 10,
        customerId: 50,
        status: OrderStatus.DELIVERED,
      });
      mockPrismaService.rating.findUnique.mockResolvedValue({ id: 99 });

      await expect(
        service.rateOrder(1, 50, 'Customer', 5),
      ).rejects.toThrow(BadRequestException);
    });

    it('[TC-OC12] ควรบันทึกคะแนนรีวิวสำเร็จเมื่อเงื่อนไขครบถ้วน', async () => {
      mockPrismaService.order.findUnique.mockResolvedValue({
        id: 1,
        driverId: 10,
        customerId: 50,
        status: OrderStatus.DELIVERED,
      });
      mockPrismaService.rating.findUnique.mockResolvedValue(null);
      const created = {
        id: 1,
        score: 5,
        comment: 'ส่งไวมาก',
        orderId: 1,
        raterId: 50,
        raterRole: UserRole.Customer,
        driverId: 10,
      };
      mockPrismaService.rating.create.mockResolvedValue(created);

      const result = await service.rateOrder(1, 50, 'Customer', 5, 'ส่งไวมาก');

      expect(result).toEqual(created);
      expect(mockPrismaService.rating.create).toHaveBeenCalledWith({
        data: {
          score: 5,
          comment: 'ส่งไวมาก',
          orderId: 1,
          raterId: 50,
          raterRole: UserRole.Customer,
          driverId: 10,
        },
      });
    });
  });

  describe('getOrdersByPhone()', () => {
    it('[TC-OC13] ควร throw BadRequestException เมื่อเบอร์โทรว่างหรือสั้นกว่า 9 หลัก', async () => {
      await expect(service.getOrdersByPhone('')).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.getOrdersByPhone('081234')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('[TC-OC14] ควรคืนค่ารายการออเดอร์ทั้งหมดที่ตรงกับเบอร์โทรผู้รับ', async () => {
      const mockOrders = [{ id: 1, trackingNumber: 'SP12345678' }];
      mockPrismaService.order.findMany.mockResolvedValue(mockOrders);

      const result = await service.getOrdersByPhone('0812345678');

      expect(result).toEqual(mockOrders);
      expect(mockPrismaService.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { receiverPhone: '0812345678' },
        }),
      );
    });
  });
});
