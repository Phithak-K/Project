import { Test, TestingModule } from '@nestjs/testing';
import { OrdersAnalyticsService } from './orders-analytics.service';
import { PrismaService } from '../prisma/prisma.service';
import { OrderStatus } from '@prisma/client';

const mockPrismaService = {
  order: {
    count: jest.fn(),
    aggregate: jest.fn(),
    groupBy: jest.fn(),
    findMany: jest.fn(),
  },
  customer: {
    count: jest.fn(),
    findMany: jest.fn(),
  },
  merchant: {
    count: jest.fn(),
    findMany: jest.fn(),
  },
  driver: {
    count: jest.fn(),
    findMany: jest.fn(),
  },
};

describe('OrdersAnalyticsService', () => {
  let service: OrdersAnalyticsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersAnalyticsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<OrdersAnalyticsService>(OrdersAnalyticsService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getOrderStats()', () => {
    it('[TC-OA01] ควรคืนค่าจำนวนออเดอร์แยกตามสถานะและยอดขายวันนี้ได้ถูกต้อง', async () => {
      mockPrismaService.order.count
        .mockResolvedValueOnce(5) // PENDING
        .mockResolvedValueOnce(3) // SHIPPING
        .mockResolvedValueOnce(12); // DELIVERED
      mockPrismaService.order.aggregate.mockResolvedValue({
        _sum: { totalPrice: 4500 },
      });

      const result = await service.getOrderStats(1);

      expect(result).toEqual({
        pendingOrders: 5,
        shippingOrders: 3,
        deliveredOrders: 12,
        todaySales: 4500,
      });
    });

    it('[TC-OA02] ควรคืนค่า todaySales = 0 เมื่อยังไม่มียอดขายวันนี้', async () => {
      mockPrismaService.order.count
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0);
      mockPrismaService.order.aggregate.mockResolvedValue({
        _sum: { totalPrice: null },
      });

      const result = await service.getOrderStats(1);

      expect(result.todaySales).toBe(0);
    });
  });

  describe('getMerchantAnalytics()', () => {
    it('[TC-OA03] ควรคำนวณยอดขายรวม สัดส่วนสถานะ อัตราความสำเร็จ และกราฟรายได้ 90 วันถูกต้อง', async () => {
      const today = new Date();
      mockPrismaService.order.groupBy.mockResolvedValue([
        { status: OrderStatus.PENDING, _count: { _all: 1 } },
        { status: OrderStatus.DELIVERED, _count: { _all: 3 } },
      ]);
      mockPrismaService.order.aggregate.mockResolvedValue({
        _sum: { totalPrice: 1500 },
        _count: { _all: 3 },
      });
      mockPrismaService.order.findMany.mockResolvedValue([
        { totalPrice: 500, updatedAt: today },
        { totalPrice: 1000, updatedAt: today },
      ]);

      const result = await service.getMerchantAnalytics(1);

      expect(result.totalOrders).toBe(4);
      expect(result.totalRevenue).toBe(1500);
      expect(result.successRate).toBe('75.0');
      expect(result.statusDistribution.DELIVERED).toBe(3);
      expect(result.statusDistribution.PENDING).toBe(1);
      expect(result.statusDistribution.CANCELLED).toBe(0);
      expect(result.revenueChart).toHaveLength(90);
      expect(result.revenueChart[result.revenueChart.length - 1].revenue).toBe(
        1500,
      );
    });

    it('[TC-OA04] ควรจัดการกรณีร้านค้ายังไม่มีออเดอร์เลยได้อย่างปลอดภัย (ไม่หารด้วยศูนย์)', async () => {
      mockPrismaService.order.groupBy.mockResolvedValue([]);
      mockPrismaService.order.aggregate.mockResolvedValue({
        _sum: { totalPrice: null },
        _count: { _all: 0 },
      });
      mockPrismaService.order.findMany.mockResolvedValue([]);

      const result = await service.getMerchantAnalytics(1);

      expect(result.totalOrders).toBe(0);
      expect(result.totalRevenue).toBe(0);
      expect(result.successRate).toBe(0);
      expect(result.revenueChart).toHaveLength(90);
      expect(result.revenueChart.every((d) => d.revenue === 0)).toBe(true);
    });
  });

  describe('getDriverStats()', () => {
    it('[TC-OA05] ควรคำนวณงานกำลังส่ง งานสำเร็จวันนี้ รายได้รวม และโบนัสสภาพอากาศ (Surge Bonus) ถูกต้อง', async () => {
      mockPrismaService.order.count
        .mockResolvedValueOnce(2) // active
        .mockResolvedValueOnce(8); // delivered today
      mockPrismaService.order.aggregate.mockResolvedValue({
        _sum: { totalPrice: 1200, price: 1000 },
      });

      const result = await service.getDriverStats(10);

      expect(result).toEqual({
        activeOrders: 2,
        completedTrips: 8,
        totalIncome: 1200,
        weatherBonus: 200,
      });
    });

    it('[TC-OA06] ควรคืนค่ารายได้และโบนัสเป็น 0 เมื่อคนขับยังไม่มีงานสำเร็จวันนี้', async () => {
      mockPrismaService.order.count
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0);
      mockPrismaService.order.aggregate.mockResolvedValue({
        _sum: { totalPrice: null, price: null },
      });

      const result = await service.getDriverStats(10);

      expect(result).toEqual({
        activeOrders: 0,
        completedTrips: 0,
        totalIncome: 0,
        weatherBonus: 0,
      });
    });
  });

  describe('getAdminStats()', () => {
    it('[TC-OA07] ควรคำนวณสถิติภาพรวมทั้งระบบ ผู้ใช้งานสะสม และกราฟ 90 วันถูกต้อง', async () => {
      const today = new Date();
      const oldDate = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000);

      mockPrismaService.order.count
        .mockResolvedValueOnce(10) // totalOrders
        .mockResolvedValueOnce(6) // deliveredOrders
        .mockResolvedValueOnce(3) // pendingOrders
        .mockResolvedValueOnce(1); // cancelledOrders
      mockPrismaService.customer.count.mockResolvedValue(20);
      mockPrismaService.merchant.count.mockResolvedValue(5);
      mockPrismaService.driver.count.mockResolvedValue(8);
      mockPrismaService.order.aggregate.mockResolvedValue({
        _sum: { totalPrice: 9600 },
      });

      // deliveredInWindow & createdInWindow
      mockPrismaService.order.findMany
        .mockResolvedValueOnce([
          { totalPrice: 600, updatedAt: today },
          { totalPrice: 400, updatedAt: today },
        ])
        .mockResolvedValueOnce([{ createdAt: today }, { createdAt: today }]);

      mockPrismaService.order.groupBy.mockResolvedValue([
        { status: OrderStatus.DELIVERED, _count: { _all: 6 } },
        { status: OrderStatus.PENDING, _count: { _all: 3 } },
        { status: OrderStatus.CANCELLED, _count: { _all: 1 } },
      ]);

      mockPrismaService.customer.findMany.mockResolvedValue([
        { createdAt: oldDate },
        { createdAt: today },
      ]);
      mockPrismaService.merchant.findMany.mockResolvedValue([
        { createdAt: oldDate },
      ]);
      mockPrismaService.driver.findMany.mockResolvedValue([
        { createdAt: today },
      ]);

      const result = await service.getAdminStats();

      expect(result.totalOrders).toBe(10);
      expect(result.deliveredOrders).toBe(6);
      expect(result.totalRevenue).toBe(9600);
      expect(result.successRate).toBe('60.0');
      expect(result.activeUsers).toEqual({
        customers: 20,
        merchants: 5,
        drivers: 8,
        total: 33,
      });
      expect(result.revenueChart).toHaveLength(90);
      expect(result.revenueChart[89].revenue).toBe(1000);
      expect(result.orderVolume).toHaveLength(90);
      expect(result.orderVolume[89].orders).toBe(2);
      expect(result.statusDistribution.DELIVERED).toBe(6);
      expect(result.userGrowth).toHaveLength(90);
      // 2 users signed up before 90-day window -> baseline = 2; +2 today -> cumulative = 4
      expect(result.userGrowth[0].users).toBe(2);
      expect(result.userGrowth[89].users).toBe(4);
    });

    it('[TC-OA08] ควรจัดการกรณีระบบยังไม่มีข้อมูลใดๆ ได้โดยไม่เกิด error', async () => {
      mockPrismaService.order.count
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0);
      mockPrismaService.customer.count.mockResolvedValue(0);
      mockPrismaService.merchant.count.mockResolvedValue(0);
      mockPrismaService.driver.count.mockResolvedValue(0);
      mockPrismaService.order.aggregate.mockResolvedValue({
        _sum: { totalPrice: null },
      });
      mockPrismaService.order.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);
      mockPrismaService.order.groupBy.mockResolvedValue([]);
      mockPrismaService.customer.findMany.mockResolvedValue([]);
      mockPrismaService.merchant.findMany.mockResolvedValue([]);
      mockPrismaService.driver.findMany.mockResolvedValue([]);

      const result = await service.getAdminStats();

      expect(result.totalOrders).toBe(0);
      expect(result.totalRevenue).toBe(0);
      expect(result.successRate).toBe('0');
      expect(result.activeUsers.total).toBe(0);
      expect(result.userGrowth[89].users).toBe(0);
    });
  });
});
