import {
  Injectable,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OrderStatus, Prisma } from '@prisma/client';
import { ORDER_EVENTS, OrderStatusUpdatedEvent } from './events';

@Injectable()
export class OrdersDeliverySettlementService {
  constructor(
    private prisma: PrismaService,
    private eventEmitter: EventEmitter2,
  ) {}

  async payOrder(orderId: number, driverId: number) {
    if (isNaN(orderId)) throw new BadRequestException('Invalid order ID');
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });
    if (!order) throw new BadRequestException('ไม่พบออเดอร์นี้');
    if (order.driverId !== driverId)
      throw new ForbiddenException('สิทธิ์ถูกปฏิเสธ');
    if (order.status !== OrderStatus.DELIVERED)
      throw new BadRequestException(
        '[BUG-002 FIX] ชำระเงินได้เฉพาะออเดอร์ที่จัดส่งสำเร็จแล้ว (DELIVERED) เท่านั้น',
      );
    if (order.paymentStatus === 'Paid')
      throw new BadRequestException('ออเดอร์นี้ชำระเงินแล้ว');

    const amountToPayDecimal = new Prisma.Decimal(
      order.totalPrice || order.price || 0,
    );
    const amountToPay = amountToPayDecimal.toNumber();

    const driverCut = amountToPayDecimal.mul(0.2).toNumber();
    const insuranceFeeNum = Number(order.insuranceFee);
    const merchantCut = amountToPayDecimal
      .minus(driverCut)
      .minus(insuranceFeeNum)
      .toNumber();

    await this.prisma.$transaction(async (tx) => {
      const lockUpdate = await tx.order.updateMany({
        where: { id: orderId, paymentStatus: 'Unpaid' },
        data: { paymentStatus: 'Paid' },
      });

      if (lockUpdate.count === 0) {
        throw new BadRequestException(
          'ออเดอร์นี้ชำระเงินไปแล้ว หรืออยู่ระหว่างทำรายการ',
        );
      }

      if (order.customerId && order.paymentMethod !== 'COD') {
        const updateResult = await tx.customer.updateMany({
          where: {
            id: order.customerId,
            balance: { gte: amountToPay },
          },
          data: { balance: { decrement: amountToPay } },
        });

        if (updateResult.count === 0) {
          throw new BadRequestException(
            `ยอดเงินลูกค้าไม่เพียงพอ (ต้องการ ฿${amountToPay.toFixed(2)})`,
          );
        }
        await tx.transaction.create({
          data: {
            amount: amountToPay,
            type: 'DEBIT',
            note: `ชำระค่าออเดอร์ #${order.trackingNumber}`,
            userId: order.customerId,
            userRole: 'Customer',
            orderId: order.id,
          },
        });
      } else {
        const driverOwed = merchantCut + insuranceFeeNum;
        if (driverOwed > 0) {
          const updateResult = await tx.driver.updateMany({
            where: { id: driverId, balance: { gte: driverOwed } },
            data: { balance: { decrement: driverOwed } },
          });
          if (updateResult.count === 0)
            throw new BadRequestException(
              `ยอดเงินเครดิตคนขับไม่เพียงพอสำหรับการหักเงินสด (COD) ต้องมีขั้นต่ำ ฿${driverOwed.toFixed(2)}`,
            );

          await tx.transaction.create({
            data: {
              amount: driverOwed,
              type: 'DEBIT',
              note: `นำส่งเงินสด COD เข้าสู่ระบบ #${order.trackingNumber}`,
              userId: driverId,
              userRole: 'Driver',
              orderId: order.id,
            },
          });
        }
      }

      if (order.merchantId && merchantCut > 0) {
        await tx.merchant.update({
          where: { id: order.merchantId },
          data: { balance: { increment: merchantCut } },
        });
        await tx.transaction.create({
          data: {
            amount: merchantCut,
            type: 'CREDIT',
            note: `รับเงินค่าสินค้า #${order.trackingNumber}`,
            userId: order.merchantId,
            userRole: 'Merchant',
            orderId: order.id,
          },
        });
      }

      if (order.customerId && order.paymentMethod !== 'COD' && driverCut > 0) {
        await tx.driver.update({
          where: { id: driverId },
          data: { balance: { increment: driverCut } },
        });
        await tx.transaction.create({
          data: {
            amount: driverCut,
            type: 'CREDIT',
            note: `ค่ารอบจัดส่ง #${order.trackingNumber}`,
            userId: driverId,
            userRole: 'Driver',
            orderId: order.id,
          },
        });
      }

      if (order.hasInsurance && insuranceFeeNum > 0) {
        await tx.transaction.create({
          data: {
            amount: insuranceFeeNum,
            type: 'CREDIT',
            note: `รายได้ค่าเบี้ยประกันสินค้า #${order.trackingNumber}`,
            userId: 0,
            userRole: 'Platform',
            orderId: order.id,
          },
        });
      }
    });

    const refreshedOrder = await this.prisma.order.findUnique({
      where: { id: orderId },
    });
    if (refreshedOrder) {
      this.eventEmitter.emit(
        ORDER_EVENTS.STATUS_UPDATED,
        new OrderStatusUpdatedEvent(
          orderId,
          refreshedOrder.status,
          refreshedOrder,
          'ชำระเงินและโอนเข้า Wallet สำเร็จ',
        ),
      );
    }

    return { success: true, message: 'ชำระเงินและโอนเข้า Wallet สำเร็จ' };
  }
}
