import * as XLSX from 'xlsx';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { OptionKey, QuestionType } from '../types/cbt';

export interface ParsedQuestionDraft {
  id: string;
  questionType: QuestionType;
  prompt: string;
  imageUrl?: string;
  options: Record<OptionKey, string>;
  correctOption: OptionKey;
  essayAnswerKey?: string;
  weight: number;
  hasExplicitKey: boolean;
  selected: boolean;
}

export interface QuestionImportResult {
  sourceType: 'excel' | 'word' | 'pdf' | 'text';
  drafts: ParsedQuestionDraft[];
  rawExtractedText?: string;
  warnings: string[];
}

export function downloadQuestionTemplateExcel(): void {
  const rows = [
    {
      'Jenis Soal': 'PG',
      Pertanyaan: 'Jika $f(x) = 3x^2 - 4x + 1$, maka nilai $f\'(2)$ adalah ...',
      'Opsi A': '$6$',
      'Opsi B': '$8$',
      'Opsi C': '$10$',
      'Opsi D': '$12$',
      'Opsi E': '$14$',
      'Kunci Jawaban': 'B',
      'Pedoman Essay': '',
      Bobot: 20,
      'URL Gambar': '',
    },
    {
      'Jenis Soal': 'PG',
      Pertanyaan: 'Hukum II Newton menyatakan hubungan gaya, massa, dan percepatan sebagai ...',
      'Opsi A': '$F = m \\cdot a$',
      'Opsi B': '$F = \\frac{m}{a}$',
      'Opsi C': '$F = m \\cdot v$',
      'Opsi D': '$F = \\frac{1}{2}mv^2$',
      'Opsi E': '$F = m \\cdot g \\cdot h$',
      'Kunci Jawaban': 'A',
      'Pedoman Essay': '',
      Bobot: 20,
      'URL Gambar': '',
    },
    {
      'Jenis Soal': 'Essay',
      Pertanyaan: 'Jelaskan langkah-langkah menentukan titik stasioner fungsi $f(x) = x^3 - 3x + 2$ beserta jenisnya!',
      'Opsi A': '',
      'Opsi B': '',
      'Opsi C': '',
      'Opsi D': '',
      'Opsi E': '',
      'Kunci Jawaban': '',
      'Pedoman Essay': 'Turunan pertama $f\'(x)=3x^2-3=0$ menghasilkan $x=-1$ (maksimum lokal) dan $x=1$ (minimum lokal).',
      Bobot: 30,
      'URL Gambar': '',
    },
  ];
  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 12 },
    { wch: 48 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 14 },
    { wch: 40 },
    { wch: 10 },
    { wch: 28 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Template Bank Soal');
  XLSX.writeFile(workbook, 'Template_Import_Bank_Soal_CBT.xlsx');
}

function normalizeOptionKey(raw: string): OptionKey | null {
  const cleaned = raw.trim().toUpperCase().charAt(0);
  if (cleaned === 'A' || cleaned === 'B' || cleaned === 'C' || cleaned === 'D' || cleaned === 'E') {
    return cleaned;
  }
  return null;
}

export async function parseQuestionsFromExcel(file: File): Promise<QuestionImportResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) {
    throw new Error('File Excel tidak memiliki sheet yang terbaca.');
  }
  const sheet = workbook.Sheets[firstSheet];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const drafts: ParsedQuestionDraft[] = [];
  const warnings: string[] = [];

  rawRows.forEach((row, idx) => {
    const norm: Record<string, string> = {};
    for (const [k, v] of Object.entries(row)) {
      norm[k.trim().toLowerCase()] = String(v ?? '').trim();
    }

    const prompt =
      norm['pertanyaan'] ||
      norm['soal'] ||
      norm['teks soal'] ||
      norm['question'] ||
      '';

    const optA = norm['opsi a'] || norm['pilihan a'] || norm['a'] || '';
    const optB = norm['opsi b'] || norm['pilihan b'] || norm['b'] || '';
    const optC = norm['opsi c'] || norm['pilihan c'] || norm['c'] || '';
    const optD = norm['opsi d'] || norm['pilihan d'] || norm['d'] || '';
    const optE = norm['opsi e'] || norm['pilihan e'] || norm['e'] || '';

    if (!prompt) {
      warnings.push(`Baris ${idx + 2}: kolom Pertanyaan kosong, dilewati.`);
      return;
    }

    const rawType = (
      norm['jenis soal'] ||
      norm['jenis'] ||
      norm['tipe soal'] ||
      norm['tipe'] ||
      norm['bentuk soal'] ||
      norm['bentuk'] ||
      norm['kategori'] ||
      norm['type'] ||
      ''
    ).toLowerCase();

    const hasOptions = Boolean(optA || optB || optC || optD || optE);
    const isEssay =
      rawType.includes('essay') ||
      rawType.includes('uraian') ||
      rawType.includes('isian') ||
      !hasOptions;

    const rawKey =
      norm['kunci jawaban'] ||
      norm['kunci'] ||
      norm['jawaban'] ||
      norm['key'] ||
      '';
    const key = normalizeOptionKey(rawKey);
    const essayAnswerKey =
      norm['pedoman essay'] ||
      norm['pedoman penskoran'] ||
      norm['pedoman'] ||
      norm['rubrik'] ||
      norm['kunci essay'] ||
      norm['jawaban essay'] ||
      norm['pembahasan'] ||
      (isEssay && !key ? rawKey : '') ||
      undefined;

    const rawWeight = Number(norm['bobot'] || norm['skor'] || norm['weight'] || 20);
    const imageUrl = norm['url gambar'] || norm['gambar'] || norm['image'] || '';

    drafts.push({
      id: `draft-xlsx-${idx}-${Date.now()}`,
      questionType: isEssay ? 'essay' : 'multiple_choice',
      prompt,
      imageUrl: imageUrl || undefined,
      options: {
        A: optA,
        B: optB,
        C: optC,
        D: optD,
        E: optE,
      },
      correctOption: key ?? 'A',
      essayAnswerKey,
      weight: Number.isFinite(rawWeight) && rawWeight > 0 ? rawWeight : 20,
      hasExplicitKey: isEssay || key !== null,
      selected: true,
    });
  });

  return {
    sourceType: 'excel',
    drafts,
    warnings,
  };
}

export function parseQuestionsFromStructuredText(
  rawText: string,
  sourceType: 'word' | 'pdf' | 'text'
): QuestionImportResult {
  const normalizedText = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u00a0/g, ' ');

  const rawLines = normalizedText.split('\n');
  const expandedLines: string[] = [];

  // Split inline options like "A. 10   B. 12   C. 14" into separate lines when multiple options share one line
  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      expandedLines.push('');
      continue;
    }
    const splitInline = trimmed.replace(
      /\s{2,}(?=(?:\(?[A-Ea-e][.)]|Kunci(?:\s+Jawaban)?\s*:|Jawaban\s*:|Bobot\s*:|Tipe\s*:|Jenis\s*:|Pedoman\s*:|Rubrik\s*:))/g,
      '\n'
    );
    for (const part of splitInline.split('\n')) {
      expandedLines.push(part.trim());
    }
  }

  const drafts: ParsedQuestionDraft[] = [];
  const warnings: string[] = [];

  interface TempQuestion {
    promptLines: string[];
    options: Record<OptionKey, string>;
    currentOption: OptionKey | null;
    correctOption: OptionKey | null;
    explicitType?: QuestionType;
    essayAnswerKey?: string;
    weight: number;
    imageUrl?: string;
  }

  let current: TempQuestion | null = null;

  const flushCurrent = () => {
    if (!current) return;
    const prompt = current.promptLines.join('\n').trim();
    if (!prompt) return;
    const hasOptions = Boolean(
      current.options.A ||
        current.options.B ||
        current.options.C ||
        current.options.D ||
        current.options.E
    );
    const isEssay =
      current.explicitType === 'essay' ||
      (!hasOptions && current.explicitType !== 'multiple_choice');
    const hasExplicitKey = isEssay || current.correctOption !== null;
    drafts.push({
      id: `draft-${sourceType}-${drafts.length}-${Date.now()}`,
      questionType: isEssay ? 'essay' : 'multiple_choice',
      prompt,
      imageUrl: current.imageUrl,
      options: { ...current.options },
      correctOption: current.correctOption ?? 'A',
      essayAnswerKey: current.essayAnswerKey,
      weight: current.weight,
      hasExplicitKey,
      selected: true,
    });
    current = null;
  };

  const questionStartRegex = /^(?:(?:soal|no\.?)\s*)?(\d{1,3})\s*[.):]\s+(.+)$/i;
  const optionStartRegex = /^\(?([A-Ea-e])\s*[.):]\s*(.*)$/;
  const typeRegex = /^(?:tipe|jenis(?:\s+soal)?)\s*[:=]\s*(essay|uraian|isian|pg|pilihan\s*ganda)/i;
  const rubricRegex = /^(?:pedoman(?:\s+penskoran|\s+essay)?|rubrik|kunci\s+essay)\s*[:=]\s*(.+)$/i;
  const keyRegex = /^(?:kunci(?:\s+jawaban)?|jawaban\s+benar|jawaban|key)\s*[:=]\s*([A-Ea-e])/i;
  const weightRegex = /^(?:bobot|skor|poin|nilai)\s*[:=]\s*(\d+)/i;
  const imageRegex = /^(?:url\s*gambar|gambar|image)\s*[:=]\s*(https?:\/\/\S+|\/\S+)/i;

  for (const line of expandedLines) {
    if (!line) {
      if (current && current.currentOption === null && current.promptLines.length > 0) {
        current.promptLines.push('');
      }
      continue;
    }

    const typeMatch = line.match(typeRegex);
    if (typeMatch && current) {
      const rawType = typeMatch[1].toLowerCase();
      current.explicitType =
        rawType.includes('essay') || rawType.includes('uraian') || rawType.includes('isian')
          ? 'essay'
          : 'multiple_choice';
      current.currentOption = null;
      continue;
    }

    const rubricMatch = line.match(rubricRegex);
    if (rubricMatch && current) {
      current.essayAnswerKey = rubricMatch[1].trim();
      current.explicitType = 'essay';
      current.currentOption = null;
      continue;
    }

    const keyMatch = line.match(keyRegex);
    if (keyMatch && current) {
      const k = normalizeOptionKey(keyMatch[1]);
      if (k) current.correctOption = k;
      current.currentOption = null;
      continue;
    }

    const weightMatch = line.match(weightRegex);
    if (weightMatch && current) {
      const w = Number(weightMatch[1]);
      if (Number.isFinite(w) && w > 0) current.weight = w;
      continue;
    }

    const imgMatch = line.match(imageRegex);
    if (imgMatch && current) {
      current.imageUrl = imgMatch[1].trim();
      continue;
    }

    const optMatch = line.match(optionStartRegex);
    if (optMatch && current) {
      const optKey = normalizeOptionKey(optMatch[1]);
      if (optKey) {
        current.currentOption = optKey;
        current.options[optKey] = optMatch[2].trim();
        continue;
      }
    }

    const qMatch = line.match(questionStartRegex);
    if (qMatch) {
      if (current) {
        flushCurrent();
      }
      const rawPrompt = qMatch[2].trim();
      const inlineEssayTag = /^(?:\[\s*(?:essay|uraian)\s*\]|\(\s*(?:essay|uraian)\s*\))\s*/i.test(
        rawPrompt
      );
      current = {
        promptLines: [
          rawPrompt.replace(/^(?:\[\s*(?:essay|uraian)\s*\]|\(\s*(?:essay|uraian)\s*\))\s*/i, ''),
        ],
        options: { A: '', B: '', C: '', D: '', E: '' },
        currentOption: null,
        correctOption: null,
        explicitType: inlineEssayTag ? 'essay' : undefined,
        weight: 20,
      };
      continue;
    }

    if (!current) {
      current = {
        promptLines: [line],
        options: { A: '', B: '', C: '', D: '', E: '' },
        currentOption: null,
        correctOption: null,
        weight: 20,
      };
    } else if (current.currentOption) {
      const prevOpt = current.options[current.currentOption];
      current.options[current.currentOption] = prevOpt ? `${prevOpt} ${line}` : line;
    } else {
      current.promptLines.push(line);
    }
  }

  flushCurrent();

  // Filter out empty noise blocks if any
  const validDrafts = drafts.filter(
    (d) =>
      d.prompt.length > 2 &&
      (d.questionType === 'essay' ||
        d.options.A.length > 0 ||
        d.options.B.length > 0 ||
        drafts.length === 1)
  );

  if (validDrafts.length === 0) {
    warnings.push(
      'Format soal tidak terdeteksi otomatis. Gunakan penomoran seperti "1. Pertanyaan..." diikuti "A. ...", "B. ...", dan "Kunci: A" (atau "Tipe: Essay" untuk soal uraian).'
    );
  } else {
    const missingKeys = validDrafts.filter(
      (d) => d.questionType !== 'essay' && !d.hasExplicitKey
    ).length;
    if (missingKeys > 0) {
      warnings.push(
        `${missingKeys} soal pilihan ganda belum mencantumkan baris "Kunci: A-E" (diatur sementara ke A, silakan periksa di pratinjau).`
      );
    }
  }

  return {
    sourceType,
    drafts: validDrafts,
    rawExtractedText: normalizedText,
    warnings,
  };
}

async function extractTextFromPdf(file: File): Promise<string> {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const pageTexts: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    // Group text items by vertical Y coordinate so lines stay intact
    const linesMap = new Map<number, { x: number; str: string }[]>();
    for (const item of content.items) {
      if (!('str' in item)) continue;
      const text = item.str;
      if (!text) continue;
      const y = Math.round(item.transform[5] / 3) * 3;
      const x = item.transform[4];
      const bucket = linesMap.get(y) ?? [];
      bucket.push({ x, str: text });
      linesMap.set(y, bucket);
    }

    const sortedYs = Array.from(linesMap.keys()).sort((a, b) => b - a);
    const lines = sortedYs.map((y) => {
      const items = (linesMap.get(y) ?? []).sort((a, b) => a.x - b.x);
      return items.map((it) => it.str).join(' ').replace(/\s+/g, ' ').trim();
    });
    pageTexts.push(lines.join('\n'));
  }

  return pageTexts.join('\n\n');
}

export async function parseQuestionsFromFile(file: File): Promise<QuestionImportResult> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';

  if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
    return parseQuestionsFromExcel(file);
  }

  if (ext === 'docx') {
    const mammothMod = await import('mammoth/mammoth.browser.js');
    const mammothApi = (mammothMod.default ?? mammothMod) as {
      extractRawText: (input: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
    };
    const buffer = await file.arrayBuffer();
    const res = await mammothApi.extractRawText({ arrayBuffer: buffer });
    return parseQuestionsFromStructuredText(res.value, 'word');
  }

  if (ext === 'pdf') {
    const pdfText = await extractTextFromPdf(file);
    return parseQuestionsFromStructuredText(pdfText, 'pdf');
  }

  if (ext === 'txt') {
    const text = await file.text();
    return parseQuestionsFromStructuredText(text, 'text');
  }

  throw new Error(
    `Format file ".${ext}" belum didukung. Gunakan file Excel (.xlsx/.xls/.csv), Word (.docx), atau PDF (.pdf).`
  );
}
