import type { DeptEmployee, DeptStats, Employee, GlobalStats } from "./types";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...init,
      headers: { "content-type": "application/json", ...init?.headers },
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "Network error");
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* empty or non-JSON body */
  }
  if (!res.ok) {
    const detail =
      body && typeof body === "object" && "detail" in body ? String((body as { detail: unknown }).detail) : res.statusText;
    throw new ApiError(res.status, detail);
  }
  return body as T;
}

const post = <T>(path: string, data: unknown) => request<T>(path, { method: "POST", body: JSON.stringify(data) });

export type DeptKey = "sales" | "rd" | "hr";

export const api = {
  register: (email: string, password: string) => post<unknown>("/register", { email, password }),
  login: (email: string, password: string) =>
    post<{ status: "success" | "error"; message?: string }>("/login", { email, password }),

  globalStats: () => request<GlobalStats>("/stats"),
  employees: () => request<Employee[]>("/employee"),
  employee: (id: number) => request<Employee>(`/employee/${id}`),

  deptStats: (dept: DeptKey) => request<DeptStats>(`/${dept}/${dept}_stats`),
  deptEmployees: (dept: DeptKey) => request<DeptEmployee[]>(`/${dept}`),

  updateEvaluation: (id: number, evaluation_note: number) => post("/update_evaluation_note", { id, evaluation_note }),
  updateComment: (id: number, comment: string) => post("/update_comment", { id, comment }),
  addEmployee: (payload: Record<string, unknown>) =>
    post<{ status: string; id: number; message: string; data: Employee }>("/add_employee", payload),
};
