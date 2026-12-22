import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const LOGO_URL = '/logo/logo.png';

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = LOGO_URL;
    await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(); });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
    canvas.getContext('2d')!.drawImage(img, 0, 0);
    return canvas.toDataURL('image/png');
  } catch { return null; }
}

export async function exportPrescriptionPdf(rx: any, items: any[], patient: any, doctorName: string) {
  const doc = new jsPDF();
  const logo = await loadLogoDataUrl();
  if (logo) doc.addImage(logo, 'PNG', 14, 10, 28, 28);
  doc.setFontSize(18); doc.setTextColor(15, 169, 104);
  doc.text('NABD نبض', 50, 20);
  doc.setFontSize(10); doc.setTextColor(15, 30, 46);
  doc.text('Healthcare & Pharmacy OS – OFFLINE-FIRST HEALTH SYSTEM', 50, 26);

  doc.setFontSize(12);
  doc.text(`Ordonnance N° ${rx.number}`, 14, 50);
  doc.setFontSize(10);
  doc.text(`Patient : ${patient?.first_name ?? ''} ${patient?.last_name ?? ''}`, 14, 58);
  doc.text(`Code patient : ${patient?.code ?? ''}`, 14, 64);
  doc.text(`Médecin : ${doctorName}`, 14, 70);
  doc.text(`Date : ${rx.prescribed_at ?? new Date().toISOString()}`, 14, 76);

  autoTable(doc, {
    startY: 84,
    head: [['Médicament', 'Dosage', 'Fréquence', 'Durée', 'Qté']],
    body: items.map(it => [it.medication_name ?? it.medication_id, it.dosage ?? '', it.frequency ?? '', it.duration ?? '', it.quantity]),
    styles: { fontSize: 9 },
    headStyles: { fillColor: [15, 169, 104] },
  });

  if (rx.notes) {
    const y = (doc as any).lastAutoTable.finalY + 8;
    doc.text('Instructions :', 14, y);
    doc.text(rx.notes, 14, y + 6, { maxWidth: 180 });
  }
  doc.setFontSize(8); doc.setTextColor(120);
  doc.text('Document généré par NABD – Les décisions thérapeutiques restent sous la responsabilité du professionnel de santé.', 14, 285, { maxWidth: 180 });

  doc.save(`ordonnance-${rx.number}.pdf`);
}

export async function exportTablePdf(title: string, columns: string[], rows: (string | number)[][]) {
  const doc = new jsPDF({ orientation: 'landscape' });
  const logo = await loadLogoDataUrl();
  if (logo) doc.addImage(logo, 'PNG', 14, 8, 22, 22);
  doc.setFontSize(16); doc.setTextColor(15, 169, 104); doc.text('NABD نبض', 42, 16);
  doc.setFontSize(10); doc.setTextColor(15, 30, 46); doc.text(title, 42, 23);
  doc.text(`Généré le ${new Date().toLocaleString('fr-FR')}`, 42, 29);
  autoTable(doc, { startY: 38, head: [columns], body: rows, styles: { fontSize: 8 }, headStyles: { fillColor: [15, 169, 104] } });
  doc.save(`${title.replace(/\s+/g, '-').toLowerCase()}.pdf`);
}