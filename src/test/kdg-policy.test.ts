import { describe, expect, it } from "vitest";
import { toPortal } from "@/lib/kdg-model";
import { applyPetitionEffects, auditChanges, findLoginMember, maySignIn, mayUploadImage, visiblePortal } from "@/lib/kdg-policy";

const portal = () => toPortal({
  members: [{ code: "QD-0001", account: "Gia chủ", role: "master", status: "Đang hoạt động" }, { code: "QD-0002", account: "Nhân gia", role: "member", status: "Đang hoạt động" }],
  petitions: [{ id: "PET-1001", memberCode: "QD-0002", type: "Đơn xin tạm ngưng hoạt động", status: "Đã phê duyệt", startDate: "02.01.2027", reason: "Riêng tư", reviewNote: "Nội bộ", attachment: "Riêng tư" }],
  auditLog: [{ id: "log-1", action: "Nội bộ", actor: "Gia chủ" }],
});

describe("Gia môn permissions and effective dates", () => {
  it("resolves chutukhanh to the existing Gia chủ and preserves code login", () => {
    const members = portal().members;
    expect(findLoginMember(members, "chutukhanh")?.code).toBe("QD-0001");
    expect(findLoginMember(members, " CHUTUKHANH ")?.code).toBe("QD-0001");
    expect(findLoginMember(members, "QD-0001")?.code).toBe("QD-0001");
    expect(findLoginMember(members.filter((m) => m.code !== "QD-0001"), "chutukhanh")).toBeUndefined();
  });
  it("lets every signed-in account upload a picture, but not visitors or revoked accounts", () => {
    const [master, plain] = portal().members;
    if (!master || !plain) throw new Error("Missing test member");
    expect(mayUploadImage(plain)).toBe(true);
    expect(mayUploadImage(master)).toBe(true);
    expect(mayUploadImage(null)).toBe(false);
    expect(mayUploadImage({ ...plain, locked: true })).toBe(false);
    expect(mayUploadImage({ ...plain, status: "Đình chỉ hoạt động" })).toBe(false);
  });
  it("waits until the approved leave starts", () => {
    expect(applyPetitionEffects(portal(), "01.01.2027").members[1]?.status).toBe("Đang hoạt động");
    const due = applyPetitionEffects(portal(), "02.01.2027");
    expect(due.members[1]?.status).toBe("Tạm nghỉ");
    expect(due.petitions[0]?.effectApplied).toBe(true);
  });
  it("does not reapply an old decision after a later manual status change", () => {
    const done = applyPetitionEffects(portal(), "02.01.2027");
    const member = done.members[1];
    if (!member) throw new Error("Missing test member");
    member.status = "Đang hoạt động";
    expect(applyPetitionEffects(done, "03.01.2027").members[1]?.status).toBe("Đang hoạt động");
  });
  it("reactivates an approved returning member", () => {
    const value = portal(); const pet = value.petitions[0]; const member = value.members[1];
    if (!pet || !member) throw new Error("Missing test data");
    pet.type = "Đơn xin tái hoạt động"; member.status = "Tạm nghỉ";
    expect(applyPetitionEffects(value, "02.01.2027").members[1]?.status).toBe("Đang hoạt động");
  });
  it("never applies a rejected petition", () => {
    const value = portal(); const pet = value.petitions[0]; if (!pet) throw new Error("Missing test petition");
    pet.status = "Đã từ chối";
    expect(applyPetitionEffects(value, "02.01.2027").members[1]?.status).toBe("Đang hoạt động");
  });
  it("blocks pending, revoked and locked accounts but allows leave", () => {
    const m = portal().members[1]; if (!m) throw new Error("Missing test member");
    for (const status of ["Chờ phê duyệt", "Đình chỉ hoạt động", "Đã rời gia môn", "Đã bị thanh lọc"]) expect(maySignIn({ ...m, status })).toBe(false);
    expect(maySignIn({ ...m, status: "Tạm nghỉ" })).toBe(true);
    expect(maySignIn({ ...m, locked: true })).toBe(false);
  });
  it("hides private reasons and history without the matching grant", () => {
    const value = portal(); const actor = value.members[0]; if (!actor) throw new Error("Missing actor");
    const restricted = { ...actor, role: "bqt", permissions: ["members"] };
    expect(visiblePortal(value, restricted).petitions[0]?.reason).toBe("");
    expect(visiblePortal(value, restricted).auditLog).toEqual([]);
    expect(visiblePortal(value, actor).petitions[0]?.reason).toBe("Riêng tư");
    expect(visiblePortal(value, value.members[1] ?? null).petitions[0]?.reason).toBe("Riêng tư");
  });
  it("records real status changes without copying private profile text", () => {
    const before = portal(); const after = applyPetitionEffects(before, "02.01.2027");
    expect(auditChanges(before, after).map(x => x.action)).toContain("Cập nhật nhân gia");
    expect(auditChanges(before, after).map(x => x.action)).toContain("Xét duyệt văn thư");
  });
});