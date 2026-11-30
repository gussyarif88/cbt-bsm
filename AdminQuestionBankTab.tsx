import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  Check,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useCbt } from '../../context/CbtContext';
import {
  ParsedQuestionDraft,
  QuestionImportResult,
  downloadQuestionTemplateExcel,
  parseQuestionsFromFile,
} from '../../lib/questionImporter';
import { OptionKey, Question, QuestionType } from '../../types/cbt';
import { isEssayQuestion } from '../../lib/scoring';
import { LatexBuilderModal } from '../LatexBuilderModal';
import { MathContent } from '../MathContent';

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D', 'E'];

type LatexTarget = 'prompt' | 'essayKey' | OptionKey;

export const AdminQuestionBankTab: React.FC = () => {
  const { state, upsertQuestion, bulkAddQuestions, deleteQuestion } = useCbt();
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    state.subjects[0]?.id ?? ''
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [questionType, setQuestionType] = useState<QuestionType>('multiple_choice');
  const [prompt, setPrompt] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [options, setOptions] = useState<Record<OptionKey, string>>({
    A: '',
    B: '',
    C: '',
    D: '',
    E: '',
  });
  const [correctOption, setCorrectOption] = useState<OptionKey>('A');
  const [essayAnswerKey, setEssayAnswerKey] = useState('');
  const [weight, setWeight] = useState(20);
  const [latexModalTarget, setLatexModalTarget] = useState<LatexTarget | null>(null);
  const [formMsg, setFormMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Multi-format Import (PDF, Word, Excel) state
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [importPreview, setImportPreview] = useState<{
    fileName: string;
    result: QuestionImportResult;
    drafts: ParsedQuestionDraft[];
  } | null>(null);
  const [showFormatGuide, setShowFormatGuide] = useState(false);

  const subjectQuestions = useMemo(
    () =>
      state.questions
        .filter((q) => q.subjectId === selectedSubjectId)
        .sort((a, b) => a.orderIndex - b.orderIndex),
    [state.questions, selectedSubjectId]
  );

  const resetForm = () => {
    setEditingId(null);
    setQuestionType('multiple_choice');
    setPrompt('');
    setImageUrl('');
    setOptions({ A: '', B: '', C: '', D: '', E: '' });
    setCorrectOption('A');
    setEssayAnswerKey('');
    setWeight(20);
  };

  const handleEdit = (q: Question) => {
    setEditingId(q.id);
    setQuestionType(isEssayQuestion(q) ? 'essay' : 'multiple_choice');
    setPrompt(q.prompt);
    setImageUrl(q.imageUrl ?? '');
    setOptions({
      A: q.options?.A ?? '',
      B: q.options?.B ?? '',
      C: q.options?.C ?? '',
      D: q.options?.D ?? '',
      E: q.options?.E ?? '',
    });
    setCorrectOption(q.correctOption ?? 'A');
    setEssayAnswerKey(q.essayAnswerKey ?? '');
    setWeight(q.weight);
    setFormMsg(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubjectId) return;
    if (questionType === 'multiple_choice') {
      if (!prompt.trim() || !options.A.trim() || !options.B.trim()) {
        setFormMsg({
          type: 'err',
          text: 'Teks soal serta minimal opsi A dan B wajib diisi untuk soal Pilihan Ganda.',
        });
        return;
      }
    } else if (!prompt.trim()) {
      setFormMsg({
        type: 'err',
        text: 'Pertanyaan soal essay wajib diisi.',
      });
      return;
    }

    const existing = editingId
      ? state.questions.find((q) => q.id === editingId)
      : undefined;

    upsertQuestion({
      id: editingId ?? undefined,
      subjectId: selectedSubjectId,
      orderIndex: existing ? existing.orderIndex : subjectQuestions.length + 1,
      questionType,
      prompt: prompt.trim(),
      imageUrl: imageUrl.trim() || undefined,
      options:
        questionType === 'essay'
          ? { A: '', B: '', C: '', D: '', E: '' }
          : options,
      correctOption: questionType === 'essay' ? 'A' : correctOption,
      essayAnswerKey:
        questionType === 'essay' ? essayAnswerKey.trim() || undefined : undefined,
      weight,
    });
    resetForm();
    setFormMsg({
      type: 'ok',
      text: editingId
        ? 'Butir soal berhasil diperbarui dan disimpan di lokal.'
        : `Butir soal ${questionType === 'essay' ? 'Essay' : 'Pilihan Ganda'} baru berhasil ditambahkan ke Bank Soal.`,
    });
  };

  const handleInsertLatex = (snippet: string) => {
    if (!latexModalTarget) return;
    if (latexModalTarget === 'prompt') {
      setPrompt((prev) => (prev ? `${prev} ${snippet}` : snippet));
    } else if (latexModalTarget === 'essayKey') {
      setEssayAnswerKey((prev) => (prev ? `${prev} ${snippet}` : snippet));
    } else {
      setOptions((prev) => ({
        ...prev,
        [latexModalTarget]: prev[latexModalTarget]
          ? `${prev[latexModalTarget]} ${snippet}`
          : snippet,
      }));
    }
  };

  const handleFileImportChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsParsingFile(true);
    setFormMsg(null);
    try {
      const result = await parseQuestionsFromFile(file);
      setImportPreview({
        fileName: file.name,
        result,
        drafts: result.drafts,
      });
    } catch (err) {
      setFormMsg({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal memproses file soal. Pastikan format PDF/Word/Excel valid.',
      });
    } finally {
      setIsParsingFile(false);
      if (importInputRef.current) importInputRef.current.value = '';
    }
  };

  const handleConfirmImport = () => {
    if (!importPreview || !selectedSubjectId) return;
    const chosen = importPreview.drafts.filter((d) => d.selected);
    if (chosen.length === 0) return;

    const count = bulkAddQuestions(
      selectedSubjectId,
      chosen.map((d) => ({
        questionType: d.questionType,
        prompt: d.prompt,
        imageUrl: d.imageUrl,
        options:
          d.questionType === 'essay'
            ? { A: '', B: '', C: '', D: '', E: '' }
            : d.options,
        correctOption: d.correctOption,
        essayAnswerKey: d.essayAnswerKey,
        weight: d.weight,
      }))
    );

    setImportPreview(null);
    setFormMsg({
      type: 'ok',
      text: `${count} butir soal dari "${importPreview.fileName}" berhasil diimpor ke Bank Soal dan disimpan ke penyimpanan lokal.`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Bank Soal & Editor KaTeX</h2>
          <p className="text-xs text-slate-500 mt-1">
            Kelola soal manual atau impor massal dari file <strong>PDF (.pdf)</strong>, <strong>Word (.docx)</strong>, dan <strong>Excel (.xlsx/.xls/.csv)</strong>.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <label className="text-xs font-semibold text-slate-600">Mata Pelajaran:</label>
          <select
            value={selectedSubjectId}
            onChange={(e) => {
              setSelectedSubjectId(e.target.value);
              resetForm();
              setFormMsg(null);
            }}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 neu-inset rounded-xl"
          >
            {state.subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.code} — {sub.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Multi-Format Question Import Bar (PDF, Word, Excel) */}
      <div className="neu-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-800">
              Impor Bank Soal (PDF, Word, Excel)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Unggah file soal berformat <span className="font-mono">.pdf</span>,{' '}
              <span className="font-mono">.docx</span>, atau{' '}
              <span className="font-mono">.xlsx/.xls/.csv</span> untuk mengekstrak butir soal secara otomatis.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowFormatGuide((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold neu-btn rounded-full"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{showFormatGuide ? 'Tutup Panduan' : 'Panduan Format Word/PDF'}</span>
            </button>

            <button
              type="button"
              onClick={downloadQuestionTemplateExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold neu-btn rounded-full"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Template Excel</span>
            </button>

            <input
              ref={importInputRef}
              type="file"
              accept=".pdf,.docx,.xlsx,.xls,.csv,.txt"
              onChange={handleFileImportChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              disabled={isParsingFile || !selectedSubjectId}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold cbt-btn-primary rounded-full disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>
                {isParsingFile
                  ? 'Membaca File Soal...'
                  : 'Impor File (PDF / Word / Excel)'}
              </span>
            </button>
          </div>
        </div>

        {showFormatGuide && (
          <div className="p-4 neu-inset rounded-2xl text-xs text-slate-700 space-y-2.5">
            <div className="font-bold text-slate-800">
              Format Penulisan Soal di Word (.docx) atau PDF (.pdf):
            </div>
            <pre className="p-3.5 neu-card-sm font-mono text-[11px] text-slate-800 overflow-x-auto leading-relaxed">
{`1. Berapakah hasil dari $\\int_0^2 3x^2\\,dx$?
A. 6
B. 8
C. 10
D. 12
E. 14
Kunci: B
Bobot: 20

2. Jelaskan langkah menentukan turunan pertama dari $f(x) = x^3 - 3x$!
Tipe: Essay
Pedoman: Gunakan aturan pangkat untuk memperoleh $f'(x) = 3x^2 - 3$.
Bobot: 30`}
            </pre>
            <p className="text-slate-500">
              Untuk file Excel (.xlsx), unduh <strong>Template Excel</strong> agar kolom{' '}
              <code className="font-mono">Jenis Soal</code> (PG / Essay),{' '}
              <code className="font-mono">Pertanyaan</code>,{' '}
              <code className="font-mono">Opsi A–E</code>,{' '}
              <code className="font-mono">Kunci Jawaban</code>,{' '}
              <code className="font-mono">Pedoman Essay</code>, dan{' '}
              <code className="font-mono">Bobot</code> terbaca otomatis.
            </p>
          </div>
        )}
      </div>

      {/* Question Editor Form */}
      <form
        onSubmit={handleSave}
        className="neu-card p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b neu-divider pb-3">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">
              {editingId ? 'Edit Butir Soal' : 'Tambah Soal Manual'}
            </h3>
            <div
              className="inline-flex items-center gap-1 p-1 neu-inset rounded-xl"
              role="group"
              aria-label="Jenis soal"
            >
              <button
                type="button"
                onClick={() => setQuestionType('multiple_choice')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  questionType === 'multiple_choice'
                    ? 'neu-pill-active'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Pilihan Ganda (A–E)
              </button>
              <button
                type="button"
                onClick={() => setQuestionType('essay')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  questionType === 'essay'
                    ? 'neu-pill-active'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Essay / Uraian
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setLatexModalTarget('prompt')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold neu-btn rounded-full"
          >
            <Calculator className="w-3.5 h-3.5 cbt-text-primary" />
            <span>Buka Pembuat Rumus LaTeX</span>
          </button>
        </div>

        {formMsg && (
          <div
            className={`p-3.5 rounded-2xl neu-inset text-xs font-semibold ${
              formMsg.type === 'ok' ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formMsg.text}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Pertanyaan Soal (Gunakan $...$ untuk rumus inline atau $$...$$ untuk blok)
              </label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={4}
                placeholder="Contoh: Hitunglah nilai $\int_0^2 3x^2\,dx$ ..."
                className="w-full px-4 py-3 text-sm text-slate-800 placeholder:text-slate-400 neu-inset rounded-2xl"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-8">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  URL Gambar Pendukung (Opsional)
                </label>
                <div className="relative">
                  <ImageIcon className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... atau /src/assets/images/..."
                    className="w-full pl-9 pr-3.5 py-2.5 text-xs text-slate-700 placeholder:text-slate-400 neu-inset rounded-xl"
                  />
                </div>
              </div>
              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Bobot Nilai
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={weight}
                  onChange={(e) => setWeight(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 text-xs font-mono text-slate-800 neu-inset rounded-xl"
                />
              </div>
            </div>

            {/* Opsi A - E atau Pedoman Essay */}
            {questionType === 'multiple_choice' ? (
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-600">
                  Pilihan Jawaban (A–E) & Kunci Jawaban
                </div>
                {OPTION_KEYS.map((key) => {
                  const isCorrect = correctOption === key;
                  return (
                    <div key={key} className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setCorrectOption(key)}
                        title={`Tandai ${key} sebagai kunci jawaban`}
                        aria-label={`Tandai ${key} sebagai kunci jawaban`}
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all ${
                          isCorrect ? 'neu-radio-outer' : 'neu-radio-inner-empty'
                        }`}
                      >
                        {isCorrect && <span className="w-3 h-3 rounded-full neu-radio-dot" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCorrectOption(key)}
                        className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold font-mono shrink-0 ${
                          isCorrect ? 'cbt-btn-primary' : 'neu-icon-tile text-slate-700'
                        }`}
                      >
                        {key}
                      </button>
                      <input
                        type="text"
                        value={options[key]}
                        onChange={(e) =>
                          setOptions((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        placeholder={`Opsi ${key} (mendukung LaTeX $...$)`}
                        className="flex-1 px-3.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 neu-inset rounded-xl"
                      />
                      <button
                        type="button"
                        onClick={() => setLatexModalTarget(key)}
                        className="w-8 h-8 rounded-xl neu-icon-tile inline-flex items-center justify-center text-slate-600 hover:text-slate-900 shrink-0"
                        title={`Sisipkan rumus LaTeX ke opsi ${key}`}
                      >
                        <Calculator className="w-3.5 h-3.5 cbt-text-primary" />
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-slate-600">
                    Pedoman Penskoran / Kunci Jawaban Guru (Opsional, hanya tampil saat koreksi guru)
                  </label>
                  <button
                    type="button"
                    onClick={() => setLatexModalTarget('essayKey')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold neu-btn rounded-full"
                  >
                    <Calculator className="w-3 h-3 cbt-text-primary" />
                    <span>Rumus LaTeX</span>
                  </button>
                </div>
                <textarea
                  value={essayAnswerKey}
                  onChange={(e) => setEssayAnswerKey(e.target.value)}
                  rows={3}
                  placeholder="Contoh: Poin 10 jika menuliskan rumus turunan dengan benar, poin 10 untuk hasil akhir x = 1 dan x = -1..."
                  className="w-full px-4 py-3 text-xs text-slate-800 placeholder:text-slate-400 neu-inset rounded-2xl"
                />
                <p className="text-[11px] text-slate-500">
                  Soal Essay akan dijawab siswa dalam kotak uraian dan dinilai secara manual oleh guru di tab <strong>Rekap Nilai</strong>.
                </p>
              </div>
            )}
          </div>

          {/* Live KaTeX Preview Pane */}
          <div className="lg:col-span-5 neu-inset rounded-2xl p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Pratinjau Tampilan Siswa (KaTeX)
              </div>
              <span className="text-[11px] font-bold cbt-text-primary">
                {questionType === 'essay' ? 'Essay / Uraian' : 'Pilihan Ganda'}
              </span>
            </div>
            <div className="neu-card-sm p-4 space-y-3 min-h-[260px]">
              <div className="text-sm text-slate-800">
                {prompt.trim() ? (
                  <MathContent text={prompt} />
                ) : (
                  <span className="text-slate-400 text-xs">
                    Ketik soal untuk melihat pratinjau rumus secara langsung...
                  </span>
                )}
              </div>

              {imageUrl.trim() && (
                <img
                  src={imageUrl.trim()}
                  alt="Pratinjau gambar soal"
                  referrerPolicy="no-referrer"
                  className="max-h-40 rounded-xl border border-white/80 object-contain shadow-sm"
                />
              )}

              {questionType === 'multiple_choice' ? (
                <div className="space-y-1.5 pt-2.5 border-t neu-divider">
                  {OPTION_KEYS.map((key) =>
                    options[key].trim() ? (
                      <div
                        key={key}
                        className={`text-xs flex items-start gap-2 px-3 py-1.5 rounded-xl ${
                          correctOption === key
                            ? 'cbt-soft-active font-semibold text-slate-800'
                            : 'text-slate-700'
                        }`}
                      >
                        <span className="font-mono font-bold">{key}.</span>
                        <MathContent text={options[key]} />
                      </div>
                    ) : null
                  )}
                </div>
              ) : (
                <div className="space-y-2.5 pt-2.5 border-t neu-divider">
                  <div className="neu-inset rounded-xl p-3 text-xs text-slate-400 italic min-h-[72px]">
                    Kolom jawaban uraian siswa akan tampil di sini saat ujian berlangsung...
                  </div>
                  {essayAnswerKey.trim() && (
                    <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/70 text-xs text-slate-700 space-y-1">
                      <div className="font-bold text-amber-800 text-[11px]">
                        Pedoman Guru (Tersembunyi dari Siswa):
                      </div>
                      <MathContent text={essayAnswerKey} />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t neu-divider">
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 text-xs font-semibold neu-btn rounded-full"
            >
              Batal Edit
            </button>
          )}
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold cbt-btn-primary rounded-full"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{editingId ? 'Simpan Perubahan Soal' : 'Simpan Soal ke Bank'}</span>
          </button>
        </div>
      </form>

      {/* Questions List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">
            Daftar Butir Soal ({subjectQuestions.length})
          </h3>
          <span className="text-xs font-semibold text-slate-500 tabular-nums">
            Total Bobot:{' '}
            {subjectQuestions.reduce((acc, q) => acc + q.weight, 0)} poin
          </span>
        </div>

        {subjectQuestions.length === 0 ? (
          <div className="neu-card py-10 text-center text-xs text-slate-500">
            Belum ada soal pada mata pelajaran ini. Tambahkan manual atau impor file PDF/Word/Excel di atas.
          </div>
        ) : (
          <div className="space-y-4">
            {subjectQuestions.map((q, idx) => {
              const essay = isEssayQuestion(q);
              return (
                <div
                  key={q.id}
                  className="neu-card p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b neu-divider">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-bold text-slate-800 tabular-nums">
                        Soal #{idx + 1}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-bold ${
                          essay ? 'cbt-text-primary' : 'text-slate-600'
                        }`}
                      >
                        {essay ? 'Essay / Uraian' : 'Pilihan Ganda'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">Bobot {q.weight}</span>
                      <span aria-hidden="true">·</span>
                      {essay ? (
                        <span className="font-semibold text-amber-700">
                          Koreksi Manual Guru
                        </span>
                      ) : (
                        <span className="font-bold text-emerald-700">
                          Kunci: {q.correctOption}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleEdit(q)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold neu-btn rounded-full"
                      >
                        <Edit3 className="w-3.5 h-3.5 cbt-text-primary" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteQuestion(q.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-rose-700 neu-btn rounded-full"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>

                  <div className="text-sm text-slate-800">
                    <MathContent text={q.prompt} />
                  </div>

                  {q.imageUrl && (
                    <img
                      src={q.imageUrl}
                      alt={`Gambar soal ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="max-h-36 rounded-xl border border-white/80 object-contain shadow-sm"
                    />
                  )}

                  {essay ? (
                    q.essayAnswerKey ? (
                      <div className="p-3.5 neu-inset rounded-2xl text-xs text-slate-700 space-y-1">
                        <div className="font-bold text-slate-600 text-[11px]">
                          Pedoman Penskoran Guru:
                        </div>
                        <MathContent text={q.essayAnswerKey} />
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400 italic">
                        Penilaian manual oleh guru (tanpa pedoman tertulis).
                      </div>
                    )
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {OPTION_KEYS.map((key) =>
                        q.options[key]?.trim() ? (
                          <div
                            key={key}
                            className={`text-xs px-3 py-2 rounded-xl flex items-start gap-2 ${
                              q.correctOption === key
                                ? 'cbt-soft-active font-semibold text-slate-800'
                                : 'neu-inset text-slate-700'
                            }`}
                          >
                            <span className="font-mono font-bold">{key}.</span>
                            <MathContent text={q.options[key]} />
                          </div>
                        ) : null
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Import Preview Modal */}
      {importPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-4xl neu-card overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b neu-divider flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl neu-icon-tile inline-flex items-center justify-center shrink-0">
                    {importPreview.result.sourceType === 'excel' ? (
                      <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                    ) : (
                      <FileText className="w-4 h-4 cbt-text-primary" />
                    )}
                  </span>
                  <h3 className="text-base font-bold text-slate-800 truncate">
                    Pratinjau Impor Soal — {importPreview.fileName}
                  </h3>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Terdeteksi {importPreview.drafts.length} butir soal. Periksa kunci jawaban dan bobot sebelum menyimpan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="w-9 h-9 rounded-full neu-btn inline-flex items-center justify-center text-slate-500 hover:text-slate-800 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {importPreview.result.warnings.length > 0 && (
                <div className="p-3.5 neu-inset rounded-2xl space-y-1">
                  {importPreview.result.warnings.map((w, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 text-xs font-medium text-amber-800"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              {importPreview.drafts.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <p className="text-xs text-slate-600">
                    Tidak ada soal terstruktur yang berhasil diekstrak dari file ini.
                  </p>
                  {importPreview.result.rawExtractedText && (
                    <pre className="text-left p-3.5 neu-inset rounded-2xl text-[11px] font-mono max-h-48 overflow-y-auto text-slate-700">
                      {importPreview.result.rawExtractedText.slice(0, 1200)}
                    </pre>
                  )}
                </div>
              ) : (
                <div className="space-y-3.5">
                  {importPreview.drafts.map((draft, idx) => (
                    <div
                      key={draft.id}
                      className={`p-4 rounded-2xl space-y-3 transition-opacity ${
                        draft.selected ? 'neu-card-sm' : 'neu-inset opacity-60'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b neu-divider">
                        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.selected}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setImportPreview((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      drafts: prev.drafts.map((d) =>
                                        d.id === draft.id
                                          ? { ...d, selected: checked }
                                          : d
                                      ),
                                    }
                                  : null
                              );
                            }}
                            className="rounded border-slate-300"
                          />
                          <span>Soal #{idx + 1}</span>
                        </label>

                        <div className="flex flex-wrap items-center gap-3">
                          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                            <span>Jenis:</span>
                            <select
                              value={draft.questionType}
                              onChange={(e) => {
                                const qt = e.target.value as QuestionType;
                                setImportPreview((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        drafts: prev.drafts.map((d) =>
                                          d.id === draft.id ? { ...d, questionType: qt } : d
                                        ),
                                      }
                                    : null
                                );
                              }}
                              className="px-2.5 py-1 text-xs font-semibold text-slate-800 neu-inset rounded-lg"
                            >
                              <option value="multiple_choice">Pilihan Ganda</option>
                              <option value="essay">Essay</option>
                            </select>
                          </label>

                          {draft.questionType !== 'essay' && (
                            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                              <span>Kunci:</span>
                              <select
                                value={draft.correctOption}
                                onChange={(e) => {
                                  const val = e.target.value as OptionKey;
                                  setImportPreview((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          drafts: prev.drafts.map((d) =>
                                            d.id === draft.id
                                              ? { ...d, correctOption: val }
                                              : d
                                          ),
                                        }
                                      : null
                                  );
                                }}
                                className="px-2.5 py-1 text-xs font-mono font-bold text-slate-800 neu-inset rounded-lg"
                              >
                                {OPTION_KEYS.map((k) => (
                                  <option key={k} value={k}>
                                    {k}
                                  </option>
                                ))}
                              </select>
                            </label>
                          )}

                          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                            <span>Bobot:</span>
                            <input
                              type="number"
                              min={1}
                              max={100}
                              value={draft.weight}
                              onChange={(e) => {
                                const w = Number(e.target.value) || 10;
                                setImportPreview((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        drafts: prev.drafts.map((d) =>
                                          d.id === draft.id ? { ...d, weight: w } : d
                                        ),
                                      }
                                    : null
                                );
                              }}
                              className="w-16 px-2.5 py-1 text-xs font-mono text-slate-800 neu-inset rounded-lg"
                            />
                          </label>
                        </div>
                      </div>

                      <div className="text-sm text-slate-800">
                        <MathContent text={draft.prompt} />
                      </div>

                      {draft.questionType === 'essay' ? (
                        <div className="p-3 neu-inset rounded-xl text-xs text-slate-600">
                          <span className="font-bold cbt-text-primary">Soal Essay</span>
                          {draft.essayAnswerKey ? (
                            <div className="mt-1">
                              <span className="font-semibold">Pedoman: </span>
                              <MathContent text={draft.essayAnswerKey} />
                            </div>
                          ) : (
                            <span> · Dinilai secara manual oleh guru</span>
                          )}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {OPTION_KEYS.map((k) =>
                            draft.options[k]?.trim() ? (
                              <div
                                key={k}
                                className={`text-xs px-3 py-1.5 rounded-xl flex items-start gap-2 ${
                                  draft.correctOption === k
                                    ? 'cbt-soft-active font-semibold text-slate-800'
                                    : 'neu-inset text-slate-700'
                                }`}
                              >
                                <span className="font-mono font-bold">{k}.</span>
                                <MathContent text={draft.options[k]} />
                              </div>
                            ) : null
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t neu-divider flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-600 tabular-nums">
                {importPreview.drafts.filter((d) => d.selected).length} dari{' '}
                {importPreview.drafts.length} soal dipilih
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setImportPreview(null)}
                  className="px-4 py-2 text-xs font-semibold neu-btn rounded-full"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  disabled={
                    importPreview.drafts.filter((d) => d.selected).length === 0
                  }
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold cbt-btn-primary rounded-full disabled:opacity-45"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    Impor {importPreview.drafts.filter((d) => d.selected).length} Soal
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <LatexBuilderModal
        isOpen={latexModalTarget !== null}
        onClose={() => setLatexModalTarget(null)}
        onInsert={handleInsertLatex}
      />
    </div>
  );
};
