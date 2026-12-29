import { useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import { HomePage } from './pages/HomePage';
import { TeacherLogin } from './pages/teacher/TeacherLogin';
import { TeacherRegister } from './pages/teacher/TeacherRegister';
import { TeacherDashboard } from './pages/teacher/TeacherDashboard';
import { StudentLogin } from './pages/student/StudentLogin';
import { StudentDashboard } from './pages/student/StudentDashboard';
import { api } from './lib/api';

let hasTriggeredWarmup = false;

function App() {
    // Wake up Render backend and ML services as soon as anyone visits the app
    useEffect(() => {
        if (hasTriggeredWarmup) return;
        hasTriggeredWarmup = true;

        api.get('/health', { timeout: 60000 }).catch(() => {
            // Best-effort background warmup; ignore transient cold-start timeouts
        });
    }, []);

    return (
        <Routes>
            <Route path='/' element={<HomePage />} />
            <Route path='/teacher-login' element={<TeacherLogin />} />
            <Route path='/teacher-register' element={<TeacherRegister />} />
            <Route path='/teacher/dashboard' element={<TeacherDashboard />} />
            <Route path='/student-login' element={<StudentLogin />} />
            <Route path='/student/dashboard' element={<StudentDashboard />} />
        </Routes>
    );
}

export default App;
