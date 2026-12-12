import { createClient, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import {
  BackgroundStyleId,
  DatabaseState,
  ExamSession,
  OptionKey,
  Question,
  QuestionType,
  SchoolProfile,
  Student,
  Subject,
  SupabaseConfig,
  ThemePaletteId,
} from '../types/cbt';
import { isEssayQuestion } from './scoring';

function extractErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    const msg = typeof rec.message === 'string' ? rec.message : '';
    const details = typeof rec.details === 'string' ? rec.details : '';
    const hint = typeof rec.hint === 'string' ? rec.hint : '';
    const combined = [msg, details, hint].filter(Boolean).join(' — ');
    if (combined) return combined;
  }
  return 'Gagal menyinkronkan data ke Supabase';
}

export function explainSupabaseSyncError(errMsg: string): string {
  const lower = errMsg.toLowerCase();
  if (lower.includes('row-level security') || lower.includes('permission denied')) {
    return 'Kebijakan RLS Supabase memblokir akses. Jalankan Skema SQL terbaru di Supabase SQL Editor agar RLS dinonaktifkan.';
  }
  if (
    lower.includes('does not exist') ||
    lower.includes('could not find the table') ||
    (lower.includes('relation') && lower.includes('cbt_'))
  ) {
    return 'Tabel atau kolom CBT belum lengkap di Supabase. Salin Skema SQL di bagian bawah halaman ini lalu jalankan di Supabase SQL Editor.';
  }
  if (lower.includes('foreign key') || lower.includes('subject_id')) {
    return 'Data soal mengacu ke mata pelajaran yang belum ada di Supabase. Klik "Migrasi Data Lokal ke Cloud" atau "Proses Antrean Sekarang".';
  }
  if (lower.includes('participant_number') || lower.includes('unique')) {
    return 'Nomor peserta bentrok dengan data yang sudah ada di Supabase. Coba proses ulang atau jalankan Migrasi Data Lokal ke Cloud.';
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('load failed')) {
    return 'Tidak dapat terhubung ke server Supabase. Periksa koneksi internet serta Supabase Project URL & Anon Key.';
  }
  if (lower.includes('invalid input syntax for type integer')) {
    return 'Terdapat nilai desimal pada kolom angka bulat (KKM/Durasi/Bobot). Klik "Proses Antrean Sekarang" untuk mengirim nilai yang sudah dibulatkan.';
  }
  return 'Periksa koneksi Supabase dan pastikan Skema SQL terbaru sudah dijalankan, lalu klik "Proses Antrean Sekarang".';
}

export const EXPECTED_TABLES = [
  'cbt_school_profile',
  'cbt_students',
  'cbt_subjects',
  'cbt_questions',
  'cbt_exam_sessions',
] as const;

export const SUPABASE_SCHEMA_SQL = `-- Jalankan skrip SQL ini di Supabase SQL Editor untuk membuat tabel CBT & mengaktifkan sinkronisasi Realtime
CREATE TABLE IF NOT EXISTS cbt_school_profile (
  id TEXT PRIMARY KEY,
  school_name TEXT NOT NULL,
  academic_year TEXT NOT NULL,
  kkm INTEGER NOT NULL DEFAULT 75,
  admin_password TEXT NOT NULL,
  logo_url TEXT,
  theme_palette TEXT DEFAULT 'cobalt',
  background_style TEXT DEFAULT 'slate',
  background_color TEXT DEFAULT '#f8fafc',
  background_image_url TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE cbt_school_profile ADD COLUMN IF NOT EXISTS theme_palette TEXT DEFAULT 'cobalt';
ALTER TABLE cbt_school_profile ADD COLUMN IF NOT EXISTS background_style TEXT DEFAULT 'slate';
ALTER TABLE cbt_school_profile ADD COLUMN IF NOT EXISTS background_color TEXT DEFAULT '#f8fafc';
ALTER TABLE cbt_school_profile ADD COLUMN IF NOT EXISTS background_image_url TEXT;

CREATE TABLE IF NOT EXISTS cbt_students (
  id TEXT PRIMARY KEY,
  participant_number TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  class_name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cbt_subjects (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  description TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cbt_questions (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL REFERENCES cbt_subjects(id) ON DELETE CASCADE,
  order_index INTEGER NOT NULL DEFAULT 1,
  question_type TEXT NOT NULL DEFAULT 'multiple_choice',
  prompt TEXT NOT NULL,
  image_url TEXT,
  options JSONB NOT NULL,
  correct_option TEXT NOT NULL,
  rubric_answer TEXT,
  weight INTEGER NOT NULL DEFAULT 10,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE cbt_questions ADD COLUMN IF NOT EXISTS question_type TEXT DEFAULT 'multiple_choice';
ALTER TABLE cbt_questions ADD COLUMN IF NOT EXISTS rubric_answer TEXT;

CREATE TABLE IF NOT EXISTS cbt_exam_sessions (
  id TEXT PRIMARY KEY,
  participant_number TEXT NOT NULL,
  student_name TEXT NOT NULL,
  class_name TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  subject_name TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL,
  submitted_at TIMESTAMPTZ,
  status TEXT NOT NULL,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  essay_answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  essay_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
  essay_feedback JSONB NOT NULL DEFAULT '{}'::jsonb,
  doubtful_question_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  violations JSONB NOT NULL DEFAULT '[]'::jsonb,
  score NUMERIC NOT NULL DEFAULT 0,
  max_score NUMERIC NOT NULL DEFAULT 100,
  percentage NUMERIC NOT NULL DEFAULT 0,
  submitted_reason TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE cbt_exam_sessions ADD COLUMN IF NOT EXISTS essay_answers JSONB DEFAULT '{}'::jsonb;
ALTER TABLE cbt_exam_sessions ADD COLUMN IF NOT EXISTS essay_scores JSONB DEFAULT '{}'::jsonb;
ALTER TABLE cbt_exam_sessions ADD COLUMN IF NOT EXISTS essay_feedback JSONB DEFAULT '{}'::jsonb;

-- Nonaktifkan RLS agar perangkat siswa & proktor dapat sinkron langsung via Anon Public Key
ALTER TABLE cbt_school_profile DISABLE ROW LEVEL SECURITY;
ALTER TABLE cbt_students DISABLE ROW LEVEL SECURITY;
ALTER TABLE cbt_subjects DISABLE ROW LEVEL SECURITY;
ALTER TABLE cbt_questions DISABLE ROW LEVEL SECURITY;
ALTER TABLE cbt_exam_sessions DISABLE ROW LEVEL SECURITY;

-- Aktifkan REPLICA IDENTITY FULL & publikasi Realtime agar perubahan Proktor langsung tersinkron ke perangkat siswa
ALTER TABLE cbt_school_profile REPLICA IDENTITY FULL;
ALTER TABLE cbt_students REPLICA IDENTITY FULL;
ALTER TABLE cbt_subjects REPLICA IDENTITY FULL;
ALTER TABLE cbt_questions REPLICA IDENTITY FULL;
ALTER TABLE cbt_exam_sessions REPLICA IDENTITY FULL;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'cbt_school_profile',
    'cbt_students',
    'cbt_subjects',
    'cbt_questions',
    'cbt_exam_sessions'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE %I', tbl);
    END IF;
  END LOOP;
END $$;`;

let cachedKey = '';
let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(config: SupabaseConfig): SupabaseClient | null {
  const url = config.url.trim();
  const anonKey = config.anonKey.trim();
  if (!url || !anonKey) return null;
  const key = `${url}::${anonKey}`;
  if (cachedClient && cachedKey === key) return cachedClient;
  try {
    cachedClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    cachedKey = key;
    return cachedClient;
  } catch {
    return null;
  }
}

export interface ConnectionTestResult {
  ok: boolean;
  latencyMs: number;
  detectedTables: { table: string; exists: boolean; rowCount: number | null; error?: string }[];
  message: string;
}

export async function testSupabaseConnection(config: SupabaseConfig): Promise<ConnectionTestResult> {
  const client = getSupabaseClient(config);
  if (!client) {
    return {
      ok: false,
      latencyMs: 0,
      detectedTables: [],
      message: 'URL Project dan Anon Public Key Supabase wajib diisi.',
    };
  }

  const start = performance.now();
  const detectedTables: ConnectionTestResult['detectedTables'] = [];

  try {
    for (const table of EXPECTED_TABLES) {
      const { count, error } = await client
        .from(table)
        .select('*', { count: 'exact', head: true });
      if (error) {
        detectedTables.push({
          table,
          exists: false,
          rowCount: null,
          error: error.message,
        });
      } else {
        detectedTables.push({
          table,
          exists: true,
          rowCount: count ?? 0,
        });
      }
    }
    const latencyMs = Math.round(performance.now() - start);
    const allExist = detectedTables.every((t) => t.exists);
    const anyExist = detectedTables.some((t) => t.exists);

    return {
      ok: allExist,
      latencyMs,
      detectedTables,
      message: allExist
        ? `Koneksi berhasil (${latencyMs} ms). Seluruh ${EXPECTED_TABLES.length} tabel CBT terdeteksi siap.`
        : anyExist
          ? `Terhubung (${latencyMs} ms), namun sebagian tabel belum dibuat di Supabase.`
          : `Terhubung ke server Supabase (${latencyMs} ms), namun tabel CBT belum ditemukan. Jalankan SQL Schema di Supabase SQL Editor.`,
    };
  } catch (err) {
    const latencyMs = Math.round(performance.now() - start);
    return {
      ok: false,
      latencyMs,
      detectedTables,
      message: err instanceof Error ? err.message : 'Gagal menghubungi server Supabase.',
    };
  }
}

async function upsertSchoolProfileRow(client: SupabaseClient, p: SchoolProfile) {
  const payload = {
    id: p.id || 'default-school',
    school_name: p.schoolName?.trim() || 'Sekolah CBT',
    academic_year: p.academicYear?.trim() || '2026/2027',
    kkm: Number.isFinite(Number(p.kkm)) ? Math.round(Number(p.kkm)) : 75,
    admin_password: p.adminPassword || 'admin123',
    logo_url: p.logoUrl ?? null,
    theme_palette: p.themePalette ?? 'cobalt',
    background_style: p.backgroundStyle ?? 'slate',
    background_color: p.backgroundColor ?? '#f8fafc',
    background_image_url: p.backgroundImageUrl ?? null,
    updated_at: p.updatedAt || new Date().toISOString(),
  };
  const { error } = await client.from('cbt_school_profile').upsert(payload);
  const errMsg = error?.message.toLowerCase() ?? '';
  if (
    error &&
    (errMsg.includes('theme_palette') ||
      errMsg.includes('background_') ||
      errMsg.includes('schema cache'))
  ) {
    // Fallback for older table schemas without extra styling columns
    const {
      theme_palette: _ignoredPalette,
      background_style: _ignoredBgStyle,
      background_color: _ignoredBgColor,
      background_image_url: _ignoredBgImg,
      ...legacyPayload
    } = payload;
    const retry = await client.from('cbt_school_profile').upsert(legacyPayload);
    if (retry.error) throw new Error(`Profil Sekolah: ${retry.error.message}`);
    return;
  }
  if (error) throw new Error(`Profil Sekolah: ${error.message}`);
}

async function upsertQuestionsBatch(client: SupabaseClient, questions: Question[]) {
  if (questions.length === 0) return;
  const fullPayload = questions.map((q) => ({
    id: q.id,
    subject_id: q.subjectId,
    order_index: Number.isFinite(Number(q.orderIndex)) ? Math.max(1, Math.round(Number(q.orderIndex))) : 1,
    question_type: isEssayQuestion(q) ? 'essay' : 'multiple_choice',
    prompt: q.prompt?.trim() ? q.prompt : '-',
    image_url: q.imageUrl ?? null,
    options: q.options ?? { A: '', B: '', C: '', D: '', E: '' },
    correct_option: q.correctOption || 'A',
    rubric_answer: q.essayAnswerKey ?? null,
    weight: Number.isFinite(Number(q.weight)) ? Math.max(1, Math.round(Number(q.weight))) : 10,
    updated_at: q.updatedAt || new Date().toISOString(),
  }));
  const { error } = await client.from('cbt_questions').upsert(fullPayload);
  const errMsg = error?.message.toLowerCase() ?? '';
  if (
    error &&
    (errMsg.includes('question_type') ||
      errMsg.includes('rubric_answer') ||
      errMsg.includes('schema cache'))
  ) {
    // Fallback for older Supabase cbt_questions tables without essay columns:
    // encode essay metadata safely inside options JSONB so nothing is lost on sync.
    const legacyPayload = questions.map((q) => {
      const baseOpts = q.options ?? { A: '', B: '', C: '', D: '', E: '' };
      const encodedOptions = isEssayQuestion(q)
        ? {
            ...baseOpts,
            __questionType: 'essay',
            ...(q.essayAnswerKey ? { __rubric: q.essayAnswerKey } : {}),
          }
        : baseOpts;
      return {
        id: q.id,
        subject_id: q.subjectId,
        order_index: Number.isFinite(Number(q.orderIndex)) ? Math.max(1, Math.round(Number(q.orderIndex))) : 1,
        prompt: q.prompt?.trim() ? q.prompt : '-',
        image_url: q.imageUrl ?? null,
        options: encodedOptions,
        correct_option: q.correctOption || 'A',
        weight: Number.isFinite(Number(q.weight)) ? Math.max(1, Math.round(Number(q.weight))) : 10,
        updated_at: q.updatedAt || new Date().toISOString(),
      };
    });
    const retry = await client.from('cbt_questions').upsert(legacyPayload);
    if (retry.error) throw new Error(`Bank Soal: ${retry.error.message}`);
    return;
  }
  if (error) throw new Error(`Bank Soal: ${error.message}`);
}

async function upsertSessionsBatch(client: SupabaseClient, sessions: ExamSession[]) {
  if (sessions.length === 0) return;
  const fullPayload = sessions.map((ses) => ({
    id: ses.id,
    participant_number: ses.participantNumber,
    student_name: ses.studentName,
    class_name: ses.className,
    subject_id: ses.subjectId,
    subject_name: ses.subjectName,
    started_at: ses.startedAt,
    submitted_at: ses.submittedAt ?? null,
    status: ses.status,
    answers: ses.answers ?? {},
    essay_answers: ses.essayAnswers ?? {},
    essay_scores: ses.essayScores ?? {},
    essay_feedback: ses.essayFeedback ?? {},
    doubtful_question_ids: ses.doubtfulQuestionIds ?? [],
    violations: ses.violations ?? [],
    score: Number.isFinite(Number(ses.score)) ? Number(ses.score) : 0,
    max_score: Number.isFinite(Number(ses.maxScore)) ? Number(ses.maxScore) : 100,
    percentage: Number.isFinite(Number(ses.percentage)) ? Number(ses.percentage) : 0,
    submitted_reason: ses.submittedReason ?? null,
    updated_at: ses.updatedAt || new Date().toISOString(),
  }));
  const { error } = await client.from('cbt_exam_sessions').upsert(fullPayload);
  const errMsg = error?.message.toLowerCase() ?? '';
  if (
    error &&
    (errMsg.includes('essay_answers') ||
      errMsg.includes('essay_scores') ||
      errMsg.includes('essay_feedback') ||
      errMsg.includes('schema cache'))
  ) {
    // Fallback for older Supabase cbt_exam_sessions tables without essay columns:
    // encode essay answers/scores/feedback inside answers JSONB.
    const legacyPayload = sessions.map((ses) => {
      const hasEssayData =
        Object.keys(ses.essayAnswers ?? {}).length > 0 ||
        Object.keys(ses.essayScores ?? {}).length > 0 ||
        Object.keys(ses.essayFeedback ?? {}).length > 0;
      const encodedAnswers = hasEssayData
        ? {
            ...(ses.answers ?? {}),
            __essayAnswers: ses.essayAnswers ?? {},
            __essayScores: ses.essayScores ?? {},
            __essayFeedback: ses.essayFeedback ?? {},
          }
        : (ses.answers ?? {});
      return {
        id: ses.id,
        participant_number: ses.participantNumber,
        student_name: ses.studentName,
        class_name: ses.className,
        subject_id: ses.subjectId,
        subject_name: ses.subjectName,
        started_at: ses.startedAt,
        submitted_at: ses.submittedAt ?? null,
        status: ses.status,
        answers: encodedAnswers,
        doubtful_question_ids: ses.doubtfulQuestionIds ?? [],
        violations: ses.violations ?? [],
        score: Number.isFinite(Number(ses.score)) ? Number(ses.score) : 0,
        max_score: Number.isFinite(Number(ses.maxScore)) ? Number(ses.maxScore) : 100,
        percentage: Number.isFinite(Number(ses.percentage)) ? Number(ses.percentage) : 0,
        submitted_reason: ses.submittedReason ?? null,
        updated_at: ses.updatedAt || new Date().toISOString(),
      };
    });
    const retry = await client.from('cbt_exam_sessions').upsert(legacyPayload);
    if (retry.error) throw new Error(`Sesi Ujian: ${retry.error.message}`);
    return;
  }
  if (error) throw new Error(`Sesi Ujian: ${error.message}`);
}

export async function migrateLocalToCloud(state: DatabaseState): Promise<{
  ok: boolean;
  message: string;
  counts?: { students: number; subjects: number; questions: number; sessions: number };
}> {
  const client = getSupabaseClient(state.supabaseConfig);
  if (!client) {
    return { ok: false, message: 'Konfigurasi Supabase belum lengkap.' };
  }

  try {
    await upsertSchoolProfileRow(client, state.schoolProfile);

    if (state.students.length > 0) {
      const { error: stdErr } = await client.from('cbt_students').upsert(
        state.students.map((s) => ({
          id: s.id,
          participant_number: s.participantNumber,
          full_name: s.fullName,
          class_name: s.className,
          created_at: s.createdAt,
        }))
      );
      if (stdErr) {
        const msg = stdErr.message.toLowerCase();
        if (msg.includes('participant_number') || msg.includes('unique')) {
          for (const s of state.students) {
            const singleRes = await client.from('cbt_students').upsert({
              id: s.id,
              participant_number: s.participantNumber,
              full_name: s.fullName,
              class_name: s.className,
              created_at: s.createdAt,
            });
            if (singleRes.error) {
              const singleMsg = singleRes.error.message.toLowerCase();
              if (singleMsg.includes('participant_number') || singleMsg.includes('unique')) {
                const upd = await client
                  .from('cbt_students')
                  .update({ full_name: s.fullName, class_name: s.className })
                  .eq('participant_number', s.participantNumber);
                if (upd.error) throw new Error(`Peserta: ${upd.error.message}`);
              } else {
                throw new Error(`Peserta: ${singleRes.error.message}`);
              }
            }
          }
        } else {
          throw new Error(`Peserta: ${stdErr.message}`);
        }
      }
    }

    if (state.subjects.length > 0) {
      const { error: subjErr } = await client.from('cbt_subjects').upsert(
        state.subjects.map((sub) => ({
          id: sub.id,
          code: sub.code,
          name: sub.name,
          duration_minutes: Number.isFinite(Number(sub.durationMinutes))
            ? Math.max(1, Math.round(Number(sub.durationMinutes)))
            : 60,
          is_active: sub.isActive,
          description: sub.description ?? null,
          updated_at: sub.updatedAt || new Date().toISOString(),
        }))
      );
      if (subjErr) throw new Error(`Mata Pelajaran: ${subjErr.message}`);
    }

    await upsertQuestionsBatch(client, state.questions);
    await upsertSessionsBatch(client, state.sessions);

    return {
      ok: true,
      message: 'Seluruh data lokal berhasil dimigrasi dan disinkronkan ke Supabase Cloud.',
      counts: {
        students: state.students.length,
        subjects: state.subjects.length,
        questions: state.questions.length,
        sessions: state.sessions.length,
      },
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal migrasi ke Supabase Cloud.',
    };
  }
}

export async function pullCloudToLocal(
  current: DatabaseState,
  preservePendingQueue = false
): Promise<{
  ok: boolean;
  message: string;
  nextState?: DatabaseState;
}> {
  const client = getSupabaseClient(current.supabaseConfig);
  if (!client) {
    return { ok: false, message: 'Konfigurasi Supabase belum lengkap.' };
  }

  try {
    const [profileRes, studentsRes, subjectsRes, questionsRes, sessionsRes] = await Promise.all([
      client.from('cbt_school_profile').select('*').limit(1),
      client.from('cbt_students').select('*'),
      client.from('cbt_subjects').select('*'),
      client.from('cbt_questions').select('*'),
      client.from('cbt_exam_sessions').select('*'),
    ]);

    if (profileRes.error) throw new Error(profileRes.error.message);
    if (studentsRes.error) throw new Error(studentsRes.error.message);
    if (subjectsRes.error) throw new Error(subjectsRes.error.message);
    if (questionsRes.error) throw new Error(questionsRes.error.message);
    if (sessionsRes.error) throw new Error(sessionsRes.error.message);

    const pendingMap = new Set(current.syncQueue.map((item) => `${item.entity}:${item.recordId}`));

    const cloudProfileRow = profileRes.data?.[0];
    const hasPendingProfile = preservePendingQueue && pendingMap.has(`school_profile:${current.schoolProfile.id}`);
    const schoolProfile: SchoolProfile =
      cloudProfileRow && !hasPendingProfile
        ? {
            id: cloudProfileRow.id,
            schoolName: cloudProfileRow.school_name,
            academicYear: cloudProfileRow.academic_year,
            kkm: Number(cloudProfileRow.kkm),
            adminPassword: cloudProfileRow.admin_password,
            logoUrl: cloudProfileRow.logo_url ?? current.schoolProfile.logoUrl,
            themePalette:
              (cloudProfileRow.theme_palette as ThemePaletteId | undefined) ??
              current.schoolProfile.themePalette ??
              'cobalt',
            backgroundStyle:
              (cloudProfileRow.background_style as BackgroundStyleId | undefined) ??
              current.schoolProfile.backgroundStyle ??
              'slate',
            backgroundColor:
              cloudProfileRow.background_color ??
              current.schoolProfile.backgroundColor ??
              '#f8fafc',
            backgroundImageUrl:
              cloudProfileRow.background_image_url ??
              current.schoolProfile.backgroundImageUrl,
            updatedAt: cloudProfileRow.updated_at ?? new Date().toISOString(),
          }
        : current.schoolProfile;

    const cloudStudents: Student[] = (studentsRes.data ?? []).map((row) => ({
      id: row.id,
      participantNumber: row.participant_number,
      fullName: row.full_name,
      className: row.class_name,
      createdAt: row.created_at ?? new Date().toISOString(),
    }));

    const cloudSubjects: Subject[] = (subjectsRes.data ?? []).map((row) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      durationMinutes: Number(row.duration_minutes),
      isActive: Boolean(row.is_active),
      description: row.description ?? undefined,
      updatedAt: row.updated_at ?? new Date().toISOString(),
    }));

    const cloudQuestions: Question[] = (questionsRes.data ?? []).map((row) => {
      const rawOpts =
        row.options && typeof row.options === 'object'
          ? (row.options as Record<string, unknown>)
          : {};
      const cleanOptions: Record<OptionKey, string> = {
        A: typeof rawOpts.A === 'string' ? rawOpts.A : '',
        B: typeof rawOpts.B === 'string' ? rawOpts.B : '',
        C: typeof rawOpts.C === 'string' ? rawOpts.C : '',
        D: typeof rawOpts.D === 'string' ? rawOpts.D : '',
        E: typeof rawOpts.E === 'string' ? rawOpts.E : '',
      };
      const hasAnyOpt = Boolean(
        cleanOptions.A.trim() ||
          cleanOptions.B.trim() ||
          cleanOptions.C.trim() ||
          cleanOptions.D.trim() ||
          cleanOptions.E.trim()
      );
      const rawType =
        (row.question_type as string | undefined) ??
        (rawOpts.__questionType as string | undefined);
      const questionType: QuestionType =
        rawType === 'essay' || !hasAnyOpt ? 'essay' : 'multiple_choice';
      const essayAnswerKey =
        (row.rubric_answer as string | null | undefined) ??
        (typeof rawOpts.__rubric === 'string' ? rawOpts.__rubric : undefined) ??
        undefined;

      return {
        id: row.id,
        subjectId: row.subject_id,
        orderIndex: Number(row.order_index),
        questionType,
        prompt: row.prompt,
        imageUrl: row.image_url ?? undefined,
        options: cleanOptions,
        correctOption: row.correct_option ?? 'A',
        essayAnswerKey,
        weight: Number(row.weight),
        updatedAt: row.updated_at ?? new Date().toISOString(),
      };
    });

    const cloudSessions: ExamSession[] = (sessionsRes.data ?? []).map((row) => {
      const rawAnswers =
        row.answers && typeof row.answers === 'object'
          ? (row.answers as Record<string, unknown>)
          : {};
      const cleanAnswers: Record<string, OptionKey> = {};
      for (const [k, v] of Object.entries(rawAnswers)) {
        if (k.startsWith('__')) continue;
        if (v === 'A' || v === 'B' || v === 'C' || v === 'D' || v === 'E') {
          cleanAnswers[k] = v;
        }
      }
      const embeddedEssayAnswers =
        rawAnswers.__essayAnswers && typeof rawAnswers.__essayAnswers === 'object'
          ? (rawAnswers.__essayAnswers as Record<string, string>)
          : {};
      const embeddedEssayScores =
        rawAnswers.__essayScores && typeof rawAnswers.__essayScores === 'object'
          ? (rawAnswers.__essayScores as Record<string, number>)
          : {};
      const embeddedEssayFeedback =
        rawAnswers.__essayFeedback && typeof rawAnswers.__essayFeedback === 'object'
          ? (rawAnswers.__essayFeedback as Record<string, string>)
          : {};

      const nativeEssayAnswers =
        row.essay_answers && typeof row.essay_answers === 'object'
          ? (row.essay_answers as Record<string, string>)
          : {};
      const nativeEssayScores =
        row.essay_scores && typeof row.essay_scores === 'object'
          ? (row.essay_scores as Record<string, number>)
          : {};
      const nativeEssayFeedback =
        row.essay_feedback && typeof row.essay_feedback === 'object'
          ? (row.essay_feedback as Record<string, string>)
          : {};

      return {
        id: row.id,
        participantNumber: row.participant_number,
        studentName: row.student_name,
        className: row.class_name,
        subjectId: row.subject_id,
        subjectName: row.subject_name,
        startedAt: row.started_at,
        submittedAt: row.submitted_at ?? undefined,
        status: row.status,
        answers: cleanAnswers,
        essayAnswers:
          Object.keys(nativeEssayAnswers).length > 0
            ? nativeEssayAnswers
            : embeddedEssayAnswers,
        essayScores:
          Object.keys(nativeEssayScores).length > 0
            ? nativeEssayScores
            : embeddedEssayScores,
        essayFeedback:
          Object.keys(nativeEssayFeedback).length > 0
            ? nativeEssayFeedback
            : embeddedEssayFeedback,
        doubtfulQuestionIds: row.doubtful_question_ids ?? [],
        violations: row.violations ?? [],
        score: Number(row.score),
        maxScore: Number(row.max_score),
        percentage: Number(row.percentage),
        submittedReason: row.submitted_reason ?? undefined,
        updatedAt: row.updated_at ?? new Date().toISOString(),
      };
    });

    // Trust Cloud lists once Cloud has any initialized data so Proctor deletions sync to other devices;
    // preserve local arrays only if Cloud database is still completely empty.
    const cloudInitialized = Boolean(
      cloudProfileRow ||
        cloudStudents.length > 0 ||
        cloudSubjects.length > 0 ||
        cloudQuestions.length > 0 ||
        cloudSessions.length > 0
    );
    let mergedStudents = cloudInitialized ? cloudStudents : current.students;
    let mergedSubjects = cloudInitialized ? cloudSubjects : current.subjects;
    let mergedQuestions = cloudInitialized ? cloudQuestions : current.questions;
    let mergedSessions = cloudSessions;

    if (preservePendingQueue && current.syncQueue.length > 0) {
      const mergePending = <T extends { id: string }>(
        entity: DatabaseState['syncQueue'][number]['entity'],
        cloudList: T[],
        localList: T[]
      ): T[] => {
        const upserts = new Set(
          current.syncQueue
            .filter((item) => item.entity === entity && item.action === 'upsert')
            .map((item) => item.recordId)
        );
        const deletes = new Set(
          current.syncQueue
            .filter((item) => item.entity === entity && item.action === 'delete')
            .map((item) => item.recordId)
        );
        if (upserts.size === 0 && deletes.size === 0) return cloudList;
        const localUpserted = localList.filter((rec) => upserts.has(rec.id));
        const keptCloud = cloudList.filter(
          (rec) => !upserts.has(rec.id) && !deletes.has(rec.id)
        );
        return [...localUpserted, ...keptCloud];
      };

      mergedStudents = mergePending('student', mergedStudents, current.students);
      mergedSubjects = mergePending('subject', mergedSubjects, current.subjects);
      mergedQuestions = mergePending('question', mergedQuestions, current.questions);
      mergedSessions = mergePending('session', cloudSessions, current.sessions);
    }

    const nextState: DatabaseState = {
      ...current,
      schoolProfile,
      students: mergedStudents,
      subjects: mergedSubjects,
      questions: mergedQuestions,
      sessions: mergedSessions,
      syncQueue: preservePendingQueue ? current.syncQueue : [],
      supabaseConfig: {
        ...current.supabaseConfig,
        lastSyncedAt: new Date().toISOString(),
      },
    };

    return {
      ok: true,
      message: `Data Cloud berhasil disinkronkan (${cloudStudents.length} peserta, ${cloudSubjects.length} mapel, ${cloudQuestions.length} soal, ${cloudSessions.length} sesi).`,
      nextState,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal menarik data dari Supabase Cloud.',
    };
  }
}

export function mergePulledStateWithPendingLocal(
  cloudState: DatabaseState,
  latestLocal: DatabaseState
): DatabaseState {
  const pendingQueue = latestLocal.syncQueue;
  if (pendingQueue.length === 0) {
    return {
      ...cloudState,
      syncQueue: [],
      supabaseConfig: {
        ...latestLocal.supabaseConfig,
        lastSyncedAt: cloudState.supabaseConfig.lastSyncedAt,
      },
    };
  }

  const pendingMap = new Set(pendingQueue.map((item) => `${item.entity}:${item.recordId}`));
  const hasPendingProfile = pendingMap.has(`school_profile:${latestLocal.schoolProfile.id}`);

  const mergePending = <T extends { id: string }>(
    entity: DatabaseState['syncQueue'][number]['entity'],
    cloudList: T[],
    localList: T[]
  ): T[] => {
    const upserts = new Set(
      pendingQueue
        .filter((item) => item.entity === entity && item.action === 'upsert')
        .map((item) => item.recordId)
    );
    const deletes = new Set(
      pendingQueue
        .filter((item) => item.entity === entity && item.action === 'delete')
        .map((item) => item.recordId)
    );
    if (upserts.size === 0 && deletes.size === 0) return cloudList;
    const localUpserted = localList.filter((rec) => upserts.has(rec.id));
    const keptCloud = cloudList.filter(
      (rec) => !upserts.has(rec.id) && !deletes.has(rec.id)
    );
    return [...localUpserted, ...keptCloud];
  };

  return {
    ...cloudState,
    schoolProfile: hasPendingProfile ? latestLocal.schoolProfile : cloudState.schoolProfile,
    students: mergePending('student', cloudState.students, latestLocal.students),
    subjects: mergePending('subject', cloudState.subjects, latestLocal.subjects),
    questions: mergePending('question', cloudState.questions, latestLocal.questions),
    sessions: mergePending('session', cloudState.sessions, latestLocal.sessions),
    syncQueue: pendingQueue,
    supabaseConfig: {
      ...latestLocal.supabaseConfig,
      lastSyncedAt: cloudState.supabaseConfig.lastSyncedAt,
    },
  };
}

function getSyncPriority(item: DatabaseState['syncQueue'][number]): number {
  if (item.action === 'upsert') {
    switch (item.entity) {
      case 'school_profile':
        return 1;
      case 'subject':
        return 2;
      case 'student':
        return 3;
      case 'question':
        return 4;
      case 'session':
        return 5;
    }
  }
  switch (item.entity) {
    case 'session':
      return 6;
    case 'question':
      return 7;
    case 'subject':
      return 8;
    case 'student':
      return 9;
    default:
      return 10;
  }
}

export async function processSyncQueue(
  state: DatabaseState,
  includeExhausted = true
): Promise<{
  syncedIds: string[];
  errors: Record<string, string>;
}> {
  const client = getSupabaseClient(state.supabaseConfig);
  const candidates = includeExhausted
    ? state.syncQueue
    : state.syncQueue.filter((item) => (item.attempts ?? 0) < 3);

  if (!client || candidates.length === 0) {
    return { syncedIds: [], errors: {} };
  }

  const orderedQueue = [...candidates].sort((a, b) => getSyncPriority(a) - getSyncPriority(b));
  const syncedIds: string[] = [];
  const errors: Record<string, string> = {};

  for (const item of orderedQueue) {
    try {
      if (item.entity === 'school_profile') {
        await upsertSchoolProfileRow(client, state.schoolProfile);
      } else if (item.entity === 'student') {
        if (item.action === 'delete') {
          const { error } = await client.from('cbt_students').delete().eq('id', item.recordId);
          if (error) throw error;
        } else {
          const s = state.students.find((x) => x.id === item.recordId);
          if (s) {
            const { error } = await client.from('cbt_students').upsert({
              id: s.id,
              participant_number: s.participantNumber,
              full_name: s.fullName,
              class_name: s.className,
              created_at: s.createdAt,
            });
            if (error) {
              const msg = error.message.toLowerCase();
              if (msg.includes('participant_number') || msg.includes('unique')) {
                const retry = await client
                  .from('cbt_students')
                  .update({
                    full_name: s.fullName,
                    class_name: s.className,
                  })
                  .eq('participant_number', s.participantNumber);
                if (retry.error) throw retry.error;
              } else {
                throw error;
              }
            }
          }
        }
      } else if (item.entity === 'subject') {
        if (item.action === 'delete') {
          const { error } = await client.from('cbt_subjects').delete().eq('id', item.recordId);
          if (error) throw error;
        } else {
          const sub = state.subjects.find((x) => x.id === item.recordId);
          if (sub) {
            const { error } = await client.from('cbt_subjects').upsert({
              id: sub.id,
              code: sub.code,
              name: sub.name,
              duration_minutes: Number.isFinite(Number(sub.durationMinutes))
                ? Math.max(1, Math.round(Number(sub.durationMinutes)))
                : 60,
              is_active: sub.isActive,
              description: sub.description ?? null,
              updated_at: sub.updatedAt || new Date().toISOString(),
            });
            if (error) throw error;
          }
        }
      } else if (item.entity === 'question') {
        if (item.action === 'delete') {
          const { error } = await client.from('cbt_questions').delete().eq('id', item.recordId);
          if (error) throw error;
        } else {
          const q = state.questions.find((x) => x.id === item.recordId);
          if (q) {
            try {
              await upsertQuestionsBatch(client, [q]);
            } catch (qErr) {
              const qMsg = extractErrorMessage(qErr).toLowerCase();
              if (qMsg.includes('foreign key') || qMsg.includes('subject_id')) {
                const parentSub = state.subjects.find((sub) => sub.id === q.subjectId);
                if (parentSub) {
                  const { error: subErr } = await client.from('cbt_subjects').upsert({
                    id: parentSub.id,
                    code: parentSub.code,
                    name: parentSub.name,
                    duration_minutes: Number.isFinite(Number(parentSub.durationMinutes))
                      ? Math.max(1, Math.round(Number(parentSub.durationMinutes)))
                      : 60,
                    is_active: parentSub.isActive,
                    description: parentSub.description ?? null,
                    updated_at: parentSub.updatedAt || new Date().toISOString(),
                  });
                  if (subErr) throw subErr;
                  await upsertQuestionsBatch(client, [q]);
                } else {
                  throw qErr;
                }
              } else {
                throw qErr;
              }
            }
          }
        }
      } else if (item.entity === 'session') {
        if (item.action === 'delete') {
          const { error } = await client.from('cbt_exam_sessions').delete().eq('id', item.recordId);
          if (error) throw error;
        } else {
          const ses = state.sessions.find((x) => x.id === item.recordId);
          if (ses) {
            await upsertSessionsBatch(client, [ses]);
          }
        }
      }
      syncedIds.push(item.id);
    } catch (err) {
      errors[item.id] = extractErrorMessage(err);
    }
  }

  return { syncedIds, errors };
}

export function subscribeToCloudChanges(
  config: SupabaseConfig,
  onRemoteChange: () => void
): () => void {
  const client = getSupabaseClient(config);
  if (!client) return () => {};

  let debounceTimer: number | null = null;
  const triggerDebounced = () => {
    if (debounceTimer) window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      onRemoteChange();
    }, 600);
  };

  const channel: RealtimeChannel = client
    .channel('cbt-live-sync')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'cbt_school_profile' }, triggerDebounced)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'cbt_students' }, triggerDebounced)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'cbt_subjects' }, triggerDebounced)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'cbt_questions' }, triggerDebounced)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'cbt_exam_sessions' }, triggerDebounced)
    .subscribe();

  return () => {
    if (debounceTimer) window.clearTimeout(debounceTimer);
    void client.removeChannel(channel);
  };
}
