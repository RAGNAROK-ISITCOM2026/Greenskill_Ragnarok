import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import App from './App.tsx';
import { ProgressProvider } from './game/state/progress';
import { ProfilePage } from './pages/ProfilePage';
import { TimelinePage } from './pages/TimelinePage';
import { ExhibitPage } from './pages/ExhibitPage';
import { JournalPage } from './pages/JournalPage';
import { CapsulePage } from './pages/CapsulePage';

// The game stays mounted on every route; the pages below open on top of it,
// so walking position and progress are kept when you come back.
ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <BrowserRouter>
            <ProgressProvider>
                <App />
                <Routes>
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route path="/timeline" element={<TimelinePage />} />
                    <Route path="/exhibit/:id" element={<ExhibitPage />} />
                    <Route path="/journal" element={<JournalPage />} />
                    <Route path="/capsule/:year" element={<CapsulePage />} />
                    <Route path="*" element={null} />
                </Routes>
            </ProgressProvider>
        </BrowserRouter>
    </React.StrictMode>,
)
