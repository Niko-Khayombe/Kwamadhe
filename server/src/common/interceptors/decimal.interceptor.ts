import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Prisma } from '@prisma/client';

/**
 * Prisma's Decimal fields (price, rating, deliveryFee, totals, etc.) serialize
 * to strings by default when JSON.stringify'd — this converts them to plain
 * numbers everywhere in every response, so the frontend never has to guess.
 */
function transform(value: unknown): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  if (value instanceof Prisma.Decimal) {
    return value.toNumber();
  }
  if (value instanceof Date) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(transform);
  }
  if (typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>)) {
      result[key] = transform((value as Record<string, unknown>)[key]);
    }
    return result;
  }
  return value;
}

// Exported so services can normalize Decimal → number BEFORE caching a result
// in Redis — otherwise a cache hit (already-stringified) and a cache miss
// (still-live Decimal instances) would serialize differently.
export const transformDecimals = transform;

@Injectable()
export class DecimalInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(map((data) => transform(data)));
  }
}
