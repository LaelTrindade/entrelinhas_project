import React, { createContext, useContext, useState, useEffect } from 'react';
import type {
  User,
  Book,
  UserBook,
  BookReview,
  Essay,
  TalkBackPost,
  AppNotification,
  ReadingStatus,
  TeacherEvaluation,
} from '../types';
import {
  SEED_USERS,
  SEED_BOOKS,
  SEED_USER_BOOKS,
  SEED_REVIEWS,
  SEED_ESSAYS,
  SEED_TALKBACK,
  SEED_NOTIFICATIONS,
} from '../data/seedData';
import { generateBookCover } from '../utils/bookCover';

const STORAGE_KEYS = {
  USERS: 'entrelinhas_users_v1',
  BOOKS: 'entrelinhas_books_v1',
  USER_BOOKS: 'entrelinhas_user_books_v1',
  REVIEWS: 'entrelinhas_reviews_v1',
  ESSAYS: 'entrelinhas_essays_v1',
  TALKBACK: 'entrelinhas_talkback_v1',
  NOTIFICATIONS: 'entrelinhas_notifications_v1',
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

interface DataContextType {
  users: User[];
  books: Book[];
  userBooks: UserBook[];
  reviews: BookReview[];
  essays: Essay[];
  talkBackPosts: TalkBackPost[];
  notifications: AppNotification[];
  addUser: (user: User) => void;
  updateUser: (user: User) => void;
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

const DataContext = createContext<DataContextType | undefined>(undefined);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [users, setUsers] = useState<User[]>(() => loadFromStorage(STORAGE_KEYS.USERS, SEED_USERS));
  const [books, setBooks] = useState<Book[]>(() => loadFromStorage(STORAGE_KEYS.BOOKS, SEED_BOOKS));
  const [userBooks, setUserBooks] = useState<UserBook[]>(() =>
    loadFromStorage(STORAGE_KEYS.USER_BOOKS, SEED_USER_BOOKS)
  );
  const [reviews, setReviews] = useState<BookReview[]>(() =>
    loadFromStorage(STORAGE_KEYS.REVIEWS, SEED_REVIEWS)
  );
  const [essays, setEssays] = useState<Essay[]>(() =>
    loadFromStorage(STORAGE_KEYS.ESSAYS, SEED_ESSAYS)
  );
  const [talkBackPosts, setTalkBackPosts] = useState<TalkBackPost[]>(() =>
    loadFromStorage(STORAGE_KEYS.TALKBACK, SEED_TALKBACK)
  );
  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    loadFromStorage(STORAGE_KEYS.NOTIFICATIONS, SEED_NOTIFICATIONS)
  );

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.BOOKS, JSON.stringify(books));
  }, [books]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.USER_BOOKS, JSON.stringify(userBooks));
  }, [userBooks]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.REVIEWS, JSON.stringify(reviews));
  }, [reviews]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ESSAYS, JSON.stringify(essays));
  }, [essays]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.TALKBACK, JSON.stringify(talkBackPosts));
  }, [talkBackPosts]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notifications));
  }, [notifications]);

  const pushNotification = (notif: Omit<AppNotification, 'id' | 'createdAt' | 'read'>) => {
    const newNotif: AppNotification = {
      ...notif,
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      read: false,
      createdAt: new Date().toISOString(),
    };
    setNotifications((prev) => [newNotif, ...prev]);
  };

  const addUser = (user: User) => setUsers((prev) => [...prev, user]);

  const updateUser = (updated: User) =>
    setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));

  const addBook = (bookData: Omit<Book, 'id'>) => {
    const newBook: Book = {
      ...bookData,
      id: `book-${Date.now()}`,
      coverUrl: bookData.coverUrl.trim()
        ? bookData.coverUrl
        : generateBookCover(bookData.title, bookData.author),
    };
    setBooks((prev) => [newBook, ...prev]);
  };

  const updateBook = (updated: Book) => {
    setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
  };

  const deleteBook = (bookId: string) => {
    setBooks((prev) => prev.filter((b) => b.id !== bookId));
  };

  const addOrStartBook = (userId: string, bookId: string, startImmediately = false) => {
    setUserBooks((prev) => {
      const existing = prev.find((ub) => ub.userId === userId && ub.bookId === bookId);
      const today = new Date().toISOString().split('T')[0];

      if (existing) {
        if (startImmediately && existing.status === 'want_to_read') {
          return prev.map((ub) =>
            ub.id === existing.id
              ? { ...ub, status: 'reading', progress: Math.max(ub.progress, 5), startedAt: today }
              : ub
          );
        }
        return prev;
      }

      const newEntry: UserBook = {
        id: `ub-${Date.now()}`,
        userId,
        bookId,
        status: startImmediately ? 'reading' : 'want_to_read',
        progress: startImmediately ? 5 : 0,
        startedAt: startImmediately ? today : undefined,
      };
      return [newEntry, ...prev];
    });
  };

  const updateReadingProgress = (userBookId: string, rawProgress: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(rawProgress)));
    const today = new Date().toISOString().split('T')[0];

    setUserBooks((prev) =>
      prev.map((ub) => {
        if (ub.id !== userBookId) return ub;
        let status: ReadingStatus = ub.status;
        let startedAt = ub.startedAt;
        let completedAt = ub.completedAt;

        if (clamped >= 100) {
          status = 'completed';
          startedAt = startedAt || today;
          completedAt = completedAt || today;
        } else if (clamped > 0) {
          status = 'reading';
          startedAt = startedAt || today;
          completedAt = undefined;
        } else {
          status = 'want_to_read';
          completedAt = undefined;
        }

        return { ...ub, progress: clamped, status, startedAt, completedAt };
      })
    );
  };

  const saveReview = (reviewInput: Omit<BookReview, 'id' | 'createdAt'> & { id?: string }) => {
    const today = new Date().toISOString().split('T')[0];
    setReviews((prev) => {
      const existing = prev.find(
        (r) => r.id === reviewInput.id || (r.userId === reviewInput.userId && r.bookId === reviewInput.bookId)
      );
      if (existing) {
        return prev.map((r) => (r.id === existing.id ? { ...r, ...reviewInput } : r));
      }
      return [
        {
          ...reviewInput,
          id: `rev-${Date.now()}`,
          createdAt: today,
        },
        ...prev,
      ];
    });
  };

  const saveEssay = (essay: Essay) => {
    setEssays((prev) => {
      const exists = prev.some((e) => e.id === essay.id);
      if (exists) {
        return prev.map((e) => (e.id === essay.id ? essay : e));
      }
      return [essay, ...prev];
    });
  };

  const submitEssayForReview = (essayId: string) => {
    const now = new Date().toISOString();
    let targetEssay: Essay | undefined;

    setEssays((prev) =>
      prev.map((e) => {
        if (e.id !== essayId) return e;
        targetEssay = {
          ...e,
          status: 'pending_review',
          submittedAt: now,
          updatedAt: now,
        };
        return targetEssay;
      })
    );

    if (targetEssay) {
      pushNotification({
        userId: targetEssay.assignedTeacherId || 'teacher-1',
        title: 'Nova redação enviada',
        message: `${targetEssay.studentName} enviou "${targetEssay.title}" para avaliação.`,
        linkTo: '/professor/redacoes',
      });
    }
  };

  const evaluateEssay = (essayId: string, evaluation: TeacherEvaluation) => {
    let targetEssay: Essay | undefined;

    setEssays((prev) =>
      prev.map((e) => {
        if (e.id !== essayId) return e;
        targetEssay = {
          ...e,
          status: 'evaluated',
          teacherEvaluation: evaluation,
          updatedAt: evaluation.evaluatedAt,
        };
        return targetEssay;
      })
    );

    if (targetEssay) {
      pushNotification({
        userId: targetEssay.studentId,
        title: 'Sua redação foi avaliada!',
        message: `${evaluation.teacherName} enviou o feedback de "${targetEssay.title}".`,
        linkTo: '/aluno/redacoes',
      });
    }
  };

  const addTalkBackPost = (post: Omit<TalkBackPost, 'id' | 'createdAt' | 'readBy' | 'replies'>) => {
    const newPost: TalkBackPost = {
      ...post,
      id: `tb-${Date.now()}`,
      createdAt: new Date().toISOString(),
      readBy: [post.authorId],
      replies: [],
    };
    setTalkBackPosts((prev) => [newPost, ...prev]);

    if (post.type === 'announcement') {
      users
        .filter((u) => u.role === 'student')
        .forEach((student) => {
          pushNotification({
            userId: student.id,
            title: 'Novo comunicado publicado',
            message: `${post.authorName}: ${post.subject}`,
            linkTo: '/aluno/talk-back',
          });
        });
    } else {
      users
        .filter((u) => u.role === 'teacher')
        .forEach((teacher) => {
          pushNotification({
            userId: teacher.id,
            title: 'Nova dúvida de aluno',
            message: `${post.authorName}: ${post.subject}`,
            linkTo: '/professor/talk-back',
          });
        });
    }
  };

  const addTalkBackReply = (
    postId: string,
    reply: { authorId: string; authorName: string; authorRole: 'student' | 'teacher'; content: string }
  ) => {
    setTalkBackPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        return {
          ...post,
          readBy: [reply.authorId],
          replies: [
            ...post.replies,
            {
              ...reply,
              id: `rep-${Date.now()}`,
              createdAt: new Date().toISOString(),
            },
          ],
        };
      })
    );
  };

  const markTalkBackAsRead = (postId: string, userId: string) => {
    setTalkBackPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId || post.readBy.includes(userId)) return post;
        return { ...post, readBy: [...post.readBy, userId] };
      })
    );
  };

  const markAllNotificationsRead = (userId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.userId === userId ? { ...n, read: true } : n))
    );
  };

  const resetDemoData = () => {
    setUsers(SEED_USERS);
    setBooks(SEED_BOOKS);
    setUserBooks(SEED_USER_BOOKS);
    setReviews(SEED_REVIEWS);
    setEssays(SEED_ESSAYS);
    setTalkBackPosts(SEED_TALKBACK);
    setNotifications(SEED_NOTIFICATIONS);
  };

  return (
    <DataContext.Provider
      value={{
        users,
        books,
        userBooks,
        reviews,
        essays,
        talkBackPosts,
        notifications,
        addUser,
        updateUser,
        addBook,
        updateBook,
        deleteBook,
        addOrStartBook,
        updateReadingProgress,
        saveReview,
        saveEssay,
        submitEssayForReview,
        evaluateEssay,
        addTalkBackPost,
        addTalkBackReply,
        markTalkBackAsRead,
        markAllNotificationsRead,
        resetDemoData,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export function useData() {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData deve ser utilizado dentro de um DataProvider');
  }
  return context;
}