// src/main.jsx
import React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';

// Optional: wrap in StrictMode only during development
const isDev = import.meta.env.DEV;

const rootElement = document.getElementById('root');

if (rootElement) {
  const root = createRoot(rootElement);

  // You can add global providers here (Auth, Theme, QueryClient, etc.)
  // Example:
  // <AuthProvider>
  //   <QueryClientProvider client={queryClient}>
  //     <App />
  //   </QueryClientProvider>
  // </AuthProvider>

  root.render(
    isDev ? (
      <React.StrictMode>
        <App />
      </React.StrictMode>
    ) : (
      <App />
    )
  );
} else {
  console.error('Root element not found in HTML');
}

// Optional: report web vitals (performance metrics) in production
if (!isDev && 'reportWebVitals' in window) {
  import('web-vitals').then(({ reportWebVitals }) => {
    reportWebVitals(console.log);
  });
                            }
