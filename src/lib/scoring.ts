import { ExamSession, OptionKey, Question } from '../types/cbt';

export function isEssayQuestion(question: Question): boolean {
  const rawType = String(question.questionType ?? '').trim().toLowerCase();
  if (rawType === 'essay' || rawType === 'uraian' || rawType === 'isian') {
    return true;
  }
  const opts = question.options;
  const hasAnyOption = Boolean(
    opts?.A?.trim() ||
      opts?.B?.trim() ||
      opts?.C?.trim() ||
      opts?.D?.trim() ||
      opts?.E?.trim()
  );
  return !hasAnyOption;
}

export function clampEssayScore(rawScore: number, maxWeight: number): number {
  const safeMax = Math.max(0, maxWeight || 0);
  if (!Number.isFinite(rawScore)) return 0;
  const clamped = Math.min(safeMax, Math.max(0, rawScore));
  return Math.round(clamped * 10) / 10;
}

export interface SessionScoreBreakdown {
  pgScore: number;
  pgMaxScore: number;
  essayScore: number;
  essayMaxScore: number;
  score: number;
  maxScore: number;
  percentage: number;
}

export function computeSessionTotals(
  answers: Record<string, OptionKey>,
  essayScores: Record<string, number> | undefined,
  questions: Question[]
): SessionScoreBreakdown {
  let pgScore = 0;
  let pgMaxScore = 0;
  let essayScore = 0;
  let essayMaxScore = 0;

  for (const q of questions) {
    const w = Math.max(1, q.weight || 1);
    if (isEssayQuestion(q)) {
      essayMaxScore += w;
      const given = essayScores?.[q.id];
      if (typeof given === 'number' && Number.isFinite(given)) {
        essayScore += clampEssayScore(given, w);
      }
    } else {
      pgMaxScore += w;
      if (answers[q.id] === q.correctOption) {
        pgScore += w;
      }
    }
  }

  const score = Math.round((pgScore + essayScore) * 10) / 10;
  const maxScore = pgMaxScore + essayMaxScore;
  const percentage = maxScore > 0 ? Math.round((score / maxScore) * 1000) / 10 : 0;

  return {
    pgScore,
    pgMaxScore,
    essayScore,
    essayMaxScore,
    score,
    maxScore,
    percentage,
  };
}

export interface SessionEssayStatus extends SessionScoreBreakdown {
  hasEssay: boolean;
  totalEssay: number;
  gradedEssay: number;
  needsManualGrading: boolean;
  allEssayGraded: boolean;
}

export function getSessionEssayStatus(
  session: ExamSession,
  subjectQuestions: Question[]
): SessionEssayStatus {
  const essayQuestions = subjectQuestions.filter(isEssayQuestion);
  const totalEssay = essayQuestions.length;
  const gradedEssay = essayQuestions.filter(
    (q) =>
      typeof session.essayScores?.[q.id] === 'number' &&
      Number.isFinite(session.essayScores[q.id])
  ).length;

  const breakdown = computeSessionTotals(
    session.answers,
    session.essayScores,
    subjectQuestions
  );

  // Use stored values when subjectQuestions is unavailable/empty
  const effectiveBreakdown: SessionScoreBreakdown =
    subjectQuestions.length > 0
      ? breakdown
      : {
          pgScore: session.score,
          pgMaxScore: session.maxScore,
          essayScore: 0,
          essayMaxScore: 0,
          score: session.score,
          maxScore: session.maxScore,
          percentage: session.percentage,
        };

  return {
    ...effectiveBreakdown,
    hasEssay: totalEssay > 0,
    totalEssay,
    gradedEssay,
    needsManualGrading: totalEssay > 0 && gradedEssay < totalEssay,
    allEssayGraded: totalEssay > 0 && gradedEssay === totalEssay,
  };
}

export function isQuestionAnswered(
  session: ExamSession,
  question: Question
): boolean {
  if (isEssayQuestion(question)) {
    return (session.essayAnswers?.[question.id] ?? '').trim().length > 0;
  }
  return Boolean(session.answers[question.id]);
}

export function countAnsweredQuestions(
  session: ExamSession,
  subjectQuestions: Question[]
): number {
  return subjectQuestions.filter((q) => isQuestionAnswered(session, q)).length;
}
