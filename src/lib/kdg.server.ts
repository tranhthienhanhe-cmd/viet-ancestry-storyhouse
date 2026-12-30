// Shared data for the Gia Điển page: every read and write of the shared
// state goes through here, so roles are enforced on the server and the
// browser never sees password hashes.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

import {
  MEMBER_PENDING,
  PENDING,
  isAdmin,
  canManage,
  mergePortal,
  str,
  toContent,
  toPortal,
  type LogEntry,
  type Member,
  type Petition,
  type Portal,
  type Rec,
} from "./kdg-model";
import {
  ADDRESS_LIMIT,
  LOGIN_LIMIT,
  REGISTER_LIMIT,
  applyPetitionEffects,
  auditChanges,
  countAttempt,
  findLoginMember,
  maySignIn,
  mayUploadImage,
  minutesBlocked,
  visiblePortal,
  type Attempts,
  type Limit,
} from "./kdg-policy";

const SESSION_DAYS = 30;
// Initial passwords from the original page, kept only as hashes. A member
// uses one until they set their own password.
const DEFAULT_HASH = {
  master: "40e1e6be1c6c",
  steward: "1c77aba23571fe",
  member: "12758a900a0cb",
};

/* ---------- storage ---------- */

async function readDoc(id: "portal" | "content") {
  const { data, error } = await supabaseAdmin
    .from("kdg_docs")
    .select("data, version")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) throw new Error(`kdg doc ${id} unavailable`);
  return data;
}

async function writePortal(next: Portal, version: number): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from("kdg_docs")
    .update({ data: next, version: version + 1, updated_at: new Date().toISOString() })
    .eq("id", "portal")
    .eq("version", version)
    .select("version");
  if (error) throw new Error("kdg portal write failed");
  return data.length === 1;
}

async function loadPortal() {
  const doc = await readDoc("portal");
  return { portal: toPortal(doc.data), pv: doc.version };
}

type Change = { portal: Portal } | { error: string } | { stale: true };

/** Applies a change on top of the newest stored state, retrying when another write got in first. */
async function changePortal(
  token: unknown,
  change: (portal: Portal, actor: Member | null, version: number) => Change,
) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const { portal, pv } = await loadPortal();
    const actor = await actorOf(token, portal);
    const result = change(portal, actor, pv);
    if ("error" in result) return { ok: false, error: result.error };
    if ("stale" in result) return { ok: false, stale: true, ...view(portal, pv, actor) };
    const changes = auditChanges(portal, result.portal);
    const logged = { ...result.portal, auditLog: [
      ...changes.map((change) => ({ ...change, id: logId(), time: nowStr(), actor: actor ? `${actor.account} (${actor.code})` : "Hệ thống / Khách" })),
      ...result.portal.auditLog,
    ].slice(0, 500) };
    if (await writePortal(logged, pv)) {
      const fresh = toPortal(logged);
      const revoked = fresh.members.filter((m) => !maySignIn(m)).map((m) => m.code);
      if (revoked.length) {
        const { error } = await supabaseAdmin.from("kdg_sessions").delete().in("member_code", revoked);
        if (error) throw new Error("kdg session revoke failed");
      }
      const me = actor ? (fresh.members.find((m) => m.code === actor.code) ?? null) : null;
      return { ok: true, ...view(fresh, pv + 1, me) };
    }
  }
  return { ok: false, error: "Hệ thống đang bận, xin thử lại." };
}

/* ---------- passwords and sessions ---------- */

const enc = new TextEncoder();
const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

async function sha256(text: string) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text))));
}

async function strongHash(password: string, salt: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 100_000 },
    key,
    256,
  );
  return hex(new Uint8Array(bits));
}

// The original page's hash, used only to recognise the initial passwords.
function legacyHash(password: string) {
  const s = "kdg_2026_salt::" + password;
  let h1 = 0xdeadbeef ^ s.length;
  let h2 = 0x41c6ce57 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

async function setPassword(code: string, password: string) {
  const salt = crypto.randomUUID();
  const { error } = await supabaseAdmin.from("kdg_credentials").upsert({
    member_code: code,
    salt,
    hash: await strongHash(password, salt),
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error("kdg credential write failed");
}

/** "own" for a password the member set, "initial" for the shared starting one, null when wrong. */
async function passwordMatches(member: Member, password: string): Promise<"own" | "initial" | null> {
  const { data, error } = await supabaseAdmin
    .from("kdg_credentials")
    .select("salt, hash")
    .eq("member_code", member.code)
    .maybeSingle();
  if (error) throw new Error("kdg credential read failed");
  if (data) return (await strongHash(password, data.salt)) === data.hash ? "own" : null;
  const expected =
    member.role === "master"
      ? DEFAULT_HASH.master
      : member.position === "Quản gia"
        ? DEFAULT_HASH.steward
        : DEFAULT_HASH.member;
  return legacyHash(password) === expected ? "initial" : null;
}

/* ---------- limits on repeated attempts ---------- */

async function readAttempts(key: string): Promise<Attempts | null> {
  const { data, error } = await supabaseAdmin
    .from("kdg_login_attempts")
    .select("fails, window_start, blocked_until")
    .eq("key", key)
    .maybeSingle();
  if (error) throw new Error("kdg attempts read failed");
  if (!data) return null;
  return {
    fails: data.fails,
    windowStart: new Date(data.window_start).getTime(),
    blockedUntil: data.blocked_until ? new Date(data.blocked_until).getTime() : 0,
  };
}

/** Records one more attempt and says whether this one reached the limit. */
async function recordAttempt(key: string, limit: Limit): Promise<boolean> {
  const next = countAttempt(await readAttempts(key), Date.now(), limit);
  const { error } = await supabaseAdmin.from("kdg_login_attempts").upsert({
    key,
    fails: next.fails,
    window_start: new Date(next.windowStart).toISOString(),
    blocked_until: next.blockedUntil ? new Date(next.blockedUntil).toISOString() : null,
  });
  if (error) throw new Error("kdg attempts write failed");
  return next.blockedUntil > 0;
}

async function clearAttempts(key: string) {
  const { error } = await supabaseAdmin.from("kdg_login_attempts").delete().eq("key", key);
  if (error) throw new Error("kdg attempts clear failed");
}

const waitMessage = (minutes: number) =>
  `Đã thử sai quá nhiều lần. Xin chờ ${minutes} phút rồi thử lại, hoặc liên hệ Gia chủ.`;

function systemLog(action: string, detail: string) {
  return changePortal(null, (stored) => ({
    portal: {
      ...stored,
      auditLog: [{ id: logId(), time: nowStr(), actor: "Hệ thống", action, detail }, ...stored.auditLog].slice(0, 500),
    },
  }));
}

async function actorOf(token: unknown, portal: Portal): Promise<Member | null> {
  if (typeof token !== "string" || token.length < 20 || token.length > 200) return null;
  const { data } = await supabaseAdmin
    .from("kdg_sessions")
    .select("member_code, expires_at")
    .eq("token_hash", await sha256(token))
    .maybeSingle();
  if (!data || new Date(data.expires_at).getTime() < Date.now()) return null;
  const member = portal.members.find((m) => m.code === data.member_code);
  return member && maySignIn(member) ? member : null;
}

/* ---------- what each visitor may see ---------- */

function view(portal: Portal, pv: number, actor: Member | null) {
  return { portal: visiblePortal(portal, actor), pv, me: actor?.code ?? null };
}

const p = (n: number) => String(n).padStart(2, "0");

function nowStr() {
  // Vietnam time, matching the dd.mm.yyyy hh:mm format the page writes.
  const d = new Date(Date.now() + 7 * 3600_000);
  return `${p(d.getUTCDate())}.${p(d.getUTCMonth() + 1)}.${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

const logId = () => `log-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`;

/* ---------- actions ---------- */

export async function kdgAction(body: Rec, address = "unknown"): Promise<Rec> {
  const token = body["token"];
  switch (body["action"]) {
    case "load": {
      let { portal, pv } = await loadPortal();
      const effective = applyPetitionEffects(portal, nowStr().slice(0, 10));
      if (auditChanges(portal, effective).length) {
        await changePortal(null, (stored) => ({ portal: applyPetitionEffects(stored, nowStr().slice(0, 10)) }));
        ({ portal, pv } = await loadPortal());
      }
      const contentDoc = await readDoc("content");
      const actor = await actorOf(token, portal);
      return {
        ok: true,
        ...view(portal, pv, actor),
        content: toContent(contentDoc.data),
        cv: contentDoc.version,
      };
    }

    case "login": {
      const id = str(body["id"], 120).trim().toLowerCase();
      const password = str(body["pw"], 200);
      const newPassword = str(body["newPw"], 200);
      const addressKey = `ip:${address}`;
      const addressWait = minutesBlocked(await readAttempts(addressKey), Date.now());
      if (addressWait) return { ok: false, error: waitMessage(addressWait) };
      const { portal, pv } = await loadPortal();
      const member = findLoginMember(portal.members, id);
      if (!member) {
        await recordAttempt(addressKey, ADDRESS_LIMIT);
        return { ok: false, error: "Không tìm thấy mã nhân gia hoặc tên account này." };
      }
      const memberKey = `login:${member.code}`;
      const memberWait = minutesBlocked(await readAttempts(memberKey), Date.now());
      if (memberWait) return { ok: false, error: waitMessage(memberWait) };
      if (member.locked)
        return { ok: false, error: "Tài khoản đang bị khóa. Vui lòng liên hệ Gia chủ." };
      const matched = await passwordMatches(member, password);
      if (!matched) {
        await recordAttempt(addressKey, ADDRESS_LIMIT);
        if (await recordAttempt(memberKey, LOGIN_LIMIT)) {
          await systemLog("Tạm khóa đăng nhập", `${member.code}: nhập sai mật khẩu ${LOGIN_LIMIT.max} lần, tạm khóa 15 phút.`);
          return { ok: false, error: waitMessage(15) };
        }
        return { ok: false, error: "Mật khẩu chưa chính xác." };
      }
      if (member.status === MEMBER_PENDING && member.role === "member")
        return { ok: false, error: `Tài khoản ${member.code} đang chờ quản trị viên duyệt.` };
      if (member.status === "Đã từ chối")
        return { ok: false, error: "Đăng ký của tài khoản này chưa được chấp thuận. Vui lòng liên hệ quản trị viên." };
      if (!maySignIn(member)) return { ok: false, error: "Tài khoản đã bị thu hồi quyền truy cập. Vui lòng liên hệ Gia chủ." };
      // The shared starting password only opens the door once: the member must replace it to get in.
      if (matched === "initial") {
        if (!newPassword)
          return { ok: false, needNewPw: true, error: "Đây là mật khẩu ban đầu. Hãy đặt mật khẩu riêng để tiếp tục." };
        if (newPassword.length < 6 || newPassword === password)
          return { ok: false, needNewPw: true, error: "Mật khẩu mới phải từ 6 ký tự trở lên và khác mật khẩu ban đầu." };
        await setPassword(member.code, newPassword);
        await systemLog("Đặt mật khẩu riêng", `${member.code} đã thay mật khẩu ban đầu.`);
      }
      await clearAttempts(memberKey);
      const newToken = crypto.randomUUID() + crypto.randomUUID();
      const { error } = await supabaseAdmin.from("kdg_sessions").insert({
        token_hash: await sha256(newToken),
        member_code: member.code,
        expires_at: new Date(Date.now() + SESSION_DAYS * 86_400_000).toISOString(),
      });
      if (error) throw new Error("kdg session write failed");
      return { ok: true, token: newToken, ...view(portal, pv, member) };
    }

    case "logout": {
      if (typeof token === "string" && token.length >= 20) {
        await supabaseAdmin
          .from("kdg_sessions")
          .delete()
          .eq("token_hash", await sha256(token));
      }
      return { ok: true };
    }

    case "register": {
      const name = str(body["name"], 120).trim();
      const title = str(body["title"], 80).trim() || "Chưa định danh";
      const social = str(body["social"], 300).trim();
      const password = str(body["pw"], 200);
      if (!name) return { ok: false, error: "Hãy điền tên account." };
      if (password.length < 6) return { ok: false, error: "Mật khẩu phải từ 6 ký tự trở lên." };
      const registerKey = `reg:${address}`;
      if (minutesBlocked(await readAttempts(registerKey), Date.now()))
        return { ok: false, error: "Đã có quá nhiều lượt đăng ký từ kết nối này. Xin thử lại sau một giờ." };
      await recordAttempt(registerKey, REGISTER_LIMIT);
      let code = "";
      const result = await changePortal(token, (portal) => {
        const highest = portal.members.reduce(
          (n, m) => Math.max(n, Number(m.code.slice(3)) || 0),
          0,
        );
        code = "QD-" + String(highest + 1).padStart(4, "0");
        const now = nowStr();
        const today = now.slice(0, 10);
        const member: Member = {
          code,
          group: "juniors",
          rank: "Tân Nhân",
          title,
          account: name,
          role: "member",
          position: "Nhân gia",
          status: MEMBER_PENDING,
          joinDate: today,
          bio: "Tân nhân gia chờ phê duyệt nhập gia.",
          quote: "啓於一念，盈於同心。",
          avatar: "",
          cover: "",
          social,
          locked: false,
          ruleAck: true,
        };
        const petition: Petition = {
          id: "PET-" + Date.now().toString(36).toUpperCase(),
          type: "Đơn xin nhập gia",
          memberCode: code,
          memberName: name,
          titleRole: `${title} · Tân Nhân`,
          dateSubmitted: now,
          startDate: today,
          endDate: "",
          reason: "Đăng ký trực tuyến và đã xác nhận nắm rõ Gia quy.",
          extra: social ? `MXH: ${social}` : "",
          attachment: "",
          status: PENDING,
          reviewer: "",
          reviewTime: "",
          reviewNote: "",
        };
        const log: LogEntry = {
          id: logId(),
          time: now,
          actor: name,
          action: "Đăng ký tài khoản mới",
          detail: `${name} được cấp mã ${code} (Chờ phê duyệt)`,
        };
        return {
          portal: {
            ...portal,
            members: [...portal.members, member],
            petitions: [petition, ...portal.petitions].slice(0, 500),
            auditLog: [log, ...portal.auditLog].slice(0, 200),
          },
        };
      });
      if (result.ok) await setPassword(code, password);
      return { ...result, code };
    }

    case "changePw": {
      const code = str(body["code"], 12);
      const password = str(body["pw"], 200);
      if (password.length < 6) return { ok: false, error: "Mật khẩu phải từ 6 ký tự trở lên." };
      let allowed = false;
      const result = await changePortal(token, (portal, actor) => {
        const target = portal.members.find((m) => m.code === code);
        if (!actor || !target || (actor.code !== code && actor.role !== "master"))
          return { error: "Bạn không có quyền đổi mật khẩu này." };
        allowed = true;
        const log: LogEntry = {
          id: logId(),
          time: nowStr(),
          actor: `${actor.account} (${actor.code})`,
          action: "Đổi mật khẩu",
          detail: `Tài khoản ${code} đã cập nhật mật khẩu.`,
        };
        return { portal: { ...portal, auditLog: [log, ...portal.auditLog].slice(0, 200) } };
      });
      if (result.ok && allowed) {
        await setPassword(code, password);
        const { error } = await supabaseAdmin.from("kdg_sessions").delete().eq("member_code", code);
        if (error) throw new Error("kdg password session revoke failed");
        await clearAttempts(`login:${code}`);
      }
      return result;
    }

    // What the Gia chủ needs to keep accounts safe; never any password or token.
    case "security": {
      const { portal } = await loadPortal();
      const actor = await actorOf(token, portal);
      if (actor?.role !== "master") return { ok: false, error: "Chỉ Gia chủ xem được mục Bảo mật." };
      const [creds, sessions, attempts] = await Promise.all([
        supabaseAdmin.from("kdg_credentials").select("member_code"),
        supabaseAdmin.from("kdg_sessions").select("member_code").gt("expires_at", new Date().toISOString()),
        supabaseAdmin.from("kdg_login_attempts").select("key").like("key", "login:%").gt("blocked_until", new Date().toISOString()),
      ]);
      if (creds.error || sessions.error || attempts.error) throw new Error("kdg security read failed");
      const own = new Set(creds.data.map((row) => row.member_code));
      const paused = new Set(attempts.data.map((row) => row.key.slice(6)));
      return {
        ok: true,
        accounts: portal.members.map((m) => ({
          code: m.code,
          ownPassword: own.has(m.code),
          devices: sessions.data.filter((row) => row.member_code === m.code).length,
          paused: paused.has(m.code),
        })),
      };
    }

    case "endSessions":
    case "unblock": {
      const code = str(body["code"], 12);
      const ending = body["action"] === "endSessions";
      let done = false;
      const result = await changePortal(token, (portal, actor) => {
        const target = portal.members.find((m) => m.code === code);
        if (actor?.role !== "master" || !target) return { error: "Chỉ Gia chủ thực hiện được việc này." };
        done = true;
        const log: LogEntry = {
          id: logId(),
          time: nowStr(),
          actor: `${actor.account} (${actor.code})`,
          action: ending ? "Đăng xuất mọi thiết bị" : "Gỡ tạm khóa đăng nhập",
          detail: `${target.code} — ${target.account}`,
        };
        return { portal: { ...portal, auditLog: [log, ...portal.auditLog].slice(0, 500) } };
      });
      if (result.ok && done) {
        if (ending) {
          const { error } = await supabaseAdmin.from("kdg_sessions").delete().eq("member_code", code);
          if (error) throw new Error("kdg session revoke failed");
        } else await clearAttempts(`login:${code}`);
      }
      return result;
    }

    case "backup": {
      const { portal, pv } = await loadPortal();
      const actor = await actorOf(token, portal);
      if (!canManage(actor, "backup")) return { ok: false, error: "Bạn chưa được cấp quyền sao lưu." };
      const content = await readDoc("content");
      return { ok: true, portal, pv, me: actor?.code ?? null, content: toContent(content.data), cv: content.version };
    }

    case "savePortal":
      return changePortal(token, (portal, actor, version) =>
        isAdmin(actor) && body["pv"] !== version
          ? { stale: true }
          : { portal: applyPetitionEffects(mergePortal(portal, body["state"], actor, nowStr()), nowStr().slice(0, 10)) },
      );

    case "saveContent": {
      const { portal } = await loadPortal();
      if (!canManage(await actorOf(token, portal), "edit"))
        return { ok: false, error: "Chỉ Gia chủ và Ban Quản Trị được sửa trang." };
      const next = toContent(body["content"]);
      const { data, error } = await supabaseAdmin
        .from("kdg_docs")
        .update({
          data: next,
          version: Number(body["cv"]) + 1,
          updated_at: new Date().toISOString(),
        })
        .eq("id", "content")
        .eq("version", Number(body["cv"]))
        .select("version");
      if (error) throw new Error("kdg content write failed");
      if (data.length !== 1) {
        const doc = await readDoc("content");
        return {
          ok: false,
          error: "Trang vừa được người khác cập nhật, xin thao tác lại.",
          content: toContent(doc.data),
          cv: doc.version,
        };
      }
      await changePortal(token, (stored, actor) => ({ portal: {
        ...stored,
        auditLog: [{ id: logId(), time: nowStr(), actor: actor ? `${actor.account} (${actor.code})` : "Hệ thống", action: "Cập nhật nội dung website", detail: "Đã lưu chữ, ảnh, Danh lục hoặc Đại sự ký." }, ...stored.auditLog].slice(0, 500),
      } }));
      return { ok: true, content: next, cv: Number(body["cv"]) + 1 };
    }

    case "upload": {
      const { portal } = await loadPortal();
      if (!mayUploadImage(await actorOf(token, portal)))
        return { ok: false, error: "Hãy đăng nhập để tải ảnh lên." };
      const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(
        str(body["dataUrl"], 7_000_000),
      );
      const kind = match?.[1];
      const payload = match?.[2];
      if (!kind || !payload) return { ok: false, error: "Ảnh không hợp lệ hoặc quá lớn." };
      const bytes = Uint8Array.from(atob(payload), (c) => c.charCodeAt(0));
      const name = `${crypto.randomUUID()}.${kind === "jpeg" ? "jpg" : kind}`;
      const { error } = await supabaseAdmin.storage
        .from("kdg-images")
        .upload(name, bytes, { contentType: `image/${kind}` });
      if (error) return { ok: false, error: "Không lưu được ảnh." };
      return { ok: true, url: `/api/kdg-img/${name}` };
    }

    default:
      return { ok: false, error: "Yêu cầu không hợp lệ." };
  }
}

export async function kdgImage(name: string): Promise<Response> {
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(name))
    return new Response("Not found", { status: 404 });
  const { data, error } = await supabaseAdmin.storage.from("kdg-images").download(name);
  if (error) return new Response("Not found", { status: 404 });
  return new Response(data, {
    headers: {
      "content-type": data.type || "image/jpeg",
      "x-content-type-options": "nosniff",
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}
