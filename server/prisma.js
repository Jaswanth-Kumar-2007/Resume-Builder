import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.ts';

const globalForPrisma = globalThis;
const connectionString = process.env.DATABASE_URL;

if (!connectionString) throw new Error('DATABASE_URL must be configured.');

export const prisma = globalForPrisma.prisma || new PrismaClient({
  adapter: new PrismaPg({ connectionString, max: 1 }),
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

globalForPrisma.prisma = prisma;
