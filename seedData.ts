import { DatabaseState } from '../types/cbt';

export const SCHOOL_CREST_IMAGE =
  '/src/assets/images/school_crest_emblem_1795076618786.jpg';
export const PHYSICS_DIAGRAM_IMAGE =
  '/src/assets/images/diagram_physics_mechanics_1795076620044.jpg';
export const CHEMISTRY_DIAGRAM_IMAGE =
  '/src/assets/images/diagram_chemistry_cell_1795076619930.jpg';

const nowIso = '2026-11-19T07:00:00.000Z';

export const INITIAL_DATABASE_STATE: DatabaseState = {
  schoolProfile: {
    id: 'default-school',
    schoolName: 'SMA Nusa Harapan Jakarta',
    academicYear: '2026/2027',
    kkm: 75,
    adminPassword: 'admin123',
    logoUrl: SCHOOL_CREST_IMAGE,
    themePalette: 'amber',
    backgroundStyle: 'slate',
    backgroundColor: '#EBEEF2',
    updatedAt: nowIso,
  },
  students: [
    {
      id: 'std-1',
      participantNumber: 'CBT26001',
      fullName: 'Ahmad Fauzi Pratama',
      className: 'XII IPA 1',
      createdAt: nowIso,
    },
    {
      id: 'std-2',
      participantNumber: 'CBT26002',
      fullName: 'Siti Aisyah Rahmawati',
      className: 'XII IPA 1',
      createdAt: nowIso,
    },
    {
      id: 'std-3',
      participantNumber: 'CBT26003',
      fullName: 'Budi Santoso Wijaya',
      className: 'XII IPA 2',
      createdAt: nowIso,
    },
    {
      id: 'std-4',
      participantNumber: 'CBT26004',
      fullName: 'Dewi Lestari Kusuma',
      className: 'XII IPS 1',
      createdAt: nowIso,
    },
    {
      id: 'std-5',
      participantNumber: 'CBT26005',
      fullName: 'Rizky Ramadhan Putra',
      className: 'XII IPA 2',
      createdAt: nowIso,
    },
    {
      id: 'std-6',
      participantNumber: 'CBT26006',
      fullName: 'Nadia Putri Maharani',
      className: 'XII IPS 1',
      createdAt: nowIso,
    },
  ],
  subjects: [
    {
      id: 'subj-mat',
      code: 'MAT-12',
      name: 'Matematika Peminatan',
      durationMinutes: 90,
      isActive: true,
      description: 'Kalkulus diferensial, integral tentu, limit trigonometri, dan matriks.',
      updatedAt: nowIso,
    },
    {
      id: 'subj-fis',
      code: 'FIS-12',
      name: 'Fisika Terapan',
      durationMinutes: 60,
      isActive: true,
      description: 'Dinamika gerak bidang miring, energi mekanik, dan induksi elektromagnetik.',
      updatedAt: nowIso,
    },
    {
      id: 'subj-kim',
      code: 'KIM-12',
      name: 'Kimia Analitik & Elektrokimia',
      durationMinutes: 60,
      isActive: true,
      description: 'Sel Volta, potensial elektroda standar, kesetimbangan asam-basa.',
      updatedAt: nowIso,
    },
    {
      id: 'subj-bio',
      code: 'BIO-12',
      name: 'Biologi Sel & Genetika',
      durationMinutes: 45,
      isActive: false,
      description: 'Metabolisme sel, sintesis protein, dan hukum pewarisan sifat.',
      updatedAt: nowIso,
    },
  ],
  questions: [
    // Matematika Peminatan
    {
      id: 'q-mat-1',
      subjectId: 'subj-mat',
      orderIndex: 1,
      prompt:
        'Tentukan nilai dari integral tentu berikut:\n\n$$\\int_{0}^{2} (3x^2 - 4x + 5) \\, dx$$',
      options: {
        A: '$10$',
        B: '$12$',
        C: '$14$',
        D: '$16$',
        E: '$18$',
      },
      correctOption: 'A',
      weight: 16,
      updatedAt: nowIso,
    },
    {
      id: 'q-mat-2',
      subjectId: 'subj-mat',
      orderIndex: 2,
      prompt:
        'Jika fungsi $f(x) = \\frac{2x^2 - 8}{x - 2}$ untuk $x \\neq 2$, maka nilai dari $\\lim_{x \\to 2} f(x)$ adalah ...',
      options: {
        A: '$2$',
        B: '$4$',
        C: '$6$',
        D: '$8$',
        E: '$12$',
      },
      correctOption: 'D',
      weight: 16,
      updatedAt: nowIso,
    },
    {
      id: 'q-mat-3',
      subjectId: 'subj-mat',
      orderIndex: 3,
      prompt:
        'Diketahui persamaan kuadrat $x^2 - 6x + 5 = 0$ memiliki akar-akar $x_1$ dan $x_2$. Nilai dari $x_1^2 + x_2^2$ adalah ...',
      options: {
        A: '$24$',
        B: '$26$',
        C: '$28$',
        D: '$30$',
        E: '$36$',
      },
      correctOption: 'B',
      weight: 16,
      updatedAt: nowIso,
    },
    {
      id: 'q-mat-4',
      subjectId: 'subj-mat',
      orderIndex: 4,
      prompt:
        'Turunan pertama dari fungsi trigonometri $g(x) = \\sin(3x^2 + 1)$ adalah $g\'(x) = \\dots$',
      options: {
        A: '$3x \\cos(3x^2 + 1)$',
        B: '$6x \\cos(3x^2 + 1)$',
        C: '$-6x \\cos(3x^2 + 1)$',
        D: '$6 \\cos(3x^2 + 1)$',
        E: '$2x \\sin(3x^2 + 1)$',
      },
      correctOption: 'B',
      weight: 16,
      updatedAt: nowIso,
    },
    {
      id: 'q-mat-5',
      subjectId: 'subj-mat',
      orderIndex: 5,
      prompt:
        'Diberikan matriks $A = \\begin{pmatrix} 4 & 3 \\\\ 2 & 5 \\end{pmatrix}$. Nilai determinan dari matriks $A$ ($\\det(A)$) adalah ...',
      options: {
        A: '$10$',
        B: '$12$',
        C: '$14$',
        D: '$20$',
        E: '$26$',
      },
      correctOption: 'C',
      weight: 16,
      updatedAt: nowIso,
    },
    {
      id: 'q-mat-6',
      subjectId: 'subj-mat',
      orderIndex: 6,
      questionType: 'essay',
      prompt:
        'Tentukan titik stasioner dan jenisnya (maksimum atau minimum lokal) dari fungsi $h(x) = x^3 - 3x + 2$ dengan menuliskan langkah penyelesaiannya!',
      options: {
        A: '',
        B: '',
        C: '',
        D: '',
        E: '',
      },
      correctOption: 'A',
      essayAnswerKey:
        'Turunan pertama $h\'(x) = 3x^2 - 3 = 0 \\Rightarrow x = \\pm 1$. Dengan uji turunan kedua $h\'\'(x) = 6x$: titik $(-1, 4)$ maksimum lokal dan $(1, 0)$ minimum lokal.',
      weight: 20,
      updatedAt: nowIso,
    },

    // Fisika Terapan
    {
      id: 'q-fis-1',
      subjectId: 'subj-fis',
      orderIndex: 1,
      prompt:
        'Perhatikan diagram benda bermassa $M = 4\\text{ kg}$ yang meluncur menuruni bidang miring kasar dengan sudut kemiringan $\\theta = 30^\\circ$ seperti tampak pada gambar. Jika koefisien gesek kinetis $\\mu_k = \\frac{1}{2\\sqrt{3}}$ dan $g = 10\\text{ m/s}^2$, berapakah percepatan benda $a$ menuruni bidang?',
      imageUrl: PHYSICS_DIAGRAM_IMAGE,
      options: {
        A: '$1{,}5\\text{ m/s}^2$',
        B: '$2{,}5\\text{ m/s}^2$',
        C: '$3{,}0\\text{ m/s}^2$',
        D: '$4{,}5\\text{ m/s}^2$',
        E: '$5{,}0\\text{ m/s}^2$',
      },
      correctOption: 'B',
      weight: 25,
      updatedAt: nowIso,
    },
    {
      id: 'q-fis-2',
      subjectId: 'subj-fis',
      orderIndex: 2,
      prompt:
        'Sebuah partikel bergerak dengan energi kinetik relativistik sebesar $E_k = (\\gamma - 1)m_0 c^2$. Jika kecepatan partikel adalah $v = 0{,}6c$, maka besar faktor Lorentz $\\gamma = \\frac{1}{\\sqrt{1 - v^2/c^2}}$ adalah ...',
      options: {
        A: '$1{,}15$',
        B: '$1{,}25$',
        C: '$1{,}40$',
        D: '$1{,}50$',
        E: '$1{,}67$',
      },
      correctOption: 'B',
      weight: 25,
      updatedAt: nowIso,
    },
    {
      id: 'q-fis-3',
      subjectId: 'subj-fis',
      orderIndex: 3,
      prompt:
        'Gaya Coulomb antara dua muatan titik $q_1$ dan $q_2$ yang terpisah sejauh $r$ dirumuskan oleh $F = k\\frac{q_1 q_2}{r^2}$. Jika jarak kedua muatan diperbesar menjadi $3r$, maka gaya Coulomb baru menjadi ...',
      options: {
        A: '$\\frac{1}{3}F$',
        B: '$\\frac{1}{6}F$',
        C: '$\\frac{1}{9}F$',
        D: '$3F$',
        E: '$9F$',
      },
      correctOption: 'C',
      weight: 25,
      updatedAt: nowIso,
    },
    {
      id: 'q-fis-4',
      subjectId: 'subj-fis',
      orderIndex: 4,
      prompt:
        'Suatu rangkaian seri RLC memiliki hambatan $R = 30\\,\\Omega$, reaktansi induktif $X_L = 70\\,\\Omega$, dan reaktansi kapasitif $X_C = 30\\,\\Omega$. Impedansi total rangkaian $Z = \\sqrt{R^2 + (X_L - X_C)^2}$ adalah ...',
      options: {
        A: '$40\\,\\Omega$',
        B: '$50\\,\\Omega$',
        C: '$60\\,\\Omega$',
        D: '$70\\,\\Omega$',
        E: '$100\\,\\Omega$',
      },
      correctOption: 'B',
      weight: 25,
      updatedAt: nowIso,
    },

    // Kimia Analitik & Elektrokimia
    {
      id: 'q-kim-1',
      subjectId: 'subj-kim',
      orderIndex: 1,
      prompt:
        'Perhatikan skema sel Volta (Galvani) pada gambar berikut. Diketahui potensial reduksi standar $E^\\circ_{\\text{Zn}^{2+}/\\text{Zn}} = -0{,}76\\text{ V}$ dan $E^\\circ_{\\text{Cu}^{2+}/\\text{Cu}} = +0{,}34\\text{ V}$. Notasi sel yang tepat dan nilai $E^\\circ_{\\text{sel}}$ adalah ...',
      imageUrl: CHEMISTRY_DIAGRAM_IMAGE,
      options: {
        A: '$\\text{Zn} \\mid \\text{Zn}^{2+} \\parallel \\text{Cu}^{2+} \\mid \\text{Cu}$, $E^\\circ_{\\text{sel}} = +1{,}10\\text{ V}$',
        B: '$\\text{Cu} \\mid \\text{Cu}^{2+} \\parallel \\text{Zn}^{2+} \\mid \\text{Zn}$, $E^\\circ_{\\text{sel}} = +1{,}10\\text{ V}$',
        C: '$\\text{Zn} \\mid \\text{Zn}^{2+} \\parallel \\text{Cu}^{2+} \\mid \\text{Cu}$, $E^\\circ_{\\text{sel}} = +0{,}42\\text{ V}$',
        D: '$\\text{Cu}^{2+} \\mid \\text{Cu} \\parallel \\text{Zn} \\mid \\text{Zn}^{2+}$, $E^\\circ_{\\text{sel}} = -1{,}10\\text{ V}$',
        E: '$\\text{Zn}^{2+} \\mid \\text{Zn} \\parallel \\text{Cu} \\mid \\text{Cu}^{2+}$, $E^\\circ_{\\text{sel}} = +0{,}76\\text{ V}$',
      },
      correctOption: 'A',
      weight: 34,
      updatedAt: nowIso,
    },
    {
      id: 'q-kim-2',
      subjectId: 'subj-kim',
      orderIndex: 2,
      prompt:
        'Hitunglah pH larutan asam kuat $\\text{H}_2\\text{SO}_4$ dengan konsentrasi $0{,}005\\text{ M}$! ($\\text{pH} = -\\log[\\text{H}^+]$)',
      options: {
        A: '$1$',
        B: '$2$',
        C: '$3$',
        D: '$2 - \\log 5$',
        E: '$3 - \\log 5$',
      },
      correctOption: 'B',
      weight: 33,
      updatedAt: nowIso,
    },
    {
      id: 'q-kim-3',
      subjectId: 'subj-kim',
      orderIndex: 3,
      prompt:
        'Pada reaksi kesetimbangan $\\text{N}_2(g) + 3\\text{H}_2(g) \\rightleftharpoons 2\\text{NH}_3(g) \\quad \\Delta H = -92\\text{ kJ}$, jika suhu sistem dinaikkan maka kesetimbangan akan bergeser ke arah ...',
      options: {
        A: 'Kanan, konsentrasi $\\text{NH}_3$ bertambah',
        B: 'Kiri, konsentrasi $\\text{N}_2$ dan $\\text{H}_2$ bertambah',
        C: 'Tidak bergeser karena koefisien tetap',
        D: 'Kanan karena reaksi bersifat endoterm',
        E: 'Kiri karena tekanan sistem menurun',
      },
      correctOption: 'B',
      weight: 33,
      updatedAt: nowIso,
    },

    // Biologi Sel & Genetika
    {
      id: 'q-bio-1',
      subjectId: 'subj-bio',
      orderIndex: 1,
      prompt:
        'Persamaan reaksi keseluruhan respirasi aerobik pada glukosa adalah:\n\n$$\\text{C}_6\\text{H}_{12}\\text{O}_6 + 6\\text{O}_2 \\longrightarrow 6\\text{CO}_2 + 6\\text{H}_2\\text{O} + \\text{ATP}$$\n\nTahapan yang menghasilkan jumlah ATP paling banyak melalui fosforilasi oksidatif terjadi di ...',
      options: {
        A: 'Sitoplasma (Glikolisis)',
        B: 'Matriks Mitokondria (Siklus Krebs)',
        C: 'Krista Mitokondria (Rantai Transpor Elektron)',
        D: 'Stroma Kloroplas (Siklus Calvin)',
        E: 'Retikulum Endoplasma Kasar',
      },
      correctOption: 'C',
      weight: 100,
      updatedAt: nowIso,
    },
  ],
  sessions: [],
  supabaseConfig: {
    url: (import.meta.env.VITE_SUPABASE_URL ?? '').trim(),
    anonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim(),
    autoSync: true,
  },
  syncQueue: [],
};
