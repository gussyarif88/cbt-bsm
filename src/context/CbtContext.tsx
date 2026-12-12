import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  enqueueSyncItem,
  hydrateFromIDB,
  loadLocalStateSync,
  saveLocalState,
  subscribeCrossTabUpdates,
} from '../lib/localDb';
import {
  mergePulledStateWithPendingLocal,
  processSyncQueue,
  pullCloudToLocal,
  subscribeToCloudChanges,
} from '../lib/supabaseSync';
import { applyThemePalette } from '../lib/themePalettes';
import { clampEssayScore, computeSessionTotals, isEssayQuestion } from '../lib/scoring';
import {
  DatabaseState,
  ExamSession,
  OptionKey,
  Question,
  SchoolProfile,
  Student,
  Subject,
  SupabaseConfig,
  ViolationLog,
} from '../types/cbt';

interface CbtContextValue {
  state: DatabaseState;
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncMessage: string | null;
  syncError: string | null;
  triggerSyncNow: () => Promise<{ synced: number; failed: number; firstError: string | null }>;
  refreshFromCloud: () => Promise<{ ok: boolean; message: string }>;
  clearFailedSyncItems: () => void;
  removeSyncQueueItem: (itemId: string) => void;
  replaceFullState: (nextState: DatabaseState) => void;
  updateSchoolProfile: (patch: Partial<SchoolProfile>) => void;
  updateSupabaseConfig: (patch: Partial<SupabaseConfig>) => void;
  addStudent: (student: Omit<Student, 'id' | 'createdAt'>) => { ok: boolean; error?: string };
  bulkAddStudents: (list: Omit<Student, 'id' | 'createdAt'>[]) => { added: number; duplicates: number };
  deleteStudent: (studentId: string) => void;
  upsertSubject: (subject: Omit<Subject, 'id' | 'updatedAt'> & { id?: string }) => void;
  toggleSubjectActive: (subjectId: string) => void;
  deleteSubject: (subjectId: string) => void;
  upsertQuestion: (question: Omit<Question, 'id' | 'updatedAt'> & { id?: string }) => void;
  bulkAddQuestions: (
    subjectId: string,
    drafts: Omit<Question, 'id' | 'subjectId' | 'orderIndex' | 'updatedAt'>[]
  ) => number;
  deleteQuestion: (questionId: string) => void;
  startOrResumeSession: (student: Student, subject: Subject) => ExamSession;
  saveAnswerLocalFirst: (sessionId: string, questionId: string, option: OptionKey) => void;
  saveEssayAnswerLocalFirst: (sessionId: string, questionId: string, text: string) => void;
  gradeEssayAnswers: (
    sessionId: string,
    essayScores: Record<string, number>,
    essayFeedback?: Record<string, string>
  ) => void;
  toggleDoubtfulLocalFirst: (sessionId: string, questionId: string) => void;
  recordViolationLocalFirst: (sessionId: string, reason: string, awaySeconds?: number) => ExamSession | null;
  submitExamSession: (
    sessionId: string,
    reason: 'manual' | 'timeout' | 'auto_violation'
  ) => ExamSession | null;
  resetStudentSession: (sessionId: string) => void;
}

const CbtContext = createContext<CbtContextValue | null>(null);

function computeSessionScore(
  answers: Record<string, OptionKey>,
  essayScores: Record<string, number> | undefined,
  questions: Question[]
): { score: number; maxScore: number; percentage: number } {
  const { score, maxScore, percentage } = computeSessionTotals(
    answers,
    essayScores,
    questions
  );
  return { score, maxScore, percentage };
}

export const CbtProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<DatabaseState>(() => loadLocalStateSync());
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);
  const [pullError, setPullError] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const isSyncingRef = useRef(isSyncing);
  isSyncingRef.current = isSyncing;
  const hasCloudPulledRef = useRef(false);
  const lastPullAtRef = useRef(0);

  // Hydrate from IndexedDB on mount and subscribe to multi-tab BroadcastChannel updates
  useEffect(() => {
    let active = true;
    void hydrateFromIDB().then((idbState) => {
      if (active && idbState && !hasCloudPulledRef.current) {
        stateRef.current = idbState;
        setState(idbState);
      }
    });

    const unsub = subscribeCrossTabUpdates(() => {
      const latest = loadLocalStateSync();
      stateRef.current = latest;
      setState(latest);
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Apply selected theme palette CSS variables globally
  useEffect(() => {
    applyThemePalette(state.schoolProfile.themePalette ?? 'amber');
  }, [state.schoolProfile.themePalette]);

  const commitState = useCallback((updater: (prev: DatabaseState) => DatabaseState) => {
    setState((prev) => {
      const next = updater(prev);
      saveLocalState(next, true);
      stateRef.current = next;
      return next;
    });
  }, []);

  const autoPushTimerRef = useRef<number | null>(null);
  const isPullingRef = useRef(false);

  const queueError =
    state.syncQueue.find((item) => Boolean(item.lastError))?.lastError ?? null;
  const syncError = queueError ?? pullError;

  const pullFromCloudSafe = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    const current = stateRef.current;
    if (isPullingRef.current || isSyncingRef.current) {
      return { ok: false, message: 'Sinkronisasi sedang berjalan.' };
    }
    if (!navigator.onLine) {
      return { ok: false, message: 'Perangkat sedang offline.' };
    }
    if (!current.supabaseConfig.url.trim() || !current.supabaseConfig.anonKey.trim()) {
      return { ok: false, message: 'Konfigurasi Supabase belum terpasang di perangkat ini.' };
    }
    isPullingRef.current = true;
    try {
      const res = await pullCloudToLocal(current, false);
      lastPullAtRef.current = Date.now();
      if (res.ok && res.nextState) {
        hasCloudPulledRef.current = true;
        setPullError(null);
        const cloudSnapshot = res.nextState;
        setState((prev) => {
          const merged = mergePulledStateWithPendingLocal(cloudSnapshot, prev);
          saveLocalState(merged, false);
          stateRef.current = merged;
          return merged;
        });
        return { ok: true, message: res.message };
      }
      setPullError(res.message);
      return { ok: false, message: res.message };
    } finally {
      isPullingRef.current = false;
    }
  }, []);

  const runSyncQueue = useCallback(
    async (
      includeExhausted: boolean
    ): Promise<{ synced: number; failed: number; firstError: string | null }> => {
      const current = stateRef.current;
      const hasWork = includeExhausted
        ? current.syncQueue.length > 0
        : current.syncQueue.some((item) => (item.attempts ?? 0) < 3);

      if (
        isSyncingRef.current ||
        !navigator.onLine ||
        !current.supabaseConfig.url.trim() ||
        !current.supabaseConfig.anonKey.trim() ||
        !hasWork
      ) {
        return { synced: 0, failed: 0, firstError: null };
      }

      const sentAtById = new Map(current.syncQueue.map((q) => [q.id, q.createdAt]));
      isSyncingRef.current = true;
      setIsSyncing(true);
      try {
        const { syncedIds, errors } = await processSyncQueue(current, includeExhausted);
        const errorEntries = Object.values(errors);
        if (syncedIds.length > 0 || errorEntries.length > 0) {
          commitState((prev) => ({
            ...prev,
            syncQueue: prev.syncQueue
              .filter((item) => {
                if (!syncedIds.includes(item.id)) return true;
                // Keep item if it was modified again while sync was in-flight
                return sentAtById.get(item.id) !== item.createdAt;
              })
              .map((item) => {
                if (!errors[item.id]) return item;
                const nextAttempts = includeExhausted && (item.attempts ?? 0) >= 3
                  ? 3
                  : (item.attempts ?? 0) + 1;
                return { ...item, attempts: nextAttempts, lastError: errors[item.id] };
              }),
            supabaseConfig: {
              ...prev.supabaseConfig,
              lastSyncedAt:
                syncedIds.length > 0
                  ? new Date().toISOString()
                  : prev.supabaseConfig.lastSyncedAt,
            },
          }));
        }
        if (syncedIds.length > 0) {
          setLastSyncMessage(`${syncedIds.length} pembaruan tersinkron ke Supabase Cloud.`);
        }
        return {
          synced: syncedIds.length,
          failed: errorEntries.length,
          firstError: errorEntries[0] ?? null,
        };
      } finally {
        isSyncingRef.current = false;
        setIsSyncing(false);
      }
    },
    [commitState]
  );

  const triggerSyncNow = useCallback(async () => {
    return runSyncQueue(true);
  }, [runSyncQueue]);

  const refreshFromCloud = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    if (stateRef.current.syncQueue.length > 0) {
      await runSyncQueue(true);
    }
    return pullFromCloudSafe();
  }, [runSyncQueue, pullFromCloudSafe]);

  const clearFailedSyncItems = useCallback(() => {
    commitState((prev) => ({
      ...prev,
      syncQueue: prev.syncQueue.filter((item) => !item.lastError && (item.attempts ?? 0) < 3),
    }));
  }, [commitState]);

  const removeSyncQueueItem = useCallback(
    (itemId: string) => {
      commitState((prev) => ({
        ...prev,
        syncQueue: prev.syncQueue.filter((item) => item.id !== itemId),
      }));
    },
    [commitState]
  );

  // Fast debounced push with exponential backoff; stops retrying automatically after 3 failed attempts
  useEffect(() => {
    const retryableItems = state.syncQueue.filter((item) => (item.attempts ?? 0) < 3);
    if (
      !isOnline ||
      !state.supabaseConfig.autoSync ||
      !state.supabaseConfig.url.trim() ||
      !state.supabaseConfig.anonKey.trim() ||
      retryableItems.length === 0 ||
      isSyncing
    ) {
      return;
    }

    const maxAttempts = retryableItems.reduce(
      (max, item) => Math.max(max, item.attempts ?? 0),
      0
    );
    const delayMs = maxAttempts === 0 ? 1000 : maxAttempts === 1 ? 5000 : 15000;

    if (autoPushTimerRef.current) {
      window.clearTimeout(autoPushTimerRef.current);
    }
    autoPushTimerRef.current = window.setTimeout(() => {
      void runSyncQueue(false);
    }, delayMs);
    return () => {
      if (autoPushTimerRef.current) {
        window.clearTimeout(autoPushTimerRef.current);
      }
    };
  }, [
    isOnline,
    isSyncing,
    state.syncQueue,
    state.supabaseConfig.autoSync,
    state.supabaseConfig.url,
    state.supabaseConfig.anonKey,
    runSyncQueue,
  ]);

  // Initial pull from Cloud on startup + Realtime + focus/visibility wake-up + polling
  useEffect(() => {
    if (
      !isOnline ||
      !state.supabaseConfig.url.trim() ||
      !state.supabaseConfig.anonKey.trim()
    ) {
      return;
    }

    // Initial sync when student/proctor opens the app
    void (async () => {
      if (stateRef.current.syncQueue.some((item) => (item.attempts ?? 0) < 3)) {
        await runSyncQueue(false);
      }
      await pullFromCloudSafe();
    })();

    const unsubRealtime = subscribeToCloudChanges(state.supabaseConfig, () => {
      void pullFromCloudSafe();
    });

    const handleResumePull = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastPullAtRef.current < 2000) return;
      if (navigator.onLine && !isSyncingRef.current) {
        void pullFromCloudSafe();
      }
    };
    document.addEventListener('visibilitychange', handleResumePull);
    window.addEventListener('focus', handleResumePull);

    // Periodic fallback pull every 8s when tab is visible in case Realtime isn't active on mobile
    const fallbackTimer = window.setInterval(() => {
      if (
        document.visibilityState === 'visible' &&
        navigator.onLine &&
        !isSyncingRef.current
      ) {
        void pullFromCloudSafe();
      }
    }, 8000);

    return () => {
      unsubRealtime();
      document.removeEventListener('visibilitychange', handleResumePull);
      window.removeEventListener('focus', handleResumePull);
      window.clearInterval(fallbackTimer);
    };
  }, [
    isOnline,
    state.supabaseConfig.url,
    state.supabaseConfig.anonKey,
    pullFromCloudSafe,
    runSyncQueue,
  ]);

  // Monitor real browser network state and auto-flush local queue when back online
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (stateRef.current.supabaseConfig.autoSync) {
        void triggerSyncNow().then(() => pullFromCloudSafe());
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [triggerSyncNow, pullFromCloudSafe]);

  const replaceFullState = useCallback(
    (nextState: DatabaseState) => {
      saveLocalState(nextState, true);
      stateRef.current = nextState;
      setState(nextState);
    },
    []
  );

  const updateSchoolProfile = useCallback(
    (patch: Partial<SchoolProfile>) => {
      commitState((prev) => {
        const updated: SchoolProfile = {
          ...prev.schoolProfile,
          ...patch,
          updatedAt: new Date().toISOString(),
        };
        return {
          ...prev,
          schoolProfile: updated,
          syncQueue: enqueueSyncItem(prev.syncQueue, 'school_profile', 'upsert', updated.id),
        };
      });
    },
    [commitState]
  );

  const updateSupabaseConfig = useCallback(
    (patch: Partial<SupabaseConfig>) => {
      commitState((prev) => ({
        ...prev,
        supabaseConfig: {
          ...prev.supabaseConfig,
          ...patch,
        },
      }));
    },
    [commitState]
  );

  const addStudent = useCallback(
    (student: Omit<Student, 'id' | 'createdAt'>) => {
      const code = student.participantNumber.trim().toUpperCase();
      const exists = stateRef.current.students.some(
        (s) => s.participantNumber.toUpperCase() === code
      );
      if (exists) {
        return { ok: false, error: `Nomor peserta ${code} sudah terdaftar.` };
      }
      const record: Student = {
        id: `std-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        participantNumber: code,
        fullName: student.fullName.trim(),
        className: student.className.trim() || 'Umum',
        createdAt: new Date().toISOString(),
      };
      commitState((prev) => ({
        ...prev,
        students: [record, ...prev.students],
        syncQueue: enqueueSyncItem(prev.syncQueue, 'student', 'upsert', record.id),
      }));
      return { ok: true };
    },
    [commitState]
  );

  const bulkAddStudents = useCallback(
    (list: Omit<Student, 'id' | 'createdAt'>[]) => {
      let added = 0;
      let duplicates = 0;
      commitState((prev) => {
        const existingNumbers = new Set(
          prev.students.map((s) => s.participantNumber.toUpperCase())
        );
        const newStudents: Student[] = [];
        let queue = prev.syncQueue;

        for (const item of list) {
          const code = item.participantNumber.trim().toUpperCase();
          if (!code || existingNumbers.has(code)) {
            duplicates += 1;
            continue;
          }
          existingNumbers.add(code);
          const record: Student = {
            id: `std-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            participantNumber: code,
            fullName: item.fullName.trim(),
            className: item.className.trim() || 'Umum',
            createdAt: new Date().toISOString(),
          };
          newStudents.push(record);
          queue = enqueueSyncItem(queue, 'student', 'upsert', record.id);
          added += 1;
        }

        return {
          ...prev,
          students: [...newStudents, ...prev.students],
          syncQueue: queue,
        };
      });
      return { added, duplicates };
    },
    [commitState]
  );

  const deleteStudent = useCallback(
    (studentId: string) => {
      commitState((prev) => ({
        ...prev,
        students: prev.students.filter((s) => s.id !== studentId),
        syncQueue: enqueueSyncItem(prev.syncQueue, 'student', 'delete', studentId),
      }));
    },
    [commitState]
  );

  const upsertSubject = useCallback(
    (subject: Omit<Subject, 'id' | 'updatedAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const id = subject.id || `subj-${Date.now()}`;
      const record: Subject = {
        id,
        code: subject.code.trim().toUpperCase(),
        name: subject.name.trim(),
        durationMinutes: Math.max(5, Number(subject.durationMinutes) || 60),
        isActive: subject.isActive,
        description: subject.description?.trim(),
        updatedAt: now,
      };
      commitState((prev) => {
        const exists = prev.subjects.some((s) => s.id === id);
        return {
          ...prev,
          subjects: exists
            ? prev.subjects.map((s) => (s.id === id ? record : s))
            : [...prev.subjects, record],
          syncQueue: enqueueSyncItem(prev.syncQueue, 'subject', 'upsert', id),
        };
      });
    },
    [commitState]
  );

  const toggleSubjectActive = useCallback(
    (subjectId: string) => {
      commitState((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) =>
          s.id === subjectId
            ? { ...s, isActive: !s.isActive, updatedAt: new Date().toISOString() }
            : s
        ),
        syncQueue: enqueueSyncItem(prev.syncQueue, 'subject', 'upsert', subjectId),
      }));
    },
    [commitState]
  );

  const deleteSubject = useCallback(
    (subjectId: string) => {
      commitState((prev) => ({
        ...prev,
        subjects: prev.subjects.filter((s) => s.id !== subjectId),
        questions: prev.questions.filter((q) => q.subjectId !== subjectId),
        syncQueue: enqueueSyncItem(prev.syncQueue, 'subject', 'delete', subjectId),
      }));
    },
    [commitState]
  );

  const upsertQuestion = useCallback(
    (question: Omit<Question, 'id' | 'updatedAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const id = question.id || `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const record: Question = {
        id,
        subjectId: question.subjectId,
        orderIndex: question.orderIndex,
        questionType: question.questionType ?? 'multiple_choice',
        prompt: question.prompt,
        imageUrl: question.imageUrl?.trim() || undefined,
        options: question.options,
        correctOption: question.correctOption,
        essayAnswerKey: question.essayAnswerKey?.trim() || undefined,
        weight: Math.max(1, Number(question.weight) || 10),
        updatedAt: now,
      };
      commitState((prev) => {
        const exists = prev.questions.some((q) => q.id === id);
        return {
          ...prev,
          questions: exists
            ? prev.questions.map((q) => (q.id === id ? record : q))
            : [...prev.questions, record],
          syncQueue: enqueueSyncItem(prev.syncQueue, 'question', 'upsert', id),
        };
      });
    },
    [commitState]
  );

  const bulkAddQuestions = useCallback(
    (
      subjectId: string,
      drafts: Omit<Question, 'id' | 'subjectId' | 'orderIndex' | 'updatedAt'>[]
    ): number => {
      let addedCount = 0;
      const now = new Date().toISOString();
      commitState((prev) => {
        const existingMaxOrder = prev.questions
          .filter((q) => q.subjectId === subjectId)
          .reduce((max, q) => Math.max(max, q.orderIndex), 0);

        let queue = prev.syncQueue;
        const created: Question[] = drafts.map((d, idx) => {
          const id = `q-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
          queue = enqueueSyncItem(queue, 'question', 'upsert', id);
          addedCount += 1;
          return {
            id,
            subjectId,
            orderIndex: existingMaxOrder + idx + 1,
            questionType: d.questionType ?? 'multiple_choice',
            prompt: d.prompt,
            imageUrl: d.imageUrl?.trim() || undefined,
            options: d.options,
            correctOption: d.correctOption,
            essayAnswerKey: d.essayAnswerKey?.trim() || undefined,
            weight: Math.max(1, Number(d.weight) || 20),
            updatedAt: now,
          };
        });

        return {
          ...prev,
          questions: [...prev.questions, ...created],
          syncQueue: queue,
        };
      });
      return addedCount;
    },
    [commitState]
  );

  const deleteQuestion = useCallback(
    (questionId: string) => {
      commitState((prev) => ({
        ...prev,
        questions: prev.questions.filter((q) => q.id !== questionId),
        syncQueue: enqueueSyncItem(prev.syncQueue, 'question', 'delete', questionId),
      }));
    },
    [commitState]
  );

  const startOrResumeSession = useCallback(
    (student: Student, subject: Subject): ExamSession => {
      const existing = stateRef.current.sessions.find(
        (s) =>
          s.participantNumber.toUpperCase() === student.participantNumber.toUpperCase() &&
          s.subjectId === subject.id
      );
      if (existing) {
        return existing;
      }
      const subjectQuestions = stateRef.current.questions.filter(
        (q) => q.subjectId === subject.id
      );
      const maxScore = subjectQuestions.reduce((sum, q) => sum + (q.weight || 1), 0);
      const now = new Date().toISOString();
      const session: ExamSession = {
        id: `ses-${student.participantNumber}-${subject.id}`,
        participantNumber: student.participantNumber,
        studentName: student.fullName,
        className: student.className,
        subjectId: subject.id,
        subjectName: subject.name,
        startedAt: now,
        status: 'in_progress',
        answers: {},
        essayAnswers: {},
        essayScores: {},
        essayFeedback: {},
        doubtfulQuestionIds: [],
        violations: [],
        score: 0,
        maxScore,
        percentage: 0,
        updatedAt: now,
      };
      commitState((prev) => ({
        ...prev,
        sessions: [session, ...prev.sessions],
        syncQueue: enqueueSyncItem(prev.syncQueue, 'session', 'upsert', session.id),
      }));
      return session;
    },
    [commitState]
  );

  const saveAnswerLocalFirst = useCallback(
    (sessionId: string, questionId: string, option: OptionKey) => {
      commitState((prev) => {
        const target = prev.sessions.find((s) => s.id === sessionId);
        if (!target || target.status !== 'in_progress') return prev;
        const subjectQuestions = prev.questions.filter((q) => q.subjectId === target.subjectId);
        const nextAnswers = { ...target.answers, [questionId]: option };
        const computed = computeSessionScore(nextAnswers, target.essayScores, subjectQuestions);
        const updated: ExamSession = {
          ...target,
          answers: nextAnswers,
          ...computed,
          updatedAt: new Date().toISOString(),
        };
        return {
          ...prev,
          sessions: prev.sessions.map((s) => (s.id === sessionId ? updated : s)),
          syncQueue: enqueueSyncItem(prev.syncQueue, 'session', 'upsert', sessionId),
        };
      });
    },
    [commitState]
  );

  const saveEssayAnswerLocalFirst = useCallback(
    (sessionId: string, questionId: string, text: string) => {
      commitState((prev) => {
        const target = prev.sessions.find((s) => s.id === sessionId);
        if (!target || target.status !== 'in_progress') return prev;
        const subjectQuestions = prev.questions.filter((q) => q.subjectId === target.subjectId);
        const nextEssayAnswers = { ...(target.essayAnswers ?? {}), [questionId]: text };
        const computed = computeSessionScore(target.answers, target.essayScores, subjectQuestions);
        const updated: ExamSession = {
          ...target,
          essayAnswers: nextEssayAnswers,
          ...computed,
          updatedAt: new Date().toISOString(),
        };
        return {
          ...prev,
          sessions: prev.sessions.map((s) => (s.id === sessionId ? updated : s)),
          syncQueue: enqueueSyncItem(prev.syncQueue, 'session', 'upsert', sessionId),
        };
      });
    },
    [commitState]
  );

  const gradeEssayAnswers = useCallback(
    (
      sessionId: string,
      essayScores: Record<string, number>,
      essayFeedback?: Record<string, string>
    ) => {
      commitState((prev) => {
        const target = prev.sessions.find((s) => s.id === sessionId);
        if (!target) return prev;
        const subjectQuestions = prev.questions.filter((q) => q.subjectId === target.subjectId);

        const normalizedScores: Record<string, number> = { ...(target.essayScores ?? {}) };
        for (const q of subjectQuestions) {
          if (!isEssayQuestion(q)) continue;
          if (Object.prototype.hasOwnProperty.call(essayScores, q.id)) {
            const raw = essayScores[q.id];
            if (typeof raw === 'number' && Number.isFinite(raw)) {
              normalizedScores[q.id] = clampEssayScore(raw, q.weight || 1);
            }
          }
        }

        const normalizedFeedback: Record<string, string> = {
          ...(target.essayFeedback ?? {}),
        };
        if (essayFeedback) {
          for (const [qId, note] of Object.entries(essayFeedback)) {
            const trimmed = note.trim();
            if (trimmed) {
              normalizedFeedback[qId] = trimmed;
            } else {
              delete normalizedFeedback[qId];
            }
          }
        }

        const computed = computeSessionScore(
          target.answers,
          normalizedScores,
          subjectQuestions
        );
        const updated: ExamSession = {
          ...target,
          essayScores: normalizedScores,
          essayFeedback: normalizedFeedback,
          ...computed,
          updatedAt: new Date().toISOString(),
        };
        return {
          ...prev,
          sessions: prev.sessions.map((s) => (s.id === sessionId ? updated : s)),
          syncQueue: enqueueSyncItem(prev.syncQueue, 'session', 'upsert', sessionId),
        };
      });
    },
    [commitState]
  );

  const toggleDoubtfulLocalFirst = useCallback(
    (sessionId: string, questionId: string) => {
      commitState((prev) => {
        const target = prev.sessions.find((s) => s.id === sessionId);
        if (!target || target.status !== 'in_progress') return prev;
        const isDoubtful = target.doubtfulQuestionIds.includes(questionId);
        const nextDoubtful = isDoubtful
          ? target.doubtfulQuestionIds.filter((id) => id !== questionId)
          : [...target.doubtfulQuestionIds, questionId];
        const updated: ExamSession = {
          ...target,
          doubtfulQuestionIds: nextDoubtful,
          updatedAt: new Date().toISOString(),
        };
        return {
          ...prev,
          sessions: prev.sessions.map((s) => (s.id === sessionId ? updated : s)),
          syncQueue: enqueueSyncItem(prev.syncQueue, 'session', 'upsert', sessionId),
        };
      });
    },
    [commitState]
  );

  const recordViolationLocalFirst = useCallback(
    (sessionId: string, reason: string, awaySeconds?: number): ExamSession | null => {
      let resultSession: ExamSession | null = null;
      commitState((prev) => {
        const target = prev.sessions.find((s) => s.id === sessionId);
        if (!target || target.status !== 'in_progress') return prev;
        const log: ViolationLog = {
          id: `vio-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          timestamp: new Date().toISOString(),
          reason,
          awaySeconds,
        };
        const nextViolations = [...target.violations, log];
        const reachedLimit = nextViolations.length >= 3;
        const subjectQuestions = prev.questions.filter((q) => q.subjectId === target.subjectId);
        const computed = computeSessionScore(target.answers, target.essayScores, subjectQuestions);
        const now = new Date().toISOString();

        const updated: ExamSession = {
          ...target,
          violations: nextViolations,
          ...computed,
          status: reachedLimit ? 'locked' : 'in_progress',
          submittedAt: reachedLimit ? now : target.submittedAt,
          submittedReason: reachedLimit ? 'auto_violation' : target.submittedReason,
          updatedAt: now,
        };
        resultSession = updated;
        return {
          ...prev,
          sessions: prev.sessions.map((s) => (s.id === sessionId ? updated : s)),
          syncQueue: enqueueSyncItem(prev.syncQueue, 'session', 'upsert', sessionId),
        };
      });
      if (resultSession && (resultSession as ExamSession).status === 'locked') {
        window.setTimeout(() => {
          void triggerSyncNow();
        }, 60);
      }
      return resultSession;
    },
    [commitState, triggerSyncNow]
  );

  const submitExamSession = useCallback(
    (
      sessionId: string,
      reason: 'manual' | 'timeout' | 'auto_violation'
    ): ExamSession | null => {
      let resultSession: ExamSession | null = null;
      commitState((prev) => {
        const target = prev.sessions.find((s) => s.id === sessionId);
        if (!target) return prev;
        const subjectQuestions = prev.questions.filter((q) => q.subjectId === target.subjectId);
        const computed = computeSessionScore(target.answers, target.essayScores, subjectQuestions);
        const now = new Date().toISOString();
        const updated: ExamSession = {
          ...target,
          ...computed,
          status: reason === 'auto_violation' ? 'locked' : 'submitted',
          submittedAt: now,
          submittedReason: reason,
          updatedAt: now,
        };
        resultSession = updated;
        return {
          ...prev,
          sessions: prev.sessions.map((s) => (s.id === sessionId ? updated : s)),
          syncQueue: enqueueSyncItem(prev.syncQueue, 'session', 'upsert', sessionId),
        };
      });
      window.setTimeout(() => {
        void triggerSyncNow();
      }, 60);
      return resultSession;
    },
    [commitState, triggerSyncNow]
  );

  const resetStudentSession = useCallback(
    (sessionId: string) => {
      commitState((prev) => ({
        ...prev,
        sessions: prev.sessions.filter((s) => s.id !== sessionId),
        syncQueue: enqueueSyncItem(prev.syncQueue, 'session', 'delete', sessionId),
      }));
    },
    [commitState]
  );

  return (
    <CbtContext.Provider
      value={{
        state,
        isOnline,
        isSyncing,
        lastSyncMessage,
        syncError,
        triggerSyncNow,
        refreshFromCloud,
        clearFailedSyncItems,
        removeSyncQueueItem,
        replaceFullState,
        updateSchoolProfile,
        updateSupabaseConfig,
        addStudent,
        bulkAddStudents,
        deleteStudent,
        upsertSubject,
        toggleSubjectActive,
        deleteSubject,
        upsertQuestion,
        bulkAddQuestions,
        deleteQuestion,
        startOrResumeSession,
        saveAnswerLocalFirst,
        saveEssayAnswerLocalFirst,
        gradeEssayAnswers,
        toggleDoubtfulLocalFirst,
        recordViolationLocalFirst,
        submitExamSession,
        resetStudentSession,
      }}
    >
      {children}
    </CbtContext.Provider>
  );
};

export function useCbt(): CbtContextValue {
  const ctx = useContext(CbtContext);
  if (!ctx) throw new Error('useCbt must be used inside CbtProvider');
  return ctx;
}
