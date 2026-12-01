import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ProductsService } from './products.service';
import { PrismaService } from '../prisma/prisma.service';

const mockPrismaService = {
  product: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
};

describe('ProductsService', () => {
  let service: ProductsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getMyProducts()', () => {
    it('[TC-PR01] ควรกรองดึงเฉพาะสินค้าของร้านค้านั้นที่ isActive = true เรียงตามชื่อ', async () => {
      const mockProducts = [
        { id: 1, name: 'กาแฟเย็น', unit: 'แก้ว', defaultPrice: 60, isActive: true },
        { id: 2, name: 'ชาเขียว', unit: 'แก้ว', defaultPrice: 65, isActive: true },
      ];
      mockPrismaService.product.findMany.mockResolvedValue(mockProducts);

      const result = await service.getMyProducts(10);

      expect(result).toEqual(mockProducts);
      expect(mockPrismaService.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { merchantId: 10, isActive: true },
          orderBy: { name: 'asc' },
        }),
      );
    });
  });

  describe('getMyProductsAll()', () => {
    it('[TC-PR02] ควรดึงสินค้าทั้งหมดของร้านค้ารวมถึงรายการที่ปิดใช้งานพร้อมจำนวน orderItems', async () => {
      const mockAll = [
        {
          id: 1,
          name: 'กาแฟเย็น',
          isActive: true,
          _count: { orderItems: 5 },
        },
        {
          id: 2,
          name: 'เมนูเก่า',
          isActive: false,
          _count: { orderItems: 2 },
        },
      ];
      mockPrismaService.product.findMany.mockResolvedValue(mockAll);

      const result = await service.getMyProductsAll(10);

      expect(result).toEqual(mockAll);
      expect(mockPrismaService.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { merchantId: 10 },
          orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
        }),
      );
    });
  });

  describe('createProduct()', () => {
    it('[TC-PR03] ควร throw BadRequestException เมื่อมีชื่อสินค้าซ้ำในร้านเดียวกัน', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue({
        id: 1,
        merchantId: 10,
        name: 'ข้าวผัดกุ้ง',
      });

      await expect(
        service.createProduct(10, {
          name: '  ข้าวผัดกุ้ง  ',
          defaultPrice: 80,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrismaService.product.create).not.toHaveBeenCalled();
    });

    it('[TC-PR04] ควรสร้างสินค้าใหม่สำเร็จ พร้อม trim ชื่อ/หน่วย และตั้งค่า default เมื่อไม่ได้ส่งมา', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue(null);
      const created = {
        id: 5,
        merchantId: 10,
        name: 'ชานมไข่มุก',
        unit: null,
        defaultPrice: 0,
        isActive: true,
      };
      mockPrismaService.product.create.mockResolvedValue(created);

      const result = await service.createProduct(10, {
        name: '  ชานมไข่มุก  ',
        unit: '   ',
      });

      expect(result).toEqual(created);
      expect(mockPrismaService.product.create).toHaveBeenCalledWith({
        data: {
          merchantId: 10,
          name: 'ชานมไข่มุก',
          unit: null,
          defaultPrice: 0,
          isActive: true,
        },
      });
    });
  });

  describe('updateProduct()', () => {
    it('[TC-PR05] ควร throw NotFoundException เมื่อไม่พบสินค้าที่ต้องการแก้ไข', async () => {
      mockPrismaService.product.findUnique.mockResolvedValue(null);

      await expect(
        service.updateProduct(999, 10, { name: 'ใหม่' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('[TC-PR06] ควร throw ForbiddenException เมื่อร้านค้าอื่นพยายามแก้ไขสินค้า', async () => {
      mockPrismaService.product.findUnique.mockResolvedValue({
        id: 1,
        merchantId: 20,
        name: 'สินค้าร้านอื่น',
      });

      await expect(
        service.updateProduct(1, 10, { defaultPrice: 99 }),
      ).rejects.toThrow(ForbiddenException);

      expect(mockPrismaService.product.update).not.toHaveBeenCalled();
    });

    it('[TC-PR07] ควรอัปเดตสินค้าสำเร็จเมื่อเป็นเจ้าของร้านและ trim ค่าให้ถูกต้อง', async () => {
      mockPrismaService.product.findUnique.mockResolvedValue({
        id: 1,
        merchantId: 10,
        name: 'กาแฟเดิม',
      });
      const updated = {
        id: 1,
        merchantId: 10,
        name: 'กาแฟพรีเมียม',
        unit: 'ขวด',
        defaultPrice: 120,
        isActive: false,
      };
      mockPrismaService.product.update.mockResolvedValue(updated);

      const result = await service.updateProduct(1, 10, {
        name: ' กาแฟพรีเมียม ',
        unit: ' ขวด ',
        defaultPrice: 120,
        isActive: false,
      });

      expect(result).toEqual(updated);
      expect(mockPrismaService.product.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: {
          name: 'กาแฟพรีเมียม',
          unit: 'ขวด',
          defaultPrice: 120,
          isActive: false,
        },
      });
    });
  });

  describe('deleteProduct()', () => {
    it('[TC-PR08] ควร throw NotFoundException เมื่อไม่พบสินค้าที่ต้องการลบ', async () => {
      mockPrismaService.product.findUnique.mockResolvedValue(null);

      await expect(service.deleteProduct(999, 10)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('[TC-PR09] ควร throw ForbiddenException เมื่อร้านค้าอื่นพยายามลบสินค้า', async () => {
      mockPrismaService.product.findUnique.mockResolvedValue({
        id: 1,
        merchantId: 20,
        name: 'สินค้าร้านอื่น',
        _count: { orderItems: 0 },
      });

      await expect(service.deleteProduct(1, 10)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('[TC-PR10] ควรทำ Soft Delete (isActive: false) เมื่อสินค้ามีประวัติการสั่งซื้อแล้ว', async () => {
      mockPrismaService.product.findUnique.mockResolvedValue({
        id: 1,
        merchantId: 10,
        name: 'เมนูขายดี',
        _count: { orderItems: 4 },
      });
      mockPrismaService.product.update.mockResolvedValue({
        id: 1,
        isActive: false,
      });

      const result = await service.deleteProduct(1, 10);

      expect(result.deleted).toBe(false);
      expect(result.message).toContain('4 ครั้ง');
      expect(mockPrismaService.product.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { isActive: false },
      });
      expect(mockPrismaService.product.delete).not.toHaveBeenCalled();
    });

    it('[TC-PR11] ควรทำ Hard Delete เมื่อสินค้ายังไม่เคยมีประวัติการสั่งซื้อ', async () => {
      mockPrismaService.product.findUnique.mockResolvedValue({
        id: 2,
        merchantId: 10,
        name: 'สินค้าทดลอง',
        _count: { orderItems: 0 },
      });
      mockPrismaService.product.delete.mockResolvedValue({ id: 2 });

      const result = await service.deleteProduct(2, 10);

      expect(result.deleted).toBe(true);
      expect(result.message).toContain('สินค้าทดลอง');
      expect(mockPrismaService.product.delete).toHaveBeenCalledWith({
        where: { id: 2 },
      });
      expect(mockPrismaService.product.update).not.toHaveBeenCalled();
    });
  });
});
