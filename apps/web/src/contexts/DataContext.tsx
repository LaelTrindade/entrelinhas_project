import React, { useState, useEffect, useReducer } from 'react';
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
  SEED_BOOKS,
  SEED_USER_BOOKS,
  SEED_REVIEWS,
  SEED_ESSAYS,
  SEED_TALKBACK,
  SEED_NOTIFICATIONS,
} from '../data/seedData';
import { generateBookCover } from '../utils/bookCover';
import { DataContext } from './dataState';
import { essayWorkflowReducer } from './essayWorkflow';
import { useAuth } from './authState';
import { apiRequest } from '../services/apiClient';

const STORAGE_KEYS = {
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

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useAuth();
  const [directory, setDirectory] = useState<{ owner: string; users: User[]; error: string }>({ owner: '', users: [], error: '' });
  const [directoryVersion, setDirectoryVersion] = useState(0);
  const owner = currentUser ? `${currentUser.id}:${directoryVersion}` : '';
  const usersLoading = Boolean(currentUser && directory.owner !== owner);
  const usersError = directory.owner === owner ? directory.error : '';
  const users = currentUser
    ? [currentUser, ...(directory.owner === owner ? directory.users.filter((user) => user.id !== currentUser.id) : [])]
    : [];
  const reloadUsers = () => setDirectoryVersion((version) => version + 1);

  useEffect(() => {
    if (!currentUser) return;
    const controller = new AbortController();
    apiRequest<{ users: User[] }>('/api/users', { signal: controller.signal })
      .then((data) => setDirectory({ owner, users: data.users, error: '' }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setDirectory({ owner, users: [], error: error instanceof Error ? error.message : 'Não foi possível carregar os usuários.' });
      });
    return () => controller.abort();
  }, [currentUser, owner]);
  const [books, setBooks] = useState<Book[]>(() => loadFromStorage(STORAGE_KEYS.BOOKS, SEED_BOOKS));
  const [userBooks, setUserBooks] = useState<UserBook[]>(() =>
    loadFromStorage(STORAGE_KEYS.USER_BOOKS, SEED_USER_BOOKS)
  );
  const [reviews, setReviews] = useState<BookReview[]>(() =>
    loadFromStorage(STORAGE_KEYS.REVIEWS, SEED_REVIEWS)
  );
  const [{ essays, notifications }, dispatchWorkflow] = useReducer(essayWorkflowReducer, null, () => ({
    essays: loadFromStorage<Essay[]>(STORAGE_KEYS.ESSAYS, SEED_ESSAYS),
    notifications: loadFromStorage<AppNotification[]>(STORAGE_KEYS.NOTIFICATIONS, SEED_NOTIFICATIONS),
  }));
  const [talkBackPosts, setTalkBackPosts] = useState<TalkBackPost[]>(() =>
    loadFromStorage(STORAGE_KEYS.TALKBACK, SEED_TALKBACK)
  );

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
    dispatchWorkflow({ type: 'notify', notification: newNotif });
  };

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
        let status: ReadingStatus;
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
    dispatchWorkflow({ type: 'save', essay });
  };

  const submitEssayForReview = (essayId: string) => {
    dispatchWorkflow({
      type: 'submit',
      essayId,
      now: new Date().toISOString(),
      notificationId: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    });
  };

  const evaluateEssay = (essayId: string, evaluation: TeacherEvaluation) => {
    dispatchWorkflow({
      type: 'evaluate',
      essayId,
      evaluation,
      notificationId: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    });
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
    dispatchWorkflow({ type: 'markRead', userId });
  };

  const resetDemoData = () => {
    setBooks(SEED_BOOKS);
    setUserBooks(SEED_USER_BOOKS);
    setReviews(SEED_REVIEWS);
    dispatchWorkflow({ type: 'reset', essays: SEED_ESSAYS, notifications: SEED_NOTIFICATIONS });
    setTalkBackPosts(SEED_TALKBACK);
  };

  const visibleUserIds = new Set(users.map((user) => user.id));
  const visibleEssays = essays.filter((essay) => currentUser?.role === 'teacher'
    ? essay.assignedTeacherId === currentUser.id && visibleUserIds.has(essay.studentId)
    : essay.studentId === currentUser?.id);

  return (
    <DataContext.Provider
      value={{
        users,
        books,
        userBooks: userBooks.filter((entry) => visibleUserIds.has(entry.userId)),
        reviews: reviews.filter((review) => visibleUserIds.has(review.userId)),
        essays: visibleEssays,
        talkBackPosts: talkBackPosts.filter((post) => visibleUserIds.has(post.authorId)),
        notifications,
        usersLoading,
        usersError,
        reloadUsers,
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
