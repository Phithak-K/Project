import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { OrdersMerchantService } from './orders-merchant.service';
import { PrismaService } from '../prisma/prisma.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OrderStatus, Prisma } from '@prisma/client';
import { ORDER_EVENTS } from './events';

const mockPrismaService = {
  order: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
    count: jest.fn(),
    aggregate: jest.fn(),
  },
  driver: {
    findUnique: jest.fn(),
  },
  trackingLog: {
    create: jest.fn(),
  },
};

const mockEventEmitter = {
  emit: jest.fn(),
};

describe('OrdersMerchantService', () => {
  let service: OrdersMerchantService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersMerchantService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: EventEmitter2, useValue: mockEventEmitter },
      ],
    }).compile();

    service = module.get<OrdersMerchantService>(OrdersMerchantService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getMyOrders()', () => {
    it('[TC-OM01] ควรดึงออเดอร์ของร้านค้าแบบแบ่งหน้าพร้อมคำนวณ totalPages ถูกต้อง', async () => {
      mockPrismaService.order.findMany.mockResolvedValue([{ id: 1 }, { id: 2 }]);
      mockPrismaService.order.count.mockResolvedValue(25);

      const result = await service.getMyOrders(10, 2, 10);

      expect(result).toEqual({
        data: [{ id: 1 }, { id: 2 }],
        total: 25,
        page: 2,
        limit: 10,
        totalPages: 3,
      });
      expect(mockPrismaService.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { merchantId: 10 },
          skip: 10,
          take: 10,
        }),
      );
    });

    it('[TC-OM02] ควรคืนค่า data ว่างและ totalPages = 0 เมื่อยังไม่มีออเดอร์', async () => {
      mockPrismaService.order.findMany.mockResolvedValue([]);
      mockPrismaService.order.count.mockResolvedValue(0);

      const result = await service.getMyOrders(10);

      expect(result.data).toEqual([]);
      expect(result.totalPages).toBe(0);
    });
  });

  describe('cancelOrderByMerchant()', () => {
    it('[TC-OM03] ควร throw BadRequestException เมื่อ orderId ไม่ใช่ตัวเลข', async () => {
      await expect(service.cancelOrderByMerchant(NaN, 1)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('[TC-OM04] ควร throw BadRequestException เมื่อไม่พบออเดอร์', async () => {
      mockPrismaService.order.findUnique.mockResolvedValue(null);

      await expect(service.cancelOrderByMerchant(99, 1)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('[TC-OM05] ควร throw ForbiddenException เมื่อร้านค้าไม่ใช่เจ้าของออเดอร์', async () => {
      mockPrismaService.order.findUnique.mockResolvedValue({
        id: 1,
        merchantId: 2,
        status: OrderStatus.PENDING,
      });

      await expect(service.cancelOrderByMerchant(1, 1)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('[TC-OM06] ควร throw BadRequestException เมื่อออเดอร์ไม่ได้มีสถานะ PENDING', async () => {
      mockPrismaService.order.findUnique.mockResolvedValue({
        id: 1,
        merchantId: 1,
        status: OrderStatus.ACCEPTED,
      });

      await expect(service.cancelOrderByMerchant(1, 1)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('[TC-OM07] ควรยกเลิกออเดอร์ PENDING สำเร็จ บันทึก TrackingLog และยิง Event', async () => {
      mockPrismaService.order.findUnique.mockResolvedValue({
        id: 1,
        merchantId: 1,
        status: OrderStatus.PENDING,
      });
      const canceled = { id: 1, merchantId: 1, status: OrderStatus.CANCELLED };
      mockPrismaService.order.update.mockResolvedValue(canceled);
      mockPrismaService.trackingLog.create.mockResolvedValue({ id: 1 });

      const result = await service.cancelOrderByMerchant(1, 1);

      expect(result).toEqual(canceled);
      expect(mockPrismaService.order.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { status: OrderStatus.CANCELLED },
      });
      expect(mockPrismaService.trackingLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ orderId: 1, status: 'CANCELLED' }),
        }),
      );
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        ORDER_EVENTS.STATUS_UPDATED,
        expect.objectContaining({
          orderId: 1,
          status: OrderStatus.CANCELLED,
        }),
      );
    });
  });

  describe('updateCustomerInfoByMerchant()', () => {
    it('[TC-OM08] ควร throw ForbiddenException เมื่อร้านค้าอื่นพยายามแก้ข้อมูลลูกค้า', async () => {
      mockPrismaService.order.findUnique.mockResolvedValue({
        id: 5,
        merchantId: 99,
        status: OrderStatus.PENDING,
      });

      await expect(
        service.updateCustomerInfoByMerchant(5, 1, { receiverName: 'ใหม่' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('[TC-OM09] ควร throw BadRequestException เมื่อออเดอร์อยู่ระหว่างจัดส่ง (SHIPPING) หรือส่งแล้ว', async () => {
      mockPrismaService.order.findUnique.mockResolvedValue({
        id: 5,
        merchantId: 1,
        status: OrderStatus.SHIPPING,
      });

      await expect(
        service.updateCustomerInfoByMerchant(5, 1, { address: 'ที่อยู่ใหม่' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('[TC-OM10] ควรคืนค่าออเดอร์เดิมโดยไม่อัปเดต DB เมื่อ DTO ไม่มีฟิลด์ที่เปลี่ยนแปลง', async () => {
      const existing = {
        id: 5,
        merchantId: 1,
        status: OrderStatus.PENDING,
        receiverName: 'เดิม',
      };
      mockPrismaService.order.findUnique.mockResolvedValue(existing);

      const result = await service.updateCustomerInfoByMerchant(5, 1, {
        receiverName: '   ',
      });

      expect(result).toEqual(existing);
      expect(mockPrismaService.order.update).not.toHaveBeenCalled();
    });

    it('[TC-OM11] ควรตัดช่องว่างและอัปเดตข้อมูลผู้รับสำเร็จ พร้อมบันทึก TrackingLog และยิง Event', async () => {
      mockPrismaService.order.findUnique.mockResolvedValue({
        id: 5,
        merchantId: 1,
        status: OrderStatus.ACCEPTED,
      });
      const updated = {
        id: 5,
        merchantId: 1,
        status: OrderStatus.ACCEPTED,
        receiverName: 'สมชาย ใหม่',
        receiverPhone: '0899999999',
        address: '88 อโศก',
        productDetail: 'ระวังแตก',
      };
      mockPrismaService.order.update.mockResolvedValue(updated);

      const result = await service.updateCustomerInfoByMerchant(5, 1, {
        receiverName: '  สมชาย ใหม่  ',
        receiverPhone: ' 0899999999 ',
        address: ' 88 อโศก ',
        productDetail: ' ระวังแตก ',
      });

      expect(result).toEqual(updated);
      expect(mockPrismaService.order.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 5 },
          data: {
            receiverName: 'สมชาย ใหม่',
            receiverPhone: '0899999999',
            address: '88 อโศก',
            productDetail: 'ระวังแตก',
          },
        }),
      );
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        ORDER_EVENTS.STATUS_UPDATED,
        expect.anything(),
      );
    });
  });

  describe('updatePreparationTime()', () => {
    it('[TC-OM12] ควร throw ForbiddenException เมื่อไม่ใช่เจ้าของร้าน', async () => {
      mockPrismaService.order.findUnique.mockResolvedValue({
        id: 7,
        merchantId: 2,
        status: OrderStatus.PENDING,
      });

      await expect(
        service.updatePreparationTime(7, 1, '2026-05-10T10:00:00.000Z'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('[TC-OM13] ควร throw BadRequestException เมื่อออเดอร์ DELIVERED หรือ CANCELLED แล้ว', async () => {
      mockPrismaService.order.findUnique.mockResolvedValue({
        id: 7,
        merchantId: 1,
        status: OrderStatus.DELIVERED,
      });

      await expect(
        service.updatePreparationTime(7, 1, '2026-05-10T10:00:00.000Z'),
      ).rejects.toThrow(BadRequestException);
    });

    it('[TC-OM14] ควรอัปเดตเวลาเตรียมของและสร้าง TrackingLog สำเร็จ', async () => {
      const readyIso = '2026-05-10T10:30:00.000Z';
      mockPrismaService.order.findUnique.mockResolvedValue({
        id: 7,
        merchantId: 1,
        status: OrderStatus.PENDING,
      });
      mockPrismaService.order.update.mockResolvedValue({
        id: 7,
        estimatedReadyAt: new Date(readyIso),
      });

      const result = await service.updatePreparationTime(7, 1, readyIso);

      expect(result.estimatedReadyAt).toEqual(new Date(readyIso));
      expect(mockPrismaService.trackingLog.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('getMerchantHistory()', () => {
    it('[TC-OM15] ควรคืนค่าสถิติยอดขายรวม จำนวนงานสำเร็จ และรายการออเดอร์', async () => {
      mockPrismaService.order.count.mockResolvedValue(4);
      mockPrismaService.order.aggregate.mockResolvedValue({
        _sum: { totalPrice: new Prisma.Decimal(1850) },
      });
      mockPrismaService.order.findMany.mockResolvedValue([{ id: 1 }]);

      const result = await service.getMerchantHistory(1);

      expect(result.stats).toEqual({ totalDelivered: 4, totalRevenue: 1850 });
      expect(result.orders).toHaveLength(1);
    });

    it('[TC-OM16] ควรคืนค่า totalRevenue = 0 เมื่อไม่มีประวัติ และรองรับการกรองช่วงวันที่', async () => {
      mockPrismaService.order.count.mockResolvedValue(0);
      mockPrismaService.order.aggregate.mockResolvedValue({
        _sum: { totalPrice: null },
      });
      mockPrismaService.order.findMany.mockResolvedValue([]);

      const result = await service.getMerchantHistory(
        1,
        '2026-05-01',
        '2026-05-15',
      );

      expect(result.stats).toEqual({ totalDelivered: 0, totalRevenue: 0 });
      expect(mockPrismaService.order.count).toHaveBeenCalledWith({
        where: expect.objectContaining({
          merchantId: 1,
          status: OrderStatus.DELIVERED,
          updatedAt: {
            gte: new Date('2026-05-01T00:00:00.000+07:00'),
            lte: new Date('2026-05-15T23:59:59.999+07:00'),
          },
        }),
      });
    });
  });

  describe('assignDriver()', () => {
    it('[TC-OM17] ควร throw BadRequestException เมื่อไม่พบข้อมูลคนขับ', async () => {
      mockPrismaService.driver.findUnique.mockResolvedValue(null);

      await expect(service.assignDriver(1, 10, 999)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('[TC-OM18] ควร throw ForbiddenException เมื่อคนขับสังกัดร้านค้าอื่น', async () => {
      mockPrismaService.driver.findUnique.mockResolvedValue({
        id: 20,
        merchantId: 99,
        name: 'คนขับร้านอื่น',
      });

      await expect(service.assignDriver(1, 10, 20)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('[TC-OM19] ควร throw BadRequestException เมื่อ Prisma โยน P2025 (ออเดอร์ไม่ตรงเงื่อนไขหรือถูกมอบหมายไปแล้ว)', async () => {
      mockPrismaService.driver.findUnique.mockResolvedValue({
        id: 20,
        merchantId: 10,
        name: 'สมชาย',
      });
      mockPrismaService.order.update.mockRejectedValue({ code: 'P2025' });

      await expect(service.assignDriver(1, 10, 20)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('[TC-OM20] ควรมอบหมายงานให้คนขับแบบ Atomic เปลี่ยนสถานะเป็น ACCEPTED และยิง Event สำเร็จ', async () => {
      mockPrismaService.driver.findUnique.mockResolvedValue({
        id: 20,
        merchantId: 10,
        name: 'สมชาย',
        vehiclePlate: '1กข 9999',
      });
      const updated = {
        id: 1,
        merchantId: 10,
        driverId: 20,
        status: OrderStatus.ACCEPTED,
      };
      mockPrismaService.order.update.mockResolvedValue(updated);

      const result = await service.assignDriver(1, 10, 20);

      expect(result).toEqual(updated);
      expect(mockPrismaService.order.update).toHaveBeenCalledWith({
        where: {
          id: 1,
          merchantId: 10,
          status: OrderStatus.PENDING,
        },
        data: { driverId: 20, status: OrderStatus.ACCEPTED },
      });
      expect(mockPrismaService.trackingLog.create).toHaveBeenCalledTimes(1);
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        ORDER_EVENTS.STATUS_UPDATED,
        expect.objectContaining({
          orderId: 1,
          status: OrderStatus.ACCEPTED,
        }),
      );
    });
  });
});
