import { v4 as uuid } from 'uuid';
import { connectMongo, col, closeMongo } from '../config/db';

async function seedSystem() {
  await connectMongo();

  // Rôles système
  const roles = [
    { _id: 'role_admin', code: 'admin', label_fr: 'Administrateur', label_ar: 'مدير النظام' },
    { _id: 'role_secretary', code: 'secretary', label_fr: 'Secrétaire', label_ar: 'سكرتير' },
    { _id: 'role_nurse', code: 'nurse', label_fr: 'Infirmier', label_ar: 'ممرض' },
    { _id: 'role_doctor', code: 'doctor', label_fr: 'Médecin', label_ar: 'طبيب' },
    { _id: 'role_pharmacist', code: 'pharmacist', label_fr: 'Pharmacien', label_ar: 'صيدلي' },
    { _id: 'role_storekeeper', code: 'storekeeper', label_fr: 'Magasinier', label_ar: 'أمين المخزن' },
  ];
  for (const r of roles) {
    await col('roles').updateOne({ code: r.code }, { $setOnInsert: r }, { upsert: true });
  }

  // Permissions système
  const perms = [
    'dashboard.view', 'patients.read', 'patients.write',
    'consultations.read', 'consultations.write',
    'prescriptions.read', 'prescriptions.write',
    'pharmacy.read', 'pharmacy.in', 'pharmacy.out',
    'medications.write', 'staff.manage', 'departments.manage',
    'reports.view', 'admin.manage', 'sync.manage',
  ];
  for (const code of perms) {
    await col('permissions').updateOne(
      { code },
      { $setOnInsert: { _id: `perm_${code}`, code } },
      { upsert: true }
    );
  }

  const rolePerms: Record<string, string[]> = {
    admin: perms,
    secretary: ['dashboard.view', 'patients.read', 'patients.write', 'consultations.read', 'reports.view'],
    nurse: ['dashboard.view', 'patients.read', 'consultations.read', 'consultations.write', 'prescriptions.read'],
    doctor: ['dashboard.view', 'patients.read', 'consultations.read', 'consultations.write', 'prescriptions.read', 'prescriptions.write', 'reports.view'],
    pharmacist: ['dashboard.view', 'patients.read', 'prescriptions.read', 'pharmacy.read', 'pharmacy.out', 'reports.view'],
    storekeeper: ['dashboard.view', 'pharmacy.read', 'pharmacy.in', 'medications.write', 'reports.view'],
  };

  for (const [roleCode, codes] of Object.entries(rolePerms)) {
    for (const p of codes) {
      await col('role_permissions').updateOne(
        { role_id: `role_${roleCode}`, permission_id: `perm_${p}` },
        {
          $setOnInsert: {
            _id: `${roleCode}:${p}`,
            role_id: `role_${roleCode}`,
            permission_id: `perm_${p}`,
          },
        },
        { upsert: true }
      );
    }
  }

  console.log('System seed (roles, permissions) completed. No test users created.');
  await closeMongo();
}

seedSystem().catch((e) => {
  console.error(e);
  process.exit(1);
});