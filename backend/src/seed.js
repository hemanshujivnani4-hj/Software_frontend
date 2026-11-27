import { pathToFileURL } from 'node:url';
import { getConfig } from './config.js';
import { createDatabase } from './db.js';
import { hashPassword } from './auth.js';

export const DEMO_PASSWORD = 'DemoPass123!';

/**
 * Seed the database with realistic CollegeTech Fest data if empty (or when forced).
 */
export function seedDatabase(db, { force = false } = {}) {
  const existingUsers = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (existingUsers > 0 && !force) {
    return { seeded: false };
  }

  if (force) {
    db.exec('DELETE FROM results; DELETE FROM announcements; DELETE FROM registrations; DELETE FROM events; DELETE FROM users;');
  }

  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, role, college, department, phone)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const adminId = insertUser.run(
    'Dr. Kavya Nair',
    'admin@ctfms.edu',
    hashPassword(DEMO_PASSWORD),
    'admin',
    'Apex Institute of Technology',
    'Computer Science & Engineering',
    '+91-9876543200'
  ).lastInsertRowid;

  const organizerId = insertUser.run(
    'Rohan Kulkarni',
    'organizer@ctfms.edu',
    hashPassword(DEMO_PASSWORD),
    'organizer',
    'Apex Institute of Technology',
    'Robotics & Automation',
    '+91-9876543201'
  ).lastInsertRowid;

  const studentId = insertUser.run(
    'Aanya Sharma',
    'student@ctfms.edu',
    hashPassword(DEMO_PASSWORD),
    'student',
    'Apex Institute of Technology',
    'Information Technology',
    '+91-9876543202'
  ).lastInsertRowid;

  const student2Id = insertUser.run(
    'Vikram Patel',
    'vikram@techuniv.edu',
    hashPassword(DEMO_PASSWORD),
    'student',
    'National Tech University',
    'Electronics & Comm.',
    '+91-9876543203'
  ).lastInsertRowid;

  const student3Id = insertUser.run(
    'Meera Iyer',
    'meera@metrocollege.edu',
    hashPassword(DEMO_PASSWORD),
    'student',
    'Metro Engineering College',
    'Artificial Intelligence',
    '+91-9876543204'
  ).lastInsertRowid;

  const eventsData = [
    {
      title: 'HackOrbit 36-Hour AI Hackathon',
      category: 'Hackathon',
      description:
        'Flagship 36-hour overnight build marathon challenging student teams to ship real-world AI, civic-tech, or developer-tooling products from zero to live demo.',
      rules:
        'Teams of 2 to 4 members. All code must be written during the hackathon window. Open-source libraries and public APIs are allowed. Final pitch is 5 minutes + 3 minutes Q&A.',
      day_number: 1,
      date_label: 'Day 1 • Fri, Nov 27',
      start_time: '09:30',
      end_time: '21:00',
      venue: 'Innovation Arena, Block A',
      is_team_event: 1,
      min_team_size: 2,
      max_team_size: 4,
      capacity: 30,
      fee: 400,
      prize_pool: '₹75,000',
      coordinator_name: 'Rohan Kulkarni',
      coordinator_contact: '+91-9876543201',
      status: 'open',
      created_by: organizerId,
    },
    {
      title: 'RoboSumo Autonomous Clash',
      category: 'Robotics',
      description:
        'Build and program autonomous or RC combat bots under 3kg to push rivals out of the steel dohyo ring using precision sensors and torque.',
      rules:
        'Bot weight limit: 3kg. Dimensions max 30x30cm. No projectile, flame, or liquid weapons. Knockouts in best-of-3 rounds of 2 minutes each.',
      day_number: 1,
      date_label: 'Day 1 • Fri, Nov 27',
      start_time: '11:00',
      end_time: '16:30',
      venue: 'Robotics Pit, Central Quad',
      is_team_event: 1,
      min_team_size: 2,
      max_team_size: 4,
      capacity: 20,
      fee: 300,
      prize_pool: '₹40,000',
      coordinator_name: 'Siddharth Rao',
      coordinator_contact: '+91-9811223344',
      status: 'open',
      created_by: organizerId,
    },
    {
      title: 'Zero-to-One Cloud Native Workshop',
      category: 'Workshop',
      description:
        'Hands-on lab covering containerization, Kubernetes deployments, observability, and zero-downtime rollouts guided by industry SRE engineers.',
      rules:
        'Bring your own laptop with Docker installed. Completion certificates will be issued to all checked-in participants.',
      day_number: 1,
      date_label: 'Day 1 • Fri, Nov 27',
      start_time: '14:00',
      end_time: '17:30',
      venue: 'Seminar Hall 201',
      is_team_event: 0,
      min_team_size: 1,
      max_team_size: 1,
      capacity: 60,
      fee: 0,
      prize_pool: 'Swag & Certs',
      coordinator_name: 'Ananya Verma',
      coordinator_contact: '+91-9822334455',
      status: 'open',
      created_by: adminId,
    },
    {
      title: 'CodeSprint Competitive Programming',
      category: 'Coding',
      description:
        'Fast-paced 3-hour algorithmic showdown testing data structures, dynamic programming, graph theory, and optimization under pressure.',
      rules:
        'Solo participation only. Languages supported: C++, Python, Java, Rust. Plagiarism leads to immediate disqualification.',
      day_number: 2,
      date_label: 'Day 2 • Sat, Nov 28',
      start_time: '10:00',
      end_time: '13:00',
      venue: 'CS Lab Complex 1 & 2',
      is_team_event: 0,
      min_team_size: 1,
      max_team_size: 1,
      capacity: 80,
      fee: 100,
      prize_pool: '₹25,000',
      coordinator_name: 'Devansh Mehta',
      coordinator_contact: '+91-9833445566',
      status: 'open',
      created_by: organizerId,
    },
    {
      title: 'Valorant Campus Masters',
      category: 'Esports',
      description:
        'High-stakes 5v5 tactical shooter LAN tournament with live shoutcasting, replay stage, and grand finals on the main auditorium screen.',
      rules:
        '5 players per squad (1 substitute optional in team notes). Bring personal peripherals if desired; 144Hz monitors and rigs provided.',
      day_number: 2,
      date_label: 'Day 2 • Sat, Nov 28',
      start_time: '11:30',
      end_time: '19:30',
      venue: 'Esports Arena, Auditorium Wing',
      is_team_event: 1,
      min_team_size: 5,
      max_team_size: 5,
      capacity: 16,
      fee: 500,
      prize_pool: '₹35,000',
      coordinator_name: 'Kabir Malhotra',
      coordinator_contact: '+91-9844556677',
      status: 'open',
      created_by: organizerId,
    },
    {
      title: 'PixelCraft UI/UX Designathon',
      category: 'Design',
      description:
        'Design a cohesive mobile + web product experience from a surprise problem brief in 5 hours, judged on usability, accessibility, and craft.',
      rules:
        'Solo or duo teams. Figma or Penpot permitted. Stock icons allowed; pre-built UI kits prohibited.',
      day_number: 2,
      date_label: 'Day 2 • Sat, Nov 28',
      start_time: '13:30',
      end_time: '18:30',
      venue: 'Design Studio 3B',
      is_team_event: 1,
      min_team_size: 1,
      max_team_size: 2,
      capacity: 35,
      fee: 150,
      prize_pool: '₹20,000',
      coordinator_name: 'Niharika Joshi',
      coordinator_contact: '+91-9855667788',
      status: 'open',
      created_by: adminId,
    },
    {
      title: 'Line-Follower Drone & Rover Grand Prix',
      category: 'Robotics',
      description:
        'Navigate sharp hairpins, elevation ramps, and dynamic obstacles in the fastest lap time using PID-tuned autonomous rovers.',
      rules:
        'Teams of 2-3. Track width 30cm, white line on matte black surface. Max 2 calibration runs before timed attempt.',
      day_number: 3,
      date_label: 'Day 3 • Sun, Nov 29',
      start_time: '09:30',
      end_time: '14:00',
      venue: 'Main Atrium Track',
      is_team_event: 1,
      min_team_size: 2,
      max_team_size: 3,
      capacity: 25,
      fee: 250,
      prize_pool: '₹30,000',
      coordinator_name: 'Rohan Kulkarni',
      coordinator_contact: '+91-9876543201',
      status: 'open',
      created_by: organizerId,
    },
    {
      title: 'Prompt & Agent Engineering Clinic',
      category: 'Workshop',
      description:
        'Interactive workshop on building reliable tool-using AI agents, structured outputs, evaluation harnesses, and safety guardrails.',
      rules:
        'Individual registration. Free entry for all valid college ID holders. API sandbox credits provided during session.',
      day_number: 3,
      date_label: 'Day 3 • Sun, Nov 29',
      start_time: '11:00',
      end_time: '13:30',
      venue: 'Main Auditorium',
      is_team_event: 0,
      min_team_size: 1,
      max_team_size: 1,
      capacity: 120,
      fee: 0,
      prize_pool: 'Cloud Credits',
      coordinator_name: 'Dr. Kavya Nair',
      coordinator_contact: '+91-9876543200',
      status: 'open',
      created_by: adminId,
    },
    {
      title: 'Capture The Flag (CTF) Cyber Defense',
      category: 'Coding',
      description:
        'Jeopardy-style cybersecurity challenge featuring web exploitation, reverse engineering, cryptography, forensics, and binary pwn tasks.',
      rules:
        'Teams of 1 to 3. Attacking competition infrastructure outside challenge boxes is strictly forbidden.',
      day_number: 1,
      date_label: 'Day 1 • Fri, Nov 27',
      start_time: '16:00',
      end_time: '20:00',
      venue: 'Cyber Range Lab',
      is_team_event: 1,
      min_team_size: 1,
      max_team_size: 3,
      capacity: 40,
      fee: 200,
      prize_pool: '₹28,000',
      coordinator_name: 'Arjun Deshmukh',
      coordinator_contact: '+91-9866778899',
      status: 'completed',
      created_by: organizerId,
    },
  ];

  const insertEvent = db.prepare(`
    INSERT INTO events (
      title, category, description, rules, day_number, date_label,
      start_time, end_time, venue, is_team_event, min_team_size, max_team_size,
      capacity, fee, prize_pool, coordinator_name, coordinator_contact, status, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const eventIds = [];
  for (const ev of eventsData) {
    const res = insertEvent.run(
      ev.title,
      ev.category,
      ev.description,
      ev.rules,
      ev.day_number,
      ev.date_label,
      ev.start_time,
      ev.end_time,
      ev.venue,
      ev.is_team_event,
      ev.min_team_size,
      ev.max_team_size,
      ev.capacity,
      ev.fee,
      ev.prize_pool,
      ev.coordinator_name,
      ev.coordinator_contact,
      ev.status,
      ev.created_by
    );
    eventIds.push(Number(res.lastInsertRowid));
  }

  const insertReg = db.prepare(`
    INSERT INTO registrations (
      event_id, user_id, pass_code, team_name, team_members_json,
      payment_status, checked_in, checked_in_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Sample registrations for demo users
  insertReg.run(
    eventIds[0], // HackOrbit
    studentId,
    'CTFMS-HK1024',
    'Neural Sparks',
    JSON.stringify(['Aanya Sharma', 'Riya Sen', 'Kabir Verma']),
    'confirmed',
    1,
    '2026-11-27 09:05:00'
  );
  insertReg.run(
    eventIds[2], // Cloud Native Workshop (free)
    studentId,
    'CTFMS-CL2048',
    '',
    JSON.stringify([]),
    'waived',
    0,
    null
  );
  insertReg.run(
    eventIds[3], // CodeSprint
    studentId,
    'CTFMS-CS3072',
    '',
    JSON.stringify([]),
    'confirmed',
    0,
    null
  );
  insertReg.run(
    eventIds[0], // HackOrbit
    student2Id,
    'CTFMS-HK4096',
    'ByteForce',
    JSON.stringify(['Vikram Patel', 'Tanvi Rao']),
    'confirmed',
    1,
    '2026-11-27 09:12:00'
  );
  insertReg.run(
    eventIds[1], // RoboSumo
    student2Id,
    'CTFMS-RB5120',
    'Torque Titans',
    JSON.stringify(['Vikram Patel', 'Omkar Singh', 'Neha Gupta']),
    'confirmed',
    0,
    null
  );
  insertReg.run(
    eventIds[8], // CTF (completed)
    student3Id,
    'CTFMS-CF6144',
    'RootAccess',
    JSON.stringify(['Meera Iyer', 'Zaid Khan']),
    'confirmed',
    1,
    '2026-11-27 15:48:00'
  );
  insertReg.run(
    eventIds[5], // Designathon
    student3Id,
    'CTFMS-UX7168',
    'GridCraft',
    JSON.stringify(['Meera Iyer', 'Ishita Roy']),
    'confirmed',
    0,
    null
  );

  // Sample announcements
  const insertAnnouncement = db.prepare(`
    INSERT INTO announcements (title, message, priority, author_id, created_at)
    VALUES (?, ?, ?, ?, ?)
  `);

  insertAnnouncement.run(
    'Gate Check-In Open at Block A & Central Quad',
    'Please keep your CTFMS digital pass QR code ready on your phone along with a valid college ID card for instant gate verification.',
    'urgent',
    adminId,
    '2026-11-27 08:30:00'
  );
  insertAnnouncement.run(
    'HackOrbit 36H Problem Statements Released',
    'All four tracks (FinTech Safety, Campus Copilot, Green Grid, Open Innovation) are now unlocked at the Innovation Arena briefing desk.',
    'important',
    organizerId,
    '2026-11-27 09:45:00'
  );
  insertAnnouncement.run(
    'Midnight Coffee & Hardware Lab Access',
    'Complimentary refreshments for Hackathon participants will be served at 11:30 PM near Block A Atrium. Soldering stations stay open until 2:00 AM.',
    'info',
    organizerId,
    '2026-11-27 10:15:00'
  );

  // Sample published results (for CTF Cyber Defense & early Hackathon qualifier)
  const insertResult = db.prepare(`
    INSERT INTO results (event_id, position, participant_or_team, college, score, prize_note, published_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  insertResult.run(
    eventIds[8],
    1,
    'RootAccess',
    'Metro Engineering College',
    '2,850 pts',
    '₹15,000 + Security Hardware Kits',
    organizerId
  );
  insertResult.run(
    eventIds[8],
    2,
    'KernelPanics',
    'Apex Institute of Technology',
    '2,610 pts',
    '₹8,000 + Pro Lab Vouchers',
    organizerId
  );
  insertResult.run(
    eventIds[8],
    3,
    'CipherMonks',
    'National Tech University',
    '2,340 pts',
    '₹5,000 + Merit Certificates',
    organizerId
  );

  return { seeded: true };
}

// Allow direct execution via `node backend/src/seed.js [--force]`
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const force = process.argv.includes('--force');
  const config = getConfig();
  const db = createDatabase(config.dbPath);
  const result = seedDatabase(db, { force });
  console.log(
    result.seeded
      ? `Database seeded successfully at ${config.dbPath}`
      : `Database already contains data at ${config.dbPath} (pass --force to reset)`
  );
  db.close();
}
