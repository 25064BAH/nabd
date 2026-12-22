SET NAMES utf8mb4;

-- Rôles
INSERT INTO roles (code, label_fr, label_ar) VALUES
('admin','Administrateur','مدير النظام'),
('secretary','Secrétaire','سكرتير'),
('nurse','Infirmier','ممرض'),
('doctor','Médecin','طبيب'),
('pharmacist','Pharmacien','صيدلي'),
('storekeeper','Magasinier','أمين المخزن')
ON DUPLICATE KEY UPDATE label_fr=VALUES(label_fr);

-- Permissions
INSERT IGNORE INTO permissions (code) VALUES
('dashboard.view'),('patients.read'),('patients.write'),
('consultations.read'),('consultations.write'),
('prescriptions.read'),('prescriptions.write'),
('pharmacy.read'),('pharmacy.in'),('pharmacy.out'),
('medications.write'),('staff.manage'),('departments.manage'),
('reports.view'),('admin.manage'),('sync.manage');

-- Attributions (admin = tout)
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p WHERE r.code='admin';

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN
('dashboard.view','patients.read','patients.write','consultations.read','reports.view')
WHERE r.code='secretary';

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN
('dashboard.view','patients.read','consultations.read','consultations.write','prescriptions.read')
WHERE r.code='nurse';

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN
('dashboard.view','patients.read','consultations.read','consultations.write',
 'prescriptions.read','prescriptions.write','reports.view')
WHERE r.code='doctor';

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN
('dashboard.view','patients.read','prescriptions.read','pharmacy.read','pharmacy.out','reports.view')
WHERE r.code='pharmacist';

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN
('dashboard.view','pharmacy.read','pharmacy.in','medications.write','reports.view')
WHERE r.code='storekeeper';

-- Services
INSERT IGNORE INTO departments (id, name, name_ar) VALUES
(UUID(),'Urgences','الطوارئ'),
(UUID(),'Médecine générale','الطب العام'),
(UUID(),'Pédiatrie','طب الأطفال'),
(UUID(),'Maternité','الولادة'),
(UUID(),'Chirurgie','الجراحة'),
(UUID(),'Laboratoire','المختبر'),
(UUID(),'Pharmacie','الصيدلية'),
(UUID(),'Radiologie','الأشعة');

-- Catégories médicaments
INSERT IGNORE INTO medication_categories (id, name, name_ar) VALUES
(UUID(),'Antibiotiques','مضادات حيوية'),
(UUID(),'Antalgiques','مسكنات'),
(UUID(),'Antipaludiques','مضادات الملاريا'),
(UUID(),'Vitamines','فيتامينات');

-- Fournisseurs
INSERT IGNORE INTO suppliers (id, name, phone, address) VALUES
(UUID(),'Pharma Mauritanie','+222 45 00 00 00','Nouakchott'),
(UUID(),'SM Pharma','+222 45 11 11 11','Nouakchott');

-- Les comptes utilisateurs (hash bcrypt) sont créés par le script `npm run seed:users`
-- Voir src/scripts/seedUsers.ts (mots de passe : Admin@123, Secret@123, Infirm@123, Medecin@123, Pharma@123, Magasin@123)