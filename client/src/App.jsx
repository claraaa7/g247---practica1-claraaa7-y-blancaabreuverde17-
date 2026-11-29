import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import RecipeList from './pages/RecipeList.jsx';
import RecipeDetail from './pages/RecipeDetail.jsx';
import RecipeFormPage from './pages/RecipeFormPage.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import NotFound from './pages/NotFound.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<RecipeList />} />
        {/* "new" va antes que ":id" para que no se confunda con un id */}
        <Route
          path="recipes/new"
          element={
            <ProtectedRoute>
              <RecipeFormPage />
            </ProtectedRoute>
          }
        />
        <Route path="recipes/:id" element={<RecipeDetail />} />
        <Route
          path="recipes/:id/edit"
          element={
            <ProtectedRoute>
              <RecipeFormPage />
            </ProtectedRoute>
          }
        />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}