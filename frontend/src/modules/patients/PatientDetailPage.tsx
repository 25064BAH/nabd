import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { db } from '../../db/database';
import { formatDate, computeAge } from '../../utils/format';
import type { Patient, Consultation, Prescription } from '../../types';

export function PatientDetailPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);

  useEffect(() => {
    (async () => {
      if (!id) return;
      const p = await db.patients.get(id);
      setPatient(p ?? null);
      const c = await db.consultations.where('patient_id').equals(id).toArray();
      setConsultations(c.sort((a, b) => (b.consulted_at ?? '').localeCompare(a.consulted_at ?? '')));
      const r = await db.prescriptions.where('patient_id').equals(id).toArray();
      setPrescriptions(r);
    })();
  }, [id]);

  if (!patient) return <div className="p-6 text-slate-500">{t('common.loading')}</div>;

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold">{patient.first_name} {patient.last_name}</h1>
            <div className="text-sm text-slate-500">{t('patients.code')}: {patient.code}</div>
          </div>
          <div className="text-sm text-end">
            <div>{patient.gender === 'M' ? t('patients.male') : t('patients.female')}</div>
            <div>{computeAge(patient.birth_date) ?? '—'} {t('patients.years')}</div>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 text-sm">
          <div><div className="text-slate-500">{t('patients.phone')}</div><div>{patient.phone ?? '—'}</div></div>
          <div><div className="text-slate-500">{t('patients.address')}</div><div>{patient.address ?? '—'}</div></div>
          <div><div className="text-slate-500">{t('patients.birth_date')}</div><div>{formatDate(patient.birth_date)}</div></div>
          <div><div className="text-slate-500">{t('patients.allergies')}</div><div className="text-nabd-red">{patient.allergies ?? '—'}</div></div>
        </div>
        {patient.medical_history && (
          <div className="mt-4 text-sm"><div className="text-slate-500">{t('patients.history')}</div><div>{patient.medical_history}</div></div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800">
          <h3 className="font-semibold mb-3">{t('nav.consultations')}</h3>
          {consultations.length === 0 && <div className="text-sm text-slate-500">{t('common.no_data')}</div>}
          <ul className="space-y-2">
            {consultations.map(c => (
              <li key={c.id} className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-sm">
                <div className="font-medium">{c.reason}</div>
                <div className="text-slate-500">{formatDate(c.consulted_at)}</div>
                {c.diagnosis && <div className="text-xs mt-1">Diagnostic: {c.diagnosis}</div>}
              </li>
            ))}
          </ul>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800">
          <h3 className="font-semibold mb-3">{t('nav.prescriptions')}</h3>
          {prescriptions.length === 0 && <div className="text-sm text-slate-500">{t('common.no_data')}</div>}
          <ul className="space-y-2">
            {prescriptions.map(r => (
              <li key={r.id} className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-sm">
                <div className="font-medium">{r.number}</div>
                <div className="text-slate-500">{formatDate(r.prescribed_at)}</div>
                <div className="text-xs mt-1">{t(`prescriptions.${r.status}`)}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}