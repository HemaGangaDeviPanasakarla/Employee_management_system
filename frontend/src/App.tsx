import React from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { WebMCPTools } from './webmcp/WebMCPTools';

const AppContent: React.FC = () => {
  const { currentUser, loading } = useAuth();

  if (loading) {
    return (
      <div className="app-loader">
        <div className="spinner"></div>
        <p>Loading Employee Portal...</p>
      </div>
    );
  }

  return currentUser ? <DashboardPage /> : <LoginPage />;
};

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppContent />
        <WebMCPTools />
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
