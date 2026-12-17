// Vercel Serverless Function for /api/login
import type { IncomingMessage, ServerResponse } from 'http';

interface VercelReq extends IncomingMessage {
  body?: any;
  query?: any;
  method?: string;
}

interface VercelRes extends ServerResponse {
  status: (code: number) => VercelRes;
  json: (data: any) => void;
  send: (body: any) => void;
  setHeader: (name: string, value: string) => this;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  // CORS Headers
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  // Parse body if it came as a string or stream
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch (e) {
      body = {};
    }
  } else if (!body) {
    body = {};
  }

  const rawUsername = (body.username || body.email || body.loginId || '').trim();
  const rawPassword = (body.password || '').trim();
  const inputUser = rawUsername.toLowerCase();

  if (!rawUsername || !rawPassword) {
    res.status(400).json({ error: 'Username and password are required.' });
    return;
  }

  // 0. Query Neon Postgres Cloud Database
  try {
    const { neon } = await import('@neondatabase/serverless');
    const connectionString =
      process.env.DATABASE_URL ||
      process.env.NEON_DATABASE_URL ||
      'postgresql://neondb_owner:npg_DFwngJsid0G7@ep-winter-meadow-bcauof0l-pooler.c-16.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';
    const sql = neon(connectionString);
    const rows = await sql.query(
      `SELECT * FROM users WHERE (lower(username) = lower($1) OR lower(email) = lower($1) OR id = $1);`,
      [rawUsername]
    );

    if (rows && rows.length > 0) {
      const u: any = rows[0];
      const isPassMatch = u.password === rawPassword;

      if (isPassMatch) {
        const userData = u.data || {};
        let studentObj = userData.student;
        if (u.role === 'student' && !studentObj) {
          try {
            const sRows = await sql.query(
              `SELECT * FROM students WHERE id = $1 OR lower(email) = lower($2) LIMIT 1;`,
              [userData.studentId || u.id, u.email || '']
            );
            if (sRows && sRows.length > 0) {
              const sRow: any = sRows[0];
              studentObj = sRow.data || {
                id: sRow.id,
                fullName: sRow.full_name || u.full_name || 'Student',
                email: sRow.email || u.email,
                mobile: sRow.mobile || '',
                marks12th: sRow.marks_12th || 85,
                interestedCourse: sRow.interested_course || 'All Streams',
                preferredState: sRow.preferred_state || 'Telangana',
                admissionStatus: 'Counseling'
              };
            }
          } catch {}
        }
        res.status(200).json({
          role: u.role,
          fullName: u.full_name || userData.fullName || 'User',
          username: u.username,
          email: u.email,
          mustChangePassword: Boolean(userData.mustChangePassword),
          temporaryPassword: userData.mustChangePassword ? rawPassword : undefined,
          student: u.role === 'student' ? (studentObj || {
            id: userData.studentId || u.id,
            fullName: u.full_name || 'Student',
            email: u.email,
            marks12th: 88,
            interestedCourse: 'B.Tech',
            preferredState: 'Telangana',
            admissionStatus: 'Counseling'
          }) : undefined,
          counsellor: u.role === 'counsellor' ? userData.counsellor : undefined
        });
        return;
      }
    }
  } catch (neonLookupErr) {
    console.warn('[Vercel Login] Neon query fallback to preset credentials:', neonLookupErr);
  }

  // Master credentials fallback
  // 1. Admin (Bharath)
  if (
    inputUser === 'bharathsathyasaijanga@gmail.com' &&
    rawPassword === 'Bharath@767'
  ) {
    res.status(200).json({
      role: 'super_admin',
      fullName: 'Bharath',
      username: 'bharathsathyasaijanga@gmail.com',
      email: 'bharathsathyasaijanga@gmail.com'
    });
    return;
  }

  // 2. Employee / Counsellor
  if (
    inputUser === 'bharathsathyasaijanga26@gmail.com' &&
    rawPassword === 'Bharath@767'
  ) {
    res.status(200).json({
      role: 'counsellor',
      fullName: 'Bharath (Employee)',
      username: 'bharathsathyasaijanga26@gmail.com',
      email: 'bharathsathyasaijanga26@gmail.com',
      counsellor: {
        id: 'COUNSEL-001',
        fullName: 'Bharath (Employee)',
        email: 'bharathsathyasaijanga26@gmail.com',
        phone: '+91 98450 12345',
        specialization: 'Admissions & Engineering Counseling',
        status: 'available',
        activeCases: 12
      }
    });
    return;
  }

  // 3. Student
  if (
    inputUser === 'jangabharathsathyasaijanga@gmail.com' &&
    rawPassword === 'Bharath@767'
  ) {
    res.status(200).json({
      role: 'student',
      fullName: 'Bharath (Student)',
      username: 'jangabharathsathyasaijanga@gmail.com',
      email: 'jangabharathsathyasaijanga@gmail.com',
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
    });
    return;
  }

  res.status(401).json({ error: 'Invalid Login ID or Password.' });
}
