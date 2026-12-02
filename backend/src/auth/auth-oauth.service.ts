import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { HttpService } from '@nestjs/axios';
import { OAuth2Client } from 'google-auth-library';
import * as admin from 'firebase-admin';
import * as crypto from 'crypto';
import { firstValueFrom } from 'rxjs';
import { buildTokenResponse } from './auth.helpers';

// สร้าง Google Client
const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

@Injectable()
export class AuthOAuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private httpService: HttpService,
  ) {}

  // เข้าสู่ระบบด้วย Google -> บังคับลง Customer โดย Default
  async googleLogin(token: string) {
    try {
      const ticket = await client.verifyIdToken({
        idToken: token,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
      const payload = ticket.getPayload();
      if (!payload) throw new BadRequestException('Google Token ไม่ถูกต้อง');

      const { email, name, sub: googleId } = payload;

      let user = await this.prisma.customer.findFirst({
        where: { googleId },
      });

      if (!user) {
        // Check if email already exists but NOT linked to googleId
        const existingEmailUser = await this.prisma.customer.findUnique({
          where: { email: email! },
        });
        if (existingEmailUser) {
          throw new BadRequestException(
            'อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบด้วยรหัสผ่าน',
          );
        }

        user = await this.prisma.customer.create({
          data: {
            email: email!,
            name: name!,
            googleId,
            isVerified: true,
          },
        });
      }

      (user as any).role = 'Customer';
      return buildTokenResponse(this.jwtService, user);
    } catch (error) {
      throw new BadRequestException('การยืนยันตัวตนกับ Google ล้มเหลว');
    }
  }

  // เข้าสู่ระบบด้วย Facebook -> บังคับลง Customer โดย Default
  async facebookLogin(token: string) {
    try {
      // ดึงข้อมูลโปรไฟล์จาก Facebook Graph API ด้วย Access Token
      const fbUrl = `https://graph.facebook.com/me?fields=id,name,email&access_token=${token}`;
      const response = await firstValueFrom(this.httpService.get(fbUrl));
      const { id: facebookId, name, email } = response.data;

      if (!facebookId)
        throw new BadRequestException('Facebook Token ไม่ถูกต้อง');

      // [H-05] FIX: ใช้ UUID ที่คาดเดาไม่ได้ แทนการใช้ facebookId ที่ทุกคนรู้
      const userEmail =
        email || `fb-${crypto.randomUUID()}@social.swiftpath.internal`;

      let user = await this.prisma.customer.findFirst({
        where: { facebookId },
      });

      if (!user) {
        // Check email hijacking
        const existingEmailUser = await this.prisma.customer.findUnique({
          where: { email: userEmail },
        });
        if (existingEmailUser) {
          throw new BadRequestException(
            'อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบด้วยรหัสผ่าน',
          );
        }

        user = await this.prisma.customer.create({
          data: {
            email: userEmail,
            name: name || 'Facebook User',
            facebookId,
            isVerified: true,
          },
        });
      }

      (user as any).role = 'Customer';
      return buildTokenResponse(this.jwtService, user);
    } catch (error) {
      throw new BadRequestException('การยืนยันตัวตนกับ Facebook ล้มเหลว');
    }
  }

  // เข้าสู่ระบบด้วย LINE -> บังคับลง Customer โดย Default
  async lineLogin(token: string) {
    try {
      // ดึงข้อมูลโปรไฟล์จาก LINE API ด้วย Access Token
      const lineUrl = `https://api.line.me/v2/profile`;
      const response = await firstValueFrom(
        this.httpService.get(lineUrl, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      );
      const { userId: lineId, displayName } = response.data;

      if (!lineId) throw new BadRequestException('LINE Token ไม่ถูกต้อง');

      // [H-05] FIX: ใช้ UUID ที่คาดเดาไม่ได้ แทนการใช้ lineId ที่อาจรั่วไหล
      const userEmail = `line-${crypto.randomUUID()}@social.swiftpath.internal`;

      let user = await this.prisma.customer.findFirst({
        where: { lineId },
      });

      if (!user) {
        const existingEmailUser = await this.prisma.customer.findUnique({
          where: { email: userEmail },
        });
        if (existingEmailUser) {
          throw new BadRequestException(
            'อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบด้วยรหัสผ่าน',
          );
        }

        user = await this.prisma.customer.create({
          data: {
            email: userEmail,
            name: displayName || 'LINE User',
            lineId,
            isVerified: true,
          },
        });
      }

      (user as any).role = 'Customer';
      return buildTokenResponse(this.jwtService, user);
    } catch (error) {
      throw new BadRequestException('การยืนยันตัวตนกับ LINE ล้มเหลว');
    }
  }

  // Firebase Phone -> บังคับลง Customer โดย Default
  async verifyFirebasePhone(idToken: string) {
    try {
      const decodedToken = await admin.auth().verifyIdToken(idToken);
      const phoneNumber = decodedToken.phone_number;
      if (!phoneNumber)
        throw new BadRequestException('ไม่พบเบอร์โทรศัพท์ใน Token');

      let user = await this.prisma.customer.findUnique({
        where: { phone: phoneNumber },
      });

      if (!user) {
        user = await this.prisma.customer.create({
          data: {
            email: `${phoneNumber}@swiftpath.tmp`,
            phone: phoneNumber,
            name: `User ${phoneNumber.slice(-4)}`,
            isVerified: true,
          },
        });
      }

      (user as any).role = 'Customer';
      return buildTokenResponse(this.jwtService, user);
    } catch (error) {
      throw new BadRequestException('การยืนยัน OTP โทรศัพท์ล้มเหลว');
    }
  }
}
