import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OrderStatus, Prisma } from '@prisma/client';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboardStats() {
    const [
      totalUsers,
      totalRestaurants,
      totalFoods,
      totalOrders,
      pendingOrders,
      completedOrders,
      cancelledOrders,
      revenueAggregate,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.restaurant.count(),
      this.prisma.food.count(),
      this.prisma.order.count(),
      this.prisma.order.count({ where: { status: 'PENDING' } }),
      this.prisma.order.count({ where: { status: 'DELIVERED' } }),
      this.prisma.order.count({ where: { status: 'CANCELLED' } }),
      this.prisma.payment.aggregate({ where: { status: 'PAID' }, _sum: { amount: true } }),
    ]);

    return {
      totalUsers,
      totalRestaurants,
      totalFoods,
      totalOrders,
      pendingOrders,
      completedOrders,
      cancelledOrders,
      revenue: Number(revenueAggregate._sum.amount ?? 0),
    };
  }

  async getOrdersByStatus() {
    const statuses: OrderStatus[] = [
      'PENDING',
      'CONFIRMED',
      'PREPARING',
      'READY',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
      'CANCELLED',
    ];
    const counts = await Promise.all(
      statuses.map((status) => this.prisma.order.count({ where: { status } })),
    );
    return statuses.map((status, i) => ({ status, count: counts[i] }));
  }

  async getPopularFoods(limit = 5) {
    const grouped = await this.prisma.orderItem.groupBy({
      by: ['foodId'],
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: 'desc' } },
      take: limit,
    });
    const foods = await this.prisma.food.findMany({ where: { id: { in: grouped.map((g) => g.foodId) } } });
    return grouped.map((g) => ({
      food: foods.find((f) => f.id === g.foodId),
      totalOrdered: g._sum.quantity ?? 0,
    }));
  }

  async getDailySales(days = 7) {
    // Prisma has no date-trunc grouping helper, so this uses a raw query —
    // the only raw SQL in the app, scoped to a read-only reporting aggregate.
    return this.prisma.$queryRaw<{ day: Date; total: Prisma.Decimal }[]>`
      SELECT date_trunc('day', "createdAt") as day, SUM(total) as total
      FROM "Order"
      WHERE "createdAt" >= now() - (${days}::text || ' days')::interval
        AND status != 'CANCELLED'
      GROUP BY day
      ORDER BY day ASC
    `.then((rows) => rows.map((r) => ({ day: r.day, total: Number(r.total) })));
  }

  async getMonthlySales(months = 6) {
    return this.prisma.$queryRaw<{ month: Date; total: Prisma.Decimal }[]>`
      SELECT date_trunc('month', "createdAt") as month, SUM(total) as total
      FROM "Order"
      WHERE "createdAt" >= now() - (${months}::text || ' months')::interval
        AND status != 'CANCELLED'
      GROUP BY month
      ORDER BY month ASC
    `.then((rows) => rows.map((r) => ({ month: r.month, total: Number(r.total) })));
  }

  listUsers() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        role: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  listOrders(status?: OrderStatus) {
    return this.prisma.order.findMany({
      where: status ? { status } : undefined,
      include: {
        user: { select: { firstName: true, lastName: true, email: true } },
        restaurant: { select: { name: true } },
        payment: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  listReviews() {
    return this.prisma.review.findMany({
      include: {
        user: { select: { firstName: true, lastName: true } },
        food: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
