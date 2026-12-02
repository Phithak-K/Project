import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import * as admin from 'firebase-admin';
import * as crypto from 'crypto';
import * as path from 'path';
import { existsSync } from 'fs';

export function escapeHtml(str: string): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// [M-01] FIX: Hash OTP ก่อนบันทึกลงฐานข้อมูล ป้องกัน OTP รั่วเมื่อ DB ถูก Breach
export function hashOtp(otp: string): string {
  return crypto.createHash('sha256').update(otp).digest('hex');
}

export function generateOtpWithExpiry(minutes: number): {
  otp: string;
  hashedOtp: string;
  expiry: Date;
} {
  const otp = crypto.randomInt(100000, 1000000).toString();
  const expiry = new Date();
  expiry.setMinutes(expiry.getMinutes() + minutes);
  return { otp, hashedOtp: hashOtp(otp), expiry };
}

export function getPrismaUserModel(prisma: PrismaService, role: string) {
  if (role === 'Merchant') return prisma.merchant;
  if (role === 'Driver') return prisma.driver;
  return prisma.customer;
}

export function buildTokenResponse(jwtService: JwtService, user: any) {
  const payload = { sub: user.id, role: user.role, email: user.email };
  return {
    access_token: jwtService.sign(payload),
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      phone: user.phone,
    },
  };
}

export function buildRegisterOtpEmailHtml(
  roleStr: string,
  userName: string,
  otp: string,
): string {
  return `
          <div style="font-family: sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
            <h2 style="color: #333;">ยืนยันตัวตนสำหรับบัญชี ${escapeHtml(roleStr)}</h2>
            <p>สวัสดีคุณ ${escapeHtml(userName || 'ลูกค้า')},</p>
            <p>รหัส OTP ของคุณคือ:</p>
            <div style="background: #f4f4f4; padding: 15px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #007bff;">
              ${otp}
            </div>
            <p>รหัสนี้จะหมดอายุภายใน 10 นาที</p>
          </div>
        `;
}

export function buildResendOtpEmailHtml(otp: string): string {
  return `
          <div style="font-family: sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
            <p>รหัส OTP ใหม่ของคุณคือ:</p>
            <div style="background: #f4f4f4; padding: 15px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #007bff;">
              ${otp}
            </div>
          </div>
        `;
}

export function buildResetPasswordOtpEmailHtml(otp: string): string {
  return `
          <div style="font-family: sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
            <p>รหัสสำหรับการรีเซ็ตรหัสผ่านของคุณคือ:</p>
            <div style="background: #f4f4f4; padding: 15px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #dc3545;">
              ${otp}
            </div>
            <p>รหัสนี้จะหมดอายุภายใน 15 นาที หากไม่ได้เป็นคนขอ กรุณาละเว้นอีเมลฉบับนี้</p>
          </div>
        `;
}

export function initializeFirebaseAdmin(): void {
  if (admin.apps.length === 0) {
    const credentialPath = path.join(process.cwd(), 'firebase-adminsdk.json');
    if (!existsSync(credentialPath)) {
      console.warn(
        'Firebase Admin is not configured; notifications use local/demo mode.',
      );
      return;
    }
    try {
      admin.initializeApp({
        credential: admin.credential.cert(credentialPath),
        storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
      });
      console.log('🔥 Firebase Admin Initialized');
    } catch (error: any) {
      console.error('❌ Firebase Admin Init Error:', error.message);
    }
  }
}
