import { Router } from 'express';
import multer from 'multer';

import * as auth from '../controllers/authController';
import * as password from '../controllers/passwordController';
import * as patients from '../controllers/patientsController';
import * as consultations from '../controllers/consultationsController';
import * as prescriptions from '../controllers/prescriptionsController';
import * as pharmacy from '../controllers/pharmacyController';
import * as dashboard from '../controllers/dashboardController';
import * as sync from '../controllers/syncController';
import * as admin from '../controllers/adminController';
import * as reports from '../controllers/reportsController';
import * as messages from '../controllers/messagesController';

import { authenticate, requirePermission } from '../middleware/auth';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const r = Router();

/* ============================================================
 *  ROUTES PUBLIQUES — AVANT authenticate
 * ============================================================ */
r.post('/auth/login', auth.login);
r.post('/auth/refresh', auth.refresh);
r.post('/auth/logout', auth.logout);
r.post('/auth/forgot-password', password.forgotPassword);
r.post('/auth/reset-password', password.resetPassword);

/* ============================================================
 *  Middleware d'authentification : tout ce qui suit est protégé
 * ============================================================ */
r.use(authenticate);

r.get('/auth/me', auth.me);

/* -------------------- Dashboard -------------------- */
r.get('/dashboard/stats', requirePermission('dashboard.view'), dashboard.stats);

/* -------------------- Patients -------------------- */
r.get('/patients', requirePermission('patients.read'), patients.list);
r.get('/patients/:id', requirePermission('patients.read'), patients.get);
r.post('/patients', requirePermission('patients.write'), patients.create);
r.put('/patients/:id', requirePermission('patients.write'), patients.update);
r.delete('/patients/:id', requirePermission('patients.write'), patients.archive);

/* -------------------- Consultations -------------------- */
r.get('/consultations', requirePermission('consultations.read'), consultations.list);
r.post('/consultations', requirePermission('consultations.write'), consultations.create);
r.put('/consultations/:id', requirePermission('consultations.write'), consultations.update);

/* -------------------- Ordonnances -------------------- */
r.get('/prescriptions', requirePermission('prescriptions.read'), prescriptions.list);
r.get('/prescriptions/:id', requirePermission('prescriptions.read'), prescriptions.get);
r.post('/prescriptions', requirePermission('prescriptions.write'), prescriptions.create);
r.patch(
  '/prescriptions/:id/status',
  requirePermission('prescriptions.read'),
  prescriptions.updateStatus
);

/* -------------------- Pharmacie -------------------- */
r.get('/pharmacy/medications', requirePermission('pharmacy.read'), pharmacy.listMedications);
r.post('/pharmacy/medications', requirePermission('medications.write'), pharmacy.createMedication);
r.get('/pharmacy/levels', requirePermission('pharmacy.read'), pharmacy.levels);
r.get('/pharmacy/batches', requirePermission('pharmacy.read'), pharmacy.batches);
r.get('/pharmacy/alerts', requirePermission('pharmacy.read'), pharmacy.alerts);
r.post('/pharmacy/stock-in', requirePermission('pharmacy.in'), pharmacy.stockInHandler);
r.post('/pharmacy/stock-out', requirePermission('pharmacy.out'), pharmacy.stockOutHandler);

/* -------------------- Synchronisation -------------------- */
r.post('/sync/push', sync.push);
r.get('/sync/pull', sync.pull);

/* -------------------- Rapports -------------------- */
r.get('/reports/:type', requirePermission('reports.view'), reports.report);

/* -------------------- Administration -------------------- */
r.get('/admin/users', requirePermission('admin.manage'), admin.listUsers);
r.post('/admin/users', requirePermission('admin.manage'), admin.createUser);
r.post(
  '/admin/users/import',
  requirePermission('admin.manage'),
  upload.single('file'),
  admin.importUsers
);
r.delete('/admin/users/:id', requirePermission('admin.manage'), admin.deleteUser);
r.post('/admin/users/:id/toggle', requirePermission('admin.manage'), admin.toggleUser);
r.post(
  '/admin/users/:id/resend-activation',
  requirePermission('admin.manage'),
  admin.resendActivation
);

r.get('/admin/departments', admin.listDepartments);
r.post('/admin/departments', requirePermission('departments.manage'), admin.createDepartment);
r.get('/admin/audit', requirePermission('admin.manage'), admin.auditLogs);

r.get('/notifications', admin.notifications);

/* -------------------- Messagerie -------------------- */
r.get('/messages', messages.listMessages);
r.get('/messages/threads', messages.listThreads);
r.get('/messages/threads/:threadId', messages.getThread);
r.delete('/messages/threads/:threadId', messages.deleteThread);
r.post('/messages/send', messages.sendInternalMessage);
r.post('/messages/threads/:thread_id/reply', messages.replyMessage);
r.post('/messages/email/send', messages.sendExternalEmail);
r.post('/messages/pull-imap', messages.pullIncomingEmails);
r.get('/messages/test-smtp', messages.testSmtp);
r.patch('/messages/:id/read', messages.markRead);
r.get('/messages/users', messages.listUsersForMessaging);

r.post('/messages/threads/:threadId/read', messages.markThreadRead);

export default r;