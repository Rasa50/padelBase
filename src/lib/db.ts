import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";

const dbPath = path.join(process.cwd(), "data", "padel.db");
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.pragma("busy_timeout = 15000");

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  points INTEGER NOT NULL DEFAULT 0,
  avatar TEXT,
  wa_enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS courts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  surface TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS pricing_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  label TEXT NOT NULL,
  day_type TEXT NOT NULL DEFAULT 'weekday',
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  price INTEGER NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS venue_schedules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day INTEGER NOT NULL UNIQUE,
  open_time TEXT NOT NULL,
  close_time TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS venue_closures (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS policies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  version INTEGER NOT NULL UNIQUE,
  data TEXT NOT NULL,
  effective_from TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS promos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  type TEXT NOT NULL,
  value INTEGER NOT NULL,
  min_amount INTEGER NOT NULL DEFAULT 0,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  usage_limit INTEGER NOT NULL DEFAULT 100,
  used INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  user_id INTEGER REFERENCES users(id),
  court_id INTEGER NOT NULL REFERENCES courts(id),
  booking_date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  duration INTEGER NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT,
  channel TEXT NOT NULL DEFAULT 'online',
  status TEXT NOT NULL DEFAULT 'pending_payment',
  subtotal INTEGER NOT NULL,
  discount INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL,
  payment_method TEXT,
  promo_code TEXT,
  policy_version INTEGER,
  notes TEXT,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  ticket_token TEXT UNIQUE,
  checked_in_at TEXT,
  UNIQUE(court_id, booking_date, start_time)
);

CREATE TRIGGER IF NOT EXISTS bookings_no_overlap_insert
BEFORE INSERT ON bookings
WHEN NEW.status != 'cancelled' AND NEW.end_time > NEW.start_time
BEGIN
  SELECT RAISE(ABORT, 'WAKTU_BERTABRAKAN')
  WHERE EXISTS (
    SELECT 1 FROM bookings b
    WHERE b.booking_date = NEW.booking_date AND b.court_id = NEW.court_id
      AND b.status != 'cancelled'
      AND b.start_time < NEW.end_time AND b.end_time > NEW.start_time
  );
END;

CREATE TRIGGER IF NOT EXISTS bookings_no_overlap_update
BEFORE UPDATE OF booking_date, start_time, end_time, court_id, status ON bookings
WHEN NEW.status != 'cancelled' AND NEW.end_time > NEW.start_time
BEGIN
  SELECT RAISE(ABORT, 'WAKTU_BERTABRAKAN')
  WHERE EXISTS (
    SELECT 1 FROM bookings b
    WHERE b.id != NEW.id AND b.booking_date = NEW.booking_date AND b.court_id = NEW.court_id
      AND b.status != 'cancelled'
      AND b.start_time < NEW.end_time AND b.end_time > NEW.start_time
  );
END;

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  method TEXT NOT NULL,
  amount INTEGER NOT NULL,
  status TEXT NOT NULL,
  reference TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS matches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_id INTEGER REFERENCES bookings(id),
  host_id INTEGER REFERENCES users(id),
  party_code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'belum_mulai',
  format TEXT NOT NULL DEFAULT 'best_of_3',
  score_a INTEGER NOT NULL DEFAULT 0,
  score_b INTEGER NOT NULL DEFAULT 0,
  team_a TEXT,
  team_b TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  finished_at TEXT
);

CREATE TABLE IF NOT EXISTS match_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  team TEXT,
  value TEXT,
  undone INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS parties (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS frames (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  theme TEXT NOT NULL,
  image TEXT,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS photobooth_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER REFERENCES matches(id),
  user_id INTEGER REFERENCES users(id),
  frame_id INTEGER REFERENCES frames(id),
  layout TEXT NOT NULL DEFAULT 'strip',
  ratio TEXT NOT NULL DEFAULT 'feed',
  typography INTEGER NOT NULL DEFAULT 1,
  shots INTEGER NOT NULL DEFAULT 1,
  file TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS clubs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  logo TEXT,
  schedule TEXT,
  created_by INTEGER REFERENCES users(id),
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS club_members (
  club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member',
  wins INTEGER NOT NULL DEFAULT 0,
  matches INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (club_id, user_id)
);

CREATE TABLE IF NOT EXISTS receipt_emails (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  pdf_data TEXT,
  pdf_name TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS club_brackets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  format TEXT NOT NULL,
  teams TEXT NOT NULL,
  rounds TEXT NOT NULL,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL,
  amount INTEGER NOT NULL,
  note TEXT,
  expense_date TEXT NOT NULL,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  booking_id INTEGER REFERENCES bookings(id),
  channel TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'simulated',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER REFERENCES users(id),
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT,
  detail TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`);

if (!db.prepare("PRAGMA table_info(bookings)").all().some((column: any) => column.name === "ticket_token")) {
  db.exec("ALTER TABLE bookings ADD COLUMN ticket_token TEXT");
}
if (!db.prepare("PRAGMA table_info(bookings)").all().some((column: any) => column.name === "checked_in_at")) {
  db.exec("ALTER TABLE bookings ADD COLUMN checked_in_at TEXT");
}
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_ticket_token ON bookings(ticket_token) WHERE ticket_token IS NOT NULL");
db.exec("UPDATE bookings SET ticket_token = LOWER(HEX(RANDOMBLOB(16))) WHERE ticket_token IS NULL AND status IN ('paid', 'checked_in', 'completed')");
db.exec("UPDATE bookings SET ticket_token = LOWER(HEX(RANDOMBLOB(16))) WHERE ticket_token IS NULL AND status NOT IN ('cancelled')");

if (!db.prepare("PRAGMA table_info(clubs)").all().some((column: any) => column.name === "invite_code")) {
  db.exec("ALTER TABLE clubs ADD COLUMN invite_code TEXT");
}

if (!db.prepare("PRAGMA table_info(clubs)").all().some((column: any) => column.name === "is_open")) {
  db.exec("ALTER TABLE clubs ADD COLUMN is_open INTEGER NOT NULL DEFAULT 0");
}

if (!db.prepare("PRAGMA table_info(clubs)").all().some((column: any) => column.name === "invite_expires_at")) {
  db.exec("ALTER TABLE clubs ADD COLUMN invite_expires_at TEXT");
}

if (!db.prepare("PRAGMA table_info(frames)").all().some((column: any) => column.name === "image")) {
  db.exec("ALTER TABLE frames ADD COLUMN image TEXT");
}

if (!db.prepare("PRAGMA table_info(frames)").all().some((column: any) => column.name === "overlay_config")) {
  db.exec("ALTER TABLE frames ADD COLUMN overlay_config TEXT");
}

type MatchResultFrame = {
  name: string;
  theme: string;
  image: string;
  overlay: {
    fields: { key: string; visible: boolean; x: number; y: number; size: number; color: string; align: "left" | "center" | "right" }[];
  };
};

const matchResultFrames: MatchResultFrame[] = [
  {
    name: "Match Result · Cover",
    theme: "lime",
    image: "/frames/match-result-cover.png",
    overlay: { fields: [
      { key: "brand", visible: false, x: 0.5, y: 0.06, size: 34, color: "#FFFFFF", align: "center" },
      { key: "teams", visible: true, x: 0.5, y: 0.868, size: 26, color: "#FFFFFF", align: "center" },
      { key: "score", visible: true, x: 0.5, y: 0.905, size: 40, color: "#FFFFFF", align: "center" },
      { key: "meta", visible: true, x: 0.5, y: 0.972, size: 20, color: "#C9D6E8", align: "center" },
    ] },
  },
  {
    name: "Match Result · Single",
    theme: "lime",
    image: "/frames/match-result-single.png",
    overlay: { fields: [
      { key: "brand", visible: false, x: 0.5, y: 0.06, size: 34, color: "#FFFFFF", align: "center" },
      { key: "teams", visible: true, x: 0.5, y: 0.098, size: 22, color: "#FFFFFF", align: "center" },
      { key: "score", visible: true, x: 0.5, y: 0.125, size: 28, color: "#FFFFFF", align: "center" },
      { key: "meta", visible: true, x: 0.5, y: 0.928, size: 20, color: "#C9D6E8", align: "center" },
    ] },
  },
  {
    name: "Match Result · Double",
    theme: "blue",
    image: "/frames/match-result-double.png",
    overlay: { fields: [
      { key: "brand", visible: false, x: 0.5, y: 0.06, size: 34, color: "#FFFFFF", align: "center" },
      { key: "teams", visible: true, x: 0.5, y: 0.056, size: 20, color: "#FFFFFF", align: "center" },
      { key: "score", visible: true, x: 0.5, y: 0.078, size: 26, color: "#FFFFFF", align: "center" },
      { key: "meta", visible: true, x: 0.5, y: 0.961, size: 18, color: "#C9D6E8", align: "center" },
    ] },
  },
  {
    name: "Match Result · Triple",
    theme: "blue",
    image: "/frames/match-result-triple.png",
    overlay: { fields: [
      { key: "brand", visible: false, x: 0.5, y: 0.06, size: 34, color: "#FFFFFF", align: "center" },
      { key: "teams", visible: true, x: 0.5, y: 0.05, size: 20, color: "#FFFFFF", align: "center" },
      { key: "score", visible: true, x: 0.5, y: 0.07, size: 26, color: "#FFFFFF", align: "center" },
      { key: "meta", visible: true, x: 0.5, y: 0.984, size: 18, color: "#C9D6E8", align: "center" },
    ] },
  },
  {
    name: "Match Result · Wide Single",
    theme: "orange",
    image: "/frames/match-result-wide-single.png",
    overlay: { fields: [
      { key: "brand", visible: false, x: 0.5, y: 0.06, size: 34, color: "#FFFFFF", align: "center" },
      { key: "teams", visible: true, x: 0.65, y: 0.038, size: 20, color: "#FFFFFF", align: "center" },
      { key: "score", visible: true, x: 0.65, y: 0.065, size: 26, color: "#FFFFFF", align: "center" },
      { key: "meta", visible: true, x: 0.5, y: 0.95, size: 20, color: "#C9D6E8", align: "center" },
    ] },
  },
  {
    name: "Match Result · Wide Double",
    theme: "orange",
    image: "/frames/match-result-wide-double.png",
    overlay: { fields: [
      { key: "brand", visible: false, x: 0.5, y: 0.06, size: 34, color: "#FFFFFF", align: "center" },
      { key: "teams", visible: true, x: 0.5, y: 0.09, size: 18, color: "#FFFFFF", align: "center" },
      { key: "score", visible: true, x: 0.5, y: 0.115, size: 24, color: "#FFFFFF", align: "center" },
      { key: "meta", visible: true, x: 0.5, y: 0.94, size: 20, color: "#C9D6E8", align: "center" },
    ] },
  },
  {
    name: "Match Result · Wide Triple",
    theme: "orange",
    image: "/frames/match-result-wide-triple.png",
    overlay: { fields: [
      { key: "brand", visible: false, x: 0.5, y: 0.06, size: 34, color: "#FFFFFF", align: "center" },
      { key: "teams", visible: true, x: 0.5, y: 0.09, size: 18, color: "#FFFFFF", align: "center" },
      { key: "score", visible: true, x: 0.5, y: 0.113, size: 24, color: "#FFFFFF", align: "center" },
      { key: "meta", visible: true, x: 0.5, y: 0.935, size: 20, color: "#C9D6E8", align: "center" },
    ] },
  },
];

const insertMatchResultFrame = db.prepare(
  "INSERT INTO frames (name, theme, image, active, overlay_config) VALUES (?, ?, ?, 1, ?)"
);
for (const frame of matchResultFrames) {
  const exists = db.prepare("SELECT 1 FROM frames WHERE name = ?").get(frame.name);
  if (!exists) insertMatchResultFrame.run(frame.name, frame.theme, frame.image, JSON.stringify(frame.overlay));
}

const sampleScores = [{ id: 1, a: 11, b: 8 }, { id: 2, a: 9, b: 11 }];
const insertSamplePoint = db.prepare("INSERT INTO match_events (match_id, type, team) VALUES (?, 'point', ?)");
const updateSampleScore = db.prepare("UPDATE matches SET score_a = ?, score_b = ? WHERE id = ?");
for (const sample of sampleScores) {
  const match = db.prepare("SELECT score_a, score_b FROM matches WHERE id = ? AND status = 'selesai'").get(sample.id) as { score_a: number; score_b: number } | undefined;
  if (!match || match.score_a > 0 || match.score_b > 0) continue;
  for (let i = 0; i < sample.a; i++) insertSamplePoint.run(sample.id, "a");
  for (let i = 0; i < sample.b; i++) insertSamplePoint.run(sample.id, "b");
  updateSampleScore.run(sample.a, sample.b, sample.id);
}

db.exec("UPDATE clubs SET is_open = 1, invite_code = 'CLB-SORE1' WHERE name = 'Padel Sore Crew' AND invite_code IS NULL");
db.exec("UPDATE clubs SET invite_code = 'CLB-ELITE' WHERE name = 'Padel Malam Elite' AND invite_code IS NULL");
db.exec("UPDATE clubs SET invite_expires_at = datetime('now', '+10 minutes') WHERE invite_expires_at IS NULL AND invite_code IS NOT NULL");

if (db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='photo_cards'").get()) {
  db.exec(`
    INSERT INTO photobooth_sessions (match_id, user_id, frame_id, layout, ratio, typography, shots, created_at)
      SELECT match_id, user_id, frame_id, 'single', 'feed', 1, 1, created_at FROM photo_cards;
    DROP TABLE photo_cards;
  `);
}

const hash = (password: string) => bcrypt.hashSync(password, 10);

function seed() {
  db.exec("BEGIN IMMEDIATE");
  try {
  const userCount = (db.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number }).n;
  if (userCount > 0) { db.exec("COMMIT"); return; }

  const insertUser = db.prepare(
    "INSERT INTO users (name, email, phone, password_hash, role, points) VALUES (?, ?, ?, ?, ?, ?)"
  );
  const password = hash("password123");
  insertUser.run("Rafi Ahmad", "owner@padel.id", "081200000001", password, "owner", 0);
  insertUser.run("Dina Manager", "manager@padel.id", "081200000002", password, "manager", 0);
  insertUser.run("Budi Kasir", "kasir@padel.id", "081200000003", password, "cashier", 0);
  insertUser.run("Rani Pemain", "user@padel.id", "081200000004", password, "user", 450);
  insertUser.run("Dimas Pemain", "dimas@padel.id", "081200000005", password, "user", 120);

  const insertCourt = db.prepare("INSERT INTO courts (name, description, surface) VALUES (?, ?, ?)");
  insertCourt.run("Court 1", "Lapangan utama dengan pencahayaan LED", "Sintetis");
  insertCourt.run("Court 2", "Lapangan kompetisi standar IBP", "Sintetis");
  insertCourt.run("Court 3", "Lapangan santai, cocok untuk pemula", "Sintetis");

  const insertPrice = db.prepare(
    "INSERT INTO pricing_rules (label, day_type, start_time, end_time, price) VALUES (?, ?, ?, ?, ?)"
  );
  insertPrice.run("Jam Sepi", "weekday", "06:00", "15:00", 90000);
  insertPrice.run("Jam Sibuk", "weekday", "15:00", "23:00", 150000);
  insertPrice.run("Weekend", "weekend", "06:00", "23:00", 170000);

  const insertSchedule = db.prepare("INSERT INTO venue_schedules (day, open_time, close_time) VALUES (?, ?, ?)");
  for (let day = 0; day <= 6; day++) insertSchedule.run(day, day === 0 ? "08:00" : "06:00", "23:00");

  const defaultPolicies = {
    reschedule: { allowed: true, deadlineHours: 24, maxTimes: 2, fee: 0 },
    cancellation: { refundTiers: [{ hours: 24, percent: 100 }, { hours: 12, percent: 50 }, { hours: 0, percent: 0 }], refundForm: "credit" },
    noShow: { graceMinutes: 15, consequence: "Booking hangus tanpa refund" },
    payment: { slotLockMinutes: 15, splitPaymentEnabled: true, maxPayers: 4, splitDeadlineHours: 24 },
    booking: { durations: [1, 1.5, 2], maxDaysAhead: 30, quotaPerAccount: 5 },
    party: { codeValidMinutes: 20, maxTeams: 6, maxViewers: 50 },
  };
  db.prepare("INSERT INTO policies (version, data, effective_from) VALUES (?, ?, date('now'))").run(
    1,
    JSON.stringify(defaultPolicies)
  );

  const insertPromo = db.prepare(
    "INSERT INTO promos (code, label, type, value, min_amount, start_date, end_date, usage_limit) VALUES (?, ?, ?, ?, ?, date('now'), date('now','+60 days'), ?)"
  );
  insertPromo.run("PADEL10", "Diskon 10% semua jam", "percent", 10, 0, 200);
  insertPromo.run("SIANG25", "Diskon Rp25.000 jam sepi", "fixed", 25000, 100000, 100);
  insertPromo.run("WEEKEND15", "Diskon 15% weekend", "percent", 15, 150000, 50);

  const insertFrame = db.prepare("INSERT INTO frames (name, theme) VALUES (?, ?)");
  insertFrame.run("Victory Lime", "lime");
  insertFrame.run("Court Blue", "blue");
  insertFrame.run("Sunset Energy", "orange");

  db.prepare(
    "INSERT INTO clubs (name, description, logo, schedule, created_by, is_open, invite_code, invite_expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', '+10 minutes'))"
  ).run("Padel Sore Crew", "Komunitas main padel sore hari, semua level welcome.", "PS", "Selasa & Kamis 17.00", 4, 1, "CLB-SORE1");
  db.prepare("INSERT INTO club_members (club_id, user_id, role, wins, matches) VALUES (?, ?, ?, ?, ?)").run(1, 4, "admin_club", 8, 12);
  db.prepare("INSERT INTO club_members (club_id, user_id, role, wins, matches) VALUES (?, ?, ?, ?, ?)").run(1, 5, "member", 3, 9);
  db.prepare(
    "INSERT INTO clubs (name, description, logo, schedule, created_by, is_open, invite_code, invite_expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', '+10 minutes'))"
  ).run("Padel Malam Elite", "Komunitas bertanding malam hari dengan kode undangan dari pengurus.", "PM", "Selasa & Jumat 20.00", 5, 0, "CLB-ELITE");
  db.prepare("INSERT INTO club_members (club_id, user_id, role, wins, matches) VALUES (?, ?, ?, ?, ?)").run(2, 5, "admin_club", 4, 7);

  const insertExpense = db.prepare(
    "INSERT INTO expenses (category, amount, note, expense_date, created_by) VALUES (?, ?, ?, date('now', ?), ?)"
  );
  insertExpense.run("Gaji staf", 4500000, "Gaji bulanan kasir", "-15 days", 2);
  insertExpense.run("Listrik", 1250000, "Tagihan listrik bulan ini", "-10 days", 2);
  insertExpense.run("Perawatan", 750000, "Perawatan permukaan lapangan", "-5 days", 2);

  const insertBooking = db.prepare(`
    INSERT INTO bookings (code, user_id, court_id, booking_date, start_time, end_time, duration,
      customer_name, customer_phone, channel, status, subtotal, discount, total, payment_method, policy_version, created_by, created_at)
    VALUES (?, ?, ?, date('now', ?), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, datetime('now', ?))
  `);
  const samples = [
    ["PD-0001", 4, 1, "-10 days", "17:00", "18:30", 1.5, "Rani Pemain", "081200000004", "online", "completed", 135000, 0, 135000, "qris", 2, "-11 days"],
    ["PD-0002", 5, 2, "-8 days", "18:00", "19:00", 1, "Dimas Pemain", "081200000005", "online", "completed", 150000, 15000, 135000, "qris", 2, "-9 days"],
    ["PD-0003", null, 3, "-6 days", "10:00", "11:00", 1, "Pelanggan Walk-in", "081298765432", "offline", "completed", 90000, 0, 90000, "cash", 3, "-6 days"],
    ["PD-0004", 4, 1, "-4 days", "19:00", "20:00", 1, "Rani Pemain", "081200000004", "online", "completed", 150000, 0, 150000, "qris", 2, "-5 days"],
    ["PD-0005", null, 2, "-3 days", "16:00", "17:00", 1, "Pak Adi", "081233344455", "offline", "completed", 150000, 0, 150000, "transfer", 3, "-3 days"],
    ["PD-0006", 5, 3, "-2 days", "08:00", "09:00", 1, "Dimas Pemain", "081200000005", "online", "completed", 90000, 0, 90000, "ewallet", 2, "-3 days"],
    ["PD-0007", 4, 2, "0 days", "18:00", "19:00", 1, "Rani Pemain", "081200000004", "online", "paid", 150000, 15000, 135000, "qris", 2, "-1 days"],
  ];
  for (const row of samples) insertBooking.run(...row);

  const insertMatch = db.prepare(
    "INSERT INTO matches (booking_id, host_id, party_code, status, score_a, score_b, team_a, team_b) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  );
  insertMatch.run(1, 4, "PARTY-7K3M2A", "selesai", 11, 8, "Rani & Budi", "Dimas & Andi");
  insertMatch.run(2, 5, "PARTY-9X1P4B", "selesai", 9, 11, "Dimas & Rani", "Sari & Tono");

  const insertPoint = db.prepare("INSERT INTO match_events (match_id, type, team) VALUES (?, 'point', ?)");
  for (let i = 0; i < 11; i++) insertPoint.run(1, "a");
  for (let i = 0; i < 8; i++) insertPoint.run(1, "b");
  for (let i = 0; i < 9; i++) insertPoint.run(2, "a");
  for (let i = 0; i < 11; i++) insertPoint.run(2, "b");

  db.prepare("INSERT INTO audit_logs (actor_id, action, entity, entity_id, detail) VALUES (?, ?, ?, ?, ?)").run(
    1,
    "SYSTEM_INIT",
    "venue",
    "1",
    "Seed data awal dibuat"
  );
  db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

seed();

export default db;

export type Role = "user" | "cashier" | "manager" | "super_admin" | "owner";

export interface UserRow {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  password_hash: string;
  role: Role;
  points: number;
  avatar: string | null;
  wa_enabled: number;
  created_at: string;
}

export interface BookingRow {
  id: number;
  code: string;
  user_id: number | null;
  court_id: number;
  booking_date: string;
  start_time: string;
  end_time: string;
  duration: number;
  customer_name: string;
  customer_phone: string | null;
  channel: string;
  status: string;
  subtotal: number;
  discount: number;
  total: number;
  payment_method: string | null;
  promo_code: string | null;
  policy_version: number | null;
  notes: string | null;
  created_by: number | null;
  created_at: string;
  ticket_token: string | null;
  checked_in_at: string | null;
}

export function getUserByEmail(email: string): UserRow | undefined {
  return db.prepare("SELECT * FROM users WHERE email = ?").get(email.toLowerCase().trim()) as UserRow | undefined;
}

export function getUserById(id: number): UserRow | undefined {
  return db.prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow | undefined;
}

export function getLatestPolicies() {
  const row = db.prepare("SELECT * FROM policies ORDER BY version DESC LIMIT 1").get() as {
    version: number;
    data: string;
    effective_from: string;
  };
  return { ...row, data: JSON.parse(row.data) as Record<string, any> };
}

export function writeAudit(actorId: number | null, action: string, entity: string, entityId: string | null, detail: string) {
  db.prepare("INSERT INTO audit_logs (actor_id, action, entity, entity_id, detail) VALUES (?, ?, ?, ?, ?)").run(
    actorId,
    action,
    entity,
    entityId,
    detail
  );
}

export function simulateNotification(userId: number | null, bookingId: number | null, channel: "email" | "whatsapp", message: string) {
  db.prepare("INSERT INTO notifications (user_id, booking_id, channel, message) VALUES (?, ?, ?, ?)").run(
    userId,
    bookingId,
    channel,
    message
  );
}

export function makeCode(prefix: string) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}-${code}`;
}
