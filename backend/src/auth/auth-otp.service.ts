import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MailerService } from '@nestjs-modules/mailer';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import {
  buildResendOtpEmailHtml,
  buildResetPasswordOtpEmailHtml,
  buildTokenResponse,
  generateOtpWithExpiry,
  getPrismaUserModel,
  hashOtp,
} from './auth.helpers';

@Injectable()
export class AuthOtpService {
  constructor(
    private prisma: PrismaService,
    private mailerService: MailerService,
    private jwtService: JwtService,
  ) {}

  // ตัวช่วยค้นหาอีเมลข้ามตารางสำหรับ OTP (เผื่อ Frontend ลืมส่ง Role มาให้)
  async findUserByEmailAcrossRoles(email: string) {
    let user = await this.prisma.customer.findUnique({ where: { email } });
    if (user) return { user, model: this.prisma.customer, role: 'Customer' };

    user = (await this.prisma.merchant.findUnique({ where: { email } })) as any;
    if (user) return { user, model: this.prisma.merchant, role: 'Merchant' };

    user = (await this.prisma.driver.findUnique({ where: { email } })) as any;
    if (user) return { user, model: this.prisma.driver, role: 'Driver' };

    return null;
  }

  async resendOtp(email: string) {
    const result = await this.findUserByEmailAcrossRoles(email);
    if (!result)
      throw new BadRequestException('ไม่พบบัญชีผู้ใช้นี้ในระบบใดเลย');

    const { user, model, role } = result;
    if (user.isVerified)
      throw new BadRequestException('บัญชีนี้ยืนยันตัวตนแล้วเข้าสู่ระบบได้เลย');

    const { otp, hashedOtp, expiry } = generateOtpWithExpiry(10);

    await (model as any).update({
      where: { email },
      data: { otpCode: hashedOtp, otpExpires: expiry }, // [M-01] เซฟแบบ Hash
    });

    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: `รหัสยืนยันใหม่สำหรับ SwiftPath - [${role}]`,
        html: buildResendOtpEmailHtml(otp),
      });
      return { message: 'ส่งรหัส OTP ใหม่ไปยังอีเมลของคุณแล้ว' };
    } catch (error) {
      throw new BadRequestException('ไม่สามารถส่งอีเมลได้ในขณะนี้');
    }
  }

  async verifyOtp(email: string, otp: string) {
    const result = await this.findUserByEmailAcrossRoles(email);
    if (!result)
      throw new BadRequestException('รหัส OTP ไม่ถูกต้อง หรือไม่พบบัญชี');

    const { user, model, role } = result;

    // [M-01] FIX: เปรียบเทียบ Hash แทนการเปรียบเทียบ Plaintext
    if (user.otpCode !== hashOtp(otp))
      throw new BadRequestException('รหัส OTP ไม่ถูกต้อง');
    if (!user.otpExpires || new Date() > user.otpExpires)
      throw new BadRequestException('รหัส OTP หมดอายุแล้ว');

    const updatedUser = await (model as any).update({
      where: { email },
      data: { isVerified: true, otpCode: null, otpExpires: null },
    });

    updatedUser.role = role;
    return {
      message: 'ยืนยันอีเมลสำเร็จแล้ว!',
      ...buildTokenResponse(this.jwtService, updatedUser),
    };
  }

  async forgotPassword(email: string) {
    const result = await this.findUserByEmailAcrossRoles(email);
    if (!result) throw new BadRequestException('ไม่พบบัญชีผู้ใช้นี้ในระบบ');

    const { user, model, role } = result;
    const { otp, hashedOtp, expiry } = generateOtpWithExpiry(15);

    await (model as any).update({
      where: { email },
      data: { otpCode: hashedOtp, otpExpires: expiry },
    });

    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: `รหัสรีเซ็ตรหัสผ่านสำหรับ SwiftPath - [${role}]`,
        html: buildResetPasswordOtpEmailHtml(otp),
      });
      return { message: 'ส่งรหัสรีเซ็ตรหัสผ่านไปยังอีเมลของคุณแล้ว' };
    } catch (error) {
      throw new BadRequestException('ไม่สามารถส่งอีเมลได้ในขณะนี้');
    }
  }

  async resetPassword(email: string, otp: string, newPassword: string) {
    const result = await this.findUserByEmailAcrossRoles(email);
    if (!result)
      throw new BadRequestException('รหัส OTP ไม่ถูกต้อง หรือไม่พบบัญชี');

    const { user, model } = result;

    if (user.otpCode !== hashOtp(otp))
      throw new BadRequestException('รหัส OTP ไม่ถูกต้อง');
    if (!user.otpExpires || new Date() > user.otpExpires)
      throw new BadRequestException('รหัส OTP หมดอายุแล้ว');

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await (model as any).update({
      where: { email },
      data: { password: hashedPassword, otpCode: null, otpExpires: null },
    });

    return {
      message:
        'รีเซ็ตรหัสผ่านสำเร็จ คุณสามารถเข้าสู่ระบบด้วยรหัสผ่านใหม่ได้ทันที',
    };
  }

  async changePassword(
    userId: number,
    roleStr: string,
    oldPassword?: string,
    newPassword?: string,
  ) {
    if (!oldPassword || !newPassword) {
      throw new BadRequestException('กรุณาระบุรหัสผ่านเดิมและรหัสผ่านใหม่');
    }

    const model = getPrismaUserModel(this.prisma, roleStr);
    const user = await (model as any).findUnique({
      where: { id: userId },
    });

    if (!user || !user.password) {
      throw new BadRequestException(
        'ไม่สามารถเปลี่ยนรหัสผ่านได้ เนื่องจากบัญชีนี้อาจสมัครผ่านช่องทางอื่น',
      );
    }

    const isPasswordValid = await bcrypt.compare(oldPassword, user.password);
    if (!isPasswordValid) {
      throw new BadRequestException('รหัสผ่านเดิมไม่ถูกต้อง');
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await (model as any).update({
      where: { id: userId },
      data: { password: hashedPassword },
    });

    return { message: 'เปลี่ยนรหัสผ่านสำเร็จ' };
  }
}
