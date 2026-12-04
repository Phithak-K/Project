import {
  Injectable,
  BadRequestException,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MailerService } from '@nestjs-modules/mailer';
import { JwtService } from '@nestjs/jwt';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import * as bcrypt from 'bcrypt';
import { HttpService } from '@nestjs/axios';
import {
  buildRegisterOtpEmailHtml,
  buildTokenResponse,
  generateOtpWithExpiry,
  getPrismaUserModel,
  initializeFirebaseAdmin,
} from './auth.helpers';
import { AuthOtpService } from './auth-otp.service';
import { AuthOAuthService } from './auth-oauth.service';

@Injectable()
export class AuthService implements OnModuleInit {
  constructor(
    private prisma: PrismaService,
    private mailerService: MailerService,
    private jwtService: JwtService,
    private httpService: HttpService,
    @Optional() private authOtpService?: AuthOtpService,
    @Optional() private authOAuthService?: AuthOAuthService,
  ) {
    if (!this.authOtpService) {
      this.authOtpService = new AuthOtpService(
        this.prisma,
        this.mailerService,
        this.jwtService,
      );
    }
    if (!this.authOAuthService) {
      this.authOAuthService = new AuthOAuthService(
        this.prisma,
        this.jwtService,
        this.httpService,
      );
    }
  }

  onModuleInit() {
    initializeFirebaseAdmin();
  }

  // 1. สมัครสมาชิกแบบปกติ
  async register(dto: RegisterDto) {
    const roleStr = dto.role || 'Customer';
    if (roleStr === 'Admin')
      throw new BadRequestException(
        'ไม่สามารถสมัครบัญชีผู้ดูแลระบบได้ด้วยตนเอง',
      );

    const model = getPrismaUserModel(this.prisma, roleStr);

    const emailExists = await (model as any).findUnique({
      where: { email: dto.email },
    });
    if (emailExists) {
      if (emailExists.isVerified) {
        throw new BadRequestException(`อีเมลนี้ถูกใช้งานแล้วในระบบ ${roleStr}`);
      } else {
        await (model as any).delete({ where: { id: emailExists.id } });
      }
    }

    const phoneExists = await (model as any).findUnique({
      where: { phone: dto.phone },
    });
    if (phoneExists) {
      if (phoneExists.isVerified) {
        throw new BadRequestException(
          `เบอร์โทรศัพท์นี้ถูกใช้งานแล้วในระบบ ${roleStr}`,
        );
      } else {
        await (model as any).delete({ where: { id: phoneExists.id } });
      }
    }

    // ✅ เช็ก Username ซ้ำ
    const usernameExists = await (model as any).findUnique({
      where: { username: dto.username },
    });
    if (usernameExists) {
      if (usernameExists.isVerified) {
        throw new BadRequestException(
          `Username นี้ถูกใช้งานแล้วในระบบ ${roleStr}`,
        );
      } else {
        await (model as any).delete({ where: { id: usernameExists.id } });
      }
    }

    if (roleStr === 'Merchant' && !dto.storeName) {
      throw new BadRequestException(
        'กรุณาระบุชื่อร้านค้าสำหรับการสมัคร Merchant',
      );
    }

    const { otp, hashedOtp, expiry } = generateOtpWithExpiry(10);
    const hashedPassword = await bcrypt.hash(dto.password, 10);
    const fullName = `${dto.firstName} ${dto.lastName}`;

    let user;
    try {
      user = await (model as any).create({
        data: {
          email: dto.email,
          username: dto.username,
          password: hashedPassword,
          name: fullName,
          firstName: dto.firstName,
          lastName: dto.lastName,
          nationalId: dto.nationalId,
          phone: dto.phone,
          otpCode: hashedOtp, // [M-01] เซฟแบบ Hash
          otpExpires: expiry,
          isVerified: false,
          ...(roleStr === 'Merchant' && {
            storeName: dto.storeName,
            storeAddress: dto.storeAddress,
          }),
          ...(roleStr === 'Driver' && {
            vehiclePlate: dto.vehiclePlate,
            vehicleType: dto.vehicleType,
            driverLicense: dto.driverLicense,
          }),
        },
      });
      user.role = roleStr;
    } catch (error: any) {
      throw new BadRequestException(
        'เกิดข้อผิดพลาดในการบันทึกข้อมูล: ' + error.message,
      );
    }

    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: `รหัสยืนยันสำหรับ SwiftPath - [${roleStr}]`,
        html: buildRegisterOtpEmailHtml(roleStr, user.name, otp),
      });

      return {
        message: `สมัครสมาชิกในฐานะ ${roleStr} สำเร็จ! กรุณาตรวจสอบ OTP ในอีเมล`,
        emailSent: true,
        role: roleStr,
      };
    } catch (error: any) {
      console.error('Mail Error:', error.message);
      return {
        message: `สมัครสมาชิกสำเร็จ แต่ระบบอีเมลมึปัญหาชั่วคราว`,
        emailSent: false,
        role: roleStr,
      };
    }
  }

  async resendOtp(email: string) {
    return this.authOtpService!.resendOtp(email);
  }

  // 2. ยืนยัน OTP
  async verifyOtp(email: string, otp: string) {
    return this.authOtpService!.verifyOtp(email, otp);
  }

  // --- 🆕 ระบบ Forgot Password / Reset Password ---
  async forgotPassword(email: string) {
    return this.authOtpService!.forgotPassword(email);
  }

  async resetPassword(email: string, otp: string, newPassword: string) {
    return this.authOtpService!.resetPassword(email, otp, newPassword);
  }

  // --- 🆕 ส่วนสำหรับ Change Password เมื่อเข้าสู่ระบบแล้ว ---
  async changePassword(
    userId: number,
    roleStr: string,
    oldPassword?: string,
    newPassword?: string,
  ) {
    return this.authOtpService!.changePassword(
      userId,
      roleStr,
      oldPassword,
      newPassword,
    );
  }

  // 3. เข้าสู่ระบบแบบเฉพาะเจาะจงตาราง (Strict Isolation)
  async login(loginDto: LoginDto) {
    const roleStr = loginDto.role || 'Customer';

    // Admin Login: ค้นหาใน Customer table แต่ override JWT role เป็น 'Admin'
    if (roleStr === 'Admin') {
      if (!loginDto.email) {
        throw new BadRequestException('Admin ต้องเข้าสู่ระบบด้วยอีเมลเท่านั้น');
      }
      const adminEmails = (process.env.ADMIN_EMAILS || '')
        .split(',')
        .map((e) => e.trim());
      if (!adminEmails.includes(loginDto.email)) {
        throw new BadRequestException('ไม่พบบัญชีผู้ดูแลระบบ');
      }
      const adminUser = await this.prisma.customer.findUnique({
        where: { email: loginDto.email },
      });
      if (!adminUser || !adminUser.password)
        throw new BadRequestException('ไม่พบบัญชีผู้ดูแลระบบ');
      const valid = await bcrypt.compare(loginDto.password, adminUser.password);
      if (!valid) throw new BadRequestException('รหัสผ่านไม่ถูกต้อง');
      (adminUser as any).role = 'Admin';
      return buildTokenResponse(this.jwtService, adminUser);
    }

    const model = getPrismaUserModel(this.prisma, roleStr);
    // รองรับ Login ทั้ง email และ username
    const identifier = loginDto.email || loginDto.username;

    if (!identifier) {
      throw new BadRequestException('กรุณาระบุอีเมล หรือ Username');
    }

    const user = await (model as any).findFirst({
      where: {
        OR: [{ email: identifier }, { username: identifier }],
      },
    });

    if (!user)
      throw new BadRequestException(
        `ไม่พบบัญชีนี้ในระบบ ${roleStr} (คุณอาจสมัครไว้ในระบบอื่น)`,
      );
    if (!user.password)
      throw new BadRequestException(
        'บัญชีนี้สมัครใช้งานผ่านช่องทางอื่น โปรดเข้าสู่ระบบด้วย Google หรือ Phone',
      );
    if (!user.isVerified)
      throw new BadRequestException('บัญชีนี้ยังไม่ได้ยืนยันตัวตน');

    const isPasswordValid = await bcrypt.compare(
      loginDto.password,
      user.password,
    );
    if (!isPasswordValid)
      throw new BadRequestException('อีเมล/Username หรือรหัสผ่านไม่ถูกต้อง');

    user.role = roleStr;
    return buildTokenResponse(this.jwtService, user);
  }

  // 4. เข้าสู่ระบบด้วย Google -> บังคับลง Customer โดย Default
  async googleLogin(token: string) {
    return this.authOAuthService!.googleLogin(token);
  }

  // 5. เข้าสู่ระบบด้วย Facebook -> บังคับลง Customer โดย Default
  async facebookLogin(token: string) {
    return this.authOAuthService!.facebookLogin(token);
  }

  // 6. เข้าสู่ระบบด้วย LINE -> บังคับลง Customer โดย Default
  async lineLogin(token: string) {
    return this.authOAuthService!.lineLogin(token);
  }

  // 5. Firebase Phone -> บังคับลง Customer โดย Default
  async verifyFirebasePhone(idToken: string) {
    return this.authOAuthService!.verifyFirebasePhone(idToken);
  }

  // 7. เซฟ FCM Token
  async updateFcmToken(userId: number, role: string, fcmToken: string) {
    if (!fcmToken) return { success: false };
    const model = getPrismaUserModel(this.prisma, role);
    try {
      await (model as any).update({
        where: { id: userId },
        data: { fcmToken },
      });
      return { success: true };
    } catch (error) {
      console.error(`Failed to update FCM token for ${role} ${userId}`, error);
      return { success: false };
    }
  }
}
