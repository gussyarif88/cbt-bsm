import React, { useState } from 'react';
import { X, Copy, Check } from 'lucide-react';
import { MathContent } from './MathContent';

interface LatexBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsert: (latexSnippet: string) => void;
}

interface PresetGroup {
  label: string;
  items: { title: string; code: string }[];
}

const PRESET_GROUPS: PresetGroup[] = [
  {
    label: 'Aljabar & Akar',
    items: [
      { title: 'Pecahan', code: '\\frac{a}{b}' },
      { title: 'Akar Kuadrat', code: '\\sqrt{x^2 + y^2}' },
      { title: 'Akar Pangkat n', code: '\\sqrt[n]{x}' },
      { title: 'Pangkat', code: 'x^{2n+1}' },
      { title: 'Indeks Bawah', code: 'x_{1}, x_{2}' },
      { title: 'Kuadrat ABC', code: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}' },
    ],
  },
  {
    label: 'Kalkulus & Matriks',
    items: [
      { title: 'Integral Tentu', code: '\\int_{a}^{b} f(x)\\,dx' },
      { title: 'Limit', code: '\\lim_{x \\to 0} \\frac{\\sin x}{x}' },
      { title: 'Turunan', code: '\\frac{dy}{dx}' },
      { title: 'Sigma', code: '\\sum_{i=1}^{n} x_i' },
      { title: 'Matriks 2x2', code: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}' },
    ],
  },
  {
    label: 'Fisika & Vektor',
    items: [
      { title: 'Vektor', code: '\\vec{F} = m\\vec{a}' },
      { title: 'Derajat', code: '30^\\circ' },
      { title: 'Energi Kinetik', code: 'E_k = \\frac{1}{2}mv^2' },
      { title: 'Hambatan Ohm', code: 'Z = \\sqrt{R^2 + (X_L - X_C)^2}' },
      { title: 'Satuan', code: '\\text{ m/s}^2' },
    ],
  },
  {
    label: 'Kimia & Reaksi',
    items: [
      { title: 'Panah Reaksi', code: '\\longrightarrow' },
      { title: 'Kesetimbangan', code: '\\rightleftharpoons' },
      { title: 'Senyawa Kimia', code: '\\text{H}_2\\text{SO}_4(aq)' },
      { title: 'Ion Bermuatan', code: '\\text{Cu}^{2+}' },
      { title: 'Sel Volta', code: '\\text{Zn} \\mid \\text{Zn}^{2+} \\parallel \\text{Cu}^{2+} \\mid \\text{Cu}' },
    ],
  },
  {
    label: 'Yunani & Simbol',
    items: [
      { title: 'Alpha / Beta / Theta', code: '\\alpha, \\beta, \\theta' },
      { title: 'Delta / Gamma / Omega', code: '\\Delta, \\gamma, \\Omega' },
      { title: 'Pi / Mu / Lambda', code: '\\pi, \\mu, \\lambda' },
      { title: 'Kurang/Lebih Sama', code: '\\le, \\ge, \\neq' },
      { title: 'Plus Minus / Kali', code: '\\pm, \\times, \\cdot' },
    ],
  },
];

export const LatexBuilderModal: React.FC<LatexBuilderModalProps> = ({
  isOpen,
  onClose,
  onInsert,
}) => {
  const [rawLatex, setRawLatex] = useState('\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}');
  const [displayMode, setDisplayMode] = useState<'inline' | 'block'>('inline');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const formattedCode =
    displayMode === 'block' ? `$$${rawLatex}$$` : `$${rawLatex}$`;

  const handleAppend = (snippet: string) => {
    setRawLatex((prev) => (prev.trim() ? `${prev} ${snippet}` : snippet));
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formattedCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard fallback
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="latex-builder-title"
    >
      <div className="w-full max-w-3xl neu-card overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b neu-divider">
          <div>
            <h3
              id="latex-builder-title"
              className="text-base font-bold text-slate-800"
            >
              Pembuat Kode Rumus LaTeX (KaTeX)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik simbol untuk menyusun rumus Matematika, Fisika, atau Kimia lalu sisipkan ke soal.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 neu-icon-tile text-slate-500 hover:text-slate-800 rounded-xl"
            aria-label="Tutup modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {/* Mode Tampilan */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 neu-inset rounded-xl">
              <button
                type="button"
                onClick={() => setDisplayMode('inline')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  displayMode === 'inline'
                    ? 'neu-pill-active'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Inline ($ ... $)
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('block')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  displayMode === 'block'
                    ? 'neu-pill-active'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Blok Tengah ($$ ... $$)
              </button>
            </div>

            <button
              type="button"
              onClick={() => setRawLatex('')}
              className="px-3 py-1.5 text-xs font-semibold neu-btn rounded-full text-rose-700"
            >
              Bersihkan Editor
            </button>
          </div>

          {/* Preset Simbol */}
          <div className="space-y-3">
            {PRESET_GROUPS.map((group) => (
              <div key={group.label}>
                <div className="text-xs font-semibold text-slate-500 mb-1.5">
                  {group.label}
                </div>
                <div className="flex flex-wrap gap-2">
                  {group.items.map((item) => (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => handleAppend(item.code)}
                      className="px-3 py-1.5 text-xs font-semibold neu-btn rounded-xl"
                      title={item.code}
                    >
                      {item.title}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Editor Raw LaTeX */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Kode LaTeX
            </label>
            <textarea
              value={rawLatex}
              onChange={(e) => setRawLatex(e.target.value)}
              rows={3}
              className="w-full px-3.5 py-2.5 text-sm font-mono neu-inset rounded-xl text-slate-800"
              placeholder="Contoh: \frac{1}{2}mv^2"
            />
          </div>

          {/* Live KaTeX Preview */}
          <div className="p-4 neu-card-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">
                Pratinjau Hasil Render KaTeX
              </span>
              <code className="text-xs font-mono text-slate-500">
                {formattedCode}
              </code>
            </div>
            <div className="min-h-14 flex items-center justify-center neu-inset rounded-xl p-4 text-base text-slate-800">
              {rawLatex.trim() ? (
                <MathContent text={formattedCode} />
              ) : (
                <span className="text-xs text-slate-400">
                  Masukkan rumus untuk melihat pratinjau...
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t neu-divider">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold neu-btn rounded-full"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 cbt-text-primary" />}
            <span>{copied ? 'Tersalin' : 'Salin Kode'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onInsert(formattedCode);
              onClose();
            }}
            disabled={!rawLatex.trim()}
            className="px-5 py-2 text-xs font-semibold cbt-btn-primary rounded-full disabled:opacity-50"
          >
            Sisipkan ke Input
          </button>
        </div>
      </div>
    </div>
  );
};
