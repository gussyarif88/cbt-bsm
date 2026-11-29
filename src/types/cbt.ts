export type OptionKey = 'A' | 'B' | 'C' | 'D' | 'E';

export type QuestionType = 'multiple_choice' | 'essay';

export type ThemePaletteId =
  | 'amber'
  | 'cobalt'
  | 'emerald'
  | 'indigo'
  | 'slate'
  | 'crimson';

export type BackgroundStyleId =
  | 'slate'
  | 'sky-mist'
  | 'sage-mint'
  | 'warm-linen'
  | 'geometric-grid'
  | 'custom-color'
  | 'custom-image';

export interface SchoolProfile {
  id: string;
  schoolName: string;
  academicYear: string;
  kkm: number;
  adminPassword: string;
  logoUrl?: string;
  themePalette?: ThemePaletteId;
  backgroundStyle?: BackgroundStyleId;
  backgroundColor?: string;
  backgroundImageUrl?: string;
  updatedAt: string;
}

export interface Student {
  id: string;
  participantNumber: string;
  fullName: string;
  className: string;
  createdAt: string;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  durationMinutes: number;
  isActive: boolean;
  description?: string;
  updatedAt: string;
}

export interface Question {
  id: string;
  subjectId: string;
  orderIndex: number;
  questionType?: QuestionType;
  prompt: string;
  imageUrl?: string;
  options: Record<OptionKey, string>;
  correctOption: OptionKey;
  essayAnswerKey?: string;
  weight: number;
  updatedAt: string;
}

export interface ViolationLog {
  id: string;
  timestamp: string;
  reason: string;
  awaySeconds?: number;
}

export type ExamSessionStatus = 'in_progress' | 'submitted' | 'locked';

export interface ExamSession {
  id: string;
  participantNumber: string;
  studentName: string;
  className: string;
  subjectId: string;
  subjectName: string;
  startedAt: string;
  submittedAt?: string;
  status: ExamSessionStatus;
  answers: Record<string, OptionKey>;
  essayAnswers?: Record<string, string>;
  essayScores?: Record<string, number>;
  essayFeedback?: Record<string, string>;
  doubtfulQuestionIds: string[];
  violations: ViolationLog[];
  score: number;
  maxScore: number;
  percentage: number;
  submittedReason?: 'manual' | 'timeout' | 'auto_violation';
  updatedAt: string;
}

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  autoSync: boolean;
  lastTestedAt?: string;
  lastSyncedAt?: string;
}

export interface SyncQueueItem {
  id: string;
  entity: 'school_profile' | 'student' | 'subject' | 'question' | 'session';
  action: 'upsert' | 'delete';
  recordId: string;
  createdAt: string;
  attempts: number;
  lastError?: string;
}

export interface DatabaseState {
  schoolProfile: SchoolProfile;
  students: Student[];
  subjects: Subject[];
  questions: Question[];
  sessions: ExamSession[];
  supabaseConfig: SupabaseConfig;
  syncQueue: SyncQueueItem[];
}
