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
  addBook: (book: Omit<Book, 'id'>) => void;
  updateBook: (book: Book) => void;
  deleteBook: (bookId: string) => void;
  addOrStartBook: (userId: string, bookId: string, startImmediately?: boolean) => void;
  updateReadingProgress: (userBookId: string, progress: number) => void;
  saveReview: (review: Omit<BookReview, 'id' | 'createdAt'> & { id?: string }) => void;
  saveEssay: (essay: Essay) => void;
  submitEssayForReview: (essayId: string) => void;
  evaluateEssay: (essayId: string, evaluation: TeacherEvaluation) => void;
  addTalkBackPost: (post: Omit<TalkBackPost, 'id' | 'createdAt' | 'readBy' | 'replies'>) => void;
  addTalkBackReply: (
    postId: string,
    reply: { authorId: string; authorName: string; authorRole: 'student' | 'teacher'; content: string }
  ) => void;
  markTalkBackAsRead: (postId: string, userId: string) => void;
  markAllNotificationsRead: (userId: string) => void;
  resetDemoData: () => void;
}

export const DataContext = createContext<DataContextType | undefined>(undefined);

export function useData() {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData deve ser utilizado dentro de um DataProvider');
  }
  return context;
}
