import { describe, it, expect } from 'vitest';
import { loginSchema, registerSchema } from './authSchemas';

describe('loginSchema', () => {
  it('rejects an invalid email', () => {
    const result = loginSchema.safeParse({ email: 'not-an-email', password: 'password123' });
    expect(result.success).toBe(false);
  });

  it('rejects an empty password', () => {
    const result = loginSchema.safeParse({ email: 'user@example.com', password: '' });
    expect(result.success).toBe(false);
  });

  it('accepts valid credentials', () => {
    const result = loginSchema.safeParse({ email: 'user@example.com', password: 'password123' });
    expect(result.success).toBe(true);
  });
});

describe('registerSchema', () => {
  const validBase = {
    firstName: 'Asha',
    lastName: 'Mwangi',
    email: 'asha@example.com',
    phone: '+254712345678',
    password: 'password123',
    confirmPassword: 'password123',
  };

  it('rejects mismatched passwords', () => {
    const result = registerSchema.safeParse({ ...validBase, confirmPassword: 'different' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path.includes('confirmPassword'))).toBe(true);
    }
  });

  it('rejects a password under 8 characters', () => {
    const result = registerSchema.safeParse({ ...validBase, password: 'short', confirmPassword: 'short' });
    expect(result.success).toBe(false);
  });

  it('rejects an invalid phone number', () => {
    const result = registerSchema.safeParse({ ...validBase, phone: 'not-a-phone' });
    expect(result.success).toBe(false);
  });

  it('accepts a fully valid registration', () => {
    const result = registerSchema.safeParse(validBase);
    expect(result.success).toBe(true);
  });
});
