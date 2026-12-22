import { connectMongo, col, closeMongo } from '../config/db';

async function purge() {
  await connectMongo();

  const r1 = await col('users').deleteMany({
    email: {
      $in: [
        'admin@nabd.mr',
        'secretaire@nabd.mr',
        'infirmier@nabd.mr',
        'medecin@nabd.mr',
        'pharmacien@nabd.mr',
        'magasinier@nabd.mr',
      ],
    },
  });

  const r2 = await col('medications').deleteMany({ _id: { $regex: /^demo-med/ } as any });
  const r3 = await col('departments').deleteMany({ _id: { $regex: /^dept-/ } as any });

  console.log(`Supprimés : users=${r1.deletedCount}, meds=${r2.deletedCount}, depts=${r3.deletedCount}`);
  await closeMongo();
}

purge().catch((e) => {
  console.error(e);
  process.exit(1);
});