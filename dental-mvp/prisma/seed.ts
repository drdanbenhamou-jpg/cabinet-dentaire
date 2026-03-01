// prisma/seed.ts
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const email = process.env.DENTIST_EMAIL || 'dentiste@cabinet.fr';
  const password = process.env.DENTIST_PASSWORD || 'ChangeMe123!';
  const name = process.env.DENTIST_NAME || 'Dr. Martin';
  const cabinetName = process.env.CABINET_NAME || 'Cabinet Dentaire Martin';

  const existing = await prisma.dentist.findUnique({ where: { email } });
  if (existing) {
    console.log('✅ Compte dentiste déjà existant:', email);
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const dentist = await prisma.dentist.create({
    data: { email, passwordHash, name, cabinetName },
  });

  console.log('✅ Compte dentiste créé:');
  console.log('   Email:', dentist.email);
  console.log('   Mot de passe:', password);
  console.log('   ⚠️  Changez le mot de passe en production!');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
