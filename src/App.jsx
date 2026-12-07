import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./AuthContext.jsx";
import Signup from "./pages/Signup.jsx";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Privacy from "./pages/Privacy.jsx";
import ExtrasLayout from "./extras/ExtrasLayout.jsx";
import { ChatPage, ExercisesRoute, HydrationPage, RunPage } from "./extras/ExtrasPages.jsx";

function Protected({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Protected><Dashboard /></Protected>} />
      <Route element={<Protected><ExtrasLayout /></Protected>}>
        <Route path="/assistant" element={<ChatPage />} />
        <Route path="/exercises" element={<ExercisesRoute />} />
        <Route path="/events" element={<Navigate to="/exercises" replace />} />
        <Route path="/hydration" element={<HydrationPage />} />
        <Route path="/run" element={<RunPage />} />
      </Route>
      <Route path="/signup" element={<Signup />} />
      <Route path="/login" element={<Login />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}