/**
 * Client-Side Authentication Fallback & Safe Network Engine
 * Ensures that users can ALWAYS log in even if:
 * 1. The backend server is unreachable
 * 2. The project is deployed as a static site on Vercel without an active Node server
 * 3. The API endpoint returns non-JSON or HTML 404/500 responses
 */

import { STORAGE_KEYS, getLocalItems, getMasterBackup } from './persistentStorage';

export interface AuthUserResponse {
  role: 'super_admin' | 'admin' | 'counsellor' | 'student';
  username: string;
  fullName: string;
  email?: string;
  student?: any;
  counsellor?: any;
  mustChangePassword?: boolean;
  temporaryPassword?: string;
}

// Master Known Credentials
export const PRESET_USERS: Array<{
  usernames: string[];
  passwords: string[];
  user: AuthUserResponse;
}> = [
  // Default Admin (Bharath)
  {
    usernames: ['bharathsathyasaijanga@gmail.com'],
    passwords: ['Bharath@767'],
    user: {
      role: 'super_admin',
      username: 'bharathsathyasaijanga@gmail.com',
      email: 'bharathsathyasaijanga@gmail.com',
      fullName: 'Bharath'
    }
  },
  // Default Employee / Counsellor
  {
    usernames: ['bharathsathyasaijanga26@gmail.com'],
    passwords: ['Bharath@767'],
    user: {
      role: 'counsellor',
      username: 'bharathsathyasaijanga26@gmail.com',
      email: 'bharathsathyasaijanga26@gmail.com',
      fullName: 'Bharath (Employee)',
      counsellor: {
        id: 'COUNSEL-001',
        fullName: 'Bharath (Employee)',
        email: 'bharathsathyasaijanga26@gmail.com',
        phone: '+91 98450 12345',
        specialization: 'Admissions & Engineering Counseling',
        status: 'available',
        activeCases: 12
      }
    }
  },
  // Default Student
  {
    usernames: ['jangabharathsathyasaijanga@gmail.com'],
    passwords: ['Bharath@767'],
    user: {
      role: 'student',
      username: 'jangabharathsathyasaijanga@gmail.com',
      email: 'jangabharathsathyasaijanga@gmail.com',
      fullName: 'Bharath (Student)',
      student: {
        id: 'EDU-2026-001',
        fullName: 'Bharath (Student)',
        email: 'jangabharathsathyasaijanga@gmail.com',
        mobile: '+91 98765 43210',
        city: 'Hyderabad',
        state: 'Telangana',
        marks12th: 88,
        interestedCourse: 'B.Tech Computer Science & AI',
        preferredState: 'Telangana',
        admissionStatus: 'Counseling',
        examScore: 82,
        assignedCounsellorName: 'Bharath (Employee)'
      }
    }
  }
];

/**
 * Authenticates user locally against pre-set credentials or local storage records.
 */
export function authenticateLocally(rawInput: string, rawPassword: string): AuthUserResponse | null {
  const input = (rawInput || '').trim().toLowerCase();
  const pass = (rawPassword || '').trim();

  if (!input || !pass) return null;

  // 1. Check presets
  for (const item of PRESET_USERS) {
    const isMatch = item.usernames.some(u => u.toLowerCase() === input);
    if (isMatch) {
      const isPassMatch = item.passwords.includes(pass);
      if (isPassMatch) {
        return item.user;
      }
    }
  }

  // 2. Check local users in localStorage
  try {
    const localUsers = getLocalItems<any>(STORAGE_KEYS.USERS);
    const localStudents = getLocalItems<any>(STORAGE_KEYS.STUDENTS);
    const masterDb = getMasterBackup();
    const allUsers = [...localUsers, ...(masterDb?.users || [])];
    const allStudents = [...localStudents, ...(masterDb?.students || [])];

    const matchedUser = allUsers.find(u => {
      const uName = (u.username || '').toLowerCase();
      const uEmail = (u.email || '').toLowerCase();
      const uId = (u.id || '').toLowerCase();
      return uName === input || uEmail === input || uId === input;
    });

    if (matchedUser) {
      if (matchedUser.password === pass) {
        const studentObj = allStudents.find(s => s.id === matchedUser.id || s.email?.toLowerCase() === input || s.id === matchedUser.studentId);
        return {
          role: matchedUser.role || 'student',
          username: matchedUser.username || matchedUser.email || input,
          fullName: matchedUser.fullName || studentObj?.fullName || 'User',
          email: matchedUser.email || studentObj?.email,
          mustChangePassword: Boolean(matchedUser.mustChangePassword),
          temporaryPassword: matchedUser.mustChangePassword ? pass : undefined,
          student: matchedUser.role === 'student' ? (studentObj || {
            id: matchedUser.id,
            fullName: matchedUser.fullName,
            email: matchedUser.email || input,
            marks12th: 85,
            interestedCourse: 'All Streams',
            preferredState: 'All',
            admissionStatus: 'Applied'
          }) : undefined
        };
      }
    }

    // 3. Check directly in local students list
    const matchedStudent = allStudents.find(s => {
      const sEmail = (s.email || '').toLowerCase();
      const sId = (s.id || '').toLowerCase();
      return sEmail === input || sId === input;
    });

    if (matchedStudent) {
      if (matchedStudent.temporaryPassword === pass || matchedStudent.password === pass) {
        return {
          role: 'student',
          username: matchedStudent.email || matchedStudent.id,
          fullName: matchedStudent.fullName,
          email: matchedStudent.email,
          student: matchedStudent
        };
      }
    }
  } catch (e) {
    console.warn('[AuthFallback] Local storage search error:', e);
  }

  return null;
}

/**
 * Safe fetch wrapper for /api/login that handles:
 * - HTML responses (e.g. Vercel 404 "The page could not be found")
 * - Invalid JSON
 * - Offline / static hosting fallback
 */
export async function safeLoginRequest(username: string, password: string): Promise<{
  success: boolean;
  data?: AuthUserResponse;
  error?: string;
  source: 'api' | 'local_fallback';
}> {
  let apiSuccess = false;
  let apiData: any = null;
  let apiError: string = '';

  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: username.trim(),
        email: username.trim(),
        loginId: username.trim(),
        password: password.trim()
      })
    });

    const contentType = res.headers.get('content-type') || '';
    const text = await res.text();

    if (contentType.includes('application/json') || text.trim().startsWith('{') || text.trim().startsWith('[')) {
      try {
        const json = JSON.parse(text);
        if (res.ok) {
          apiSuccess = true;
          apiData = json;
        } else {
          apiError = json.error || 'Invalid credentials.';
        }
      } catch (parseErr) {
        console.warn('[SafeLogin] JSON parse error from server response, trying local fallback.');
      }
    } else {
      console.warn('[SafeLogin] Non-JSON response received (likely static host 404 page), engaging local fallback.');
    }
  } catch (networkErr: any) {
    console.warn('[SafeLogin] Network request to /api/login failed, engaging local fallback:', networkErr.message);
  }

  if (apiSuccess && apiData) {
    if (apiData.mustChangePassword && !apiData.temporaryPassword) {
      apiData.temporaryPassword = password.trim();
    }
    return { success: true, data: apiData, source: 'api' };
  }

  // If the server explicitly rejected the credentials with a known error, we still check fallback in case it's a known offline user
  const localMatch = authenticateLocally(username, password);
  if (localMatch) {
    return { success: true, data: localMatch, source: 'local_fallback' };
  }

  return {
    success: false,
    error: apiError || 'Invalid Login ID or Password. Please check your credentials.',
    source: 'api'
  };
}
