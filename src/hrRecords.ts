import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import { db, organizationId } from "./firebase";

export type UserProfile = {
  email: string;
  organizationId: string;
  role: "admin" | "hr" | "employee";
};

export type EmployeeRecord = {
  id: string;
  name: string;
  initials: string;
  role: string;
  dept: string;
  employeeId: string;
  date: string;
  status: string;
  employmentType: string;
  tone: string;
  email: string;
};

export type NewEmployee = Omit<EmployeeRecord, "id" | "initials" | "tone">;

export type LeaveRequestRecord = {
  id: string;
  uid: string;
  employeeName: string;
  type: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  createdAt: number;
};

export type NewLeaveRequest = Omit<LeaveRequestRecord, "id" | "status" | "createdAt">;

export type ModuleRecord = {
  id: string;
  title: string;
  details: string;
  category: string;
  createdBy: string;
  createdAt: number;
};

function moduleRecordsCollection(moduleName: string) {
  const moduleId = moduleName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return collection(requireDb(), "organizations", organizationId, "modules", moduleId, "records");
}

function requireDb() {
  if (!db) {
    throw new Error("Firebase is not configured. Add the Firebase values to .env.local.");
  }
  return db;
}

function employeesCollection() {
  return collection(requireDb(), "organizations", organizationId, "employees");
}

function leaveRequestsCollection() {
  return collection(requireDb(), "organizations", organizationId, "leaveRequests");
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const snapshot = await getDoc(doc(requireDb(), "users", uid));
  return snapshot.exists() ? (snapshot.data() as UserProfile) : null;
}

export function subscribeEmployees(
  onData: (employees: EmployeeRecord[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    employeesCollection(),
    (snapshot) => {
      const employees = snapshot.docs.map((employee) => {
        const data = employee.data();
        return {
          id: employee.id,
          name: String(data.name ?? ""),
          initials: String(data.initials ?? ""),
          role: String(data.role ?? ""),
          dept: String(data.dept ?? ""),
          employeeId: String(data.employeeId ?? employee.id),
          date: String(data.date ?? ""),
          status: String(data.status ?? "Active"),
          employmentType: String(data.employmentType ?? "Full-time"),
          tone: String(data.tone ?? "blue"),
          email: String(data.email ?? ""),
        };
      });
      onData(employees.sort((a, b) => a.name.localeCompare(b.name)));
    },
    onError,
  );
}

export async function createEmployee(input: NewEmployee): Promise<void> {
  if (!/^[A-Za-z0-9_-]+$/.test(input.employeeId)) {
    throw new Error("Employee ID may contain only letters, numbers, hyphens, and underscores.");
  }
  const database = requireDb();
  const employeeRef = doc(employeesCollection(), input.employeeId);
  await runTransaction(database, async (transaction) => {
    const existing = await transaction.get(employeeRef);
    if (existing.exists()) throw new Error("That employee ID is already in use.");
    transaction.set(employeeRef, {
      ...input,
      initials: input.name
        .split(/\s+/)
        .filter(Boolean)
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase(),
      tone: "blue",
      createdAt: Date.now(),
    });
  });
}

export async function createEmployees(inputs: NewEmployee[]): Promise<void> {
  if (inputs.length > 450) {
    throw new Error("Import up to 450 employees at a time.");
  }
  if (!inputs.length) return;

  const ids = inputs.map((input) => input.employeeId);
  if (new Set(ids).size !== ids.length) {
    throw new Error("The import file contains duplicate employee IDs.");
  }
  for (const input of inputs) {
    if (!/^[A-Za-z0-9_-]+$/.test(input.employeeId)) {
      throw new Error(`Invalid employee ID: ${input.employeeId}`);
    }
  }

  const database = requireDb();
  const refs = inputs.map((input) => doc(employeesCollection(), input.employeeId));
  await runTransaction(database, async (transaction) => {
    const existing = [];
    for (const ref of refs) existing.push(await transaction.get(ref));
    const duplicate = existing.findIndex((snapshot) => snapshot.exists());
    if (duplicate >= 0) {
      throw new Error(`Employee ID ${inputs[duplicate].employeeId} is already in use.`);
    }
    inputs.forEach((input, index) => {
      transaction.set(refs[index], {
        ...input,
        initials: input.name
          .split(/\s+/)
          .filter(Boolean)
          .map((part) => part[0])
          .join("")
          .slice(0, 2)
          .toUpperCase(),
        tone: "blue",
        createdAt: Date.now(),
      });
    });
  });
}

export function subscribeLeaveRequests(
  uid: string,
  isHr: boolean,
  onData: (requests: LeaveRequestRecord[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const requests = leaveRequestsCollection();
  const requestQuery = isHr ? requests : query(requests, where("uid", "==", uid));
  return onSnapshot(
    requestQuery,
    (snapshot) => {
      const requests = snapshot.docs
        .map((request) => {
          const data = request.data();
          return {
            id: request.id,
            uid: String(data.uid ?? ""),
            employeeName: String(data.employeeName ?? ""),
            type: String(data.type ?? "Annual leave"),
            startDate: String(data.startDate ?? ""),
            endDate: String(data.endDate ?? ""),
            reason: String(data.reason ?? ""),
            status:
              data.status === "approved" || data.status === "rejected" ? data.status : "pending",
            createdAt: Number(data.createdAt ?? 0),
          };
        })
        .sort((a, b) => b.createdAt - a.createdAt);
      onData(requests);
    },
    onError,
  );
}

export async function createLeaveRequest(input: NewLeaveRequest): Promise<void> {
  await addDoc(leaveRequestsCollection(), {
    ...input,
    status: "pending",
    createdAt: Date.now(),
  });
}

export async function updateLeaveRequestStatus(
  requestId: string,
  status: "approved" | "rejected",
): Promise<void> {
  await updateDoc(doc(leaveRequestsCollection(), requestId), { status });
}

export function subscribeModuleRecords(
  moduleName: string,
  onData: (records: ModuleRecord[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    moduleRecordsCollection(moduleName),
    (snapshot) => {
      const records = snapshot.docs.map((record) => {
        const data = record.data();
        return {
          id: record.id,
          title: String(data.title ?? ""),
          details: String(data.details ?? ""),
          category: String(data.category ?? ""),
          createdBy: String(data.createdBy ?? ""),
          createdAt: Number(data.createdAt ?? 0),
        };
      });
      onData(records.sort((a, b) => b.createdAt - a.createdAt));
    },
    onError,
  );
}

export async function createModuleRecord(
  moduleName: string,
  record: Omit<ModuleRecord, "id" | "createdAt">,
): Promise<void> {
  await addDoc(moduleRecordsCollection(moduleName), { ...record, createdAt: Date.now() });
}

export async function createModuleRecords(
  moduleName: string,
  records: Omit<ModuleRecord, "id" | "createdAt">[],
): Promise<void> {
  if (records.length > 500) {
    throw new Error("Import up to 500 records at a time.");
  }
  if (!records.length) return;

  const database = requireDb();
  const recordsRef = moduleRecordsCollection(moduleName);
  const batch = writeBatch(database);
  const createdAt = Date.now();
  for (const record of records) {
    batch.set(doc(recordsRef), { ...record, createdAt });
  }
  await batch.commit();
}
