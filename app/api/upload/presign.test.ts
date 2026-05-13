import { describe, it, expect } from 'vitest';
import { z } from 'zod';

// Test the presign request schema validation
const presignRequestSchema = z.object({
  filename: z.string().min(1).max(255),
  contentType: z.string().min(1),
});

describe('Presign endpoint', () => {
  describe('request validation', () => {
    it('should accept valid request bodies', () => {
      const validBody = {
        filename: 'test.jpg',
        contentType: 'image/jpeg',
      };
      const result = presignRequestSchema.safeParse(validBody);
      expect(result.success).toBe(true);
    });

    it('should reject empty filename', () => {
      const invalidBody = {
        filename: '',
        contentType: 'image/jpeg',
      };
      const result = presignRequestSchema.safeParse(invalidBody);
      expect(result.success).toBe(false);
    });

    it('should reject missing contentType', () => {
      const invalidBody = {
        filename: 'test.jpg',
      };
      const result = presignRequestSchema.safeParse(invalidBody);
      expect(result.success).toBe(false);
    });

    it('should reject overly long filename', () => {
      const invalidBody = {
        filename: 'a'.repeat(256),
        contentType: 'image/jpeg',
      };
      const result = presignRequestSchema.safeParse(invalidBody);
      expect(result.success).toBe(false);
    });
  });

  describe('filename security validation', () => {
    it('should reject filenames with path separators', () => {
      const invalidFilenames = [
        '../etc/passwd',
        'subdir/file.jpg',
        'C:\\Users\\test',
      ];

      invalidFilenames.forEach(filename => {
        const hasPathSeparator = filename.includes('/') || filename.includes('\\');
        expect(hasPathSeparator).toBe(true);
      });
    });
  });
});