import { createClient, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import {
  BackgroundStyleId,
  DatabaseState,
  ExamSession,
  Question,
  SchoolProfile,
  Student,
  Subject,
  SupabaseConfig,
  ThemePaletteId,
} from '../types/cbt';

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
  prompt TEXT NOT NULL,
  image_url TEXT,
  options JSONB NOT NULL,
  correct_option TEXT NOT NULL,
  weight INTEGER NOT NULL DEFAULT 10,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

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
  doubtful_question_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  violations JSONB NOT NULL DEFAULT '[]'::jsonb,
  score NUMERIC NOT NULL DEFAULT 0,
  max_score NUMERIC NOT NULL DEFAULT 100,
  percentage NUMERIC NOT NULL DEFAULT 0,
  submitted_reason TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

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
    id: p.id,
    school_name: p.schoolName,
    academic_year: p.academicYear,
    kkm: p.kkm,
    admin_password: p.adminPassword,
    logo_url: p.logoUrl ?? null,
    theme_palette: p.themePalette ?? 'cobalt',
    background_style: p.backgroundStyle ?? 'slate',
    background_color: p.backgroundColor ?? '#f8fafc',
    background_image_url: p.backgroundImageUrl ?? null,
    updated_at: p.updatedAt,
  };
  const { error } = await client.from('cbt_school_profile').upsert(payload);
  if (
    error &&
    (error.message.toLowerCase().includes('theme_palette') ||
      error.message.toLowerCase().includes('background_'))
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
      if (stdErr) throw new Error(`Peserta: ${stdErr.message}`);
    }

    if (state.subjects.length > 0) {
      const { error: subjErr } = await client.from('cbt_subjects').upsert(
        state.subjects.map((sub) => ({
          id: sub.id,
          code: sub.code,
          name: sub.name,
          duration_minutes: sub.durationMinutes,
          is_active: sub.isActive,
          description: sub.description ?? null,
          updated_at: sub.updatedAt,
        }))
      );
      if (subjErr) throw new Error(`Mata Pelajaran: ${subjErr.message}`);
    }

    if (state.questions.length > 0) {
      const { error: qErr } = await client.from('cbt_questions').upsert(
        state.questions.map((q) => ({
          id: q.id,
          subject_id: q.subjectId,
          order_index: q.orderIndex,
          prompt: q.prompt,
          image_url: q.imageUrl ?? null,
          options: q.options,
          correct_option: q.correctOption,
          weight: q.weight,
          updated_at: q.updatedAt,
        }))
      );
      if (qErr) throw new Error(`Bank Soal: ${qErr.message}`);
    }

    if (state.sessions.length > 0) {
      const { error: sesErr } = await client.from('cbt_exam_sessions').upsert(
        state.sessions.map((ses) => ({
          id: ses.id,
          participant_number: ses.participantNumber,
          student_name: ses.studentName,
          class_name: ses.className,
          subject_id: ses.subjectId,
          subject_name: ses.subjectName,
          started_at: ses.startedAt,
          submitted_at: ses.submittedAt ?? null,
          status: ses.status,
          answers: ses.answers,
          doubtful_question_ids: ses.doubtfulQuestionIds,
          violations: ses.violations,
          score: ses.score,
          max_score: ses.maxScore,
          percentage: ses.percentage,
          submitted_reason: ses.submittedReason ?? null,
          updated_at: ses.updatedAt,
        }))
      );
      if (sesErr) throw new Error(`Sesi Ujian: ${sesErr.message}`);
    }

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

    const cloudQuestions: Question[] = (questionsRes.data ?? []).map((row) => ({
      id: row.id,
      subjectId: row.subject_id,
      orderIndex: Number(row.order_index),
      prompt: row.prompt,
      imageUrl: row.image_url ?? undefined,
      options: row.options,
      correctOption: row.correct_option,
      weight: Number(row.weight),
      updatedAt: row.updated_at ?? new Date().toISOString(),
    }));

    const cloudSessions: ExamSession[] = (sessionsRes.data ?? []).map((row) => ({
      id: row.id,
      participantNumber: row.participant_number,
      studentName: row.student_name,
      className: row.class_name,
      subjectId: row.subject_id,
      subjectName: row.subject_name,
      startedAt: row.started_at,
      submittedAt: row.submitted_at ?? undefined,
      status: row.status,
      answers: row.answers ?? {},
      doubtfulQuestionIds: row.doubtful_question_ids ?? [],
      violations: row.violations ?? [],
      score: Number(row.score),
      maxScore: Number(row.max_score),
      percentage: Number(row.percentage),
      submittedReason: row.submitted_reason ?? undefined,
      updatedAt: row.updated_at ?? new Date().toISOString(),
    }));

    // Preserve any locally queued sessions that haven't been flushed to Cloud yet
    let mergedSessions = cloudSessions;
    if (preservePendingQueue && current.syncQueue.length > 0) {
      const pendingSessionIds = new Set(
        current.syncQueue.filter((q) => q.entity === 'session').map((q) => q.recordId)
      );
      if (pendingSessionIds.size > 0) {
        const localPendingSessions = current.sessions.filter((s) => pendingSessionIds.has(s.id));
        const filteredCloud = cloudSessions.filter((s) => !pendingSessionIds.has(s.id));
        mergedSessions = [...localPendingSessions, ...filteredCloud];
      }
    }

    const nextState: DatabaseState = {
      ...current,
      schoolProfile,
      students: cloudStudents.length > 0 || !preservePendingQueue ? (cloudStudents.length > 0 ? cloudStudents : current.students) : current.students,
      subjects: cloudSubjects.length > 0 ? cloudSubjects : current.subjects,
      questions: cloudQuestions.length > 0 ? cloudQuestions : current.questions,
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

export async function processSyncQueue(state: DatabaseState): Promise<{
  syncedIds: string[];
  errors: Record<string, string>;
}> {
  const client = getSupabaseClient(state.supabaseConfig);
  if (!client || state.syncQueue.length === 0) {
    return { syncedIds: [], errors: {} };
  }

  const syncedIds: string[] = [];
  const errors: Record<string, string> = {};

  for (const item of state.syncQueue) {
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
            if (error) throw error;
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
              duration_minutes: sub.durationMinutes,
              is_active: sub.isActive,
              description: sub.description ?? null,
              updated_at: sub.updatedAt,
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
            const { error } = await client.from('cbt_questions').upsert({
              id: q.id,
              subject_id: q.subjectId,
              order_index: q.orderIndex,
              prompt: q.prompt,
              image_url: q.imageUrl ?? null,
              options: q.options,
              correct_option: q.correctOption,
              weight: q.weight,
              updated_at: q.updatedAt,
            });
            if (error) throw error;
          }
        }
      } else if (item.entity === 'session') {
        if (item.action === 'delete') {
          const { error } = await client.from('cbt_exam_sessions').delete().eq('id', item.recordId);
          if (error) throw error;
        } else {
          const ses = state.sessions.find((x) => x.id === item.recordId);
          if (ses) {
            const { error } = await client.from('cbt_exam_sessions').upsert({
              id: ses.id,
              participant_number: ses.participantNumber,
              student_name: ses.studentName,
              class_name: ses.className,
              subject_id: ses.subjectId,
              subject_name: ses.subjectName,
              started_at: ses.startedAt,
              submitted_at: ses.submittedAt ?? null,
              status: ses.status,
              answers: ses.answers,
              doubtful_question_ids: ses.doubtfulQuestionIds,
              violations: ses.violations,
              score: ses.score,
              max_score: ses.maxScore,
              percentage: ses.percentage,
              submitted_reason: ses.submittedReason ?? null,
              updated_at: ses.updatedAt,
            });
            if (error) throw error;
          }
        }
      }
      syncedIds.push(item.id);
    } catch (err) {
      errors[item.id] = err instanceof Error ? err.message : 'Sync error';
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
