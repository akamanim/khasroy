import { db, Fail } from "./store.ts";

export type Account = {
  id: string;
  name: string;
  avatar: number;
  color: number;
  registered: boolean;
  balance: number;
  bonusAt: number;
  owned: number[];
  item: number;
  ownedSkins: number[];
  skin: number;
};

const fields = "id,name,avatar,color,registered,balance,bonusAt:bonus_at,owned,item,ownedSkins:owned_skins,skin";
const encoder = new TextEncoder();
const tokenFormat = /^[0-9a-f]{64}$/;
const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
async function digest(value: string) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value))));
}
function handle(value: unknown) {
  const name = typeof value === "string" ? value.normalize("NFKC").trim() : "";
  if (!/^[\p{L}\p{Nd}_-]{2,16}$/u.test(name)) {
    throw new Fail("Для имени используйте от 2 до 16 букв, цифр, дефисов или знаков подчёркивания.", 400);
  }
  return name;
}
function option(value: unknown, fallback: number, max: number) {
  if (value == null) return fallback;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > max) {
    throw new Fail("Выберите доступный образ и цвет.", 400);
  }
  return value;
}
function guestName() {
  return "Гость" + (10000 + crypto.getRandomValues(new Uint32Array(1))[0] % 90000);
}

// Never fetch password hashes into the application. PostgREST embeds only the
// selected profile fields through the session's foreign key.
export async function findAccount(token: string): Promise<Account | null> {
  if (!tokenFormat.test(token)) return null;
  const now = encodeURIComponent(new Date().toISOString());
  const rows = await db(
    `sky_sessions?token_hash=eq.${await digest(token)}&expires_at=gt.${now}&select=me:sky_accounts(${fields})&limit=1`
  );
  return rows[0]?.me ?? null;
}

export async function account(
  op: string,
  body: Record<string, unknown>,
  token: string,
  ip: string
): Promise<{ me: Account | null; token?: string; now?: number; reserved?: number; available?: boolean; granted?: boolean }> {
  if (op === "me") return { me: await findAccount(token) };
  if (op === "logout") {
    if (tokenFormat.test(token)) {
      await db(`sky_sessions?token_hash=eq.${await digest(token)}&select=expires_at`, "DELETE");
    }
    return { me: null };
  }
  if (op === "bonus" || op === "claim") {
    const me = await findAccount(token);
    if (!me) throw new Fail("Срок входа истёк. Войдите снова.", 401);
    const result = await db("rpc/sky_hourly_bonus", "POST", { p_player: me.id, p_claim: op === "claim" });
    return {
      me: { ...me, balance: result.balance, bonusAt: result.bonusAt },
      now: result.now, reserved: result.reserved, available: result.available, granted: result.granted,
    };
  }
  if (op === "buy" || op === "equip") {
    const me = await findAccount(token);
    if (!me) throw new Fail("Срок входа истёк. Войдите снова.", 401);
    const item = body.item;
    if (typeof item !== "number" || !Number.isInteger(item) || item < (op === "buy" ? 1 : 0) || item > 24) {
      throw new Fail("Выберите предмет из магазина.");
    }
    const quote = body.price;
    const changed = "Цена изменилась. Обновите страницу и проверьте цену в магазине.";
    if (op === "buy" && (typeof quote !== "number" || !Number.isInteger(quote) || quote < 1 || quote > 2_000_000)) {
      throw new Fail(changed, 409);
    }
    const result = await db("rpc/sky_trade", "POST", {
      p_player: me.id, p_item: item, p_buy: op === "buy", p_quote: op === "buy" ? quote : null,
    });
    if (result.status === "requote") throw new Fail(changed, 409);
    if (result.status === "short") throw new Fail("На личном счёте мало фишек.", 409);
    if (result.status === "unowned") throw new Fail("Сначала купите этот предмет.", 403);
    if (result.status !== "ok" || !result.me?.id) throw new Fail("Не удалось выбрать предмет.", 400);
    return { me: { ...me, ...result.me } };
  }
  if (op === "style") {
    const me = await findAccount(token);
    if (!me) throw new Fail("Срок входа истёк. Войдите снова.", 401);
    const skin = body.skin;
    if (typeof skin !== "number" || !Number.isInteger(skin) || skin < 0 || skin > 4) {
      throw new Fail("Выберите образ из каталога.", 400);
    }
    const locked = "Этот образ пока недоступен.";
    if (skin && !me.ownedSkins.includes(skin)) throw new Fail(locked, 403);
    // Verify ownership again in the update in case it changed since login.
    const owned = skin ? `&owned_skins=cs.%7B${skin}%7D` : "";
    const rows = await db(`sky_accounts?id=eq.${me.id}${owned}&select=${fields}`, "PATCH", { skin });
    if (!rows[0]) throw new Fail(locked, 403);
    return { me: rows[0] };
  }
  if (op === "profile") {
    const me = await findAccount(token);
    if (!me) throw new Fail("Срок входа истёк. Войдите снова.", 401);
    const patch: Partial<Account> = {
      avatar: option(body.avatar, me.avatar, 15),
      color: option(body.color, me.color, 5),
    };
    if (!me.registered && body.name != null) patch.name = handle(body.name);
    const rows = await db(
      `sky_accounts?id=eq.${me.id}&registered=eq.${me.registered}&select=${fields}`,
      "PATCH",
      patch
    );
    if (!rows[0]) throw new Fail("Обновите страницу и войдите снова.", 401);
    return { me: rows[0] };
  }
  if (op !== "login" && op !== "register" && op !== "guest") {
    throw new Fail("Неизвестное действие.", 400);
  }
  const guest = op === "guest";
  const name = handle(guest && !body.name ? guestName() : body.name);
  const password = !guest && typeof body.password === "string" ? body.password : "";
  const size = encoder.encode(password).byteLength;
  if (!guest && (size < 8 || size > 72 || password.includes("\0") || !password.trim())) {
    throw new Fail("Введите пароль длиной от 8 до 72 байт без нулевого символа.", 400);
  }
  const fresh = hex(crypto.getRandomValues(new Uint8Array(32)));
  const result = await db("rpc/sky_begin_session", "POST", {
    p_op: op,
    p_name: name,
    p_handle: guest ? null : name.toLowerCase(),
    p_password: guest ? null : password,
    p_avatar: option(body.avatar, 0, 15),
    p_color: option(body.color, 0, 5),
    p_network: await digest("sky-network:" + (ip || "unknown")),
    p_token: await digest(fresh),
    p_old: tokenFormat.test(token) ? await digest(token) : null,
  });
  if (result?.status === "limited") throw new Fail("Слишком много попыток. Подождите пять минут.", 429);
  if (result?.status === "taken") throw new Fail("Это имя занято. Выберите другое.", 409);
  if (result?.status === "denied") throw new Fail("Неверное имя или пароль.", 401);
  if (result?.status !== "ok" || !result.me?.id) throw new Fail("Не удалось войти. Повторите попытку.", 503);
  const me = await findAccount(fresh);
  if (!me) throw new Fail("Сессия недоступна. Повторите вход.", 503);
  return { me, token: fresh };
}
