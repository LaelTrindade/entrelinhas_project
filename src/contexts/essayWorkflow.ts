import type { AppNotification, Essay, TeacherEvaluation } from '../types';

interface EssayWorkflowState {
  essays: Essay[];
  notifications: AppNotification[];
}

type EssayWorkflowAction =
  | { type: 'save'; essay: Essay }
  | { type: 'submit'; essayId: string; now: string; notificationId: string }
  | { type: 'evaluate'; essayId: string; evaluation: TeacherEvaluation; notificationId: string }
  | { type: 'notify'; notification: AppNotification }
  | { type: 'markRead'; userId: string }
  | ({ type: 'reset' } & EssayWorkflowState);

// Both changes share one state transition, including save + submit in the same event.
export function essayWorkflowReducer(
  state: EssayWorkflowState,
  action: EssayWorkflowAction,
): EssayWorkflowState {
  switch (action.type) {
    case 'save': {
      const existing = state.essays.find((essay) => essay.id === action.essay.id);
      if (existing?.status === 'pending_review' || existing?.status === 'evaluated') return state;
      return {
        ...state,
        essays: existing
          ? state.essays.map((essay) => essay.id === action.essay.id ? action.essay : essay)
          : [action.essay, ...state.essays],
      };
    }
    case 'submit': {
      const essay = state.essays.find((item) => item.id === action.essayId);
      if (!essay || essay.status === 'pending_review' || essay.status === 'evaluated') return state;
      return {
        essays: state.essays.map((item) => item.id === essay.id
          ? { ...item, status: 'pending_review', submittedAt: action.now, updatedAt: action.now }
          : item),
        notifications: [{
          id: action.notificationId,
          createdAt: action.now,
          read: false,
          userId: essay.assignedTeacherId || 'teacher-1',
          title: 'Nova redação enviada',
          message: `${essay.studentName} enviou "${essay.title}" para avaliação.`,
          linkTo: '/professor/redacoes',
        }, ...state.notifications],
      };
    }
    case 'evaluate': {
      const essay = state.essays.find((item) => item.id === action.essayId);
      if (!essay || (essay.status !== 'pending_review' && essay.status !== 'evaluated')) return state;
      return {
        essays: state.essays.map((item) => item.id === essay.id
          ? { ...item, status: 'evaluated', teacherEvaluation: action.evaluation, updatedAt: action.evaluation.evaluatedAt }
          : item),
        notifications: [{
          id: action.notificationId,
          createdAt: action.evaluation.evaluatedAt,
          read: false,
          userId: essay.studentId,
          title: 'Sua redação foi avaliada!',
          message: `${action.evaluation.teacherName} enviou o feedback de "${essay.title}".`,
          linkTo: '/aluno/redacoes',
        }, ...state.notifications],
      };
    }
    case 'notify':
      return { ...state, notifications: [action.notification, ...state.notifications] };
    case 'markRead':
      return {
        ...state,
        notifications: state.notifications.map((item) => item.userId === action.userId
          ? { ...item, read: true }
          : item),
      };
    case 'reset':
      return { essays: action.essays, notifications: action.notifications };
  }
}
