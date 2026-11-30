import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ExamSession, Question, SchoolProfile, Student, Subject } from '../types/cbt';
import { getThemePalette } from './themePalettes';
import { getSessionEssayStatus } from './scoring';

export function downloadStudentTemplateExcel(): void {
  const rows = [
    {
      'Nomor Peserta': 'CBT26007',
      'Nama Lengkap': 'Citra Dewi Anggraini',
      Kelas: 'XII IPA 1',
    },
    {
      'Nomor Peserta': 'CBT26008',
      'Nama Lengkap': 'Dimas Arya Pratama',
      Kelas: 'XII IPS 2',
    },
  ];
  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [{ wch: 18 }, { wch: 32 }, { wch: 16 }];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Template Peserta');
  XLSX.writeFile(workbook, 'Template_Import_Peserta_CBT.xlsx');
}

export async function parseStudentsFromExcel(file: File): Promise<{
  students: Omit<Student, 'id' | 'createdAt'>[];
  skipped: number;
}> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('File Excel tidak memiliki sheet yang terbaca.');
  }
  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const students: Omit<Student, 'id' | 'createdAt'>[] = [];
  let skipped = 0;

  for (const row of rawRows) {
    const normalized: Record<string, string> = {};
    for (const [k, v] of Object.entries(row)) {
      normalized[k.trim().toLowerCase()] = String(v ?? '').trim();
    }

    const participantNumber = (
      normalized['nomor peserta'] ||
      normalized['no peserta'] ||
      normalized['participant_number'] ||
      normalized['nomor_peserta'] ||
      normalized['no_ujian'] ||
      ''
    ).toUpperCase();

    const fullName =
      normalized['nama lengkap'] ||
      normalized['nama'] ||
      normalized['full_name'] ||
      normalized['nama_siswa'] ||
      '';

    const className =
      normalized['kelas'] ||
      normalized['class'] ||
      normalized['class_name'] ||
      'Umum';

    if (!participantNumber || !fullName) {
      skipped += 1;
      continue;
    }

    students.push({ participantNumber, fullName, className });
  }

  return { students, skipped };
}

export function exportExamRecapExcel(
  sessions: ExamSession[],
  profile: SchoolProfile,
  subjectLabel: string,
  questions: Question[] = []
): void {
  const rows = sessions.map((s, idx) => {
    const subjectQuestions = questions.filter((q) => q.subjectId === s.subjectId);
    const essayStatus = getSessionEssayStatus(s, subjectQuestions);
    const pendingEssay = s.status !== 'in_progress' && essayStatus.needsManualGrading;

    return {
      No: idx + 1,
      'Nomor Peserta': s.participantNumber,
      'Nama Lengkap': s.studentName,
      Kelas: s.className,
      'Mata Pelajaran': s.subjectName,
      'Skor PG':
        essayStatus.pgMaxScore > 0
          ? `${essayStatus.pgScore}/${essayStatus.pgMaxScore}`
          : '-',
      'Skor Essay': essayStatus.hasEssay
        ? essayStatus.needsManualGrading
          ? `Menunggu (${essayStatus.gradedEssay}/${essayStatus.totalEssay})`
          : `${essayStatus.essayScore}/${essayStatus.essayMaxScore}`
        : '-',
      'Skor Perolehan': essayStatus.score,
      'Skor Maksimal': essayStatus.maxScore,
      'Nilai Akhir (0-100)':
        s.status === 'in_progress'
          ? '-'
          : pendingEssay
            ? 'Menunggu Koreksi'
            : Number(essayStatus.percentage.toFixed(1)),
      Keterangan:
        s.status === 'in_progress'
          ? 'Sedang Ujian'
          : pendingEssay
            ? 'Menunggu Koreksi Essay'
            : essayStatus.percentage >= profile.kkm
              ? 'Lulus KKM'
              : 'Remedial',
      Pelanggaran: s.violations.length,
      Status:
        s.status === 'submitted'
          ? pendingEssay
            ? 'Menunggu Koreksi Essay'
            : 'Selesai'
          : s.status === 'locked'
            ? pendingEssay
              ? 'Terkunci (Essay Blm Dinilai)'
              : 'Terkunci (Pelanggaran)'
            : 'Berlangsung',
      'Waktu Kumpul': s.submittedAt
        ? new Date(s.submittedAt).toLocaleString('id-ID')
        : '-',
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 5 },
    { wch: 16 },
    { wch: 28 },
    { wch: 12 },
    { wch: 24 },
    { wch: 12 },
    { wch: 16 },
    { wch: 14 },
    { wch: 14 },
    { wch: 18 },
    { wch: 22 },
    { wch: 12 },
    { wch: 24 },
    { wch: 22 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Rekap Nilai');
  const safeName = subjectLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
  XLSX.writeFile(workbook, `Rekap_Nilai_CBT_${safeName}.xlsx`);
}

export function exportOfficialPdfReport(
  sessions: ExamSession[],
  profile: SchoolProfile,
  selectedSubject: Subject | null,
  classLabel?: string,
  questions: Question[] = []
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const palette = getThemePalette(profile.themePalette);

  if (profile.logoUrl && profile.logoUrl.startsWith('data:image/')) {
    try {
      const fmt = profile.logoUrl.includes('image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(profile.logoUrl, fmt, 14, 10, 16, 16);
    } catch {
      // Ignore unsupported image format in PDF letterhead
    }
  }

  // Official Institution Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(profile.schoolName.toUpperCase(), pageWidth / 2, 18, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `LAPORAN HASIL UJIAN BERBASIS KOMPUTER (CBT) · TAHUN AJARAN ${profile.academicYear}`,
    pageWidth / 2,
    24,
    { align: 'center' }
  );

  doc.setLineWidth(0.6);
  doc.line(14, 28, pageWidth - 14, 28);
  doc.setLineWidth(0.2);
  doc.line(14, 29.5, pageWidth - 14, 29.5);

  const sessionStatuses = sessions.map((s) => {
    const subjectQuestions = questions.filter((q) => q.subjectId === s.subjectId);
    return {
      session: s,
      essayStatus: getSessionEssayStatus(s, subjectQuestions),
    };
  });

  const gradable = sessionStatuses.filter(
    ({ session, essayStatus }) =>
      session.status !== 'in_progress' && !essayStatus.needsManualGrading
  );
  const avgScore =
    gradable.length > 0
      ? (
          gradable.reduce((acc, item) => acc + item.essayStatus.percentage, 0) /
          gradable.length
        ).toFixed(1)
      : '0.0';
  const passedCount = gradable.filter(
    (item) => item.essayStatus.percentage >= profile.kkm
  ).length;
  const pendingEssayCount = sessionStatuses.filter(
    ({ session, essayStatus }) =>
      session.status !== 'in_progress' && essayStatus.needsManualGrading
  ).length;

  doc.setFontSize(9.5);
  doc.text(
    `Mata Pelajaran : ${selectedSubject ? `${selectedSubject.name} (${selectedSubject.code})` : 'Semua Mata Pelajaran'}`,
    14,
    36
  );
  doc.text(
    `Kelas : ${classLabel && classLabel !== 'ALL' ? classLabel : 'Semua Kelas'}   |   KKM : ${profile.kkm}`,
    14,
    41.5
  );
  doc.text(
    `Total Peserta Tercatat : ${sessions.length}   |   Rata-rata Nilai : ${avgScore}   |   Lulus KKM : ${passedCount}/${gradable.length}${pendingEssayCount > 0 ? `   |   Menunggu Essay : ${pendingEssayCount}` : ''}`,
    14,
    47
  );

  autoTable(doc, {
    startY: 52,
    head: [
      ['No', 'No. Peserta', 'Nama Peserta', 'Kelas', 'Mata Pelajaran', 'Nilai', 'Pelanggaran', 'Status'],
    ],
    body: sessionStatuses.map(({ session: s, essayStatus }, idx) => {
      const pendingEssay = s.status !== 'in_progress' && essayStatus.needsManualGrading;
      return [
        idx + 1,
        s.participantNumber,
        s.studentName,
        s.className,
        s.subjectName,
        s.status === 'in_progress'
          ? '-'
          : pendingEssay
            ? `PG ${essayStatus.pgScore}/${essayStatus.pgMaxScore}`
            : `${essayStatus.percentage.toFixed(1)}`,
        `${s.violations.length}x`,
        s.status === 'in_progress'
          ? 'Berlangsung'
          : pendingEssay
            ? `Menunggu Essay (${essayStatus.gradedEssay}/${essayStatus.totalEssay})`
            : s.status === 'locked'
              ? 'Terkunci'
              : essayStatus.percentage >= profile.kkm
                ? 'Lulus KKM'
                : 'Remedial',
      ];
    }),
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
    },
    headStyles: {
      fillColor: palette.rgb,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;
  const sigY = Math.min(finalY + 14, 260);
  const dateStr = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  doc.setFontSize(9.5);
  doc.text(`Dicetak pada: ${dateStr}`, 14, sigY);
  doc.text('Mengetahui,', pageWidth - 62, sigY);
  doc.text('Proktor / Panitia Ujian CBT', pageWidth - 62, sigY + 5);
  doc.text('(_________________________)', pageWidth - 62, sigY + 23);

  const label = selectedSubject ? selectedSubject.code : 'Semua_Mapel';
  doc.save(`Laporan_Resmi_CBT_${label}.pdf`);
}
