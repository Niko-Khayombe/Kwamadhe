import { AuthController } from './auth.controller';
import { IS_PUBLIC_KEY } from '../common/decorators/public.decorator';
import { PATH_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';

describe('AuthController route security', () => {
  const prototype = AuthController.prototype;

  it.each(['register', 'login'])('marks %s as public', (method) => {
    const handler = prototype[method];

    expect(Reflect.getMetadata(IS_PUBLIC_KEY, handler)).toBe(true);
  });

  it.each(['logout', 'me'])(
    'keeps %s protected by the global JWT guard',
    (method) => {
      const handler = prototype[method];

      expect(Reflect.getMetadata(IS_PUBLIC_KEY, handler)).not.toBe(true);
    },
  );

  it('exposes registration and login only through their intended POST routes', () => {
    expect(Reflect.getMetadata(PATH_METADATA, prototype.register)).toBe(
      'register',
    );
    expect(Reflect.getMetadata(METHOD_METADATA, prototype.register)).toBe(
      RequestMethod.POST,
    );

    expect(Reflect.getMetadata(PATH_METADATA, prototype.login)).toBe('login');
    expect(Reflect.getMetadata(METHOD_METADATA, prototype.login)).toBe(
      RequestMethod.POST,
    );
  });

  it('exposes logout as POST and current-user lookup as GET', () => {
    expect(Reflect.getMetadata(PATH_METADATA, prototype.logout)).toBe('logout');
    expect(Reflect.getMetadata(METHOD_METADATA, prototype.logout)).toBe(
      RequestMethod.POST,
    );

    expect(Reflect.getMetadata(PATH_METADATA, prototype.me)).toBe('me');
    expect(Reflect.getMetadata(METHOD_METADATA, prototype.me)).toBe(
      RequestMethod.GET,
    );
  });
});
