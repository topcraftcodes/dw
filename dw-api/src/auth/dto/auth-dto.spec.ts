/**
 * DTO validation tests for RegisterDto and LoginDto.
 *
 * Uses class-validator's validate() + class-transformer's plainToInstance()
 * to exercise the exact same validation pipeline that NestJS's ValidationPipe
 * uses at runtime. No HTTP stack required — pure unit tests.
 */

import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { RegisterDto } from './register.dto.js';
import { LoginDto } from './login.dto.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function errorsFor(Dto: new () => object, plain: Record<string, unknown>) {
  const instance = plainToInstance(Dto as new (...args: unknown[]) => object, plain);
  return validate(instance as object);
}

function propertyNames(errors: Awaited<ReturnType<typeof validate>>) {
  return errors.map((e) => e.property);
}

// ---------------------------------------------------------------------------
// RegisterDto
// ---------------------------------------------------------------------------

describe('RegisterDto', () => {
  it('accepts valid email + password (>= 6 chars) → 0 errors', async () => {
    const errors = await errorsFor(RegisterDto, {
      email: 'user@example.com',
      password: 'secret123',
    });
    expect(errors).toHaveLength(0);
  });

  it('rejects invalid email format → error on email', async () => {
    const errors = await errorsFor(RegisterDto, {
      email: 'not-an-email',
      password: 'secret123',
    });
    expect(propertyNames(errors)).toContain('email');
  });

  it('rejects empty string email → error on email', async () => {
    const errors = await errorsFor(RegisterDto, {
      email: '',
      password: 'secret123',
    });
    expect(propertyNames(errors)).toContain('email');
  });

  it('rejects missing email key → error on email', async () => {
    const errors = await errorsFor(RegisterDto, { password: 'secret123' });
    expect(propertyNames(errors)).toContain('email');
  });

  it('rejects password shorter than 6 chars → error on password', async () => {
    const errors = await errorsFor(RegisterDto, {
      email: 'user@example.com',
      password: 'abc',
    });
    expect(propertyNames(errors)).toContain('password');
  });

  it('rejects empty string password → error on password', async () => {
    const errors = await errorsFor(RegisterDto, {
      email: 'user@example.com',
      password: '',
    });
    expect(propertyNames(errors)).toContain('password');
  });

  it('rejects missing password key → error on password', async () => {
    const errors = await errorsFor(RegisterDto, { email: 'user@example.com' });
    expect(propertyNames(errors)).toContain('password');
  });

  it('rejects password of exactly 5 chars → error on password', async () => {
    const errors = await errorsFor(RegisterDto, {
      email: 'user@example.com',
      password: '12345',
    });
    expect(propertyNames(errors)).toContain('password');
  });

  it('accepts password of exactly 6 chars → 0 errors', async () => {
    const errors = await errorsFor(RegisterDto, {
      email: 'user@example.com',
      password: '123456',
    });
    expect(errors).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// LoginDto
// ---------------------------------------------------------------------------

describe('LoginDto', () => {
  it('accepts valid email + password (>= 6 chars) → 0 errors', async () => {
    const errors = await errorsFor(LoginDto, {
      email: 'admin@dw.local',
      password: 'Admin#2025',
    });
    expect(errors).toHaveLength(0);
  });

  it('rejects invalid email format → error on email', async () => {
    const errors = await errorsFor(LoginDto, {
      email: 'plainaddress',
      password: 'secret123',
    });
    expect(propertyNames(errors)).toContain('email');
  });

  it('rejects empty string email → error on email', async () => {
    const errors = await errorsFor(LoginDto, {
      email: '',
      password: 'secret123',
    });
    expect(propertyNames(errors)).toContain('email');
  });

  it('rejects missing email key → error on email', async () => {
    const errors = await errorsFor(LoginDto, { password: 'secret123' });
    expect(propertyNames(errors)).toContain('email');
  });

  it('rejects password shorter than 6 chars → error on password', async () => {
    const errors = await errorsFor(LoginDto, {
      email: 'user@example.com',
      password: 'hi',
    });
    expect(propertyNames(errors)).toContain('password');
  });

  it('rejects empty string password → error on password', async () => {
    const errors = await errorsFor(LoginDto, {
      email: 'user@example.com',
      password: '',
    });
    expect(propertyNames(errors)).toContain('password');
  });

  it('rejects missing password key → error on password', async () => {
    const errors = await errorsFor(LoginDto, { email: 'user@example.com' });
    expect(propertyNames(errors)).toContain('password');
  });

  it('accepts password of exactly 6 chars → 0 errors', async () => {
    const errors = await errorsFor(LoginDto, {
      email: 'user@example.com',
      password: 'abcdef',
    });
    expect(errors).toHaveLength(0);
  });
});
