import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { UploadService } from './upload.service';
import { uploadBase64ToStorage } from '../utils/firebase-storage';
import * as admin from 'firebase-admin';

const mockSave = jest.fn();
const mockFile = jest.fn(() => ({ save: mockSave }));
const mockBucket = jest.fn(() => ({
  name: 'swiftpath-test-bucket',
  file: mockFile,
}));

jest.mock('firebase-admin', () => ({
  apps: [{ name: '[DEFAULT]' }],
  storage: jest.fn(() => ({
    bucket: mockBucket,
  })),
}));

describe('UploadService & Firebase Storage Utility', () => {
  let service: UploadService;
  const originalBucketEnv = process.env.FIREBASE_STORAGE_BUCKET;
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [UploadService],
    }).compile();

    service = module.get<UploadService>(UploadService);
    jest.clearAllMocks();
    (admin.apps as any).length = 0;
    (admin.apps as any).push({ name: '[DEFAULT]' });
    process.env.FIREBASE_STORAGE_BUCKET = 'swiftpath-test-bucket';
    consoleErrorSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  afterAll(() => {
    if (originalBucketEnv === undefined) {
      delete process.env.FIREBASE_STORAGE_BUCKET;
    } else {
      process.env.FIREBASE_STORAGE_BUCKET = originalBucketEnv;
    }
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('UploadService.uploadFileBase64()', () => {
    const validPngBase64 =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    it('[TC-UP01] ควรอัปโหลดไฟล์ Base64 สำเร็จและคืนค่า Firebase Storage Public URL ที่ถูกต้อง', async () => {
      mockSave.mockResolvedValue(undefined);

      const url = await service.uploadFileBase64(validPngBase64, 'proofs');

      expect(mockBucket).toHaveBeenCalledTimes(1);
      expect(mockFile).toHaveBeenCalledWith(
        expect.stringMatching(/^proofs\/[0-9a-f-]+\.png$/),
      );
      expect(mockSave).toHaveBeenCalledWith(
        expect.any(Buffer),
        expect.objectContaining({
          metadata: { contentType: 'image/png' },
          public: true,
        }),
      );
      expect(url).toMatch(
        /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/swiftpath-test-bucket\/o\/proofs%2F[0-9a-f-]+\.png\?alt=media$/,
      );
    });

    it('[TC-UP02] ควรใช้ pathPrefix เริ่มต้นเป็น "uploads" และรองรับ MIME type อื่น เช่น image/jpeg', async () => {
      mockSave.mockResolvedValue(undefined);
      const jpegBase64 = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';

      const url = await service.uploadFileBase64(jpegBase64);

      expect(mockFile).toHaveBeenCalledWith(
        expect.stringMatching(/^uploads\/[0-9a-f-]+\.jpeg$/),
      );
      expect(mockSave).toHaveBeenCalledWith(
        expect.any(Buffer),
        expect.objectContaining({
          metadata: { contentType: 'image/jpeg' },
        }),
      );
      expect(url).toContain('uploads%2F');
    });

    it('[TC-UP03] ควร throw BadRequestException เมื่อรูปแบบไฟล์ Base64 ไม่ถูกต้อง', async () => {
      await expect(
        service.uploadFileBase64('not-a-valid-base64-image'),
      ).rejects.toThrow(BadRequestException);

      expect(mockSave).not.toHaveBeenCalled();
    });

    it('[TC-UP04] ควร throw BadRequestException เมื่อ Firebase Storage อัปโหลดล้มเหลว', async () => {
      mockSave.mockRejectedValue(new Error('Bucket permission denied'));

      await expect(
        service.uploadFileBase64(validPngBase64, 'proofs'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('uploadBase64ToStorage() (utils/firebase-storage.ts)', () => {
    const validPngBase64 = 'data:image/png;base64,aGVsbG8=';

    it('[TC-UP05] ควรคืนค่า URL เดิมทันทีโดยไม่เรียก Firebase Storage หากส่ง URL (http/https) มาอยู่แล้ว', async () => {
      const existingUrl = 'https://cdn.example.com/proof.png';

      const result = await uploadBase64ToStorage(existingUrl, 'proofs');

      expect(result).toBe(existingUrl);
      expect(mockBucket).not.toHaveBeenCalled();
      expect(mockSave).not.toHaveBeenCalled();
    });

    it('[TC-UP06] ควรคืนค่า Base64 เดิมในโหมด Local/Demo เมื่อไม่ได้ตั้งค่า Firebase App หรือ Bucket', async () => {
      (admin.apps as any).length = 0;

      const resultNoApp = await uploadBase64ToStorage(validPngBase64, 'proofs');
      expect(resultNoApp).toBe(validPngBase64);
      expect(mockSave).not.toHaveBeenCalled();

      (admin.apps as any).push({ name: '[DEFAULT]' });
      delete process.env.FIREBASE_STORAGE_BUCKET;

      const resultNoBucket = await uploadBase64ToStorage(
        validPngBase64,
        'proofs',
      );
      expect(resultNoBucket).toBe(validPngBase64);
      expect(mockSave).not.toHaveBeenCalled();
    });

    it('[TC-UP07] ควรอัปโหลด Base64 ขึ้น Firebase Storage สำเร็จและคืน URL เมื่อกำหนดค่าครบถ้วน', async () => {
      mockSave.mockResolvedValue(undefined);

      const url = await uploadBase64ToStorage(validPngBase64, 'deliveries');

      expect(mockBucket).toHaveBeenCalledWith('swiftpath-test-bucket');
      expect(mockFile).toHaveBeenCalledWith(
        expect.stringMatching(/^deliveries\/[0-9a-f-]+\.png$/),
      );
      expect(mockSave).toHaveBeenCalledWith(
        expect.any(Buffer),
        expect.objectContaining({
          metadata: { contentType: 'image/png' },
          public: true,
        }),
      );
      expect(url).toMatch(
        /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/swiftpath-test-bucket\/o\/deliveries%2F[0-9a-f-]+\.png\?alt=media$/,
      );
    });

    it('[TC-UP08] ควร throw Error เมื่อรูปแบบ Base64 ไม่ถูกต้อง หรือการบันทึกขึ้น Firebase ล้มเหลว', async () => {
      await expect(
        uploadBase64ToStorage('invalid-data-string', 'deliveries'),
      ).rejects.toThrow('ไม่สามารถบันทึกรูปหลักฐานได้ กรุณาลองใหม่อีกครั้ง');

      mockSave.mockRejectedValue(new Error('Network timeout'));
      await expect(
        uploadBase64ToStorage(validPngBase64, 'deliveries'),
      ).rejects.toThrow('ไม่สามารถบันทึกรูปหลักฐานได้ กรุณาลองใหม่อีกครั้ง');
    });
  });
});
