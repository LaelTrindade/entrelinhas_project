import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import {
  DataContext,
  type BookInput,
  type EssayInput,
  type EvaluationInput,
  type ReviewInput,
} from './dataState';
import { useAuth } from './authState';
import { apiRequest, apiErrorMessage } from '../services/apiClient';

interface Snapshot {
  users: User[];
  books: Book[];
  userBooks: UserBook[];
  reviews: BookReview[];
  essays: Essay[];
  talkBackPosts: TalkBackPost[];
  notifications: AppNotification[];
}
const EMPTY: Snapshot = {
  users: [],
  books: [],
  userBooks: [],
  reviews: [],
  essays: [],
  talkBackPosts: [],
  notifications: [],
};
const cover = (book: Book): Book => ({
  ...book,
  coverUrl: book.coverUrl || generateBookCover(book.title, book.author),
});
const upsert = <T extends { id: string }>(items: T[], item: T) =>
  items.some((value) => value.id === item.id)
    ? items.map((value) => (value.id === item.id ? item : value))
    : [item, ...items];
const bookInput = (book: BookInput) => ({
  title: book.title,
  author: book.author,
  category: book.category,
  genre: book.genre,
  synopsis: book.synopsis,
  pages: book.pages ?? null,
  license: book.license,
  coverUrl: book.coverUrl.startsWith('data:') ? '' : book.coverUrl,
});

function AccountDataProvider({ user, children }: { user: User | null; children: React.ReactNode }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const loadController = useRef<AbortController | null>(null);
  const lifetime = useRef(new AbortController());
  const userId = user?.id;

  const refresh = useCallback(async () => {
    if (!userId || lifetime.current.signal.aborted) return;
    loadController.current?.abort();
    const controller = new AbortController();
    loadController.current = controller;
    const ticket = ++generation.current;
    try {
      const options = { signal: controller.signal };
      const [users, books, library, reviews, essays, posts, notifications] = await Promise.all([
        apiRequest<{ users: User[] }>('/api/users', options),
        apiRequest<{ books: Book[] }>('/api/books', options),
        apiRequest<{ userBooks: UserBook[] }>('/api/library', options),
        apiRequest<{ reviews: BookReview[] }>('/api/reviews', options),
        apiRequest<{ essays: Essay[] }>('/api/essays', options),
        apiRequest<{ posts: TalkBackPost[] }>('/api/talk-back', options),
        apiRequest<{ notifications: AppNotification[] }>('/api/notifications', options),
      ]);
      if (
        controller.signal.aborted ||
        ticket !== generation.current ||
        lifetime.current.signal.aborted
      )
        return;
      setSnapshot({
        ...users,
        books: books.books.map(cover),
        ...library,
        ...reviews,
        ...essays,
        talkBackPosts: posts.posts,
        ...notifications,
      });
      setError('');
    } catch (failure) {
      if (
        controller.signal.aborted ||
        ticket !== generation.current ||
        lifetime.current.signal.aborted
      )
        return;
      setError(apiErrorMessage(failure));
    }
  }, [userId]);

  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    const initialTimer = window.setTimeout(() => {
      void refresh();
    }, 0);
    const onFocus = () => {
      if (!document.hidden) void refresh();
    };
    const timer = window.setInterval(onFocus, 15000);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      controller.abort();
      loadController.current?.abort();
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [refresh]);

  const data = snapshot ?? EMPTY;
  const reload = () => {
    void refresh();
  };
  const mutate = async <T,>(
    path: string,
    method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
    body?: unknown,
    timeoutMs?: number,
  ) => {
    // Uma leitura iniciada antes da gravação não deve substituir seu resultado.
    generation.current++;
    loadController.current?.abort();
    const result = await apiRequest<T>(path, { method, body, timeoutMs, signal: lifetime.current.signal });
    generation.current++;
    loadController.current?.abort();
    return result;
  };
  const update = <K extends keyof Snapshot>(key: K, value: Snapshot[K][number]) => {
    setSnapshot((previous) =>
      previous
        ? { ...previous, [key]: upsert(previous[key] as { id: string }[], value) }
        : previous,
    );
  };
  const addBook = async (input: BookInput) => {
    const { book } = await mutate<{ book: Book }>('/api/books', 'POST', bookInput(input));
    const displayed = cover(book);
    update('books', displayed);
    return displayed;
  };
  const updateBook = async (input: Book) => {
    const { book } = await mutate<{ book: Book }>(
      `/api/books/${input.id}`,
      'PATCH',
      bookInput(input),
    );
    const displayed = cover(book);
    update('books', displayed);
    return displayed;
  };
  const deleteBook = async (id: string) => {
    await mutate(`/api/books/${id}`, 'DELETE');
    setSnapshot((previous) =>
      previous ? { ...previous, books: previous.books.filter((book) => book.id !== id) } : previous,
    );
  };
  const addOrStartBook = async (bookId: string, startImmediately = false) => {
    const { userBook } = await mutate<{ userBook: UserBook }>('/api/library', 'POST', {
      bookId,
      startImmediately,
    });
    update('userBooks', userBook);
    return userBook;
  };
  const updateReadingProgress = async (id: string, progress: number) => {
    const { userBook } = await mutate<{ userBook: UserBook }>(`/api/library/${id}`, 'PATCH', {
      progress,
    });
    update('userBooks', userBook);
    return userBook;
  };
  const saveReview = async ({ bookId, ...input }: ReviewInput) => {
    const { review } = await mutate<{ review: BookReview }>(`/api/reviews/${bookId}`, 'PUT', input);
    update('reviews', review);
    return review;
  };
  const saveEssay = async (input: EssayInput, id?: string) => {
    const { essay } = await mutate<{ essay: Essay }>(
      id ? `/api/essays/${id}` : '/api/essays',
      id ? 'PATCH' : 'POST',
      input,
    );
    update('essays', essay);
    return essay;
  };
  const essayAction = async (id: string, action: string, body: unknown = {}) => {
    const { essay } = await mutate<{ essay: Essay }>(
      `/api/essays/${id}/${action}`, 'POST', body, action === 'analyze' ? 50000 : undefined,
    );
    update('essays', essay);
    return essay;
  };
  const postAction = async (path: string, body: unknown) => {
    const { post } = await mutate<{ post: TalkBackPost }>(path, 'POST', body);
    update('talkBackPosts', post);
    return post;
  };
  const markTalkBackAsRead = async (id: string) => {
    const { post } = await mutate<{ post: TalkBackPost }>(`/api/talk-back/${id}/read`, 'POST', {});
    setSnapshot((previous) =>
      previous
        ? {
            ...previous,
            talkBackPosts: previous.talkBackPosts.map((item) =>
              item.id === id ? { ...item, readBy: post.readBy } : item,
            ),
          }
        : previous,
    );
    return post;
  };
  const markAllNotificationsRead = async () => {
    await mutate('/api/notifications/read', 'POST', {});
    setSnapshot((previous) =>
      previous
        ? {
            ...previous,
            notifications: previous.notifications.map((item) => ({ ...item, read: true })),
          }
        : previous,
    );
  };

  return (
    <DataContext.Provider
      value={{
        ...data,
        users: user
          ? [
              data.users.find((item) => item.id === user.id) ?? user,
              ...data.users.filter((item) => item.id !== user.id),
            ]
          : [],
        isLoading: Boolean(user && !snapshot),
        error,
        reload,
        usersLoading: Boolean(user && !snapshot),
        usersError: error,
        reloadUsers: reload,
        addBook,
        updateBook,
        deleteBook,
        addOrStartBook,
        updateReadingProgress,
        saveReview,
        saveEssay,
        analyzeEssay: (id) => essayAction(id, 'analyze'),
        submitEssayForReview: (id) => essayAction(id, 'submit'),
        evaluateEssay: (id: string, input: EvaluationInput) => essayAction(id, 'evaluation', input),
        addTalkBackPost: (input) => postAction('/api/talk-back', input),
        addTalkBackReply: (id, content) => postAction(`/api/talk-back/${id}/replies`, { content }),
        markTalkBackAsRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useAuth();
  return (
    <AccountDataProvider key={currentUser?.id ?? 'anonymous'} user={currentUser}>
      {children}
    </AccountDataProvider>
  );
};
