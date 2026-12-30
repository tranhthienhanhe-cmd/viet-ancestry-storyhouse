import { describe, expect, it } from "vitest";

import { mergePortal, type Member, type Petition, type Portal } from "@/lib/kdg-model";

const member = (code: string, role: string, extra: Partial<Member> = {}): Member => ({
  code,
  group: "juniors",
  rank: "Nhân",
  title: "Danh",
  account: `Account ${code}`,
  role,
  position: "Nhân gia",
  status: "Đang hoạt động",
  joinDate: "09.04.2026",
  bio: "",
  quote: "",
  avatar: "",
  cover: "",
  social: "",
  locked: false,
  ruleAck: false,
  ...extra,
});

const petition = (id: string, extra: Partial<Petition> = {}): Petition => ({
  id,
  type: "Đơn trình báo hoặc kiến nghị",
  memberCode: "",
  memberName: "Khách",
  titleRole: "",
  dateSubmitted: "01.01.2027 10:00",
  startDate: "",
  endDate: "",
  reason: "Lý do",
  extra: "",
  attachment: "",
  status: "Chờ xét duyệt",
  reviewer: "",
  reviewTime: "",
  reviewNote: "",
  ...extra,
});

const master = member("QD-0001", "master");
const admin = member("QD-0002", "bqt");
const plain = member("QD-0003", "member");

const stored = (): Portal => ({
  members: [master, admin, plain],
  announcements: [
    {
      id: "ann-1",
      category: "Gia chủ",
      title: "Cũ",
      body: "",
      author: "",
      date: "",
      pinned: false,
    },
  ],
  petitions: [petition("PET-OLD1")],
  auditLog: [],
  music: { title: "Bài cũ", artist: "", url: "" },
  extraRules: [],
});

const withMembers = (members: Member[]): Portal => ({ ...stored(), members });

describe("what a save may change", () => {
  it("lets a guest file a petition but never approve it or touch anything else", () => {
    const sent: Portal = {
      ...withMembers([{ ...master, role: "member" }, admin, { ...plain, role: "master" }]),
      announcements: [],
      music: { title: "Bài khác", artist: "", url: "" },
      petitions: [
        petition("PET-NEW1", { status: "Đã phê duyệt", reviewer: "Khách" }),
        petition("PET-OLD1", { status: "Đã phê duyệt" }),
      ],
    };
    const next = mergePortal(stored(), sent, null);
    expect(next.petitions.map((p) => [p.id, p.status, p.reviewer])).toEqual([
      ["PET-NEW1", "Chờ xét duyệt", ""],
      ["PET-OLD1", "Chờ xét duyệt", ""],
    ]);
    expect(next.members).toEqual(stored().members);
    expect(next.announcements).toHaveLength(1);
    expect(next.music.title).toBe("Bài cũ");
  });

  it("lets a member edit only their own profile, not their role, status or anyone else", () => {
    const sent = withMembers([
      { ...master, bio: "bị sửa" },
      admin,
      { ...plain, bio: "Tiểu sử mới", role: "master", status: "Tạm nghỉ", locked: true },
    ]);
    const next = mergePortal(stored(), sent, plain);
    expect(next.members[0]?.bio).toBe("");
    expect(next.members[2]).toEqual({ ...plain, bio: "Tiểu sử mới" });
  });

  it("lets Ban Quản Trị review petitions and change status, but not roles, locks or the Gia chủ", () => {
    const sent: Portal = {
      ...withMembers([
        { ...master, status: "Đã bị thanh lọc" },
        admin,
        { ...plain, status: "Tạm nghỉ", role: "bqt", locked: true },
      ]),
      petitions: [petition("PET-OLD1", { status: "Đã phê duyệt", reviewer: "QD-0002" })],
    };
    const next = mergePortal(stored(), sent, admin);
    expect(next.petitions[0]?.status).toBe("Đã phê duyệt");
    expect(next.members[0]?.status).toBe("Đang hoạt động");
    expect(next.members[2]).toEqual({ ...plain, status: "Tạm nghỉ" });
  });

  it("lets the Gia chủ change roles and locks of others, but not demote or lock themself", () => {
    const sent = withMembers([
      { ...master, role: "member", locked: true },
      admin,
      { ...plain, role: "bqt", locked: true },
    ]);
    const next = mergePortal(stored(), sent, master);
    expect(next.members[0]).toEqual(master);
    expect(next.members[2]).toEqual({ ...plain, role: "bqt", locked: true });
  });
});
