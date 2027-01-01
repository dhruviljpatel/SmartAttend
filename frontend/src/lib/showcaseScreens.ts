import screenStudentLogin from '@/assets/screenshots/Screenshot 2027-01-01 162805.png';
import screenStudentDashboard from '@/assets/screenshots/Screenshot 2027-01-01 162833.png';
import screenTakeAttendance from '@/assets/screenshots/Screenshot 2027-01-01 162916.png';
import screenManageSubjects from '@/assets/screenshots/Screenshot 2027-01-01 162931.png';
import screenAttendanceRecords from '@/assets/screenshots/Screenshot 2027-01-01 162938.png';

export type ShowcaseIconId = 'camera' | 'face' | 'user' | 'qr' | 'records';

export interface ShowcaseScreen {
    id: string;
    label: string;
    portal: 'Student' | 'Teacher';
    route: string;
    title: string;
    summary: string;
    image: string;
    iconId: ShowcaseIconId;
}

export const SHOWCASE_SCREENS: ShowcaseScreen[] = [
    {
        id: 'take-attendance',
        label: 'AI Scan',
        portal: 'Teacher',
        route: 'smartattend.app/teacher/attendance',
        title: 'Take AI Classroom Attendance',
        summary:
            'Upload or snap classroom photos—detected faces are matched against enrolled students and logged immediately.',
        image: screenTakeAttendance,
        iconId: 'camera',
    },
    {
        id: 'student-login',
        label: 'Face Sign-In',
        portal: 'Student',
        route: 'smartattend.app/student-login',
        title: 'Camera Biometric Verification',
        summary:
            'Students align their face inside the live reticle guide to sign in or complete one-time profile registration.',
        image: screenStudentLogin,
        iconId: 'face',
    },
    {
        id: 'student-dashboard',
        label: 'Student Hub',
        portal: 'Student',
        route: 'smartattend.app/student/dashboard',
        title: 'Live Student Attendance Hub',
        summary:
            'View overall attendance percentage, sessions attended, enrolled subjects, and verified class logs in one view.',
        image: screenStudentDashboard,
        iconId: 'user',
    },
    {
        id: 'manage-subjects',
        label: 'Subjects & QR',
        portal: 'Teacher',
        route: 'smartattend.app/teacher/subjects',
        title: 'Course Creation & QR Enrollment',
        summary:
            'Create subjects with section codes and share scannable QR codes so students self-enroll in one tap.',
        image: screenManageSubjects,
        iconId: 'qr',
    },
    {
        id: 'attendance-records',
        label: 'Records',
        portal: 'Teacher',
        route: 'smartattend.app/teacher/records',
        title: 'Filterable Attendance History',
        summary:
            'Inspect timestamped Present and Absent logs across subjects and filter rosters in seconds.',
        image: screenAttendanceRecords,
        iconId: 'records',
    },
];
