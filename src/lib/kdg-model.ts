// Shapes of the Gia Điển shared data, the cleaning of what a browser sends,
// and the rule that decides what each visitor may change.

export type Rec = Record<string, unknown>;

export type Member = {
  code: string;
  group: string;
  rank: string;
  title: string;
  account: string;
  role: string;
  position: string;
  status: string;
  joinDate: string;
  bio: string;
  quote: string;
  avatar: string;
  cover: string;
  social: string;
  locked: boolean;
  ruleAck: boolean;
  permissions?: string[];
};
export type Petition = {
  id: string;
  type: string;
  memberCode: string;
  memberName: string;
  titleRole: string;
  dateSubmitted: string;
  startDate: string;
  endDate: string;
  reason: string;
  extra: string;
  attachment: string;
  status: string;
  reviewer: string;
  reviewTime: string;
  reviewNote: string;
  effectApplied?: boolean;
};
type Announcement = {
  id: string;
  category: string;
  title: string;
  body: string;
  author: string;
  date: string;
  pinned: boolean;
};
export type LogEntry = { id: string; time: string; actor: string; action: string; detail: string };
type Music = { title: string; artist: string; url: string };
type Rule = { num: string; title: string; content: string };
export type Memory = { id: string; title: string; date: string; image: string; note: string };
/** One song in the house playlist; `occasion` says when it is meant to be played. */
export type Track = { id: string; title: string; artist: string; url: string; occasion: string };
/** An entry in the house calendar: an activity, a greeting or an avatar and cover theme. */
export type Activity = { id: string; kind: string; title: string; date: string; note: string; image: string };
export type Portal = {
  members: Member[];
  announcements: Announcement[];
  petitions: Petition[];
  auditLog: LogEntry[];
  music: Music;
  extraRules: Rule[];
  rules?: Rule[];
  memories?: Memory[];
  playlist?: Track[];
  activities?: Activity[];
};
type RosterRow = { rank: string; title: string; account: string };
export type Content = {
  edits: Record<string, string>;
  imgs: Record<string, string>;
  members: { elders: RosterRow[]; juniors: RosterRow[] } | null;
  events: { date: string; text: string }[];
  track: { title: string; url: string } | null;
};

export const PENDING = "Chờ xét duyệt";
const NEEDS_MORE = "Yêu cầu bổ sung";
const CANCELLED = "Đã hủy";
const OPEN_STATUSES = [PENDING, "Đang xem xét", NEEDS_MORE];
export const MEMBER_PENDING = "Chờ phê duyệt";
const ROLES = ["master", "bqt", "member"];

export const isRec = (v: unknown): v is Rec =>
  typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown, max = 2000): string =>
  typeof v === "string" ? v.slice(0, max) : "";
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
function notNull<T>(v: T | null): v is T {
  return v !== null;
}

function toMember(v: unknown): Member | null {
  if (!isRec(v)) return null;
  const code = str(v["code"], 12);
  if (!/^QD-\d{4,6}$/.test(code)) return null;
  const role = str(v["role"], 10);
  return {
    code,
    group: v["group"] === "elders" ? "elders" : "juniors",
    rank: str(v["rank"], 80),
    title: str(v["title"], 80),
    account: str(v["account"], 120),
    role: ROLES.includes(role) ? role : "member",
    position: str(v["position"], 80),
    status: str(v["status"], 60),
    joinDate: str(v["joinDate"], 20),
    bio: str(v["bio"], 2000),
    quote: str(v["quote"], 300),
    avatar: str(v["avatar"], 200_000),
    cover: str(v["cover"], 200_000),
    social: str(v["social"], 300),
    locked: v["locked"] === true,
    ruleAck: v["ruleAck"] === true,
    permissions: Array.isArray(v["permissions"])
      ? v["permissions"].filter((x): x is string => typeof x === "string" && PERMISSIONS.includes(x))
      : [...PERMISSIONS],
  };
}

function toPetition(v: unknown): Petition | null {
  if (!isRec(v)) return null;
  const id = str(v["id"], 40);
  if (!/^[A-Za-z0-9-]{4,40}$/.test(id)) return null;
  return {
    id,
    type: str(v["type"], 80),
    memberCode: str(v["memberCode"], 12),
    memberName: str(v["memberName"], 120),
    titleRole: str(v["titleRole"], 160),
    dateSubmitted: str(v["dateSubmitted"], 20),
    startDate: str(v["startDate"], 20),
    endDate: str(v["endDate"], 20),
    reason: str(v["reason"], 4000),
    extra: str(v["extra"], 1000),
    attachment: str(v["attachment"], 1000),
    status: str(v["status"], 40) || PENDING,
    reviewer: str(v["reviewer"], 160),
    reviewTime: str(v["reviewTime"], 20),
    reviewNote: str(v["reviewNote"], 2000),
    effectApplied: v["effectApplied"] === true,
  };
}

function toAnnouncement(v: unknown): Announcement | null {
  if (!isRec(v)) return null;
  const id = str(v["id"], 60);
  if (!id) return null;
  return {
    id,
    category: str(v["category"], 60),
    title: str(v["title"], 200),
    body: str(v["body"], 6000),
    author: str(v["author"], 160),
    date: str(v["date"], 20),
    pinned: v["pinned"] === true,
  };
}

function toLog(v: unknown): LogEntry | null {
  if (!isRec(v)) return null;
  const id = str(v["id"], 60);
  if (!id) return null;
  return {
    id,
    time: str(v["time"], 20),
    actor: str(v["actor"], 160),
    action: str(v["action"], 120),
    detail: str(v["detail"], 500),
  };
}

function toRule(v: unknown): Rule | null {
  if (!isRec(v)) return null;
  const title = str(v["title"], 200);
  if (!title) return null;
  return { num: str(v["num"], 40), title, content: str(v["content"], 4000) };
}

/** Pictures come only from the app's own uploads or an https address. */
const pictureUrl = (v: unknown) => {
  const url = str(v, 600);
  return /^(\/api\/kdg-img\/[0-9a-f-]{36}\.(jpg|png|webp)|https:\/\/\S+)$/.test(url) ? url : "";
};

function toMemory(v: unknown): Memory | null {
  if (!isRec(v)) return null;
  const id = str(v["id"], 40);
  const title = str(v["title"], 200);
  if (!id || !title) return null;
  return { id, title, date: str(v["date"], 20), image: pictureUrl(v["image"]), note: str(v["note"], 1000) };
}

/** A song is kept only when its address is a YouTube link, so the page never plays anything else. */
export const youtubeId = (url: string) =>
  /^https:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/.exec(url)?.[1] ?? "";

function toTrack(v: unknown): Track | null {
  if (!isRec(v)) return null;
  const id = str(v["id"], 40);
  const title = str(v["title"], 200);
  const url = str(v["url"], 500);
  if (!id || !title || !youtubeId(url)) return null;
  return { id, title, artist: str(v["artist"], 200), url, occasion: str(v["occasion"], 60) };
}

function toActivity(v: unknown): Activity | null {
  if (!isRec(v)) return null;
  const id = str(v["id"], 40);
  const title = str(v["title"], 200);
  const date = str(v["date"], 10);
  if (!id || !title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return { id, kind: str(v["kind"], 60), title, date, note: str(v["note"], 1500), image: pictureUrl(v["image"]) };
}

export function toPortal(v: unknown): Portal {
  const r = isRec(v) ? v : {};
  const music = isRec(r["music"]) ? r["music"] : {};
  return {
    members: arr(r["members"]).map(toMember).filter(notNull),
    announcements: arr(r["announcements"]).map(toAnnouncement).filter(notNull).slice(0, 200),
    petitions: arr(r["petitions"]).map(toPetition).filter(notNull),
    auditLog: arr(r["auditLog"]).map(toLog).filter(notNull),
    music: {
      title: str(music["title"], 200),
      artist: str(music["artist"], 200),
      url: str(music["url"], 500),
    },
    extraRules: arr(r["extraRules"]).map(toRule).filter(notNull).slice(0, 100),
    ...(Array.isArray(r["rules"]) ? { rules: arr(r["rules"]).map(toRule).filter(notNull).slice(0, 100) } : {}),
    ...(Array.isArray(r["memories"]) ? { memories: arr(r["memories"]).map(toMemory).filter(notNull).slice(0, 200) } : {}),
    ...(Array.isArray(r["playlist"]) ? { playlist: arr(r["playlist"]).map(toTrack).filter(notNull).slice(0, 60) } : {}),
    ...(Array.isArray(r["activities"]) ? { activities: arr(r["activities"]).map(toActivity).filter(notNull).slice(0, 300) } : {}),
  };
}

function stringMap(v: unknown, maxKeys: number, maxValue: number): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isRec(v)) return out;
  for (const [k, value] of Object.entries(v).slice(0, maxKeys)) {
    if (typeof value === "string" && k.length <= 600) out[k] = value.slice(0, maxValue);
  }
  return out;
}

function toRoster(v: unknown): RosterRow[] {
  return arr(v)
    .slice(0, 300)
    .map((x) => {
      const r = isRec(x) ? x : {};
      return {
        rank: str(r["rank"], 80),
        title: str(r["title"], 80),
        account: str(r["account"], 120),
      };
    });
}

export function toContent(v: unknown): Content {
  const r = isRec(v) ? v : {};
  const members = r["members"];
  const track = r["track"];
  return {
    edits: stringMap(r["edits"], 3000, 6000),
    imgs: stringMap(r["imgs"], 500, 400_000),
    members: isRec(members)
      ? { elders: toRoster(members["elders"]), juniors: toRoster(members["juniors"]) }
      : null,
    events: arr(r["events"])
      .slice(0, 500)
      .map((x) => {
        const e = isRec(x) ? x : {};
        return { date: str(e["date"], 12), text: str(e["text"], 1000) };
      }),
    track:
      isRec(track) && typeof track["url"] === "string" && track["url"]
        ? { title: str(track["title"], 200), url: str(track["url"], 500) }
        : null,
  };
}

export const PERMISSIONS = ["members", "petitions", "announcements", "rules", "music", "edit", "backup", "logs"];
export const canManage = (m: Member | null, permission: string) =>
  !!m && !m.locked && (m.role === "master" || (m.role === "bqt" && (m.permissions ?? PERMISSIONS).includes(permission)));
export const isAdmin = (m: Member | null) => !!m && !m.locked && (m.role === "master" || m.role === "bqt");

/* ---------- the rule that decides what a save may change ---------- */

/**
 * Starts from the stored state and takes from the browser's copy only what
 * this visitor is allowed to change. Anything else in the copy is ignored.
 */
export function mergePortal(stored: Portal, incomingRaw: unknown, actor: Member | null, time = ""): Portal {
  const incoming = toPortal(incomingRaw);
  const admin = isAdmin(actor);
  const master = actor?.role === "master";
  const next: Portal = {
    ...stored,
    members: stored.members.map((m) => ({ ...m })),
    petitions: stored.petitions.map((p) => ({ ...p })),
  };

  // Anyone may file new petitions; only admins may review existing ones.
  const known = new Map(next.petitions.map((p) => [p.id, p]));
  const newPetitions: Petition[] = [];
  for (const p of incoming.petitions) {
    const existing = known.get(p.id);
    if (existing) {
      if (canManage(actor, "petitions") && (existing.status !== p.status || existing.reviewNote !== p.reviewNote)) {
        existing.status = p.status;
        existing.reviewer = `${actor?.account} (${actor?.code})`;
        existing.reviewTime = time;
        existing.reviewNote = p.reviewNote;
      } else if (!canManage(actor, "petitions") && actor && existing.memberCode === actor.code) {
        // The sender may withdraw an open petition, or answer a request for more information.
        if (OPEN_STATUSES.includes(existing.status) && p.status === CANCELLED) existing.status = CANCELLED;
        else if (existing.status === NEEDS_MORE && p.status === PENDING) {
          existing.extra = p.extra;
          existing.attachment = p.attachment;
          existing.status = PENDING;
        }
      }
    } else if (newPetitions.length < (admin ? 50 : 3)) {
      newPetitions.push({ ...p, memberCode: actor?.code ?? "", memberName: actor?.account ?? p.memberName, status: PENDING, reviewer: "", reviewTime: "", reviewNote: "", effectApplied: false });
    }
  }
  next.petitions = [...newPetitions, ...next.petitions].slice(0, 500);

  // The log only grows.
  next.auditLog = stored.auditLog;

  if (actor) {
    const sent = new Map(incoming.members.map((m) => [m.code, m]));
    for (const m of next.members) {
      const c = sent.get(m.code);
      if (!c) continue;
      const self = m.code === actor.code;
      if (canManage(actor, "members") && (master || m.role !== "master")) {
        m.group = c.group;
        m.rank = c.rank;
        m.title = c.title;
        m.account = c.account || m.account;
        m.position = c.position;
        if (m.role !== "master" || !["Chờ phê duyệt", "Đình chỉ hoạt động", "Đã rời gia môn", "Đã bị thanh lọc"].includes(c.status)) m.status = c.status;
        m.joinDate = c.joinDate;
        m.bio = c.bio;
        m.quote = c.quote;
        m.avatar = c.avatar;
        m.cover = c.cover;
        m.social = c.social;
        m.ruleAck = c.ruleAck;
        // Only the Gia chủ changes roles and locks, and never their own.
        if (master && !self) {
          m.locked = c.locked;
          m.role = c.role;
          if (m.role === "bqt") m.permissions = c.permissions ?? [...PERMISSIONS];
        }
      } else if (self) {
        m.account = c.account || m.account;
        m.social = c.social;
        m.avatar = c.avatar;
        m.cover = c.cover;
        m.quote = c.quote;
        m.bio = c.bio;
        m.ruleAck = m.ruleAck || c.ruleAck;
      }
    }
    if (canManage(actor, "members")) {
      const have = new Set(next.members.map((m) => m.code));
      const added = incoming.members.filter((m) => !have.has(m.code)).slice(0, 20);
      for (const m of added) {
        if (have.has(m.code)) continue;
        have.add(m.code);
        next.members.push({ ...m, role: master ? m.role : "member", locked: false });
      }
    }
    if (canManage(actor, "announcements")) next.announcements = incoming.announcements;
    if (canManage(actor, "music")) {
      next.music = incoming.music;
      if (incoming.playlist) next.playlist = incoming.playlist;
    }
    // The house calendar belongs with announcements: whoever may post those keeps it.
    if (canManage(actor, "announcements") && incoming.activities) next.activities = incoming.activities;
    if (canManage(actor, "rules")) {
      next.extraRules = incoming.extraRules;
      if (incoming.rules) next.rules = incoming.rules;
    }
    if (canManage(actor, "edit") && incoming.memories) next.memories = incoming.memories;
  }
  return next;
}
