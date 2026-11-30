import { StudyChat } from './pages/StudyChat';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { DataProvider } from './contexts/DataContext';
import { AuthProvider } from './contexts/AuthContext';
import { useAuth } from './contexts/authState';
import { ProtectedRoute } from './components/shared/ProtectedRoute';
import { SessionStatus } from './components/shared/SessionStatus';
import { AccessibilityTools } from './components/shared/AccessibilityTools';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { StudentDashboard } from './pages/student/StudentDashboard';
import { LibraryCatalog } from './pages/student/LibraryCatalog';
import { MyBooks } from './pages/student/MyBooks';
import { MyReviews } from './pages/student/MyReviews';
import { EssaysPage } from './pages/student/EssaysPage';
import { EssayEditorPage } from './pages/student/EssayEditorPage';
import { StudentTalkBack } from './pages/student/StudentTalkBack';
import { TeacherDashboard } from './pages/teacher/TeacherDashboard';
import { StudentsList } from './pages/teacher/StudentsList';
import { CatalogManager } from './pages/teacher/CatalogManager';
import { EssaysReviewList } from './pages/teacher/EssaysReviewList';
import { EssayGradingPage } from './pages/teacher/EssayGradingPage';
import { TeacherTalkBack } from './pages/teacher/TeacherTalkBack';
import { TeacherProfile } from './pages/teacher/TeacherProfile';

const RootRedirect = () => {
  const { currentUser, isLoading, sessionError, refreshSession } = useAuth();
  if (isLoading || sessionError) return <SessionStatus error={sessionError} onRetry={refreshSession} />;
  if (!currentUser) return <Navigate to="/login" replace />;
  return (
    <Navigate
      to={currentUser.role === 'teacher' ? '/professor/dashboard' : '/aluno/dashboard'}
      replace
    />
  );
};

export function App() {
  return (
    <AuthProvider>
      <DataProvider>
        <BrowserRouter>
          <div id="page-content">
            <Routes>
              <Route path="/" element={<RootRedirect />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/cadastro" element={<RegisterPage />} />

              {/* Rotas do Aluno */}
              <Route path="/aluno" element={<ProtectedRoute allowedRole="student" />}>
                <Route path="dashboard" element={<StudentDashboard />} />
                <Route path="acervo" element={<LibraryCatalog />} />
                <Route path="biblioteca" element={<MyBooks />} />
                <Route path="resenhas" element={<MyReviews />} />
                <Route path="redacoes" element={<EssaysPage />} />
                <Route path="redacoes/:essayId" element={<EssayEditorPage />} />
                <Route path="assistente" element={<StudyChat />} />
                <Route path="talk-back" element={<StudentTalkBack />} />
              </Route>

              {/* Rotas do Professor */}
              <Route path="/professor" element={<ProtectedRoute allowedRole="teacher" />}>
                <Route path="dashboard" element={<TeacherDashboard />} />
                <Route path="redacoes" element={<EssaysReviewList />} />
                <Route path="redacoes/:essayId" element={<EssayGradingPage />} />
                <Route path="alunos" element={<StudentsList />} />
                <Route path="acervo" element={<CatalogManager />} />
                <Route path="assistente" element={<StudyChat />} />
                <Route path="talk-back" element={<TeacherTalkBack />} />
                <Route path="perfil" element={<TeacherProfile />} />
              </Route>

              <Route path="*" element={<RootRedirect />} />
            </Routes>
          </div>
          <AccessibilityTools />
        </BrowserRouter>
      </DataProvider>
    </AuthProvider>
  );
}

export default App;
