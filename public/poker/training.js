const pool = new Uint32Array(512);
let offset = pool.length;
function randomInt(n, max) {
    if (max !== undefined) return n + randomInt(max - n);
    const limit = 4294967296 - 4294967296 % n;
    for(;;){
        if (offset === pool.length) {
            crypto.getRandomValues(pool);
            offset = 0;
        }
        const x = pool[offset++];
        if (x < limit) return x % n;
    }
}
const SB = 25, BB = 50;
const RANKS = "23456789TJQKA";
const CARDS = [
    "s",
    "h",
    "d",
    "c"
].flatMap((s)=>Array.from(RANKS, (r)=>r + s));
const HANDS = [
    "Старшая карта",
    "Пара",
    "Две пары",
    "Тройка",
    "Стрит",
    "Флеш",
    "Фулл-хаус",
    "Каре",
    "Стрит-флеш"
];
const UNIT = 15 ** 5;
const rankOf = (card)=>2 + RANKS.indexOf(card[0]);
const sum = (g)=>g.players.reduce((n, p)=>n + p.total, 0);
function shuffled() {
    const cards = CARDS.slice();
    for(let i = cards.length - 1; i > 0; --i){
        const j = randomInt(i + 1);
        [cards[i], cards[j]] = [
            cards[j],
            cards[i]
        ];
    }
    return cards;
}
function encode(category, ranks) {
    let score = category;
    for(let i = 0; i < 5; ++i)score = score * 15 + (ranks[i] ?? 0);
    return score;
}
function straight(sorted) {
    let run = 1;
    for(let i = 1; i < sorted.length; ++i){
        run = sorted[i - 1] === sorted[i] + 1 ? run + 1 : 1;
        if (run >= 5) return sorted[i] + 4;
    }
    return sorted[0] === 14 && sorted.at(-1) === 2 && run >= 4 ? 5 : 0;
}
function score(cards) {
    const counts = Array(15).fill(0);
    const suits = {
        s: [],
        h: [],
        d: [],
        c: []
    };
    for (const c of cards){
        const r = rankOf(c);
        counts[r]++;
        suits[c[1]].push(r);
    }
    const flush = Object.values(suits).find((rs)=>rs.length >= 5);
    if (flush) {
        flush.sort((a, b)=>b - a);
        const sf = straight(flush);
        if (sf) return encode(8, [
            sf
        ]);
    }
    const unique = [], pairs = [], trips = [];
    let quad = 0;
    for(let r = 14; r >= 2; --r){
        if (counts[r]) unique.push(r);
        if (counts[r] >= 2) pairs.push(r);
        if (counts[r] === 3) trips.push(r);
        if (counts[r] === 4) quad = r;
    }
    if (quad) return encode(7, [
        quad,
        unique.find((r)=>r !== quad)
    ]);
    if (trips.length && pairs.length >= 2) return encode(6, [
        trips[0],
        pairs.find((r)=>r !== trips[0])
    ]);
    if (flush) return encode(5, flush);
    const st = straight(unique);
    if (st) return encode(4, [
        st
    ]);
    if (trips.length) return encode(3, [
        trips[0],
        ...unique.filter((r)=>r !== trips[0]).slice(0, 2)
    ]);
    if (pairs.length >= 2) return encode(2, [
        pairs[0],
        pairs[1],
        unique.find((r)=>r !== pairs[0] && r !== pairs[1])
    ]);
    if (pairs.length) return encode(1, [
        pairs[0],
        ...unique.filter((r)=>r !== pairs[0]).slice(0, 3)
    ]);
    return encode(0, unique);
}
function handLabel(n) {
    return n === encode(8, [
        14
    ]) ? "Роял-флеш" : HANDS[Math.floor(n / UNIT)];
}
function pay(p, amount) {
    p.stack -= amount;
    p.bet += amount;
    p.total += amount;
    p.allIn = p.stack === 0;
}
function start(players, dealer, hand, now, bb = BB, seconds = 30) {
    if (![
        10,
        20,
        50,
        100,
        200,
        500
    ].includes(bb) || ![
        15,
        30,
        45,
        60
    ].includes(seconds)) throw new Error("Выберите блайнды и время хода.");
    const n = players.length;
    if (n < 2 || n > 6 || new Set(players.map((p)=>p.id)).size !== n || players.some((p)=>!p.id || !Number.isSafeInteger(p.stack) || p.stack < 1 || p.stack > 1_000_000_000)) {
        throw new Error("Для игры нужны от двух до шести игроков с фишками.");
    }
    const small = n === 2 ? dealer : (dealer + 1) % n;
    const big = (small + 1) % n;
    const seats = players.map(({ id, name, avatar, color, bot, stack, item, skin })=>({
            id,
            name,
            avatar,
            color,
            bot,
            stack,
            item: item ?? 0,
            skin: skin ?? 0,
            peekAt: 0,
            bet: 0,
            total: 0,
            cards: [],
            win: 0,
            folded: false,
            allIn: false,
            last: "",
            acted: -1
        }));
    const g = {
        players: seats,
        dealer,
        hand,
        small,
        big,
        turn: -1,
        phase: "preflop",
        deadline: 0,
        botDue: 0,
        endedAt: 0,
        bb,
        seconds,
        currentBet: bb,
        lastRaise: bb,
        board: [],
        deck: shuffled(),
        result: "",
        winners: [],
        showdown: false,
        event: null,
        order: seats.map((p)=>p.id)
    };
    for(let i = 0; i < 2 * n; ++i)seats[(dealer + 1 + i) % n].cards.push(g.deck.pop());
    pay(seats[small], Math.min(bb / 2, seats[small].stack));
    pay(seats[big], Math.min(bb, seats[big].stack));
    seats[small].last = "МБ " + seats[small].bet;
    seats[big].last = "ББ " + seats[big].bet;
    advance(g, big, now);
    return g;
}
export function createGame(players, now, bb = BB, seconds = 30) {
    return start(players, 0, 1, now, bb, seconds);
}
export function nextHand(g, now, players = g.players) {
    if (g.phase !== "end") throw new Error("Раздача ещё идёт.");
    const old = g.order;
    let dealer = players.findIndex((p)=>p.id === old[g.dealer]);
    const oldBig = players.findIndex((p)=>p.id === old[g.big]);
    if (players.length === 2 && oldBig >= 0) dealer = oldBig;
    else if (dealer >= 0) dealer = (dealer + 1) % players.length;
    else {
        for(let i = 1; i < old.length && dealer < 0; ++i){
            dealer = players.findIndex((p)=>p.id === old[(g.dealer + i) % old.length]);
        }
    }
    Object.assign(g, start(players, Math.max(dealer, 0), g.hand + 1, now, g.bb, g.seconds));
}
function street(g) {
    const flop = g.phase === "preflop";
    g.phase = flop ? "flop" : g.phase === "flop" ? "turn" : "river";
    g.deck.pop();
    for(let i = 0; i < (flop ? 3 : 1); ++i)g.board.push(g.deck.pop());
    g.currentBet = 0;
    g.lastRaise = g.bb ?? BB;
    for (const p of g.players){
        p.bet = 0;
        p.acted = -1;
        if (!p.folded && !p.allIn) p.last = "";
    }
}
function settle(g, now) {
    const live = g.players.filter((p)=>!p.folded);
    g.showdown = live.length > 1;
    if (g.showdown) while(g.board.length < 5)street(g);
    const order = [
        ...g.players
    ].sort((a, b)=>b.total - a.total);
    const excess = order[0].total - order[1].total;
    if (excess > 0) {
        order[0].total -= excess;
        order[0].stack += excess;
        order[0].allIn = false;
    }
    const rank = new Map(live.map((p)=>[
            p,
            g.showdown ? score([
                ...g.board,
                ...p.cards
            ]) : 0
        ]));
    const levels = [
        ...new Set(order.map((p)=>p.total))
    ].filter((x)=>x > 0).sort((a, b)=>a - b);
    const highestLive = Math.max(...live.map((p)=>p.total));
    let prev = 0;
    const clockwise = [
        ...g.players.slice(g.dealer + 1),
        ...g.players.slice(0, g.dealer + 1)
    ];
    for (const level of levels){
        const amount = (level - prev) * order.filter((p)=>p.total >= level).length;
        const eligible = clockwise.filter((p)=>!p.folded && p.total >= Math.min(level, highestLive));
        const best = Math.max(...eligible.map((p)=>rank.get(p)));
        const winners = eligible.filter((p)=>rank.get(p) === best);
        if (!winners.length) throw new Error("Ошибка распределения банка.");
        winners.forEach((p, i)=>{
            p.win += Math.floor(amount / winners.length) + Number(i < amount % winners.length);
        });
        prev = level;
    }
    for (const p of g.players){
        p.stack += p.win;
        p.bet = 0;
    }
    const winners = live.filter((p)=>p.win > 0).sort((a, b)=>b.win - a.win);
    g.winners = winners.map((p)=>p.id);
    const text = winners.map((p)=>p.name + " +" + p.win).join(" · ");
    const best = Math.max(...rank.values());
    g.result = text + " · " + (!g.showdown ? "Все сбросили" : winners.length > 1 ? "Банк разделён" : handLabel(best));
    g.phase = "end";
    g.turn = -1;
    g.currentBet = g.botDue = g.deadline = 0;
    g.endedAt = now;
}
function advance(g, after, now) {
    const live = g.players.filter((p)=>!p.folded);
    const active = live.filter((p)=>!p.allIn);
    if (live.length === 1 || !active.length) return settle(g, now);
    if (active.length === 1) g.currentBet = Math.max(...live.map((p)=>p.bet));
    for(let j = 1; j <= g.players.length; ++j){
        const i = (after + j) % g.players.length;
        const p = g.players[i];
        if (!p.folded && !p.allIn && (p.bet < g.currentBet || active.length > 1 && p.acted < 0)) {
            g.turn = i;
            g.deadline = now + (g.seconds ?? 30) * 1000;
            g.botDue = p.bot ? now + randomInt(1000, 1801) + styleFor(p).think : 0;
            return;
        }
    }
    if (g.phase === "river" || active.length < 2) return settle(g, now);
    street(g);
    advance(g, g.dealer, now);
}
export function depart(g, id, now) {
    const p = g.players.find((seat)=>seat.id === id);
    if (g.phase === "end" || !p || p.folded || p.allIn) return false;
    const { turn, phase, deadline, botDue } = g;
    p.folded = true;
    p.last = "Пас";
    advance(g, (turn + g.players.length - 1) % g.players.length, now);
    if (g.turn === turn && g.phase === phase) {
        g.deadline = deadline;
        g.botDue = botDue;
    }
    return true;
}
function options(g, p) {
    const call = Math.min(p.stack, g.currentBet - p.bet);
    const max = p.bet + p.stack;
    const min = g.currentBet + g.lastRaise;
    const contest = g.players.some((q)=>q !== p && !q.folded && !q.allIn);
    const reopened = p.acted <= 0 || g.currentBet - p.acted >= g.lastRaise;
    const canRaise = contest && reopened && max >= min;
    const canAllIn = max <= g.currentBet || contest && reopened;
    return {
        call,
        min,
        max,
        canRaise,
        canAllIn
    };
}
export function move(g, id, action, amount, now) {
    if (g.phase === "end" || g.turn < 0) throw new Error("Раздача уже завершена.");
    if (now >= g.deadline) throw new Error("Время хода истекло.");
    apply(g, id, action, amount, now);
}
function apply(g, id, action, amount, now) {
    const p = g.players[g.turn];
    if (!p || p.id !== id) throw new Error("Сейчас ход другого игрока.");
    const { call, min, max, canRaise, canAllIn } = options(g, p);
    const opening = g.currentBet === 0;
    if (action === "fold") {
        p.folded = true;
        p.last = "Пас";
    } else if (action === "check") {
        if (call) throw new Error("Чтобы остаться в игре, нужно уравнять ставку.");
        p.last = "Чек";
    } else if (action === "call") {
        if (!call) throw new Error("Ставка уже уравнена. Выберите чек.");
        pay(p, call);
        p.last = p.allIn ? "Олл-ин " + p.bet : "Колл " + call;
    } else if (action === "raise" || action === "allin") {
        if (action === "allin") {
            if (!canAllIn) throw new Error("Повышение ставки сейчас недоступно.");
            amount = max;
        } else if (!Number.isSafeInteger(amount) || !canRaise || amount < min || amount > max) {
            throw new Error("Выберите доступный размер повышения.");
        }
        pay(p, amount - p.bet);
        p.last = (p.allIn ? "Олл-ин " : g.currentBet === 0 ? "Ставка " : "Рейз ") + amount;
        if (amount > g.currentBet) {
            g.lastRaise = Math.max(g.lastRaise, amount - g.currentBet);
            g.currentBet = amount;
        }
    } else {
        throw new Error("Неизвестное действие.");
    }
    g.event = {
        id,
        at: now,
        action: p.allIn ? "allin" : action === "raise" && opening ? "bet" : action
    };
    p.acted = g.currentBet;
    advance(g, g.turn, now);
}
function equity(g, p) {
    const visible = new Set([
        ...p.cards,
        ...g.board
    ]);
    const cards = CARDS.filter((c)=>!visible.has(c));
    const opponents = g.players.filter((q)=>q !== p && !q.folded).length;
    const trials = 52;
    let value = 0;
    for(let i = 0; i < trials; ++i){
        let left = cards.length;
        const draw = ()=>{
            const j = randomInt(left--);
            [cards[j], cards[left]] = [
                cards[left],
                cards[j]
            ];
            return cards[left];
        };
        const board = [
            ...g.board
        ];
        while(board.length < 5)board.push(draw());
        const hero = score([
            ...board,
            ...p.cards
        ]);
        let equal = 1;
        for(let j = 0; j < opponents; ++j){
            const rival = score([
                ...board,
                draw(),
                draw()
            ]);
            if (rival > hero) {
                equal = 0;
                break;
            }
            if (rival === hero) equal++;
        }
        if (equal) value += 1 / equal;
    }
    return {
        chance: value / trials,
        fair: 1 / (opponents + 1)
    };
}
const styles = [
    [
        535,
        0,
        53,
        19,
        4,
        35,
        85
    ],
    [
        765,
        -5,
        50,
        12,
        2,
        26,
        68
    ],
    [
        960,
        -4,
        63,
        16,
        3,
        41,
        74
    ],
    [
        250,
        4,
        68,
        31,
        8,
        49,
        99
    ],
    [
        670,
        1,
        39,
        15,
        4,
        32,
        77
    ],
    [
        525,
        3,
        59,
        24,
        13,
        38,
        89
    ],
    [
        105,
        7,
        72,
        38,
        12,
        54,
        108
    ],
    [
        850,
        -2,
        55,
        17,
        3,
        37,
        81
    ],
    [
        650,
        3,
        42,
        16,
        6,
        35,
        65
    ],
    [
        405,
        -3,
        73,
        21,
        5,
        40,
        96
    ],
    [
        330,
        2,
        49,
        18,
        7,
        39,
        84
    ],
    [
        940,
        -6,
        58,
        14,
        2,
        37,
        79
    ],
    [
        250,
        6,
        69,
        29,
        10,
        49,
        98
    ],
    [
        510,
        0,
        56,
        25,
        8,
        45,
        88
    ],
    [
        640,
        -4,
        64,
        11,
        1,
        35,
        80
    ],
    [
        215,
        4,
        75,
        30,
        11,
        55,
        110
    ]
];
function styleFor(p) {
    const [think, loose, power, probe, bluff, low, high] = styles[p.avatar] || styles[0];
    return {
        think,
        loose,
        power,
        probe,
        bluff,
        low,
        high
    };
}
function playBot(g, p, now) {
    const { chance, fair } = equity(g, p);
    const { call, min, max, canRaise, canAllIn } = options(g, p);
    const pot = sum(g);
    const odds = call / (pot + call);
    const style = styleFor(p);
    const roll = randomInt(100);
    const strong = chance > fair * 1.65 || chance > 0.68;
    if (call && chance + (randomInt(14) - 4 + style.loose) / 100 < odds && roll > style.bluff + 5) {
        apply(g, p.id, "fold", 0, now);
    } else if (canRaise && roll < (strong ? style.power : chance > fair ? style.probe : style.bluff)) {
        const target = g.currentBet + (pot + call) * randomInt(style.low, style.high) / 100;
        const sb = (g.bb ?? BB) / 2;
        const amount = Math.min(max, Math.max(min, Math.round(target / sb) * sb));
        apply(g, p.id, "raise", amount, now);
    } else if (!canRaise && canAllIn && strong && roll < 45) {
        apply(g, p.id, "allin", 0, now);
    } else {
        apply(g, p.id, call ? "call" : "check", 0, now);
    }
}
export function tick(g, now) {
    if (g.phase === "end") return;
    const p = g.players[g.turn];
    if (p.bot && now >= g.botDue) playBot(g, p, now);
    else if (now >= g.deadline) {
        apply(g, p.id, p.bet < g.currentBet ? "fold" : "check", 0, now);
    }
}
export function view(g, id) {
    const hero = g.players.find((p)=>p.id === id);
    const showdown = g.phase === "end" && g.showdown === true &&
        g.board.length === 5 && g.players.filter(p => !p.folded).length >= 2;
    return {
        showdown, endedAt: g.endedAt,
        hand: g.hand,
        phase: g.phase,
        turn: g.turn,
        dealer: g.dealer,
        small: g.small,
        big: g.big,
        deadline: g.deadline,
        pot: sum(g),
        board: [
            ...g.board
        ],
        currentBet: g.currentBet,
        event: g.event ? {
            ...g.event
        } : null,
        result: g.result,
        winners: [
            ...g.winners
        ],
        sb: (g.bb ?? BB) / 2,
        bb: g.bb ?? BB,
        seconds: g.seconds ?? 30,
        legal: hero && g.players[g.turn] === hero ? options(g, hero) : null,
        strength: hero ? handLabel(score([
            ...hero.cards,
            ...g.board
        ])) : "",
        players: g.players.map((p)=>({
                id: p.id,
                name: p.name,
                avatar: p.avatar,
                color: p.color,
                bot: p.bot,
                stack: p.stack,
                bet: p.bet,
                total: p.total,
                folded: p.folded,
                allIn: p.allIn,
                last: p.last,
                win: p.win,
                item: p.item ?? 0,
                skin: p.skin ?? 0,
                peekAt: p.peekAt ?? 0,
                cards: p.id === id || (showdown && !p.folded) ? [
                    ...p.cards
                ] : []
            }))
    };
}

export {score, handLabel};
