const API_BASE_URL = String(
  import.meta.env.VITE_API_BASE_URL || "/api"
).replace(/\/$/, "");

const TOKEN_KEY = "mc_admin_token";

export interface AdminStats {
  hospitals: number;
  doctors: number;
  medicines: number;
  orders: number;
  db: {
    mysqlConnected: boolean;
    mongoConnected: boolean;
    driver: string;
  };
}

export function getAdminToken(): string {
  return sessionStorage.getItem(TOKEN_KEY) || "";
}

export function setAdminToken(token: string): void {
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAdminToken();
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      body && typeof body === "object" && "error" in body
        ? String(body.error)
        : `HTTP ${response.status}`;
    throw new Error(message);
  }
  return body as T;
}

export async function adminLogin(email: string, password: string): Promise<void> {
  const body = await request<{ token: string }>("/admin/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  if (!body || typeof body.token !== "string" || !body.token) {
    throw new Error("Backend থেকে বৈধ login token পাওয়া যায়নি।");
  }
  setAdminToken(body.token);
}

export async function logoutAdmin(): Promise<void> {
  try {
    await request("/admin/logout", { method: "POST" });
  } finally {
    setAdminToken("");
  }
}

export async function fetchAdminStats(): Promise<AdminStats> {
  const result = await request<{ data: AdminStats }>("/admin/stats");
  return result.data;
}

async function fetchRows(path: string): Promise<Record<string, unknown>[]> {
  const result = await request<{ data: Record<string, unknown>[] }>(path);
  return result.data;
}

export const fetchHospitals = () => fetchRows("/hospitals");
export const fetchDoctors = () => fetchRows("/doctors");
export const fetchMedicines = () => fetchRows("/medicines");
export const fetchOrders = () => fetchRows("/orders");

export async function createHospital(hospital: Record<string, unknown>): Promise<Record<string, unknown>> {
  const result = await request<{ data: Record<string, unknown> }>("/admin/hospitals", {
    method: "POST",
    body: JSON.stringify(hospital),
  });
  return result.data;
}

export async function createDoctor(doctor: Record<string, unknown>): Promise<Record<string, unknown>> {
  const result = await request<{ data: Record<string, unknown> }>("/admin/doctors", {
    method: "POST",
    body: JSON.stringify(doctor),
  });
  return result.data;
}

export async function createMedicine(medicine: Record<string, unknown>): Promise<Record<string, unknown>> {
  const result = await request<{ data: Record<string, unknown> }>("/admin/medicines", {
    method: "POST",
    body: JSON.stringify(medicine),
  });
  return result.data;
}

async function remove(path: string): Promise<void> {
  await request(path, { method: "DELETE" });
}

export const deleteHospital = (id: string | number) =>
  remove(`/admin/hospitals/${encodeURIComponent(String(id))}`);
export const deleteDoctor = (id: string | number) =>
  remove(`/admin/doctors/${encodeURIComponent(String(id))}`);
export const deleteMedicine = (id: string | number) =>
  remove(`/admin/medicines/${encodeURIComponent(String(id))}`);

async function update(path: string, payload: Record<string, unknown>): Promise<Record<string, unknown>> {
  const result = await request<{ data: Record<string, unknown> }>(path, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return result.data;
}

export const updateHospital = (id: string | number, payload: Record<string, unknown>) =>
  update(`/admin/hospitals/${encodeURIComponent(String(id))}`, payload);
export const updateDoctor = (id: string | number, payload: Record<string, unknown>) =>
  update(`/admin/doctors/${encodeURIComponent(String(id))}`, payload);
export const updateMedicine = (id: string | number, payload: Record<string, unknown>) =>
  update(`/admin/medicines/${encodeURIComponent(String(id))}`, payload);
export const completeOrderDelivery = (id: string | number) =>
  request(`/admin/orders/${encodeURIComponent(String(id))}/delivery`, {
    method: "PATCH",
  });
async function importRows(path: string, items: unknown[]): Promise<void> {
  await request(path, {
    method: "POST",
    body: JSON.stringify({ items }),
  });
}

export const importHospitals = (items: unknown[]) =>
  importRows("/admin/hospitals/bulk", items);
export const importDoctors = (items: unknown[]) =>
  importRows("/admin/doctors/bulk", items);
export const importMedicines = (items: unknown[]) =>
  importRows("/admin/medicines/bulk", items);
export const importDeliveryZones = (items: unknown[]) =>
  importRows("/admin/delivery-zones/bulk", items);

// ── Delivery zones ─────────────────────────────────────────────────────────

export const fetchDeliveryZones = () => fetchRows("/delivery-zones");

export async function saveDeliveryZone(zone: Record<string, unknown>): Promise<Record<string, unknown>> {
  const result = await request<{ data: Record<string, unknown> }>("/admin/delivery-zones", {
    method: "POST",
    body: JSON.stringify(zone),
  });
  return result.data;
}

export async function updateDeliveryZone(
  district: string,
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const result = await request<{ data: Record<string, unknown> }>(
    `/admin/delivery-zones/${encodeURIComponent(district)}`,
    { method: "PUT", body: JSON.stringify(payload) }
  );
  return result.data;
}

export const deleteDeliveryZone = (district: string) =>
  remove(`/admin/delivery-zones/${encodeURIComponent(district)}`);
