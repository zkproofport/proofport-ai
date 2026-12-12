import type { RedisClient } from './client.js';

export interface RateLimiterConfig {
  maxRequests: number;
  windowSeconds: number;
  keyPrefix: string;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  limit: number;
  retryAfter?: number;
}

export class RateLimiter {
  private redis: RedisClient;
  private config: RateLimiterConfig;

  constructor(redis: RedisClient, config: RateLimiterConfig) {
    this.redis = redis;
    this.config = config;
  }

  async check(identifier: string): Promise<RateLimitResult> {
    const key = `${this.config.keyPrefix}:${identifier}`;
    const count = await this.redis.incr(key);

    if (count === 1) {
      await this.redis.expire(key, this.config.windowSeconds);
    }

    if (count > this.config.maxRequests) {
      // TTL answers 0 for a window ending within the second and -2 when it
      // ended between INCR and TTL: both mean "try again now", and a
      // Retry-After of 0 or less reads as "do not retry" to a client. -1 is a
      // key whose EXPIRE never ran (a crash between the two calls): it would
      // refuse this client forever, so the window is set again here.
      let ttl = await this.redis.ttl(key);
      if (ttl === -1) {
        await this.redis.expire(key, this.config.windowSeconds);
        ttl = this.config.windowSeconds;
      }
      return {
        allowed: false,
        remaining: 0,
        limit: this.config.maxRequests,
        retryAfter: Math.max(1, ttl),
      };
    }

    return {
      allowed: true,
      remaining: this.config.maxRequests - count,
      limit: this.config.maxRequests,
    };
  }
}
