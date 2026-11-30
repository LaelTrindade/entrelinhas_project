import { createContext, useContext } from 'react';
import type {
  User,
  Book,
  UserBook,
  BookReview,
  Essay,
  TalkBackPost,
  AppNotification,
  TeacherEvaluation,
} from '../types';

export type BookInput = Omit<Book, 'id' | 'canManage'>;
export type EssayInput = Pick<Essay, 'title' | 'content'> & { assignedTeacherId?: string };
export type EvaluationInput = Omit<TeacherEvaluation, 'teacherId' | 'teacherName' | 'evaluatedAt'>;
export type ReviewInput = Pick<
  BookReview,
  'bookId' | 'rating' | 'opinion' | 'favoritePart' | 'wouldRecommend'
>;

interface DataContextType {
  users: User[];
  books: Book[];
  userBooks: UserBook[];
  reviews: BookReview[];
  essays: Essay[];
  talkBackPosts: TalkBackPost[];
  notifications: AppNotification[];
  usersLoading: boolean;
  usersError: string;
  reloadUsers: () => void;
  isLoading: boolean;
  error: string;
  reload: () => void;
  addBook: (book: BookInput) => Promise<Book>;
  updateBook: (book: Book) => Promise<Book>;
  deleteBook: (bookId: string) => Promise<void>;
  addOrStartBook: (bookId: string, startImmediately?: boolean) => Promise<UserBook>;
  updateReadingProgress: (userBookId: string, progress: number) => Promise<UserBook>;
  saveReview: (review: ReviewInput) => Promise<BookReview>;
  saveEssay: (essay: EssayInput, essayId?: string) => Promise<Essay>;
  analyzeEssay: (essayId: string) => Promise<Essay>;
  submitEssayForReview: (essayId: string) => Promise<Essay>;
  evaluateEssay: (essayId: string, evaluation: EvaluationInput) => Promise<Essay>;
  addTalkBackPost: (post: {
    classId: string;
    subject: string;
    content: string;
  }) => Promise<TalkBackPost>;
  addTalkBackReply: (postId: string, content: string) => Promise<TalkBackPost>;
  markTalkBackAsRead: (postId: string) => Promise<TalkBackPost>;
  markAllNotificationsRead: () => Promise<void>;
}

export const DataContext = createContext<DataContextType | undefined>(undefined);

export function useData() {
  const context = useContext(DataContext);
  if (!context) throw new Error('useData deve ser utilizado dentro de um DataProvider');
  return context;
}
