import { describe, expect, it } from "vitest";

import { mergePortal, PERMISSIONS, canManage, type Member, type Petition, type Portal, youtubeId } from "@/lib/kdg-model";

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

  it("lets a member change their own picture and an administrator change it for them", () => {
    const own = mergePortal(stored(), withMembers([master, admin, { ...plain, avatar: "/api/kdg-img/a.jpg", account: "Tên mới" }]), plain);
    expect(own.members[2]?.avatar).toBe("/api/kdg-img/a.jpg");
    expect(own.members[2]?.account).toBe("Tên mới");
    const byAdmin = mergePortal(stored(), withMembers([master, admin, { ...plain, avatar: "/api/kdg-img/b.jpg", cover: "/api/kdg-img/c.jpg" }]), admin);
    expect(byAdmin.members[2]?.avatar).toBe("/api/kdg-img/b.jpg");
    expect(byAdmin.members[2]?.cover).toBe("/api/kdg-img/c.jpg");
    const byOther = mergePortal(stored(), withMembers([master, { ...admin, avatar: "/api/kdg-img/x.jpg" }, plain]), plain);
    expect(byOther.members[1]?.avatar).toBe("");
  });

  it("lets the sender withdraw an open petition or answer a request for more, and nobody else", () => {
    const base = (status: string): Portal => ({ ...stored(), petitions: [petition("PET-MINE", { memberCode: plain.code, status })] });
    const send = (p: Partial<Petition>) => ({ ...base("x"), petitions: [petition("PET-MINE", { memberCode: plain.code, ...p })] });
    expect(mergePortal(base("Chờ xét duyệt"), send({ status: "Đã hủy" }), plain).petitions[0]?.status).toBe("Đã hủy");
    expect(mergePortal(base("Đã phê duyệt"), send({ status: "Đã hủy" }), plain).petitions[0]?.status).toBe("Đã phê duyệt");
    expect(mergePortal(base("Chờ xét duyệt"), send({ status: "Đã phê duyệt" }), plain).petitions[0]?.status).toBe("Chờ xét duyệt");
    const more = mergePortal(base("Yêu cầu bổ sung"), send({ status: "Chờ xét duyệt", extra: "Bổ sung", reason: "Đổi lý do" }), plain).petitions[0];
    expect(more?.status).toBe("Chờ xét duyệt");
    expect(more?.extra).toBe("Bổ sung");
    expect(more?.reason).toBe("Lý do");
    const other = member("QD-0099", "member");
    expect(mergePortal(base("Chờ xét duyệt"), send({ status: "Đã hủy" }), other).petitions[0]?.status).toBe("Chờ xét duyệt");
    expect(mergePortal(base("Chờ xét duyệt"), send({ status: "Đã hủy" }), null).petitions[0]?.status).toBe("Chờ xét duyệt");
  });

  it("lets only those with the content permission keep shared memories, with safe picture addresses", () => {
    const memories = [{ id: "m1", title: "Khai lập", date: "09.04.2026", image: "javascript:alert(1)", note: "" }, { id: "m2", title: "Đồng khánh", date: "", image: "/api/kdg-img/123e4567-e89b-12d3-a456-426614174000.jpg", note: "" }];
    expect(mergePortal(stored(), { ...stored(), memories }, plain).memories).toBeUndefined();
    const saved = mergePortal(stored(), { ...stored(), memories }, master).memories;
    expect(saved?.map((m) => m.image)).toEqual(["", "/api/kdg-img/123e4567-e89b-12d3-a456-426614174000.jpg"]);
    expect(mergePortal({ ...stored(), memories: saved ?? [] }, stored(), master).memories).toHaveLength(2);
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
    expect(next.members[2]).toEqual({ ...plain, role: "bqt", locked: true, permissions: PERMISSIONS });
  });

  it("keeps Ban Quản Trị inside the Gia chủ's explicit grants", () => {
    const restricted = { ...admin, permissions: ["announcements"] };
    const sent = { ...stored(), members: [master, restricted, { ...plain, status: "Tạm nghỉ" }], extraRules: [{ num: "Bát", title: "Mới", content: "Mới" }], announcements: [] };
    const next = mergePortal(stored(), sent, restricted);
    expect(next.members[2]?.status).toBe("Đang hoạt động");
    expect(next.extraRules).toEqual([]);
    expect(next.announcements).toEqual([]);
    expect(canManage(restricted, "edit")).toBe(false);
    expect(canManage(restricted, "announcements")).toBe(true);
  });

  it("does not let Ban Quản Trị grant permissions to themselves", () => {
    const restricted = { ...admin, permissions: ["members"] };
    const next = mergePortal(stored(), withMembers([master, { ...restricted, permissions: PERMISSIONS }, plain]), restricted);
    expect(next.members[1]?.permissions).toBeUndefined();
  });

  it("keeps browser-forged audit entries out of the permanent history", () => {
    const next = mergePortal(stored(), { ...stored(), auditLog: [{ id: "fake", actor: "Gia chủ", action: "Giả mạo", time: "", detail: "" }] }, master);
    expect(next.auditLog).toEqual([]);
  });

  it("sets the actual reviewer rather than accepting the browser's claimed identity", () => {
    const next = mergePortal(stored(), { ...stored(), petitions: [petition("PET-OLD1", { status: "Đã phê duyệt", reviewer: "Giả Gia chủ", reviewTime: "Giả thời gian" })] }, admin, "30.12.2026 12:00");
    expect(next.petitions[0]?.reviewer).toBe(`${admin.account} (${admin.code})`);
    expect(next.petitions[0]?.reviewTime).toBe("30.12.2026 12:00");
  });

  it("preserves an unchanged decision's original reviewer", () => {
    const portal = { ...stored(), petitions: [petition("PET-OLD1", { reviewer: "Người trước", reviewTime: "29.12.2026" })] };
    const next = mergePortal(portal, portal, admin, "30.12.2026");
    expect(next.petitions[0]?.reviewer).toBe("Người trước");
  });

  it("lets the Gia chủ update the whole official rule collection", () => {
    const rules = [{ num: "Nhất", title: "Tôn ti hữu tự", content: "Nội dung chính thức" }];
    expect(mergePortal(stored(), { ...stored(), rules }, master).rules).toEqual(rules);
    expect(mergePortal(stored(), { ...stored(), rules }, plain).rules).toBeUndefined();
  });

  it("keeps the Gia chủ from revoking their own access through status", () => {
    const next = mergePortal(stored(), withMembers([{ ...master, status: "Đã rời gia môn" }, admin, plain]), master);
    expect(next.members[0]?.status).toBe("Đang hoạt động");
  });

  it("adds each member code only once even when a browser sends duplicates", () => {
    const added = member("QD-0004", "member");
    const next = mergePortal(stored(), withMembers([master, admin, plain, added, added]), master);
    expect(next.members.filter(m => m.code === "QD-0004")).toHaveLength(1);
  });
  it("keeps only YouTube songs in the playlist and lets only the music permission change it", () => {
    const playlist = [
      { id: "t1", title: "Khánh lễ", artist: "", url: "https://youtu.be/dQw4w9WgXcQ", occasion: "Khánh lễ" },
      { id: "t2", title: "Tệp lạ", artist: "", url: "https://example.com/a.mp3", occasion: "" },
      { id: "t3", title: "Giả mạo", artist: "", url: "https://evil.example/youtube.com/watch?v=dQw4w9WgXcQ", occasion: "" },
    ];
    expect(mergePortal(stored(), { ...stored(), playlist }, plain).playlist).toBeUndefined();
    const saved = mergePortal(stored(), { ...stored(), playlist }, master).playlist;
    expect(saved?.map((t) => t.id)).toEqual(["t1"]);
    expect(youtubeId("https://www.youtube.com/watch?v=2arY-tXkvCk")).toBe("2arY-tXkvCk");
    expect(youtubeId("https://www.youtube.com/watch?list=x&v=2arY-tXkvCk&t=3")).toBe("2arY-tXkvCk");
    expect(youtubeId("javascript:alert(1)")).toBe("");
  });
  it("lets those who post announcements keep the house calendar, with real dates only", () => {
    const activities = [
      { id: "a1", kind: "Hoạt động", title: "Dạ yến", date: "2027-01-09", note: "", image: "javascript:alert(1)" },
      { id: "a2", kind: "Hoạt động", title: "Sai ngày", date: "09.01.2027", note: "", image: "" },
    ];
    expect(mergePortal(stored(), { ...stored(), activities }, plain).activities).toBeUndefined();
    const poster = { ...plain, role: "bqt", permissions: ["announcements"] };
    const saved = mergePortal(stored(), { ...stored(), activities }, poster).activities;
    expect(saved).toEqual([{ id: "a1", kind: "Hoạt động", title: "Dạ yến", date: "2027-01-09", note: "", image: "" }]);
    const musicOnly = { ...plain, role: "bqt", permissions: ["music"] };
    expect(mergePortal(stored(), { ...stored(), activities }, musicOnly).activities).toBeUndefined();
  });
});
