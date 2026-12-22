import bcrypt from 'bcryptjs';
import { v4 as uuid } from 'uuid';
import { connectMongo, col, closeMongo } from '../config/db';
import { validateRealEmail } from '../utils/emailValidator';

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  const password = process.argv[3];
  const fullName = process.argv[4] ?? 'Administrateur';

  if (!email || !password) {
    console.error('Usage: tsx src/scripts/createAdmin.ts <email> <password> [fullName]');
    process.exit(1);
  }

  const check = await validateRealEmail(email);
  if (!check.valid) {
    console.error(`Email refusé : ${check.reason}`);
    process.exit(1);
  }

  await connectMongo();

  const existing = await col('users').findOne({ email });
  if (existing) {
    console.error('Cet email existe déjà.');
    await closeMongo();
    process.exit(1);
  }

  const role = await col('roles').findOne({ code: 'admin' });
  if (!role) {
    console.error('Rôle admin absent. Lancez npm run seed d’abord.');
    await closeMongo();
    process.exit(1);
  }

  const hash = await bcrypt.hash(password, 10);
  const id = uuid();
  await col('users').insertOne({
    _id: id,
    email,
    full_name: fullName,
    password_hash: hash,
    role_id: role._id,
    department_id: null,
    phone: null,
    is_active: true,
    created_at: new Date(),
    updated_at: new Date(),
  });

  console.log(`Admin créé : ${email} (id=${id})`);
  await closeMongo();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});