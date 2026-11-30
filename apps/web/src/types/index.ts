export type UserRole = 'student' | 'teacher';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  classGroup?: string;
  subjectArea?: string;
  avatarUrl?: string;
  classes?: { id: string; name: string }[];
}

export interface Book {
  canManage?: boolean;
  id: string;
  title: string;
  author: string;
  category: string;
  genre: string;
  synopsis: string;
  pages?: number;
  coverUrl: string;
  license: string;
}

export type ReadingStatus = 'want_to_read' | 'reading' | 'completed';

export interface UserBook {
  id: string;
  userId: string;
  bookId: string;
  status: ReadingStatus;
  progress: number;
  startedAt?: string;
  completedAt?: string;
}

export interface BookReview {
  id: string;
  userId: string;
  bookId: string;
  rating: number;
  opinion: string;
  favoritePart: string;
  wouldRecommend: boolean;
  createdAt: string;
}

export type EssayStatus = 'draft' | 'ai_analyzed' | 'pending_review' | 'evaluated';

export interface AIAnalysis {
  provider?: 'gemini';
  score: number;
  criteria: {
    orthography: number;
    grammar: number;
    cohesion: number;
    coherence: number;
    structure: number;
    argumentation: number;
    clarity: number;
  };
  strengths: string[];
  improvements: string[];
  suggestions: string[];
  generalNotes: string;
  analyzedAt: string;
}

export interface TeacherEvaluation {
  teacherId: string;
  teacherName: string;
  grade?: number;
  generalComments: string;
  strengths: string[];
  improvements: string[];
  recommendations: string;
  evaluatedAt: string;
}

export interface Essay {
  id: string;
  studentId: string;
  studentName: string;
  studentClass: string;
  assignedTeacherId: string;
  title: string;
  content: string;
  status: EssayStatus;
  createdAt: string;
  updatedAt: string;
  submittedAt?: string;
  aiAnalysis?: AIAnalysis;
  teacherEvaluation?: TeacherEvaluation;
}

export interface TalkBackReply {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  content: string;
  createdAt: string;
}

export interface TalkBackPost {
  classId: string;
  className: string;
  id: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  type: 'announcement' | 'question';
  subject: string;
  content: string;
  createdAt: string;
  readBy: string[];
  replies: TalkBackReply[];
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  read: boolean;
  linkTo: string;
  createdAt: string;
}
