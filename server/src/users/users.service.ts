import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { User, Prisma } from '@prisma/client';

export type SafeUser = Omit<User, 'passwordHash'>;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  private stripPassword(user: User): SafeUser {
    const { passwordHash, ...safe } = user;
    return safe;
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async findById(id: string): Promise<SafeUser> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return this.stripPassword(user);
  }

  async create(data: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    passwordHash: string;
  }): Promise<SafeUser> {
    try {
      const user = await this.prisma.user.create({ data });
      return this.stripPassword(user);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('An account with this email or phone already exists');
      }
      throw error;
    }
  }

  async updateProfile(
    id: string,
    data: Partial<Pick<User, 'firstName' | 'lastName' | 'phone' | 'avatarUrl'>>,
  ): Promise<SafeUser> {
    try {
      const user = await this.prisma.user.update({ where: { id }, data });
      return this.stripPassword(user);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('That phone number is already in use');
      }
      throw error;
    }
  }
}
