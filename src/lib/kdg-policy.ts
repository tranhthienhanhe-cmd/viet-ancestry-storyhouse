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
  return !member.locked && !["Chờ phê duyệt", "Đình chỉ hoạt động", "Đã rời gia môn", "Đã bị thanh lọc"].includes(member.status);
}

/** Every signed-in account may upload a picture for a profile; visitors may not. */
export function mayUploadImage(actor: Member | null): boolean {
  return actor !== null && maySignIn(actor);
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

export function visiblePortal(portal: Portal, actor: Member | null): Portal {
  return {
    ...portal,
    petitions: portal.petitions.map((p) => canManage(actor, "petitions") || (actor && p.memberCode === actor.code)
      ? p : { ...p, reason: "", extra: "", attachment: "", reviewNote: "" }),
    auditLog: canManage(actor, "logs") ? portal.auditLog : [],
  };
}

/** The caller cannot supply either the audit actor or the audit content. */
export function auditChanges(before: Portal, after: Portal): { action: string; detail: string }[] {
  const changes: { action: string; detail: string }[] = [];
  for (const m of after.members) {
    const old = before.members.find((x) => x.code === m.code);
    if (!old) { changes.push({ action: "Cấp mã nhân gia", detail: `${m.code} — ${m.account}` }); continue; }
    const fields = ["account", "title", "rank", "position", "group", "status", "role", "locked", "permissions", "bio", "quote", "avatar", "cover", "social", "ruleAck", "joinDate"];
    const changed = fields.filter((key) => JSON.stringify(Reflect.get(old, key)) !== JSON.stringify(Reflect.get(m, key)));
    if (changed.length) changes.push({ action: "Cập nhật nhân gia", detail: `${m.code}: ${changed.join(", ")}; trạng thái ${old.status} → ${m.status}; chức vụ ${old.position} → ${m.position}` });
  }
  for (const p of after.petitions) {
    const old = before.petitions.find((x) => x.id === p.id);
    if (!old) changes.push({ action: "Gửi văn thư", detail: `${p.id} — ${p.type}` });
    else if (JSON.stringify(old) !== JSON.stringify(p)) changes.push({ action: "Xét duyệt văn thư", detail: `${p.id}: ${old.status} → ${p.status}${p.effectApplied && !old.effectApplied ? " · Đã áp dụng" : ""}` });
  }
  for (const [key, action] of [["announcements", "Cập nhật thông báo"], ["music", "Cập nhật Gia khúc"], ["rules", "Tu đính Gia quy"], ["extraRules", "Bổ sung Gia quy"], ["memories", "Cập nhật kỷ niệm chung"]]) {
    if (key && action && JSON.stringify(Reflect.get(before, key)) !== JSON.stringify(Reflect.get(after, key))) changes.push({ action, detail: "Đã lưu thay đổi vào dữ liệu chung." });
  }
  return changes;
}