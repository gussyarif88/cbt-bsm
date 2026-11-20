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
import { OptionKey, Question } from '../../types/cbt';
import { LatexBuilderModal } from '../LatexBuilderModal';
import { MathContent } from '../MathContent';

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D', 'E'];

type LatexTarget = 'prompt' | OptionKey;

export const AdminQuestionBankTab: React.FC = () => {
  const { state, upsertQuestion, bulkAddQuestions, deleteQuestion } = useCbt();
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    state.subjects[0]?.id ?? ''
  );

  const [editingId, setEditingId] = useState<string | null>(null);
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
    setPrompt('');
    setImageUrl('');
    setOptions({ A: '', B: '', C: '', D: '', E: '' });
    setCorrectOption('A');
    setWeight(20);
  };

  const handleEdit = (q: Question) => {
    setEditingId(q.id);
    setPrompt(q.prompt);
    setImageUrl(q.imageUrl ?? '');
    setOptions({ ...q.options });
    setCorrectOption(q.correctOption);
    setWeight(q.weight);
    setFormMsg(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubjectId) return;
    if (!prompt.trim() || !options.A.trim() || !options.B.trim()) {
      setFormMsg({
        type: 'err',
        text: 'Teks soal serta minimal opsi A dan B wajib diisi.',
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
      prompt: prompt.trim(),
      imageUrl: imageUrl.trim() || undefined,
      options,
      correctOption,
      weight,
    });
    resetForm();
    setFormMsg({
      type: 'ok',
      text: editingId
        ? 'Butir soal berhasil diperbarui dan disimpan di lokal.'
        : 'Butir soal baru berhasil ditambahkan ke Bank Soal.',
    });
  };

  const handleInsertLatex = (snippet: string) => {
    if (!latexModalTarget) return;
    if (latexModalTarget === 'prompt') {
      setPrompt((prev) => (prev ? `${prev} ${snippet}` : snippet));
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
        prompt: d.prompt,
        imageUrl: d.imageUrl,
        options: d.options,
        correctOption: d.correctOption,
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
          <h2 className="text-xl font-bold text-slate-900">Bank Soal & Editor KaTeX</h2>
          <p className="text-xs text-slate-500 mt-1">
            Kelola soal manual atau impor massal dari file <strong>PDF (.pdf)</strong>, <strong>Word (.docx)</strong>, dan <strong>Excel (.xlsx/.xls/.csv)</strong>.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-slate-600">Mata Pelajaran:</label>
          <select
            value={selectedSubjectId}
            onChange={(e) => {
              setSelectedSubjectId(e.target.value);
              resetForm();
              setFormMsg(null);
            }}
            className="px-3 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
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
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Impor Bank Soal (PDF, Word, Excel)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Unggah file soal berformat <span className="font-mono">.pdf</span>,{' '}
              <span className="font-mono">.docx</span>, atau{' '}
              <span className="font-mono">.xlsx/.xls/.csv</span> untuk mengekstrak butir soal secara otomatis.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFormatGuide((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{showFormatGuide ? 'Tutup Panduan' : 'Panduan Format Word/PDF'}</span>
            </button>

            <button
              type="button"
              onClick={downloadQuestionTemplateExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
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
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cbt-btn-primary rounded-lg transition-colors disabled:opacity-50"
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
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 space-y-2">
            <div className="font-semibold text-slate-900">
              Format Penulisan Soal di Word (.docx) atau PDF (.pdf):
            </div>
            <pre className="p-3 bg-white border border-slate-200 rounded font-mono text-[11px] text-slate-800 overflow-x-auto leading-relaxed">
{`1. Berapakah hasil dari $\\int_0^2 3x^2\\,dx$?
A. 6
B. 8
C. 10
D. 12
E. 14
Kunci: B
Bobot: 20`}
            </pre>
            <p className="text-slate-500">
              Untuk file Excel (.xlsx), unduh <strong>Template Excel</strong> agar kolom{' '}
              <code className="font-mono">Pertanyaan</code>,{' '}
              <code className="font-mono">Opsi A–E</code>,{' '}
              <code className="font-mono">Kunci Jawaban</code>, dan{' '}
              <code className="font-mono">Bobot</code> terbaca otomatis.
            </p>
          </div>
        )}
      </div>

      {/* Question Editor Form */}
      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <h3 className="text-sm font-semibold text-slate-900">
            {editingId ? 'Edit Butir Soal' : 'Tambah Soal Manual'}
          </h3>
          <button
            type="button"
            onClick={() => setLatexModalTarget('prompt')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cbt-soft-active border rounded-lg transition-colors"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Buka Pembuat Rumus LaTeX</span>
          </button>
        </div>

        {formMsg && (
          <div
            className={`p-3 rounded-lg border text-xs font-medium ${
              formMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {formMsg.text}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Pertanyaan Soal (Gunakan $...$ untuk rumus inline atau $$...$$ untuk blok)
              </label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={4}
                placeholder="Contoh: Hitunglah nilai $\int_0^2 3x^2\,dx$ ..."
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-8">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  URL Gambar Pendukung (Opsional)
                </label>
                <div className="relative">
                  <ImageIcon className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... atau /src/assets/images/..."
                    className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  />
                </div>
              </div>
              <div className="sm:col-span-4">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Bobot Nilai
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={weight}
                  onChange={(e) => setWeight(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                />
              </div>
            </div>

            {/* Opsi A - E */}
            <div className="space-y-2.5">
              <div className="text-xs font-medium text-slate-700">
                Pilihan Jawaban (A–E) & Kunci Jawaban
              </div>
              {OPTION_KEYS.map((key) => (
                <div key={key} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="correctOption"
                    checked={correctOption === key}
                    onChange={() => setCorrectOption(key)}
                    title={`Tandai ${key} sebagai kunci jawaban`}
                    className="text-emerald-600 focus:ring-emerald-600 shrink-0"
                  />
                  <span
                    className={`w-7 h-8 rounded-md flex items-center justify-center text-xs font-bold font-mono shrink-0 ${
                      correctOption === key
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {key}
                  </span>
                  <input
                    type="text"
                    value={options[key]}
                    onChange={(e) =>
                      setOptions((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    placeholder={`Opsi ${key} (mendukung LaTeX $...$)`}
                    className="flex-1 px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setLatexModalTarget(key)}
                    className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-md transition-colors"
                    title={`Sisipkan rumus LaTeX ke opsi ${key}`}
                  >
                    <Calculator className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Live KaTeX Preview Pane */}
          <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="text-xs font-semibold text-slate-600">
              Pratinjau Tampilan Siswa (KaTeX)
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3 min-h-[260px]">
              <div className="text-sm text-slate-900">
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
                  className="max-h-40 rounded border border-slate-200 object-contain"
                />
              )}

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                {OPTION_KEYS.map((key) =>
                  options[key].trim() ? (
                    <div
                      key={key}
                      className={`text-xs flex items-start gap-2 px-2.5 py-1.5 rounded ${
                        correctOption === key
                          ? 'bg-emerald-50 text-emerald-900 font-medium'
                          : 'text-slate-700'
                      }`}
                    >
                      <span className="font-mono font-bold">{key}.</span>
                      <MathContent text={options[key]} />
                    </div>
                  ) : null
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Batal Edit
            </button>
          )}
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold cbt-btn-primary rounded-lg transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{editingId ? 'Simpan Perubahan Soal' : 'Simpan Soal ke Bank'}</span>
          </button>
        </div>
      </form>

      {/* Questions List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            Daftar Butir Soal ({subjectQuestions.length})
          </h3>
          <span className="text-xs text-slate-500 tabular-nums">
            Total Bobot:{' '}
            {subjectQuestions.reduce((acc, q) => acc + q.weight, 0)} poin
          </span>
        </div>

        {subjectQuestions.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl py-10 text-center text-xs text-slate-500">
            Belum ada soal pada mata pelajaran ini. Tambahkan manual atau impor file PDF/Word/Excel di atas.
          </div>
        ) : (
          <div className="space-y-3">
            {subjectQuestions.map((q, idx) => (
              <div
                key={q.id}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-bold text-slate-900 tabular-nums">
                      Soal #{idx + 1}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">Bobot {q.weight}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-emerald-700">
                      Kunci: {q.correctOption}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleEdit(q)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium cbt-text-primary hover:bg-slate-100 rounded-md"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteQuestion(q.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-md"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>

                <div className="text-sm text-slate-900">
                  <MathContent text={q.prompt} />
                </div>

                {q.imageUrl && (
                  <img
                    src={q.imageUrl}
                    alt={`Gambar soal ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="max-h-36 rounded border border-slate-200 object-contain"
                  />
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                  {OPTION_KEYS.map((key) =>
                    q.options[key]?.trim() ? (
                      <div
                        key={key}
                        className={`text-xs px-3 py-1.5 rounded-md border flex items-start gap-2 ${
                          q.correctOption === key
                            ? 'bg-emerald-50/70 border-emerald-300 text-emerald-900'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        <span className="font-mono font-bold">{key}.</span>
                        <MathContent text={q.options[key]} />
                      </div>
                    ) : null
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Import Preview Modal */}
      {importPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-4xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {importPreview.result.sourceType === 'excel' ? (
                    <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                  ) : (
                    <FileText className="w-4 h-4 cbt-text-primary shrink-0" />
                  )}
                  <h3 className="text-base font-bold text-slate-900 truncate">
                    Pratinjau Impor Soal — {importPreview.fileName}
                  </h3>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Terdeteksi {importPreview.drafts.length} butir soal. Periksa kunci jawaban dan bobot sebelum menyimpan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {importPreview.result.warnings.length > 0 && (
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg space-y-1">
                  {importPreview.result.warnings.map((w, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 text-xs text-amber-900"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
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
                    <pre className="text-left p-3 bg-slate-50 border border-slate-200 rounded text-[11px] font-mono max-h-48 overflow-y-auto">
                      {importPreview.result.rawExtractedText.slice(0, 1200)}
                    </pre>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {importPreview.drafts.map((draft, idx) => (
                    <div
                      key={draft.id}
                      className={`p-4 rounded-xl border space-y-3 ${
                        draft.selected
                          ? 'bg-white border-slate-300'
                          : 'bg-slate-50 border-slate-200 opacity-60'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-100">
                        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 cursor-pointer">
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

                        <div className="flex items-center gap-3">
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
                              className="px-2 py-1 text-xs font-mono font-bold bg-slate-50 border border-slate-300 rounded"
                            >
                              {OPTION_KEYS.map((k) => (
                                <option key={k} value={k}>
                                  {k}
                                </option>
                              ))}
                            </select>
                          </label>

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
                              className="w-16 px-2 py-1 text-xs font-mono bg-slate-50 border border-slate-300 rounded"
                            />
                          </label>
                        </div>
                      </div>

                      <div className="text-sm text-slate-900">
                        <MathContent text={draft.prompt} />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {OPTION_KEYS.map((k) =>
                          draft.options[k]?.trim() ? (
                            <div
                              key={k}
                              className={`text-xs px-2.5 py-1.5 rounded border flex items-start gap-2 ${
                                draft.correctOption === k
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                  : 'bg-slate-50 border-slate-200 text-slate-700'
                              }`}
                            >
                              <span className="font-mono font-bold">{k}.</span>
                              <MathContent text={draft.options[k]} />
                            </div>
                          ) : null
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-600 tabular-nums">
                {importPreview.drafts.filter((d) => d.selected).length} dari{' '}
                {importPreview.drafts.length} soal dipilih
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setImportPreview(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  disabled={
                    importPreview.drafts.filter((d) => d.selected).length === 0
                  }
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold cbt-btn-primary rounded-lg disabled:opacity-45 transition-colors"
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
