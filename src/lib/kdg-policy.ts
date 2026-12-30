import { canManage, type Member, type Portal } from "./kdg-model";

/** The owner's login alias resolves to the existing identity, never a new role. */
export function findLoginMember(members: Member[], input: string): Member | undefined {
  const id = input.trim().toLowerCase();
  if (id === "chutukhanh") return members.find((m) => m.code === "QD-0001");
  return id.length >= 2
    ? members.find((m) => m.code.toLowerCase() === id || m.account.toLowerCase().includes(id))
    : undefined;
}

export function maySignIn(member: Member): boolean {
  return !member.locked && !["Chờ phê duyệt", "Đã từ chối", "Đình chỉ hoạt động", "Đã rời gia môn", "Đã bị thanh lọc"].includes(member.status);
}

/** Every signed-in account may upload a picture for a profile; visitors may not. */
export function mayUploadImage(actor: Member | null): boolean {
  return actor !== null && maySignIn(actor);
}

const LEFT_STATUSES = ["Đình chỉ hoạt động", "Đã rời gia môn", "Đã bị thanh lọc"];
const ROLE_NAMES: Record<string, string> = { master: "Gia chủ", bqt: "Ban Quản Trị", member: "Nhân gia" };

/* ---------- limits on repeated attempts ---------- */

export type Attempts = { fails: number; windowStart: number; blockedUntil: number };
export type Limit = { max: number; windowMs: number; blockMs: number };

/** Five wrong passwords for one account within 15 minutes pause sign-in for 15 minutes. */
export const LOGIN_LIMIT: Limit = { max: 5, windowMs: 15 * 60_000, blockMs: 15 * 60_000 };
/** One network address gets a wider allowance, so a shared connection is not shut out by one person. */
export const ADDRESS_LIMIT: Limit = { max: 20, windowMs: 15 * 60_000, blockMs: 15 * 60_000 };
/** Five new registrations per hour from one network address. */
export const REGISTER_LIMIT: Limit = { max: 5, windowMs: 60 * 60_000, blockMs: 60 * 60_000 };

/** Whole minutes left before the next try is accepted; 0 when it may go ahead. */
export function minutesBlocked(attempts: Attempts | null, now: number): number {
  return attempts && attempts.blockedUntil > now ? Math.ceil((attempts.blockedUntil - now) / 60_000) : 0;
}

/** Counts one more attempt, starting a new count when the earlier ones are too old. */
export function countAttempt(attempts: Attempts | null, now: number, limit: Limit): Attempts {
  const fresh = !attempts || now - attempts.windowStart > limit.windowMs;
  const fails = fresh ? 1 : attempts.fails + 1;
  return { fails, windowStart: fresh ? now : attempts.windowStart, blockedUntil: fails >= limit.max ? now + limit.blockMs : 0 };
}

function dayValue(value: string): string {
  const match = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(value);
  if (match) return `${match[3]}-${match[2]}-${match[1]}`;
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
}

/** Apply an approved decision once, when its starting date is reached. */
export function applyPetitionEffects(portal: Portal, today: string): Portal {
  const next = { ...portal, members: portal.members.map((m) => ({ ...m })), petitions: portal.petitions.map((p) => ({ ...p })) };
  const day = dayValue(today);
  for (const p of next.petitions) {
    if (p.status !== "Đã phê duyệt" || p.effectApplied) continue;
    const start = dayValue(p.startDate);
    if (start && start > day) continue;
    const m = next.members.find((x) => x.code === p.memberCode);
    if (!m || m.role === "master") continue;
    const type = p.type.toLocaleLowerCase("vi");
    if (type.includes("tạm ngưng") || type.includes("tạm nghỉ") || type.includes("gia hạn")) m.status = "Tạm nghỉ";
    else if (type.includes("tái hoạt động") || type.includes("nhập gia") || type.includes("hồi gia")) m.status = "Đang hoạt động";
    else if (type.includes("rời gia môn") || type.includes("ly gia")) m.status = "Đã rời gia môn";
    p.effectApplied = true;
  }
  return next;
}

/** Petitions are private: reviewers see all of them, a member sees their own, visitors see none. */
export function visiblePortal(portal: Portal, actor: Member | null): Portal {
  return {
    ...portal,
    petitions: canManage(actor, "petitions") ? portal.petitions : portal.petitions.filter((p) => actor !== null && p.memberCode === actor.code),
    auditLog: canManage(actor, "logs") ? portal.auditLog : [],
  };
}

/** The caller cannot supply either the audit actor or the audit content. */
export function auditChanges(before: Portal, after: Portal): { action: string; detail: string }[] {
  const changes: { action: string; detail: string }[] = [];
  for (const m of after.members) {
    const old = before.members.find((x) => x.code === m.code);
    if (!old) { changes.push({ action: "Cấp mã nhân gia", detail: `${m.code} — ${m.account}` }); continue; }
    const who = `${m.code} — ${m.account}`;
    if (old.locked !== m.locked) changes.push({ action: m.locked ? "Khóa tài khoản" : "Mở khóa tài khoản", detail: who });
    if (old.status !== m.status) {
      const action = LEFT_STATUSES.includes(m.status) ? "Rời gia" : old.status === "Chờ phê duyệt" || LEFT_STATUSES.includes(old.status) ? "Nhập gia" : "Đổi trạng thái";
      changes.push({ action, detail: `${who}: ${old.status} → ${m.status}` });
    }
    if (old.title !== m.title) changes.push({ action: "Đổi danh xưng", detail: `${who}: ${old.title} → ${m.title}` });
    if (old.position !== m.position) changes.push({ action: "Đổi chức vụ", detail: `${who}: ${old.position} → ${m.position}` });
    if (old.rank !== m.rank) changes.push({ action: "Đổi vai vế", detail: `${who}: ${old.rank} → ${m.rank}` });
    if (old.role !== m.role || JSON.stringify(old.permissions) !== JSON.stringify(m.permissions)) changes.push({ action: "Đổi quyền quản trị", detail: `${who}: ${ROLE_NAMES[old.role] ?? old.role} → ${ROLE_NAMES[m.role] ?? m.role}` });
    const fields = ["account", "group", "bio", "quote", "avatar", "cover", "social", "ruleAck", "joinDate"];
    const changed = fields.filter((key) => JSON.stringify(Reflect.get(old, key)) !== JSON.stringify(Reflect.get(m, key)));
    if (changed.length) changes.push({ action: "Cập nhật hồ sơ", detail: `${who}: ${changed.join(", ")}` });
  }
  for (const p of after.petitions) {
    const old = before.petitions.find((x) => x.id === p.id);
    if (!old) changes.push({ action: "Gửi văn thư", detail: `${p.id} — ${p.type}` });
    else if (JSON.stringify(old) !== JSON.stringify(p)) changes.push({ action: "Xét duyệt văn thư", detail: `${p.id}: ${old.status} → ${p.status}${p.effectApplied && !old.effectApplied ? " · Đã áp dụng" : ""}` });
  }
  for (const [key, action] of [["announcements", "Cập nhật thông báo"], ["music", "Cập nhật Gia khúc"], ["rules", "Tu đính Gia quy"], ["extraRules", "Bổ sung Gia quy"], ["memories", "Cập nhật kỷ niệm chung"], ["playlist", "Cập nhật danh sách nhạc"], ["activities", "Cập nhật lịch gia môn"]]) {
    if (key && action && JSON.stringify(Reflect.get(before, key)) !== JSON.stringify(Reflect.get(after, key))) changes.push({ action, detail: "Đã lưu thay đổi vào dữ liệu chung." });
  }
  return changes;
}