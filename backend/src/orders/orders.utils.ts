import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';

export const CHART_TZ = 'Asia/Bangkok';

/** แปลงช่วงวันที่ YYYY-MM-DD ให้ครอบคลุม 00:00:00 ถึง 23:59:59.999 ตามเวลาไทย (UTC+7) */
export function parseBangkokDateFilter(startDate?: string, endDate?: string) {
  const filter: any = {};
  if (startDate) {
    filter.gte = startDate.includes('T')
      ? new Date(startDate)
      : new Date(`${startDate}T00:00:00.000+07:00`);
  }
  if (endDate) {
    filter.lte = endDate.includes('T')
      ? new Date(endDate)
      : new Date(`${endDate}T23:59:59.999+07:00`);
  }
  return filter;
}

/**
 * ตรวจสอบความถูกต้องของออเดอร์, สิทธิ์คนขับ, และสถานะก่อนเปลี่ยนขั้นตอนจัดส่ง
 */
export function assertDriverOrderStatus(
  order: { driverId: number | null; status: OrderStatus } | null,
  driverId: number,
  expectedStatus: OrderStatus,
  invalidStatusMessage: string,
  forbiddenMessage: string = 'คุณไม่ใช่คนขับที่รับออเดอร์นี้',
): asserts order is { driverId: number; status: OrderStatus } {
  if (!order) throw new BadRequestException('ไม่พบออเดอร์นี้');
  if (order.driverId !== driverId) throw new ForbiddenException(forbiddenMessage);
  if (order.status !== expectedStatus)
    throw new BadRequestException(invalidStatusMessage);
}

/**
 * คำนวณระยะทางตามแนวเส้นรอบวงโลก (Great Circle Distance) ด้วย Haversine Formula
 * @param lat1 ละติจูดจุดที่ 1 (องศา)
 * @param lon1 ลองจิจูดจุดที่ 1 (องศา)
 * @param lat2 ละติจูดจุดที่ 2 (องศา)
 * @param lon2 ลองจิจูดจุดที่ 2 (องศา)
 * @returns ระยะทางเป็นกิโลเมตร (km) ปัดเศษทศนิยม 2 ตำแหน่ง
 */
export function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  if (lat1 === lat2 && lon1 === lon2) return 0;
  const R = 6371; // รัศมีเฉลี่ยของโลก (กิโลเมตร)
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

/** รวมข้อมูลออเดอร์แบบครบถ้วน (สินค้า, ประวัติการจัดส่ง, ร้านค้า, ไรเดอร์, ลูกค้า) */
export const ORDER_FULL_DETAILS_INCLUDE = {
  items: true,
  trackingLogs: { orderBy: { createdAt: 'desc' as const } },
  merchant: { select: { id: true, storeName: true, phone: true } },
  driver: { select: { id: true, name: true, phone: true, vehiclePlate: true } },
  customer: { select: { id: true, name: true } },
} as const;

/** รวมข้อมูลร้านค้าพื้นฐานสำหรับบัตรงาน */
export const ORDER_MERCHANT_INFO_INCLUDE = {
  merchant: { select: { storeName: true, phone: true } },
} as const;

/** รวมข้อมูลคนขับพื้นฐานสำหรับประวัติร้านค้า */
export const ORDER_DRIVER_INFO_INCLUDE = {
  driver: { select: { name: true, phone: true } },
} as const;

/** รวมข้อมูลคนขับและร้านค้าสำหรับประวัติลูกค้า */
export const ORDER_CUSTOMER_HISTORY_INCLUDE = {
  driver: { select: { name: true, phone: true } },
  merchant: { select: { name: true, storeName: true } },
} as const;
