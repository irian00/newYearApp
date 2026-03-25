import { dev } from '$app/environment';
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (dev) {
	globalForPrisma.prisma = prisma;
}
