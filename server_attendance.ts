import express from "express";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import {
  BCA_LEDGER_SCHEMA_VERSION,
  BcaLedgerConfig,
  createDefaultBcaLedger,
  normalizeBcaSubjectName,
} from "./shared/attendanceBca";

export type AttendanceStatus = "present" | "absent";

export interface ServerAttendanceClassEntry {
  id: string;
  classNumber: number;
  subject?: string;
  slot?: number;
  note?: string;
  status: AttendanceStatus;
  updatedAt?: number;
}

export interface ServerAttendanceDayRecord {
  date: string;
  classes: ServerAttendanceClassEntry[];
  note?: string;
  updatedAt: number;
}

export interface ServerErpSubjectBreakdown {
  subject: string;
  totalClasses: number;
  presentClasses: number;
  absentClasses: number;
  percentage: number;
}

export interface ServerErpAttendanceSnapshot {
  sourceName: string;
  portalUrl: string;
  studentId?: string;
  asOfDate: string;
  totalClasses: number;
  presentClasses: number;
  absentClasses: number;
  subjects?: ServerErpSubjectBreakdown[];
  updatedAt: number;
}

interface StoredAttendanceUser {
  userId: string;
  name: string;
  identifier: string; // normalized lowercase email / roll / mobile
  salt: string;
  passwordHash: string;
  createdAt: number;
}

interface StoredAttendanceSession {
  tokenHash: string;
  userId: string;
  name: string;
  identifier: string;
  createdAt: number;
  expiresAt: number;
}

export interface ResolvedAttendanceIdentity {
  userId: string;
  name: string;
  identifier: string;
  authType: "admin" | "firebase" | "account";
}

const ATTENDANCE_BASE_DIR = path.join(process.cwd(), "data", "attendance");
const ATTENDANCE_USERS_PATH = path.join(ATTENDANCE_BASE_DIR, "users.json");
const ATTENDANCE_SESSIONS_PATH = path.join(ATTENDANCE_BASE_DIR, "sessions.json");
const ATTENDANCE_RECORDS_DIR = path.join(ATTENDANCE_BASE_DIR, "records");
const ATTENDANCE_ERP_DIR = path.join(ATTENDANCE_BASE_DIR, "erp");
const ATTENDANCE_LEDGER_DIR = path.join(ATTENDANCE_BASE_DIR, "ledger");

const firebaseTokenCache = new Map<
  string,
  { identity: ResolvedAttendanceIdentity; expiresAt: number }
>();

function ensureAttendanceDirs() {
  if (!fs.existsSync(ATTENDANCE_BASE_DIR)) {
    fs.mkdirSync(ATTENDANCE_BASE_DIR, { recursive: true });
  }
  if (!fs.existsSync(ATTENDANCE_RECORDS_DIR)) {
    fs.mkdirSync(ATTENDANCE_RECORDS_DIR, { recursive: true });
  }
  if (!fs.existsSync(ATTENDANCE_ERP_DIR)) {
    fs.mkdirSync(ATTENDANCE_ERP_DIR, { recursive: true });
  }
  if (!fs.existsSync(ATTENDANCE_LEDGER_DIR)) {
    fs.mkdirSync(ATTENDANCE_LEDGER_DIR, { recursive: true });
  }
}

function writeJsonAtomic(filePath: string, data: unknown) {
  ensureAttendanceDirs();
  const tmpPath = `${filePath}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), "utf-8");
  fs.renameSync(tmpPath, filePath);
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function loadUsers(): StoredAttendanceUser[] {
  const list = readJsonSafe<StoredAttendanceUser[]>(ATTENDANCE_USERS_PATH, []);
  return Array.isArray(list) ? list : [];
}

function saveUsers(users: StoredAttendanceUser[]) {
  writeJsonAtomic(ATTENDANCE_USERS_PATH, users);
}

function loadSessions(): Record<string, StoredAttendanceSession> {
  const map = readJsonSafe<Record<string, StoredAttendanceSession>>(ATTENDANCE_SESSIONS_PATH, {});
  return map && typeof map === "object" && !Array.isArray(map) ? map : {};
}

function saveSessions(sessions: Record<string, StoredAttendanceSession>) {
  writeJsonAtomic(ATTENDANCE_SESSIONS_PATH, sessions);
}

function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  try {
    const computed = Buffer.from(hashPassword(password, salt), "hex");
    const expected = Buffer.from(storedHash, "hex");
    if (computed.length !== expected.length) return false;
    return crypto.timingSafeEqual(computed, expected);
  } catch {
    return false;
  }
}

function resolveUserFilePath(dir: string, userId: string, label: string): string {
  ensureAttendanceDirs();
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const resolved = path.resolve(dir, `${safeId}.json`);
  const baseResolved = path.resolve(dir);
  if (!resolved.startsWith(baseResolved + path.sep)) {
    throw new Error(`Invalid user ${label} path`);
  }
  return resolved;
}

function loadUserRecords(userId: string): Record<string, ServerAttendanceDayRecord> {
  const filePath = resolveUserFilePath(ATTENDANCE_RECORDS_DIR, userId, "records");
  const raw = readJsonSafe<Record<string, ServerAttendanceDayRecord>>(filePath, {});
  return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
}

function saveUserRecords(userId: string, records: Record<string, ServerAttendanceDayRecord>) {
  const filePath = resolveUserFilePath(ATTENDANCE_RECORDS_DIR, userId, "records");
  writeJsonAtomic(filePath, records);
}

function upgradeServerLedger(raw: BcaLedgerConfig | null): BcaLedgerConfig {
  const def = createDefaultBcaLedger();
  if (!raw || typeof raw !== "object" || !raw.monthlyBaselines) {
    return def;
  }
  const merged = { ...def.monthlyBaselines };
  for (const [mKey, mVal] of Object.entries(raw.monthlyBaselines)) {
    if (!mVal || typeof mVal !== "object") continue;
    // Migrate old 23-class or 38-class Dec record to canonical 37-class Dec record
    if (mKey === "2026-12" && (mVal.totalClasses === 23 || mVal.totalClasses === 38)) {
      continue;
    }
    if (!merged[mKey]) {
      merged[mKey] = mVal;
    }
  }
  return {
    ...def,
    schemaVersion: BCA_LEDGER_SCHEMA_VERSION,
    monthlyBaselines: merged,
    updatedAt: Math.max(raw.updatedAt || 0, def.updatedAt),
  };
}

function loadOrInitializeUserLedger(userId: string): BcaLedgerConfig {
  const filePath = resolveUserFilePath(ATTENDANCE_LEDGER_DIR, userId, "ledger");
  const existing = readJsonSafe<BcaLedgerConfig | null>(filePath, null);
  const upgraded = upgradeServerLedger(existing);
  if (!existing || existing.schemaVersion !== BCA_LEDGER_SCHEMA_VERSION) {
    writeJsonAtomic(filePath, upgraded);
  }
  return upgraded;
}

function saveUserLedger(userId: string, ledger: BcaLedgerConfig) {
  const filePath = resolveUserFilePath(ATTENDANCE_LEDGER_DIR, userId, "ledger");
  writeJsonAtomic(filePath, ledger);
}

function loadUserErpSync(userId: string): ServerErpAttendanceSnapshot | null {
  const filePath = resolveUserFilePath(ATTENDANCE_ERP_DIR, userId, "ERP");
  const data = readJsonSafe<ServerErpAttendanceSnapshot | null>(filePath, null);
  if (!data || typeof data !== "object" || typeof data.totalClasses !== "number") {
    return null;
  }
  if (
    typeof data.asOfDate === "string" &&
    data.asOfDate.startsWith("2026-12") &&
    (data.totalClasses === 23 || data.totalClasses === 38)
  ) {
    const migrated: ServerErpAttendanceSnapshot = {
      ...data,
      totalClasses: 37,
      presentClasses: 37,
      absentClasses: 0,
      updatedAt: Date.now(),
    };
    saveUserErpSync(userId, migrated);
    return migrated;
  }
  return data;
}

function saveUserErpSync(userId: string, snapshot: ServerErpAttendanceSnapshot) {
  const filePath = resolveUserFilePath(ATTENDANCE_ERP_DIR, userId, "ERP");
  writeJsonAtomic(filePath, snapshot);
}

function deleteUserErpSync(userId: string) {
  const filePath = resolveUserFilePath(ATTENDANCE_ERP_DIR, userId, "ERP");
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

function sanitizeErpSyncPayload(
  body: any
): { ok: true; snapshot: ServerErpAttendanceSnapshot } | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Invalid ERP sync payload." };
  }

  const totalClasses = Number(body.totalClasses);
  const presentClasses = Number(body.presentClasses);
  if (!Number.isInteger(totalClasses) || totalClasses < 0 || totalClasses > 10000) {
    return { ok: false, error: "Total classes must be an integer between 0 and 10000." };
  }
  if (!Number.isInteger(presentClasses) || presentClasses < 0 || presentClasses > totalClasses) {
    return { ok: false, error: "Present classes must be an integer between 0 and Total classes." };
  }

  const asOfDate = typeof body.asOfDate === "string" ? body.asOfDate.trim() : "";
  if (!isValidIsoDateKey(asOfDate)) {
    return { ok: false, error: "As-of date must be a valid YYYY-MM-DD date." };
  }

  const sourceName =
    typeof body.sourceName === "string" && body.sourceName.trim()
      ? body.sourceName.trim().slice(0, 80)
      : "CIMAGE ERP";

  let portalUrl = "https://erp.cimagepatna.com/dashboard";
  if (typeof body.portalUrl === "string" && body.portalUrl.trim()) {
    try {
      const parsed = new URL(body.portalUrl.trim());
      if (parsed.protocol === "https:") {
        portalUrl = parsed.toString().slice(0, 200);
      }
    } catch {}
  }

  const studentId =
    typeof body.studentId === "string" ? body.studentId.trim().slice(0, 64) : "";

  let subjects: ServerErpSubjectBreakdown[] | undefined;
  if (Array.isArray(body.subjects) && body.subjects.length > 0) {
    subjects = [];
    for (const s of body.subjects.slice(0, 30)) {
      if (!s || typeof s !== "object") continue;
      const subName = typeof s.subject === "string" ? s.subject.trim().slice(0, 80) : "";
      const subTotal = Number(s.totalClasses);
      const subPresent = Number(s.presentClasses);
      if (
        !subName ||
        !Number.isInteger(subTotal) ||
        subTotal < 0 ||
        subTotal > 2000 ||
        !Number.isInteger(subPresent) ||
        subPresent < 0 ||
        subPresent > subTotal
      ) {
        continue;
      }
      const subAbsent = subTotal - subPresent;
      const rawPct = Number(s.percentage);
      const subPct =
        subTotal > 0
          ? Math.round(((subPresent / subTotal) * 100) * 100) / 100
          : Number.isFinite(rawPct) && rawPct >= 0 && rawPct <= 100
          ? Math.round(rawPct * 100) / 100
          : 0;
      subjects.push({
        subject: subName,
        totalClasses: subTotal,
        presentClasses: subPresent,
        absentClasses: subAbsent,
        percentage: subPct,
      });
    }
    if (subjects.length === 0) subjects = undefined;
  }

  return {
    ok: true,
    snapshot: {
      sourceName,
      portalUrl,
      ...(studentId ? { studentId } : {}),
      asOfDate,
      totalClasses,
      presentClasses,
      absentClasses: totalClasses - presentClasses,
      ...(subjects ? { subjects } : {}),
      updatedAt: Date.now(),
    },
  };
}

export function isValidIsoDateKey(dateStr: string): boolean {
  if (typeof dateStr !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [yStr, mStr, dStr] = dateStr.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (y < 2014 || y > 9999 || m < 1 || m > 12 || d < 1 || d > 31) {
    return false;
  }
  const check = new Date(Date.UTC(y, m - 1, d));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === d
  );
}

function sanitizeAttendanceDayPayload(
  dateKey: string,
  body: any
): { ok: true; record: ServerAttendanceDayRecord } | { ok: false; error: string } {
  if (!isValidIsoDateKey(dateKey)) {
    return { ok: false, error: "Invalid date format. Expected YYYY-MM-DD (year 2014+)." };
  }
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Invalid attendance payload." };
  }
  if (!Array.isArray(body.classes) || body.classes.length === 0) {
    return { ok: false, error: "Please include at least 1 class for the selected day." };
  }
  if (body.classes.length > 50) {
    return { ok: false, error: "Maximum 50 classes allowed per day." };
  }

  const seenSubjectSlot = new Set<string>();
  const sanitizedClasses: ServerAttendanceClassEntry[] = [];
  for (let i = 0; i < body.classes.length; i++) {
    const item = body.classes[i];
    if (!item || typeof item !== "object") {
      return { ok: false, error: `Invalid class entry at index ${i + 1}.` };
    }
    const status = item.status;
    if (status !== "present" && status !== "absent") {
      return { ok: false, error: `Class ${i + 1} status must be 'present' or 'absent'.` };
    }
    const rawId =
      typeof item.id === "string" && item.id.trim()
        ? item.id.trim().slice(0, 64)
        : `cls_${i + 1}`;
    const rawSubject =
      typeof item.subject === "string" ? item.subject.trim().slice(0, 80) : "";
    const subject = rawSubject ? normalizeBcaSubjectName(rawSubject) : "";
    const slot =
      typeof item.slot === "number" && Number.isInteger(item.slot) && item.slot >= 1 && item.slot <= 20
        ? item.slot
        : 1;
    const itemNote =
      typeof item.note === "string" ? item.note.trim().slice(0, 200) : "";

    if (subject) {
      const dedupeKey = `${subject.toLowerCase()}__${slot}`;
      if (seenSubjectSlot.has(dedupeKey)) {
        continue;
      }
      seenSubjectSlot.add(dedupeKey);
    }

    sanitizedClasses.push({
      id: rawId,
      classNumber: sanitizedClasses.length + 1,
      ...(subject ? { subject } : {}),
      slot,
      ...(itemNote ? { note: itemNote } : {}),
      status,
      updatedAt:
        typeof item.updatedAt === "number" && item.updatedAt > 0
          ? item.updatedAt
          : Date.now(),
    });
  }

  const note = typeof body.note === "string" ? body.note.trim().slice(0, 300) : "";

  return {
    ok: true,
    record: {
      date: dateKey,
      classes: sanitizedClasses,
      ...(note ? { note } : {}),
      updatedAt: Date.now(),
    },
  };
}

let cachedFirebaseApiKey: string | null = null;
function getFirebaseWebApiKey(): string | null {
  if (cachedFirebaseApiKey) return cachedFirebaseApiKey;
  try {
    const cfgPath = path.join(process.cwd(), "firebase-applet-config.json");
    if (!fs.existsSync(cfgPath)) return null;
    const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf-8"));
    if (typeof cfg.apiKey === "string" && cfg.apiKey.trim()) {
      cachedFirebaseApiKey = cfg.apiKey.trim();
      return cachedFirebaseApiKey;
    }
  } catch {}
  return null;
}

async function verifyFirebaseIdToken(idToken: string): Promise<ResolvedAttendanceIdentity | null> {
  if (!idToken || idToken.length < 20) return null;
  const cacheKey = hashToken(idToken);
  const cached = firebaseTokenCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.identity;
  }

  const apiKey = getFirebaseWebApiKey();
  if (!apiKey) return null;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as any;
    const user = Array.isArray(data?.users) ? data.users[0] : null;
    if (!user || typeof user.localId !== "string" || !user.localId.trim()) return null;

    const identity: ResolvedAttendanceIdentity = {
      userId: `fb_${user.localId.trim()}`,
      name:
        (typeof user.displayName === "string" && user.displayName.trim()) ||
        (typeof user.email === "string" && user.email.split("@")[0]) ||
        (typeof user.phoneNumber === "string" && user.phoneNumber) ||
        "Vyron Member",
      identifier:
        (typeof user.email === "string" && user.email) ||
        (typeof user.phoneNumber === "string" && user.phoneNumber) ||
        user.localId,
      authType: "firebase",
    };

    firebaseTokenCache.set(cacheKey, {
      identity,
      expiresAt: Date.now() + 60 * 1000,
    });
    return identity;
  } catch {
    return null;
  }
}

export function registerAttendanceRoutes(
  app: express.Express,
  deps: { verifyAdminSession: (req: express.Request) => boolean }
) {
  async function resolveAttendanceIdentity(
    req: express.Request
  ): Promise<ResolvedAttendanceIdentity | null> {
    // 1. Existing Admin session takes priority if admin bearer token is presented
    if (deps.verifyAdminSession(req)) {
      return {
        userId: "admin_mr_vishal372",
        name: "Vishal Yadav (Admin)",
        identifier: "@mr_vishal372",
        authType: "admin",
      };
    }

    // 2. Firebase ID token via X-Firebase-Id-Token header
    const fbTokenHeader = req.headers["x-firebase-id-token"];
    if (typeof fbTokenHeader === "string" && fbTokenHeader.trim()) {
      const fbIdentity = await verifyFirebaseIdToken(fbTokenHeader.trim());
      if (fbIdentity) return fbIdentity;
    }

    // 3. Attendance Student Account bearer token
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const rawToken = authHeader.slice(7).trim();
      if (rawToken) {
        const tokenHash = hashToken(rawToken);
        const sessions = loadSessions();
        const session = sessions[tokenHash];
        if (session) {
          if (Date.now() > session.expiresAt) {
            delete sessions[tokenHash];
            saveSessions(sessions);
            return null;
          }
          return {
            userId: session.userId,
            name: session.name,
            identifier: session.identifier,
            authType: "account",
          };
        }
      }
    }

    return null;
  }

  // Register Student / Visitor Attendance Account
  app.post("/api/attendance/auth/register", (req, res) => {
    try {
      const { name, identifier, password } = req.body || {};
      const cleanName = typeof name === "string" ? name.trim() : "";
      const cleanIdentifier = typeof identifier === "string" ? identifier.trim().toLowerCase() : "";
      const cleanPassword = typeof password === "string" ? password : "";

      if (cleanName.length < 2 || cleanName.length > 80) {
        return res.status(400).json({ error: "Please enter your name (2-80 characters)." });
      }
      if (cleanIdentifier.length < 3 || cleanIdentifier.length > 100) {
        return res
          .status(400)
          .json({ error: "Please enter a valid Email, Roll Number, or Mobile ID (3+ chars)." });
      }
      if (cleanPassword.length < 6 || cleanPassword.length > 128) {
        return res.status(400).json({ error: "Password must be at least 6 characters long." });
      }

      const users = loadUsers();
      const existing = users.find((u) => u.identifier === cleanIdentifier);
      if (existing) {
        return res
          .status(409)
          .json({ error: "An account with this Email/ID already exists. Please Sign In instead." });
      }

      const userId = `stu_${crypto.randomBytes(8).toString("hex")}`;
      const salt = crypto.randomBytes(16).toString("hex");
      const passwordHash = hashPassword(cleanPassword, salt);

      const newUser: StoredAttendanceUser = {
        userId,
        name: cleanName,
        identifier: cleanIdentifier,
        salt,
        passwordHash,
        createdAt: Date.now(),
      };
      users.push(newUser);
      saveUsers(users);

      const sessionToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = hashToken(sessionToken);
      const sessions = loadSessions();
      sessions[tokenHash] = {
        tokenHash,
        userId: newUser.userId,
        name: newUser.name,
        identifier: newUser.identifier,
        createdAt: Date.now(),
        expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000, // 30 days
      };
      saveSessions(sessions);

      return res.status(201).json({
        success: true,
        sessionToken,
        user: {
          userId: newUser.userId,
          name: newUser.name,
          identifier: newUser.identifier,
          authType: "account",
        },
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || "Registration failed" });
    }
  });

  // Sign In to Student / Visitor Attendance Account
  app.post("/api/attendance/auth/login", (req, res) => {
    try {
      const { identifier, password } = req.body || {};
      const cleanIdentifier = typeof identifier === "string" ? identifier.trim().toLowerCase() : "";
      const cleanPassword = typeof password === "string" ? password : "";

      if (!cleanIdentifier || !cleanPassword) {
        return res.status(400).json({ error: "Email/ID and password are required." });
      }

      const users = loadUsers();
      const user = users.find((u) => u.identifier === cleanIdentifier);
      if (!user || !verifyPassword(cleanPassword, user.salt, user.passwordHash)) {
        return res.status(401).json({ error: "Invalid Email/ID or password." });
      }

      const sessionToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = hashToken(sessionToken);
      const sessions = loadSessions();
      sessions[tokenHash] = {
        tokenHash,
        userId: user.userId,
        name: user.name,
        identifier: user.identifier,
        createdAt: Date.now(),
        expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
      };
      saveSessions(sessions);

      return res.json({
        success: true,
        sessionToken,
        user: {
          userId: user.userId,
          name: user.name,
          identifier: user.identifier,
          authType: "account",
        },
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || "Login failed" });
    }
  });

  // Check Current Verified Attendance Identity
  app.get("/api/attendance/auth/me", async (req, res) => {
    const identity = await resolveAttendanceIdentity(req);
    if (!identity) {
      return res.json({ authenticated: false, user: null });
    }
    return res.json({ authenticated: true, user: identity });
  });

  // Log Out Attendance Student Account
  app.post("/api/attendance/auth/logout", (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const rawToken = authHeader.slice(7).trim();
      if (rawToken) {
        const tokenHash = hashToken(rawToken);
        const sessions = loadSessions();
        if (sessions[tokenHash]) {
          delete sessions[tokenHash];
          saveSessions(sessions);
        }
      }
    }
    return res.json({ success: true });
  });

  // Load All Attendance Records for Verified User
  app.get("/api/attendance", async (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate, max-age=0");
      const identity = await resolveAttendanceIdentity(req);
      if (!identity) {
        return res.status(401).json({ error: "Authentication required to access cloud attendance records." });
      }
      const records = loadUserRecords(identity.userId);
      return res.json({ success: true, user: identity, records });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || "Failed to load attendance records" });
    }
  });

  // Verified BCA 3rd Sem Historical & Monthly Ledger Routes
  app.get("/api/attendance/ledger", async (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate, max-age=0");
      const identity = await resolveAttendanceIdentity(req);
      if (!identity) {
        return res.status(401).json({ error: "Authentication required to load BCA ledger." });
      }
      const ledger = loadOrInitializeUserLedger(identity.userId);
      return res.json({ success: true, ledger });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || "Failed to load BCA ledger" });
    }
  });

  app.put("/api/attendance/ledger", async (req, res) => {
    try {
      const identity = await resolveAttendanceIdentity(req);
      if (!identity) {
        return res.status(401).json({ error: "Authentication required to save BCA ledger." });
      }
      const upgraded = upgradeServerLedger(req.body as BcaLedgerConfig);
      saveUserLedger(identity.userId, upgraded);
      return res.json({ success: true, ledger: upgraded });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || "Failed to save BCA ledger" });
    }
  });

  // Duplicate-safe single subject class mark endpoint
  app.post("/api/attendance/mark", async (req, res) => {
    try {
      const identity = await resolveAttendanceIdentity(req);
      if (!identity) {
        return res.status(401).json({ error: "Authentication required to mark attendance." });
      }
      const { date, subject, status, slot, note, allowOverwrite, classId } = req.body || {};
      const dateKey = typeof date === "string" ? date.trim() : "";
      if (!isValidIsoDateKey(dateKey)) {
        return res.status(400).json({ error: "Invalid date format. Expected YYYY-MM-DD (year 2014+)." });
      }
      if (status !== "present" && status !== "absent") {
        return res.status(400).json({ error: "Status must be 'present' or 'absent'." });
      }
      const cleanSubject = normalizeBcaSubjectName(
        typeof subject === "string" ? subject.trim().slice(0, 80) : ""
      );
      if (!cleanSubject || cleanSubject === "General Class") {
        return res.status(400).json({ error: "Please select a valid subject." });
      }
      const cleanSlot =
        typeof slot === "number" && Number.isInteger(slot) && slot >= 1 && slot <= 20
          ? slot
          : 1;
      const cleanNote = typeof note === "string" ? note.trim().slice(0, 200) : "";

      const records = loadUserRecords(identity.userId);
      const existingDay = records[dateKey];
      const classes = existingDay ? [...existingDay.classes] : [];
      const matchIdx = classes.findIndex((c) => {
        if (typeof classId === "string" && classId && c.id === classId) return true;
        const cSub = normalizeBcaSubjectName(c.subject);
        const cSlot = typeof c.slot === "number" ? c.slot : 1;
        return cSub === cleanSubject && cSlot === cleanSlot;
      });

      if (matchIdx !== -1 && !allowOverwrite) {
        return res.status(409).json({
          duplicate: true,
          existingEntry: classes[matchIdx],
          error: `${cleanSubject} (Class #${cleanSlot}) on ${dateKey} is already marked (${classes[matchIdx].status.toUpperCase()}).`,
        });
      }

      const entryId =
        matchIdx !== -1
          ? classes[matchIdx].id
          : `cls_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`;

      const entry: ServerAttendanceClassEntry = {
        id: entryId,
        classNumber: matchIdx !== -1 ? matchIdx + 1 : classes.length + 1,
        subject: cleanSubject,
        slot: cleanSlot,
        ...(cleanNote ? { note: cleanNote } : {}),
        status,
        updatedAt: Date.now(),
      };

      if (matchIdx !== -1) {
        classes[matchIdx] = entry;
      } else {
        classes.push(entry);
      }

      const dayRecord: ServerAttendanceDayRecord = {
        date: dateKey,
        classes: classes.map((c, idx) => ({ ...c, classNumber: idx + 1 })),
        ...(existingDay?.note ? { note: existingDay.note } : {}),
        updatedAt: Date.now(),
      };

      records[dateKey] = dayRecord;
      saveUserRecords(identity.userId, records);

      return res.json({ success: true, record: dayRecord, records });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || "Failed to mark attendance" });
    }
  });

  // CIMAGE ERP Baseline Sync Routes (registered before /:date wildcard)
  app.get("/api/attendance/erp-sync", async (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate, max-age=0");
      const identity = await resolveAttendanceIdentity(req);
      if (!identity) {
        return res.status(401).json({ error: "Authentication required to load ERP sync." });
      }
      const erpSync = loadUserErpSync(identity.userId);
      return res.json({ success: true, erpSync });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || "Failed to load ERP sync" });
    }
  });

  app.put("/api/attendance/erp-sync", async (req, res) => {
    try {
      const identity = await resolveAttendanceIdentity(req);
      if (!identity) {
        return res.status(401).json({ error: "Authentication required to save ERP sync." });
      }
      const check = sanitizeErpSyncPayload(req.body);
      if ("error" in check) {
        return res.status(400).json({ error: check.error });
      }
      saveUserErpSync(identity.userId, check.snapshot);
      return res.json({ success: true, erpSync: check.snapshot });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || "Failed to save ERP sync" });
    }
  });

  app.delete("/api/attendance/erp-sync", async (req, res) => {
    try {
      const identity = await resolveAttendanceIdentity(req);
      if (!identity) {
        return res.status(401).json({ error: "Authentication required to remove ERP sync." });
      }
      deleteUserErpSync(identity.userId);
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || "Failed to remove ERP sync" });
    }
  });

  // Create or Update Attendance for a Specific Date (Canonical Date Key prevents duplicates)
  app.put("/api/attendance/:date", async (req, res) => {
    try {
      const identity = await resolveAttendanceIdentity(req);
      if (!identity) {
        return res.status(401).json({ error: "Authentication required to save attendance." });
      }
      const dateKey = req.params.date;
      const check = sanitizeAttendanceDayPayload(dateKey, req.body);
      if ("error" in check) {
        return res.status(400).json({ error: check.error });
      }

      const records = loadUserRecords(identity.userId);
      records[dateKey] = check.record;
      saveUserRecords(identity.userId, records);

      return res.json({ success: true, record: check.record, records });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || "Failed to save attendance" });
    }
  });

  // Bulk Import / Sync Guest Records into Verified User Account
  app.post("/api/attendance/import", async (req, res) => {
    try {
      const identity = await resolveAttendanceIdentity(req);
      if (!identity) {
        return res.status(401).json({ error: "Authentication required to sync attendance records." });
      }
      const incoming = req.body?.records;
      if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) {
        return res.status(400).json({ error: "Invalid records payload." });
      }

      const records = loadUserRecords(identity.userId);
      let importedCount = 0;

      for (const [dateKey, dayVal] of Object.entries(incoming)) {
        const check = sanitizeAttendanceDayPayload(dateKey, dayVal);
        if (!check.ok) continue;
        const existing = records[dateKey];
        const incomingUpdatedAt =
          typeof (dayVal as any)?.updatedAt === "number" ? (dayVal as any).updatedAt : 0;
        if (!existing || incomingUpdatedAt >= existing.updatedAt) {
          records[dateKey] = check.record;
          importedCount++;
        }
      }

      saveUserRecords(identity.userId, records);
      return res.json({ success: true, importedCount, records });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || "Failed to import attendance records" });
    }
  });

  // Delete a Single Subject Class Entry from a Date
  app.delete("/api/attendance/:date/:classId", async (req, res) => {
    try {
      const identity = await resolveAttendanceIdentity(req);
      if (!identity) {
        return res.status(401).json({ error: "Authentication required to delete class entry." });
      }
      const dateKey = req.params.date;
      const classId = req.params.classId;
      if (!isValidIsoDateKey(dateKey)) {
        return res.status(400).json({ error: "Invalid date format. Expected YYYY-MM-DD." });
      }

      const records = loadUserRecords(identity.userId);
      const day = records[dateKey];
      if (day) {
        const remaining = day.classes
          .filter((c) => c.id !== classId)
          .map((c, idx) => ({ ...c, classNumber: idx + 1 }));
        if (remaining.length === 0) {
          delete records[dateKey];
        } else {
          records[dateKey] = {
            ...day,
            classes: remaining,
            updatedAt: Date.now(),
          };
        }
        saveUserRecords(identity.userId, records);
      }

      return res.json({ success: true, records });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || "Failed to delete class entry" });
    }
  });

  // Delete Attendance for a Specific Date
  app.delete("/api/attendance/:date", async (req, res) => {
    try {
      const identity = await resolveAttendanceIdentity(req);
      if (!identity) {
        return res.status(401).json({ error: "Authentication required to delete attendance." });
      }
      const dateKey = req.params.date;
      if (!isValidIsoDateKey(dateKey)) {
        return res.status(400).json({ error: "Invalid date format. Expected YYYY-MM-DD." });
      }

      const records = loadUserRecords(identity.userId);
      if (records[dateKey]) {
        delete records[dateKey];
        saveUserRecords(identity.userId, records);
      }

      return res.json({ success: true, records });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || "Failed to delete attendance record" });
    }
  });
}
