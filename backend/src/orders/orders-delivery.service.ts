import {
  Injectable,
  Optional,
  BadRequestException,
  ConflictException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OrderStatus } from '@prisma/client';
import { ORDER_EVENTS, OrderStatusUpdatedEvent } from './events';
import { uploadBase64ToStorage } from '../utils/firebase-storage';
import {
  parseBangkokDateFilter,
  ORDER_MERCHANT_INFO_INCLUDE,
  assertDriverOrderStatus,
  calculateHaversineDistance,
} from './orders.utils';
import {
  OrdersDeliveryRoutingService,
  OptimizedStop,
  UnroutedOrder,
  RouteOptimizationResult,
} from './orders-delivery-routing.service';
import { OrdersDeliverySettlementService } from './orders-delivery-settlement.service';

export { calculateHaversineDistance };
export type { OptimizedStop, UnroutedOrder, RouteOptimizationResult };

@Injectable()
export class OrdersDeliveryService {
  constructor(
    private prisma: PrismaService,
    private eventEmitter: EventEmitter2,
    @Optional() private routingService?: OrdersDeliveryRoutingService,
    @Optional() private settlementService?: OrdersDeliverySettlementService,
  ) {
    if (!this.routingService) {
      this.routingService = new OrdersDeliveryRoutingService();
    }
    if (!this.settlementService) {
      this.settlementService = new OrdersDeliverySettlementService(
        this.prisma,
        this.eventEmitter,
      );
    }
  }

  private async createTrackingLog(
    orderId: number,
    status: string,
    note: string,
  ) {
    try {
      await this.prisma.trackingLog.create({
        data: {
          orderId,
          status,
          note,
          location: 'ระบบ SwiftPath (Automatic)',
        },
      });
    } catch (error) {
      console.error('Failed to create tracking log:', error);
    }
  }

  private async emitOrderStatusUpdate(
    orderId: number,
    status: OrderStatus,
    updatedOrder: any,
    note: string,
  ) {
    await this.createTrackingLog(orderId, status, note);
    this.eventEmitter.emit(
      ORDER_EVENTS.STATUS_UPDATED,
      new OrderStatusUpdatedEvent(orderId, status, updatedOrder, note),
    );
  }

  // ==== 🛵 Driver Job Discovery & History ====

  async findAllAvailable(driverId: number) {
    const driver = await this.prisma.driver.findUnique({
      where: { id: driverId },
      select: { merchantId: true },
    });

    return this.prisma.order.findMany({
      where: {
        driverId: null,
        status: OrderStatus.PENDING,
        // If driver is attached to a merchant, only show orders from that merchant
        ...(driver?.merchantId && { merchantId: driver.merchantId }),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getDriverActiveJobs(driverId: number) {
    return this.prisma.order.findMany({
      where: {
        driverId: Number(driverId),
        status: {
          in: [
            OrderStatus.ACCEPTED,
            OrderStatus.PICKED_UP,
            OrderStatus.SHIPPING,
          ],
        },
      },
      orderBy: { updatedAt: 'desc' },
      include: ORDER_MERCHANT_INFO_INCLUDE,
    });
  }

  async getDriverHistory(
    driverId: number,
    startDate?: string,
    endDate?: string,
  ) {
    const driverIdNum = Number(driverId);

    const whereClause: any = {
      driverId: driverIdNum,
      status: OrderStatus.DELIVERED,
    };

    if (startDate || endDate) {
      whereClause.updatedAt = parseBangkokDateFilter(startDate, endDate);
    }

    // 1. หาจำนวนงานทั้งหมดในช่วงเวลาที่เลือก (ระดับ DB)
    const totalDelivered = await this.prisma.order.count({
      where: whereClause,
    });

    // 2. หายอดเงินสดรวมผ่าน Aggregate เพื่อลด Memory (เฉพาะ Cash/COD/Unpaid)
    const cashStats = await this.prisma.order.aggregate({
      _sum: { totalPrice: true },
      where: {
        ...whereClause,
        OR: [
          { paymentMethod: 'COD' },
          { paymentMethod: 'Cash' },
          { paymentStatus: 'Unpaid' },
        ],
      },
    });

    // 3. ดึงประวัติรายการล่าสุด 50 รายการ (ลดภาระ RAM)
    const orders = await this.prisma.order.findMany({
      where: whereClause,
      orderBy: { updatedAt: 'desc' },
      take: 50,
      include: ORDER_MERCHANT_INFO_INCLUDE,
    });

    return {
      stats: {
        totalDelivered,
        totalCashCollected: cashStats._sum.totalPrice
          ? cashStats._sum.totalPrice.toNumber()
          : 0,
      },
      orders,
    };
  }

  // ==== 📦 Driver Lifecycle Operations ====

  async acceptOrder(orderId: number, driverId: number) {
    if (isNaN(orderId)) throw new BadRequestException('Invalid order ID');

    const driver = await this.prisma.driver.findUnique({
      where: { id: driverId },
    });
    if (!driver) throw new BadRequestException('Driver not found');

    // ผูกการทำงานทั้งหมดอยู่ใน Database Transaction เดียวกัน ($transaction) ตามมาตรฐาน Atomic Transaction
    const updatedOrder = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
      });

      if (!order) {
        throw new NotFoundException('ไม่พบออเดอร์นี้');
      }

      if (order.status !== OrderStatus.PENDING || order.driverId !== null) {
        throw new ConflictException(
          'ออเดอร์นี้ถูกคนขับท่านอื่นรับไปแล้ว หรือสถานะไม่ถูกต้อง',
        );
      }

      if (driver.merchantId && order.merchantId !== driver.merchantId) {
        throw new ForbiddenException('คุณไม่มีสิทธิ์รับงานข้ามร้านค้า');
      }

      const updateResult = await tx.order.updateMany({
        where: {
          id: orderId,
          driverId: null,
          status: OrderStatus.PENDING,
          ...(driver.merchantId ? { merchantId: driver.merchantId } : {}),
        },
        data: {
          driverId,
          status: OrderStatus.ACCEPTED,
        },
      });

      if (updateResult.count === 0) {
        throw new ConflictException(
          'ออเดอร์นี้ถูกคนขับท่านอื่นรับไปแล้ว หรือสถานะไม่ถูกต้อง',
        );
      }

      const orderUpdated = await tx.order.findUnique({
        where: { id: orderId },
      });

      await tx.trackingLog.create({
        data: {
          orderId,
          status: OrderStatus.ACCEPTED,
          note: 'คนขับกดรับงานแล้ว กำลังเดินทางไปรับพัสดุที่ร้านค้า',
          location: 'ระบบ SwiftPath (Automatic)',
        },
      });

      return orderUpdated;
    });

    this.eventEmitter.emit(
      ORDER_EVENTS.STATUS_UPDATED,
      new OrderStatusUpdatedEvent(
        orderId,
        OrderStatus.ACCEPTED,
        updatedOrder,
        'คนขับกดรับงานแล้ว กำลังเดินทางไปรับพัสดุที่ร้านค้า',
      ),
    );

    return updatedOrder;
  }

  async pickupOrder(orderId: number, driverId: number) {
    if (isNaN(orderId)) throw new BadRequestException('Invalid order ID');
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });
    assertDriverOrderStatus(
      order,
      driverId,
      OrderStatus.ACCEPTED,
      'ต้องรับงานก่อน (ACCEPTED)',
    );

    const updatedOrder = await this.prisma.order.update({
      where: { id: orderId },
      data: { status: OrderStatus.PICKED_UP },
    });

    await this.emitOrderStatusUpdate(
      orderId,
      OrderStatus.PICKED_UP,
      updatedOrder,
      'คนขับรับพัสดุจากร้านค้าเรียบร้อยแล้ว',
    );
    return updatedOrder;
  }

  async startShippingOrder(orderId: number, driverId: number) {
    if (isNaN(orderId)) throw new BadRequestException('Invalid order ID');
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });
    assertDriverOrderStatus(
      order,
      driverId,
      OrderStatus.PICKED_UP,
      'ต้องรับของก่อน (PICKED_UP)',
    );

    const updatedOrder = await this.prisma.order.update({
      where: { id: orderId },
      data: { status: OrderStatus.SHIPPING },
    });

    await this.emitOrderStatusUpdate(
      orderId,
      OrderStatus.SHIPPING,
      updatedOrder,
      'พัสดุกำลังเดินทางไปหาผู้รับพัสดุ',
    );
    return updatedOrder;
  }

  async completeOrder(
    orderId: number,
    driverId: number,
    proofOfDeliveryBase64?: string,
  ) {
    if (isNaN(orderId)) throw new BadRequestException('Invalid order ID');
    if (!proofOfDeliveryBase64)
      throw new BadRequestException(
        'ต้องแนบรูปลิงก์หลักฐานการจัดส่ง (Proof of Delivery URL)',
      );
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });
    assertDriverOrderStatus(
      order,
      driverId,
      OrderStatus.SHIPPING,
      'ต้องเริ่มการจัดส่งก่อน (SHIPPING)',
    );

    let proofUrl: string | null = null;
    try {
      proofUrl = await uploadBase64ToStorage(
        proofOfDeliveryBase64,
        `proofs/${(order as any).trackingNumber}`,
      );
    } catch (e: any) {
      throw new BadRequestException('อัปโหลดหลักฐานไม่สำเร็จ: ' + e.message);
    }

    const updatedOrder = await this.prisma.order.update({
      where: { id: orderId },
      data: {
        status: OrderStatus.DELIVERED,
        proofOfDelivery: proofUrl,
      },
    });

    await this.emitOrderStatusUpdate(
      orderId,
      OrderStatus.DELIVERED,
      updatedOrder,
      'พัสดุถูกจัดส่งถึงมือผู้รับเรียบร้อยแล้วพร้อมหลักฐาน',
    );
    return updatedOrder;
  }

  async payOrder(orderId: number, driverId: number) {
    return this.settlementService!.payOrder(orderId, driverId);
  }

  async optimizeDeliveryRoute(
    driverId: number,
    currentLat?: number,
    currentLng?: number,
  ): Promise<RouteOptimizationResult> {
    const activeOrders = await this.getDriverActiveJobs(driverId);
    return this.routingService!.optimizeRoute(
      activeOrders,
      currentLat,
      currentLng,
    );
  }
}
