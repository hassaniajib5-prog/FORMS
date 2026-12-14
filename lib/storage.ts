import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { normalizeEmployeeData } from './fields';
import type { AppConfig, Employee, EmployeeData, StorageData } from './types';

const DATA_FILE = path.join(process.cwd(), 'data', 'employees.json');
const DATA_DIR = path.dirname(DATA_FILE);

/* -------------------------------------------------------------------------- */
/*  تخزين سحابي (Vercel / Upstash Redis عبر REST) — لا يحتاج أي حزم إضافية     */
/* -------------------------------------------------------------------------- */

const REMOTE_KEY = process.env.DATA_KEY || 'employees-data';

/** أول قيمة غير فارغة من قائمة متغيرات (تختلف الأسماء بين Upstash و Vercel KV). */
function firstEnv(names: string[]): string {
  for (const name of names) {
    const value = process.env[name];
    if (value && value.trim()) return value.trim().replace(/\/+$/, '');
  }
  return '';
}

// الأسماء التي تستخدمها Upstash Marketplace و Vercel KV و Vercel Storage.
const UPSTASH_URL = firstEnv([
  'UPSTASH_REDIS_REST_URL',
  'KV_REST_API_URL',
  'REDIS_REST_API_URL',
  'STORAGE_REST_API_URL',
  'STORAGE_URL',
]);

const UPSTASH_TOKEN = firstEnv([
  'UPSTASH_REDIS_REST_TOKEN',
  'KV_REST_API_TOKEN',
  'REDIS_REST_API_TOKEN',
  'STORAGE_REST_API_TOKEN',
  'STORAGE_TOKEN',
]);

/** يُستعمل التخزين السحابي إن توفّر أي زوج من متغيرات Upstash/Vercel KV. */
export const isRemoteStorage = Boolean(UPSTASH_URL && UPSTASH_TOKEN);

/** أسماء المتغيرات المكتشفة — تُستخدم في صفحة التشخيص. */
export const remoteStorageInfo = {
  enabled: isRemoteStorage,
  url: UPSTASH_URL,
  token: UPSTASH_TOKEN,
  key: REMOTE_KEY,
};

export class TokenConflictError extends Error {
  constructor(token: string) {
    super(`الرمز ${token} مستخدم بالفعل`);
    this.name = 'TokenConflictError';
  }
}

const DEFAULT_CONFIG: AppConfig = {
  companyName: 'قسم الموارد البشرية',
  adminName: 'المدير',
};

function generateToken(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('');
}

function generateId(): string {
  return crypto.randomBytes(5).toString('hex');
}

/** يحوّل أي إدخال قديم/تالف إلى بنية صالحة. */
function normalize(raw: unknown): StorageData {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Partial<StorageData>;
  const employees = Array.isArray(source.employees) ? source.employees : [];

  return {
    employees: employees
      .filter((employee): employee is Employee => Boolean(employee) && typeof employee.token === 'string')
      .map((employee) => ({
        id: typeof employee.id === 'string' && employee.id ? employee.id : generateToken(),
        name: typeof employee.name === 'string' ? employee.name : 'بدون اسم',
        token: employee.token,
        createdAt: typeof employee.createdAt === 'string' ? employee.createdAt : new Date().toISOString(),
        data: employee.data ? normalizeEmployeeData(employee.data) : undefined,
      })),
    config: { ...DEFAULT_CONFIG, ...(source.config ?? {}) },
  };
}

/** قراءة متزامنة لتجنّب تعليق الطلبات داخل البيئات المقيّدة. */
function readData(): StorageData {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const initial: StorageData = { employees: [], config: DEFAULT_CONFIG };
      fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    return normalize(JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')));
  } catch {
    return { employees: [], config: DEFAULT_CONFIG };
  }
}

/**
 * قفل داخل العملية يمنع تعارض الكتابات المتزامنة (موظفان يحفظان في نفس اللحظة).
 * لا يغطي عدة نسخ خادم، لكنه يحمي الحالة الشائعة على Vercel (نسخة واحدة تُعيد استخدامها).
 */
let writeQueue: Promise<unknown> = Promise.resolve();

function withLock<T>(task: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(task, task);
  writeQueue = run.then(() => undefined, () => undefined);
  return run;
}

/** قراءة موحّدة: سحابية إن توفّر Upstash/Vercel KV، وإلا من الملف المحلي. */
async function loadData(): Promise<StorageData> {
  if (!isRemoteStorage) return readData();

  try {
    const raw = await readRemote();
    if (!raw) return { employees: [], config: DEFAULT_CONFIG };
    return normalize(JSON.parse(raw));
  } catch (error) {
    console.error('storage: فشل القراءة من التخزين السحابي', error);
    throw error;
  }
}

/** كتابة موحّدة: سحابية أو إلى الملف المحلي. */
async function saveData(data: StorageData): Promise<void> {
  if (!isRemoteStorage) {
    writeData(data);
    return;
  }
  await writeRemote(JSON.stringify(data));
}

/** كتابة ذرّية عبر ملف مؤقت ثم إعادة تسميته. */
function writeData(data: StorageData): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DATA_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, DATA_FILE);
}

/* -------------------------------------------------------------------------- */

async function remoteCommand<T>(path: string, body: string): Promise<T> {
  const response = await fetch(`${UPSTASH_URL}/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${UPSTASH_TOKEN}`,
      'Content-Type': 'text/plain',
    },
    body,
    cache: 'no-store',
  });

  if (!response.ok) throw new Error(`تعذر الوصول إلى التخزين السحابي (${response.status})`);
  const payload = (await response.json()) as { result?: T };
  return payload.result as T;
}

async function readRemote(): Promise<string | null> {
  return remoteCommand<string | null>('get', REMOTE_KEY);
}

async function writeRemote(value: string): Promise<void> {
  await remoteCommand('set', `${REMOTE_KEY}\n${value}`);
}


function firstBaseUrl(request: Request): string {
  const forwardedHost = request.headers.get('x-forwarded-host');
  const host = forwardedHost || request.headers.get('host') || 'localhost:3000';
  const forwardedProto = request.headers.get('x-forwarded-proto');
  const proto = forwardedProto || (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');
  return `${proto}://${host}`;
}

function uniqueToken(employees: Employee[], excludeId?: string): string {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const token = generateToken();
    const taken = employees.some(
      (employee) => employee.id !== excludeId && (employee.token === token || employee.id === token)
    );
    if (!taken) return token;
  }
  throw new Error('تعذر توليد رمز فريد، أعد المحاولة.');
}

export type EmployeeInput = {
  name?: string;
  token?: string;
  id?: string;
  createdAt?: string;
};

/** بناء سجل موظف واحد، مع تجنّب تعارضات الرمز مع السجلات الأخرى. */
export function buildEmployee(input: EmployeeInput, taken: Set<string>): Employee {
  const token = (input.token || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (token && taken.has(token)) throw new TokenConflictError(token);

  return {
    id: input.id && /^[a-zA-Z0-9_-]{3,32}$/.test(input.id) && !taken.has(input.id) ? input.id : generateId(),
    name: (input.name || '').trim().slice(0, 120) || 'بدون اسم',
    token: token || '',
    createdAt:
      input.createdAt && !Number.isNaN(Date.parse(input.createdAt))
        ? input.createdAt
        : new Date().toISOString(),
  };
}

export const employeeUrl = (request: Request, token: string) => `${firstBaseUrl(request)}/employee/${token}`;

// جلب جميع الموظفين
export async function getAllEmployees(): Promise<Employee[]> {
  return (await loadData()).employees;
}

// إضافة عدة موظفين دفعة واحدة
export async function addEmployees(names: string[], request: Request): Promise<Array<Employee & { url: string }>> {
  const cleanNames = names.map((name) => name.trim()).filter(Boolean);
  if (cleanNames.length === 0) return [];

  return withLock(async () => {
    const data = await loadData();
    const taken = new Set(data.employees.flatMap((employee) => [employee.token, employee.id]));

    const created = cleanNames.map((name) => {
      const token = uniqueToken(data.employees);
      const employee = buildEmployee({ name, token }, taken);
      taken.add(employee.token);
      taken.add(employee.id);
      data.employees.push(employee);
      return { ...employee, url: employeeUrl(request, employee.token) };
    });

    await saveData(data);
    return created;
  });
}

// استيراد موظفين (يُعيد عدد المُضاف وعدد المتعارضات)
export async function importEmployees(inputs: EmployeeInput[]): Promise<{ added: number; skipped: number }> {
  return withLock(async () => {
    const data = await loadData();
    const taken = new Set(data.employees.flatMap((employee) => [employee.token, employee.id]));
    let added = 0;
    let skipped = 0;

    for (const input of inputs.slice(0, 1000)) {
      try {
        const employee = buildEmployee({ ...input, token: input.token || generateToken() }, taken);
        taken.add(employee.token);
        taken.add(employee.id);
        data.employees.push(employee);
        added += 1;
      } catch {
        skipped += 1;
      }
    }

    await saveData(data);
    return { added, skipped };
  });
}

// جلب موظف بواسطة الرمز
export async function getEmployeeByToken(token: string): Promise<Employee | null> {
  return (await loadData()).employees.find((employee) => employee.token === token) ?? null;
}

// جلب موظف بواسطة المعرّف
export async function getEmployeeById(id: string): Promise<Employee | null> {
  return (await loadData()).employees.find((employee) => employee.id === id) ?? null;
}

// تعديل اسم الموظف
export async function renameEmployee(id: string, name: string): Promise<Employee | null> {
  return withLock(async () => {
    const data = await loadData();
    const employee = data.employees.find((item) => item.id === id);
    if (!employee) return null;

    employee.name = name.trim() || employee.name;
    await saveData(data);
    return employee;
  });
}

// إعادة توليد رمز الموظف (تعطيل الرابط القديم)
export async function regenerateToken(id: string): Promise<Employee | null> {
  return withLock(async () => {
    const data = await loadData();
    const employee = data.employees.find((item) => item.id === id);
    if (!employee) return null;

    employee.token = uniqueToken(data.employees, id);
    await saveData(data);
    return employee;
  });
}

// حذف موظف
export async function deleteEmployee(id: string): Promise<void> {
  return withLock(async () => {
    const data = await loadData();
    data.employees = data.employees.filter((employee) => employee.id !== id);
    await saveData(data);
  });
}

/**
 * حفظ الاستمارة. تُحفظ أول مرة في submittedAt، ويُسجَّل وقت كل تعديل لاحق في updatedAt.
 */
export async function updateEmployeeData(token: string, employeeData: EmployeeData): Promise<Employee | null> {
  return withLock(async () => {
    const data = await loadData();
    const employee = data.employees.find((item) => item.token === token);
    if (!employee) return null;

    const now = new Date().toISOString();
    const isFirstSubmission = !employee.data?.submittedAt;

    employee.data = {
      ...employeeData,
      submittedAt: employee.data?.submittedAt ?? now,
      updatedAt: isFirstSubmission ? undefined : now,
    };

    await saveData(data);
    return employee;
  });
}

// إعادة الطلب: بحث الموظف أن يملأ الاستمارة من جديد
export async function resetEmployeeData(id: string): Promise<Employee | null> {
  return withLock(async () => {
    const data = await loadData();
    const employee = data.employees.find((item) => item.id === id);
    if (!employee) return null;

    delete employee.data;
    await saveData(data);
    return employee;
  });
}

// جلب الإعدادات
export async function getConfig(): Promise<AppConfig> {
  return (await loadData()).config;
}

// تحديث الإعدادات
export async function updateConfig(config: Partial<AppConfig>): Promise<AppConfig> {
  return withLock(async () => {
    const data = await loadData();
    data.config = { ...data.config, ...config };
    await saveData(data);
    return data.config;
  });
}
