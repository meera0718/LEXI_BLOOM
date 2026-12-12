import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { LensWorkspacePage } from "@bloom-lens/pages/LensWorkspacePage";
import { NotesWorkspacePage } from "@bloom-notes/pages/NotesWorkspacePage";
import { QuizWorkspacePage } from "@bloom-quiz/pages/QuizWorkspacePage";
import { ReaderWorkspacePage } from "@bloom-reader/pages/ReaderWorkspacePage";
import { SimplifyWorkspacePage } from "@bloom-simplify/pages/SimplifyWorkspacePage";
import { VisualWorkspacePage } from "@bloom-visual/pages/VisualWorkspacePage";
import { VoiceWorkspacePage } from "@bloom-voice/pages/VoiceWorkspacePage";
import { WordsWorkspacePage } from "@bloom-words/pages/WordsWorkspacePage";
import { AuthProvider } from "@frontend/authentication/AuthContext";
import { ForgotPasswordPage } from "@frontend/authentication/ForgotPasswordPage";
import { LoginPage } from "@frontend/authentication/LoginPage";
import { ProtectedRoute } from "@frontend/authentication/ProtectedRoute";
import { RegisterPage } from "@frontend/authentication/RegisterPage";
import { FeatureThemeSurface } from "@frontend/components/common/FeatureThemeSurface";
import { AppearanceProvider } from "@frontend/contexts/AppearanceContext";
import { AppShell } from "@frontend/navigation/AppShell";
import { ConnectDashboardPage } from "@frontend/pages/connect/ConnectDashboardPage";
import { DashboardPage } from "@frontend/pages/dashboard/DashboardPage";
import { ProfilePage } from "@frontend/pages/profile/ProfilePage";
import { AppearanceStudioPage } from "@frontend/pages/settings/AppearanceStudioPage";
import { DashboardCustomisationPage } from "@frontend/pages/settings/DashboardCustomisationPage";
import { SettingsPage } from "@frontend/pages/settings/SettingsPage";

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />

      <Route
        element={
          <AppearanceProvider>
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          </AppearanceProvider>
        }
      >
        <Route path="/" element={<DashboardPage />} />
        <Route
          path="/reader"
          element={
            <FeatureThemeSurface feature="reader">
              <ReaderWorkspacePage />
            </FeatureThemeSurface>
          }
        />
        <Route
          path="/simplify"
          element={
            <FeatureThemeSurface feature="simplify">
              <SimplifyWorkspacePage />
            </FeatureThemeSurface>
          }
        />
        <Route
          path="/voice"
          element={
            <FeatureThemeSurface feature="voice">
              <VoiceWorkspacePage />
            </FeatureThemeSurface>
          }
        />
        <Route
          path="/visual"
          element={
            <FeatureThemeSurface feature="visual">
              <VisualWorkspacePage />
            </FeatureThemeSurface>
          }
        />
        <Route
          path="/quiz"
          element={
            <FeatureThemeSurface feature="quiz">
              <QuizWorkspacePage />
            </FeatureThemeSurface>
          }
        />
        <Route
          path="/words"
          element={
            <FeatureThemeSurface feature="words">
              <WordsWorkspacePage />
            </FeatureThemeSurface>
          }
        />
        <Route
          path="/notes"
          element={
            <FeatureThemeSurface feature="notes">
              <NotesWorkspacePage />
            </FeatureThemeSurface>
          }
        />
        <Route
          path="/lens"
          element={
            <FeatureThemeSurface feature="lens">
              <LensWorkspacePage />
            </FeatureThemeSurface>
          }
        />
        <Route
          path="/connect"
          element={
            <FeatureThemeSurface feature="connect">
              <ConnectDashboardPage />
            </FeatureThemeSurface>
          }
        />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/settings/appearance" element={<AppearanceStudioPage />} />
        <Route path="/settings/dashboards" element={<DashboardCustomisationPage />} />
        <Route path="/profile" element={<ProfilePage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
