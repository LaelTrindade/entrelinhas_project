import type {
  User,
  Book,
  UserBook,
  BookReview,
  Essay,
  TalkBackPost,
  AppNotification,
} from '../types';
import { generateBookCover } from '../utils/bookCover';

export const SEED_USERS: User[] = [
  {
    id: 'student-1',
    name: 'Carlos Eduardo Silva',
    email: 'aluno@entrelinhas.com',
    password: '123456',
    role: 'student',
    classGroup: 'EJA Ensino Médio - Etapa II (Noturno)',
  },
  {
    id: 'student-2',
    name: 'Mariana Aparecida Souza',
    email: 'mariana.souza@entrelinhas.com',
    password: '123456',
    role: 'student',
    classGroup: 'EJA Ensino Médio - Etapa II (Noturno)',
  },
  {
    id: 'student-3',
    name: 'José Raimundo Ferreira',
    email: 'jose.ferreira@entrelinhas.com',
    password: '123456',
    role: 'student',
    classGroup: 'EJA Ensino Fundamental - Fase IV',
  },
  {
    id: 'student-4',
    name: 'Fernanda Cristina Oliveira',
    email: 'fernanda.oliveira@entrelinhas.com',
    password: '123456',
    role: 'student',
    classGroup: 'EJA Ensino Médio - Etapa I (Noturno)',
  },
  {
    id: 'student-5',
    name: 'Antônio Marcos Santos',
    email: 'antonio.santos@entrelinhas.com',
    password: '123456',
    role: 'student',
    classGroup: 'EJA Ensino Fundamental - Fase IV',
  },
  {
    id: 'teacher-1',
    name: 'Profa. Helena Martins',
    email: 'professor@entrelinhas.com',
    password: '123456',
    role: 'teacher',
    subjectArea: 'Língua Portuguesa, Literatura e Redação',
  },
  {
    id: 'teacher-2',
    name: 'Prof. Ricardo Almeida',
    email: 'ricardo.almeida@entrelinhas.com',
    password: '123456',
    role: 'teacher',
    subjectArea: 'Leitura e Produção Textual',
  },
];

export const SEED_BOOKS: Book[] = [
  {
    id: 'book-1',
    title: 'Dom Casmurro',
    author: 'Machado de Assis',
    category: 'Literatura Brasileira',
    genre: 'Romance',
    synopsis:
      'Narrado em primeira pessoa por Bento Santiago (Bentinho), o romance revisita sua juventude no Rio de Janeiro do século XIX e o intenso relacionamento com Capitu, levantando reflexões sobre memória, ciúme e dúvida.',
    pages: 256,
    coverUrl: generateBookCover('Dom Casmurro', 'Machado de Assis', '#174A68'),
    license: 'Domínio Público',
  },
  {
    id: 'book-2',
    title: 'O Alienista',
    author: 'Machado de Assis',
    category: 'Literatura Brasileira',
    genre: 'Novela / Sátira',
    synopsis:
      'O médico Simão Bacamarte funda a Casa Verde na cidade de Itaguaí para estudar doenças mentais, mas seus critérios científicos acabam internando quase toda a população local em uma sátira genial sobre poder e razão.',
    pages: 96,
    coverUrl: generateBookCover('O Alienista', 'Machado de Assis', '#286C8B'),
    license: 'Domínio Público',
  },
  {
    id: 'book-3',
    title: 'O Cortiço',
    author: 'Aluísio Azevedo',
    category: 'Literatura Brasileira',
    genre: 'Romance Naturalista',
    synopsis:
      'Retrato vibrante da vida coletiva em uma habitação popular no Rio de Janeiro do final do século XIX, acompanhando trabalhadores, imigrantes e as transformações sociais ao redor do comerciante João Romão.',
    pages: 288,
    coverUrl: generateBookCover('O Cortiço', 'Aluísio Azevedo', '#27865B'),
    license: 'Domínio Público',
  },
  {
    id: 'book-4',
    title: 'Triste Fim de Policarpo Quaresma',
    author: 'Lima Barreto',
    category: 'Literatura Brasileira',
    genre: 'Romance',
    synopsis:
      'Policarpo Quaresma é um funcionário público idealista que ama profundamente o Brasil e busca valorizar a língua, a cultura e a agricultura nacionais, enfrentando a burocracia e os conflitos políticos da Primeira República.',
    pages: 240,
    coverUrl: generateBookCover('Triste Fim de Policarpo Quaresma', 'Lima Barreto', '#1E5B7A'),
    license: 'Domínio Público',
  },
  {
    id: 'book-5',
    title: 'Memórias Póstumas de Brás Cubas',
    author: 'Machado de Assis',
    category: 'Literatura Brasileira',
    genre: 'Romance',
    synopsis:
      'Um defunto autor decide narrar sua própria vida com ironia e franqueza após a morte, inaugurando o Realismo no Brasil e analisando as aparências da sociedade carioca.',
    pages: 224,
    coverUrl: generateBookCover('Memórias Póstumas de Brás Cubas', 'Machado de Assis', '#31587A'),
    license: 'Domínio Público',
  },
  {
    id: 'book-6',
    title: 'Iracema',
    author: 'José de Alencar',
    category: 'Literatura Brasileira',
    genre: 'Romance Indianista',
    synopsis:
      'Lenda poética do Ceará que narra o encontro entre a indígena tabajara Iracema e o colonizador português Martim, simbolizando o nascimento histórico e cultural do povo cearense.',
    pages: 144,
    coverUrl: generateBookCover('Iracema', 'José de Alencar', '#2C7A68'),
    license: 'Domínio Público',
  },
  {
    id: 'book-7',
    title: 'A Metamorfose',
    author: 'Franz Kafka',
    category: 'Literatura Universal',
    genre: 'Novela / Ficção',
    synopsis:
      'Ao acordar certa manhã, o caixeiro-viajante Gregor Samsa descobre que foi transformado em um inseto monstruoso, confrontando o isolamento, as pressões do trabalho e as relações familiares.',
    pages: 112,
    coverUrl: generateBookCover('A Metamorfose', 'Franz Kafka', '#263746'),
    license: 'Domínio Público',
  },
  {
    id: 'book-8',
    title: 'Vidas Secas (Edição de Estudo)',
    author: 'Graciliano Ramos',
    category: 'Literatura Brasileira',
    genre: 'Romance Regionalista',
    synopsis:
      'A jornada de Fabiano, Sinhá Vitória, seus dois filhos e a cadela Baleia pelo sertão nordestino em busca de dignidade, trabalho e sobrevivência diante da seca.',
    pages: 176,
    coverUrl: generateBookCover('Vidas Secas', 'Graciliano Ramos', '#8B5E34'),
    license: 'Domínio Público / Uso Educacional',
  },
];

export const SEED_USER_BOOKS: UserBook[] = [
  {
    id: 'ub-1',
    userId: 'student-1',
    bookId: 'book-2',
    status: 'completed',
    progress: 100,
    startedAt: '2026-10-02',
    completedAt: '2026-10-18',
  },
  {
    id: 'ub-2',
    userId: 'student-1',
    bookId: 'book-1',
    status: 'reading',
    progress: 65,
    startedAt: '2026-10-22',
  },
  {
    id: 'ub-3',
    userId: 'student-1',
    bookId: 'book-4',
    status: 'reading',
    progress: 25,
    startedAt: '2026-11-10',
  },
  {
    id: 'ub-4',
    userId: 'student-1',
    bookId: 'book-7',
    status: 'want_to_read',
    progress: 0,
  },
  {
    id: 'ub-5',
    userId: 'student-2',
    bookId: 'book-3',
    status: 'completed',
    progress: 100,
    startedAt: '2026-10-05',
    completedAt: '2026-11-01',
  },
];

export const SEED_REVIEWS: BookReview[] = [
  {
    id: 'rev-1',
    userId: 'student-1',
    bookId: 'book-2',
    rating: 5,
    opinion:
      'Achei a leitura muito envolvente e bem-humorada. Mesmo sendo um livro antigo, faz a gente pensar sobre quem define o que é normal na sociedade.',
    favoritePart:
      'Quando o médico percebe que quase toda a cidade estava internada e decide rever sua própria teoria.',
    wouldRecommend: true,
    createdAt: '2026-10-19',
  },
];

export const SEED_ESSAYS: Essay[] = [
  {
    id: 'essay-1',
    studentId: 'student-1',
    studentName: 'Carlos Eduardo Silva',
    studentClass: 'EJA Ensino Médio - Etapa II (Noturno)',
    assignedTeacherId: 'teacher-1',
    title: 'A importância da leitura na vida adulta e no mundo do trabalho',
    content:
      'Retomar os estudos na Educação de Jovens e Adultos é um passo transformador para quem precisa conciliar trabalho, família e aprendizado. Nesse contexto, a leitura desempenha um papel fundamental, pois amplia nossa capacidade de interpretar o mundo e defender nossos direitos.\n\nAlém disso, o hábito de ler melhora a comunicação escrita e oral no ambiente profissional. Quando compreendemos bem diferentes tipos de texto, ganhamos mais segurança para participar de reuniões, redigir documentos e buscar novas oportunidades de crescimento.\n\nPortanto, incentivar o acesso aos livros na EJA não significa apenas cumprir uma tarefa escolar, mas fortalecer a cidadania e abrir caminhos para que cada estudante escreva sua própria história com autonomia.',
    status: 'evaluated',
    createdAt: '2026-11-05T19:30:00Z',
    updatedAt: '2026-11-06T20:10:00Z',
    submittedAt: '2026-11-06T20:10:00Z',
    aiAnalysis: {
      score: 88,
      criteria: {
        orthography: 92,
        grammar: 88,
        cohesion: 90,
        coherence: 90,
        structure: 88,
        argumentation: 84,
        clarity: 86,
      },
      strengths: [
        'Excelente divisão em introdução, desenvolvimento e conclusão.',
        'Uso eficaz de conectivos ("Nesse contexto", "Além disso", "Portanto").',
      ],
      improvements: [
        'Você pode incluir um exemplo concreto do cotidiano para enriquecer ainda mais o segundo parágrafo.',
      ],
      suggestions: [
        'Continue praticando a retomada da tese na conclusão, como feito no último parágrafo.',
      ],
      generalNotes:
        'Análise preliminar gerada automaticamente para apoiar sua revisão antes do envio ao professor.',
      analyzedAt: '2026-11-06T20:05:00Z',
    },
    teacherEvaluation: {
      teacherId: 'teacher-1',
      teacherName: 'Profa. Helena Martins',
      grade: 90,
      generalComments:
        'Parabéns pela clareza e maturidade na argumentação, Carlos! Seu texto apresenta progressão lógica muito bem construída.',
      strengths: [
        'Ótima articulação entre os parágrafos.',
        'Vocabulário adequado e respeitoso à norma culta.',
      ],
      improvements: [
        'Atenção apenas para aprofundar um pouco mais os exemplos sociais no desenvolvimento.',
      ],
      recommendations:
        'Na próxima produção, experimente citar uma obra lida no acervo para fortalecer seus argumentos.',
      evaluatedAt: '2026-11-08T18:45:00Z',
    },
  },
  {
    id: 'essay-2',
    studentId: 'student-1',
    studentName: 'Carlos Eduardo Silva',
    studentClass: 'EJA Ensino Médio - Etapa II (Noturno)',
    assignedTeacherId: 'teacher-1',
    title: 'Inclusão digital como ferramenta de cidadania',
    content:
      'Nos dias atuais, grande parte dos serviços públicos, vagas de emprego e oportunidades de estudo estão disponíveis na internet. Entretanto, muitos jovens e adultos ainda enfrentam dificuldades para utilizar ferramentas digitais no dia a dia.',
    status: 'draft',
    createdAt: '2026-11-20T21:00:00Z',
    updatedAt: '2026-11-20T21:15:00Z',
  },
  {
    id: 'essay-3',
    studentId: 'student-2',
    studentName: 'Mariana Aparecida Souza',
    studentClass: 'EJA Ensino Médio - Etapa II (Noturno)',
    assignedTeacherId: 'teacher-1',
    title: 'O papel da escola noturna na realização de sonhos adiados',
    content:
      'Muitos trabalhadores precisam interromper os estudos na juventude para ajudar no sustento da família. Anos depois, voltar à sala de aula representa coragem e esperança de conquistar uma vida melhor.\n\nNa escola noturna, encontramos professores que acolhem nossas experiências de vida e transformam o aprendizado em algo próximo da nossa realidade. A troca entre colegas de diferentes idades também fortalece a persistência de todos.\n\nDessa forma, valorizar a Educação de Jovens e Adultos é garantir que nunca seja tarde para aprender, crescer e transformar o futuro.',
    status: 'pending_review',
    createdAt: '2026-11-22T20:00:00Z',
    updatedAt: '2026-11-22T20:30:00Z',
    submittedAt: '2026-11-22T20:30:00Z',
    aiAnalysis: {
      score: 86,
      criteria: {
        orthography: 90,
        grammar: 86,
        cohesion: 85,
        coherence: 88,
        structure: 86,
        argumentation: 82,
        clarity: 85,
      },
      strengths: [
        'Texto coerente, sensível e com estrutura dissertativa bem definida.',
        'Bom fechamento retomando o tema central.',
      ],
      improvements: [
        'Explorar políticas públicas ou ações escolares que ajudam a evitar a evasão.',
      ],
      suggestions: [
        'Mantenha a clareza das frases curtas e diretas.',
      ],
      generalNotes:
        'Análise preliminar gerada automaticamente para apoiar sua revisão antes do envio ao professor.',
      analyzedAt: '2026-11-22T20:28:00Z',
    },
  },
];

export const SEED_TALKBACK: TalkBackPost[] = [
  {
    id: 'tb-1',
    authorId: 'teacher-1',
    authorName: 'Profa. Helena Martins',
    authorRole: 'teacher',
    type: 'announcement',
    subject: 'Bem-vindos ao trimestre de leitura do Entrelinhas!',
    content:
      'Olá, turma! Neste mês vamos trabalhar contos e novelas de Machado de Assis disponíveis no nosso Acervo. Recomendo começarem por "O Alienista" e registrarem suas impressões na aba Minhas Resenhas.',
    createdAt: '2026-11-10T18:00:00Z',
    readBy: ['teacher-1'],
    replies: [
      {
        id: 'rep-1',
        authorId: 'student-1',
        authorName: 'Carlos Eduardo Silva',
        authorRole: 'student',
        content: 'Professora, já concluí O Alienista e publiquei minha resenha. Gostei muito da história!',
        createdAt: '2026-11-11T19:20:00Z',
      },
    ],
  },
  {
    id: 'tb-2',
    authorId: 'student-2',
    authorName: 'Mariana Aparecida Souza',
    authorRole: 'student',
    type: 'question',
    subject: 'Dúvida sobre quantidade de parágrafos na redação',
    content:
      'Professora Helena, na redação desta semana precisamos escrever obrigatoriamente 4 parágrafos ou 3 parágrafos bem estruturados já atendem ao proposto?',
    createdAt: '2026-11-23T20:15:00Z',
    readBy: ['student-2'],
    replies: [],
  },
];

export const SEED_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-1',
    userId: 'student-1',
    title: 'Redação avaliada!',
    message: 'Profa. Helena Martins avaliou sua redação "A importância da leitura na vida adulta...".',
    read: false,
    linkTo: '/aluno/redacoes',
    createdAt: '2026-11-08T18:46:00Z',
  },
  {
    id: 'notif-2',
    userId: 'student-1',
    title: 'Novo comunicado no Talk Back',
    message: 'Profa. Helena Martins publicou um aviso sobre o trimestre de leitura.',
    read: false,
    linkTo: '/aluno/talk-back',
    createdAt: '2026-11-10T18:01:00Z',
  },
  {
    id: 'notif-3',
    userId: 'teacher-1',
    title: 'Nova redação aguardando avaliação',
    message: 'Mariana Aparecida Souza enviou "O papel da escola noturna na realização de sonhos adiados".',
    read: false,
    linkTo: '/professor/redacoes',
    createdAt: '2026-11-22T20:31:00Z',
  },
  {
    id: 'notif-4',
    userId: 'teacher-1',
    title: 'Nova dúvida no Talk Back',
    message: 'Mariana Aparecida Souza enviou uma dúvida sobre estrutura de redação.',
    read: false,
    linkTo: '/professor/talk-back',
    createdAt: '2026-11-23T20:16:00Z',
  },
];