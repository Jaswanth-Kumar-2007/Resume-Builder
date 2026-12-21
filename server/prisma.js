const globalForPrisma = globalThis;
let prismaPromise;

export async function getPrisma() {
  if (globalForPrisma.prisma) return globalForPrisma.prisma;
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL must be configured.');
  if (!prismaPromise) {
    prismaPromise = (async () => {
      const [{ PrismaPg }, { PrismaClient }] = await Promise.all([
        import('@prisma/adapter-pg'),
        import('../src/generated/prisma/client.ts'),
      ]);
      const client = new PrismaClient({
        adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: 1 }),
        log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
      });
      globalForPrisma.prisma = client;
      return client;
    })();
  }
  try {
    return await prismaPromise;
  } catch (error) {
    prismaPromise = undefined;
    throw error;
  }
}
