import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { DataProvider } from './contexts/DataContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ProtectedRoute } from './components/shared/ProtectedRoute';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { StudentDashboard } from './pages/student/StudentDashboard';
import { LibraryCatalog } from './pages/student/LibraryCatalog';
import { MyBooks } from './pages/student/MyBooks';
import { MyReviews } from './pages/student/MyReviews';
import { EssaysPage } from './pages/student/EssaysPage';
import { EssayEditorPage } from './pages/student/EssayEditorPage';
import { TeacherDashboard } from './pages/teacher/TeacherDashboard';
import { StudentsList } from './pages/teacher/StudentsList';
import { CatalogManager } from './pages/teacher/CatalogManager';
import { EssaysReviewList } from './pages/teacher/EssaysReviewList';
import { EssayGradingPage } from './pages/teacher/EssayGradingPage';
import { TeacherProfile } from './pages/teacher/TeacherProfile';

const PlaceholderPage = ({ title }: { title: string }) => (
  <div className="bg-surface-card border border-slate-200 rounded-xl p-6 shadow-sm">
    <h1 className="text-2xl font-bold text-brand-primary">{title}</h1>
    <p className="text-ink-secondary mt-2">
      Em implementação na Etapa 6.
    </p>
  </div>
);

const RootRedirect = () => {
  const { currentUser } = useAuth();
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
    <DataProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/cadastro" element={<RegisterPage />} />

            <Route path="/aluno" element={<ProtectedRoute allowedRole="student" />}>
              <Route path="dashboard" element={<StudentDashboard />} />
              <Route path="acervo" element={<LibraryCatalog />} />
              <Route path="biblioteca" element={<MyBooks />} />
              <Route path="resenhas" element={<MyReviews />} />
              <Route path="redacoes" element={<EssaysPage />} />
              <Route path="redacoes/:essayId" element={<EssayEditorPage />} />
              <Route path="talk-back" element={<PlaceholderPage title="Talk Back — Mural" />} />
            </Route>

            <Route path="/professor" element={<ProtectedRoute allowedRole="teacher" />}>
              <Route path="dashboard" element={<TeacherDashboard />} />
              <Route path="redacoes" element={<EssaysReviewList />} />
              <Route path="redacoes/:essayId" element={<EssayGradingPage />} />
              <Route path="alunos" element={<StudentsList />} />
              <Route path="acervo" element={<CatalogManager />} />
              <Route path="talk-back" element={<PlaceholderPage title="Talk Back — Professor" />} />
              <Route path="perfil" element={<TeacherProfile />} />
            </Route>

            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </DataProvider>
  );
}

export default App;
