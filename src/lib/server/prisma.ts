import type { PrismaClient as PrismaClientType } from '@prisma/client';
import * as prismaPkg from '@prisma/client';

const PrismaClient =
	prismaPkg.PrismaClient ?? (prismaPkg.default as { PrismaClient?: typeof prismaPkg.PrismaClient })?.PrismaClient;

if (!PrismaClient) {
	throw new Error('PrismaClient export not found in @prisma/client.');
}

const globalForPrisma = globalThis as { prisma?: PrismaClientType };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
	globalForPrisma.prisma = prisma;
}
