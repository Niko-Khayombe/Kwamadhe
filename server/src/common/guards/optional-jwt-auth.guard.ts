import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * Like JwtAuthGuard but never rejects the request — if a valid token is
 * present it populates req.user, otherwise req.user stays undefined and the
 * request proceeds as a guest. Used for routes that behave differently for
 * logged-in users (e.g. the chatbot can look up "my orders") but are still
 * usable by anyone.
 */
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser = unknown>(_err: unknown, user: TUser): TUser {
    // passport-jwt passes `false` for user when auth fails — return it as-is;
    // NOT throwing here (the default behavior) is what makes this "optional".
    return user;
  }
}
