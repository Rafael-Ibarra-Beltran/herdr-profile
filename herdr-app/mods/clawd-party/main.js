// Clawd Party: the Agents list as an RPG party. Every agent is a humanoid RPG character
// (warrior, mage, rogue, cleric, archer, bard) drawn in the style of Claude Code's mascot:
// flat blocks, no outline, 1x2 slit eyes, stubby arms. Animated natively by status.
// Cloned from Herdr's agents mod (0.1.18); grouping, sorting, pins, sub-agents and
// focus are the shipped mod's. Sprites: art/build.mjs -> sprites/*.svg.
// Agents in grouped or priority views; parents take their most urgent sub-agent's place.

import { View, div, image, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { agents, terminals, panes, focused, spaces, run, theme, shared, setShared, setAgentOrder, openOverlay, closeOverlay, props, window, layout } from "herdr";

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

// The sidebar's rail goes by its width, not a flag: dragging its edge narrows it too.
const narrow = () => (find(layout(), "sidebar")?.size?.px ?? Infinity) < 160;

// To the rail (on macOS wide enough for the traffic lights), or back to the width it had.
function toggleSidebar() {
  const width = find(layout(), "sidebar")?.size?.px;
  if (!narrow()) setShared("sidebar.width", width);
  // Mods edited before the rail went by width still read the flag.
  setShared("sidebar.collapsed", !narrow());
  run("layout.resize", { id: "sidebar", px: narrow() ? (shared("sidebar.width") ?? 268) : window()?.platform === "macos" ? 76 : 44 });
}

// Drops what an agent puts before its title: a status glyph or spinner and the separator
// after it ("✦  Working", "⠋ - Thinking"), and Codex's blinking "[ ! ] " / "[ . ] " mark.
// Stops at an opening bracket or quote, so a title that starts with one ("[web] login") keeps it,
// and at an emoji ("🔴 login", "❤️ deploy"), except for known status marks.
const clean = (s) => (s ?? "").replace(/^(?:\[ [!.] \] |[✋⏳]\uFE0F?(?=\s)|(?!(?:\p{Emoji}\uFE0F|[#*]\u20E3))[^\p{L}\p{N}\p{Ps}\p{Pi}\p{Emoji_Presentation}])+/u, "").trim();

function leadPanes(all) {
  const leads = new Map();
  for (const p of all) {
    if (!p.terminal) continue;
    const current = leads.get(p.tab);
    // First agent, else first focused terminal, else first terminal in the tab.
    if (!current || (!current.program?.agent && (p.program?.agent || (!current.focused && p.focused)))) leads.set(p.tab, p);
  }
  return leads;
}

function title(tab, l) {
  const prog = l?.program?.name;
  const live = clean(l?.title);
  // clean() would strip a path's leading ~ or /: test the title with only its status glyph gone.
  const path = /^[~/]|^[A-Za-z]:\\/.test((l?.title ?? "").replace(/^[^\p{L}\p{N}~/]+/u, ""));
  const telling = live && live !== (l?.terminal ?? l?.address) && live !== prog && !path && !live.includes("@") && live.toLowerCase() !== l?.program?.key;
  return (tab.name === prog || !tab.named) && telling ? live : tab.name;
}
const RANK = { blocked: 4, done: 3, working: 2, idle: 1 };
// A sub-agent without a pane isn't in agents(): its raw word, error counting as
// blocked. It's never done: it reports to its parent, and the parent's done is the news.
// A kept sub-agent (one with a pane) is in agents() too: it keeps its own status, done included.
const kidStatus = (k, listed) => {
  if (listed.has(k.address)) return listed.get(k.address);
  const s = k.status;
  return s === "error" ? "blocked" : s === "done" ? "idle" : s;
};
const SORTS = [
  { id: "priority", label: "Priority", icon: "clock" },
  { id: "grouped", label: "Grouped by space", icon: "layers" },
];
const sortOf = () => SORTS.find((s) => s.id === shared("agents.sort")) ?? SORTS[0];
const SECTION = { 4: "¡Te necesitan!", 3: "Victorias", 2: "En misión", 1: "Descansando" };
const ART = "mods/clawd-party/sprites";
const PIXEL = "PxPlus IBM VGA 8x16";
const CLASSES = { guerrero: "Guerrero", mago: "Mago", picaro: "Pícaro", clerigo: "Clérigo", arquero: "Arquero", bardo: "Bardo" };
const CLASS_IDS = Object.keys(CLASSES);
const WORD = { working: "EN MISIÓN", blocked: "¡AYUDA!", done: "¡VICTORIA!", idle: "DESCANSO" };
const DEMO = [
  { cls: "guerrero", status: "working", tab: "Refactor del login" },
  { cls: "mago", status: "blocked", tab: "Migrar la base" },
  { cls: "picaro", status: "done", tab: "Tests de pagos" },
  { cls: "clerigo", status: "idle", tab: "Docs de la API" },
  { cls: "arquero", status: "working", tab: "Deploy a staging" },
  { cls: "bardo", status: "done", tab: "Changelog" },
];
// Picked classes live in shared state, so the right-click menu (another copy) can set them.
const PICKS = "clawd-party.classes";

function hash(s) {
  let h = 0;
  for (const ch of String(s ?? "")) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return h;
}

// One art layer: every sprite is a full 24x22 canvas, so layers stack at 0,0.
const layer = (name, s) => image(`${ART}/${name}.svg`).w(24 * s).h(22 * s).absolute().left(0).top(0);

// A character in its pose for a status. Only working and blocked move much;
// done and idle have one slow loop. anim=false draws every pose still.
function sprite(cls, status, anim, s = 2) {
  const L = (n) => layer(n, s);
  const box = div().relative().w(24 * s).h(22 * s).flex_none();
  if (status === "idle") {
    return box
      .child(L(`${cls}-sleep`))
      .child(L(`${cls}-weapon`).top(2 * s))
      .child(anim ? L("fx-zz").loop("top", { from: 0, to: -3 * s, period: 2400 }) : L("fx-zz"));
  }
  if (status === "blocked") {
    return box
      .child(L(`${cls}-base-noarm`))
      .child(anim ? L(`${cls}-arm`).loop("top", { from: -2 * s, to: -5 * s, period: 420 }) : L(`${cls}-arm`).top(-4 * s))
      .child(anim ? L("fx-bang").loop("top", { from: 0, to: -2 * s, period: 600 }) : L("fx-bang"));
  }
  if (status === "done") {
    return box
      .child(L(`${cls}-base`))
      .child(L(`${cls}-weapon`).top(-3 * s))
      .child(anim ? L("fx-stars").loop("opacity", { from: 0.2, to: 1, period: 1600 }) : L("fx-stars"));
  }
  const body = div().relative().w(24 * s).h(22 * s)
    .child(L(`${cls}-base`))
    .child(anim ? L(`${cls}-weapon`).loop("left", { from: 0, to: s, period: 260 }) : L(`${cls}-weapon`));
  return box.child(anim ? body.loop("top", { from: 0, to: -s, period: 520 }) : body);
}

const SECTION_STATUS = { 4: "blocked", 3: "done", 2: "working" };

function duration(ms) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return "<1m";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
}

// The agent's icon from the app's program table: a one-color glyph or a picture.
function icon(p, size, color) {
  if (!p?.icon) return null;
  return p.tint ? svg(p.icon).size(size).flex_none().text_color(color) : image(p.icon).w(size).h(size).flex_none();
}

export default class Agents extends View {
  init(_props, cx) {
    if (props()?.sortMenu || props()?.classMenu) return;
    this.folded = new Set();
    // Each agent's last state and when it changed (ms), kept across restarts.
    try { this.changed = JSON.parse(localStorage.getItem("changed") ?? "{}"); } catch { this.changed = {}; }
    if (!this.changed || typeof this.changed !== "object" || Array.isArray(this.changed)) this.changed = {};
    try { this.pendingPins = JSON.parse(localStorage.getItem("pins") ?? "[]"); } catch { this.pendingPins = []; }
    if (!Array.isArray(this.pendingPins)) this.pendingPins = [];
    if (!this.pendingPins.length) localStorage.removeItem("pins");
    this.migratingPins = new Set();
    // Party state: XP per tab, a class someone picked per tab, animations on or off.
    const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) ?? "null"); return v && typeof v === "object" ? v : d; } catch { return d; } };
    this.xp = load("xp", {});
    this.anim = localStorage.getItem("anim") !== "off";
    this.last = new Map();
    cx.timer.every(30000, (cx) => cx.notify());
  }

  classOf(a) {
    if (CLASSES[a.cls]) return a.cls;
    const picked = (shared(PICKS) ?? {})[a.tab];
    return CLASSES[picked] ? picked : CLASS_IDS[hash(a.tab ?? a.address) % CLASS_IDS.length];
  }

  level(tab) {
    return 1 + Math.floor((this.xp[tab] ?? 0) / 3);
  }

  // A turn that goes from working to done is a quest won: +1 XP for its tab.
  gainXp(list) {
    let dirty = false;
    for (const a of list) {
      const before = this.last.get(a.address);
      if (before === "working" && (a.status === "done" || a.status === "idle") && a.tab) { this.xp[a.tab] = (this.xp[a.tab] ?? 0) + 1; dirty = true; }
      this.last.set(a.address, a.status);
    }
    if (dirty) localStorage.setItem("xp", JSON.stringify(this.xp));
  }

  // The party card: sprite box, then name and level, class and space, status and time.
  card(t, a, { label, sub, when, click, onHover, extra = [] }) {
    const cls = this.classOf(a);
    const st = a.status;
    const color = t[st] ?? t.dim;
    const line = (el) => el.text_size(16).line_height(`17px`);
    return h_flex()
      .id(`ag-${a.address}`)
      .h(60)
      .mb(4)
      .px(5)
      .gap(8)
      .flex_none()
      .rounded(6)
      .items_center()
      .bg(a.focused ? t.selected : t.background)
      .border(1)
      .border_color(st === "blocked" ? t.blocked : a.focused ? (t.accent ?? t.foreground) : t.border)
      .cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_click(click)
      .when(Boolean(onHover), (el) => el.on_hover(onHover))
      .when(Boolean(a.pane), (el) => el.on_mouse_down("right", (_e, cx) => {
        cx.stop_propagation();
        openOverlay({ mod: "clawd-party", kind: "popup", width: 210, height: 236, props: { classMenu: a.tab, current: cls } });
      }))
      .child(div().w(52).h(50).flex_none().rounded(4).bg(t.chrome).flex().items_center().justify_center().child(sprite(cls, st, this.anim)))
      .child(v_flex().flex_1().min_w(0).gap(2).font_family(PIXEL)
        .child(h_flex().gap(6).items_center()
          .child(line(div().flex_1().min_w(0).truncate().text_color(t.foreground)).child(label))
          .children(extra)
          .child(line(div().flex_none().text_color(t.accent ?? t.muted)).child(`Nv${this.level(a.tab)}`)))
        .child(line(div().truncate().text_color(t.dim)).child(`${CLASSES[cls]} · ${sub}`))
        .child(h_flex().gap(8).items_center()
          .child(line(div().flex_none().text_color(color)).child(WORD[st] ?? st))
          .when(Boolean(when), (el) => el.child(line(div().text_color(t.dim)).child(when)))));
  }

  classMenu(t) {
    const { classMenu: tab, current } = props();
    return v_flex().w_full().p(5).bg(t.popover).font_family(PIXEL)
      .child(div().px(8).pt(4).pb(6).text_size(16).text_color(t.dim).child("Clase"))
      .children(CLASS_IDS.map((id) => h_flex()
        .id(`cls-${id}`)
        .h(32)
        .px(6)
        .gap(8)
        .rounded(6)
        .items_center()
        .text_size(16)
        .text_color(t.foreground)
        .hover((el) => el.bg(t.hover))
        .on_click(() => {
          setShared(PICKS, { ...(shared(PICKS) ?? {}), [tab]: id });
          closeOverlay(props().overlay);
        })
        .child(sprite(id, "idle", false, 1))
        .child(div().flex_1().child(CLASSES[id]))
        .when(id === current, (el) => el.child(svg("mods/workspace-chrome/check.svg").size(14).flex_none().text_color(t.foreground)))));
  }

  demo(t) {
    return v_flex().size_full().min_h(0).bg(t.chrome).border_t(1).border_color(t.border).p(8)
      .child(div().h(26).px(8).font_family(PIXEL).text_size(16).text_color(t.dim).child("PARTY · demo"))
      .children(DEMO.map((d, i) => this.card(t, { address: `demo-${i}`, tab: `demo-${d.tab}`, cls: d.cls, status: d.status, focused: i === 0 }, { label: d.tab, sub: "herdr", when: `${3 + i * 7}m`, click: () => {} })));
  }

  // Stamps agents whose state changed. Done and idle count as one: looking at a
  // finished agent turns done into idle, and looking isn't the agent doing anything.
  track(list, now) {
    let dirty = false;
    for (const a of list) {
      const s = a.status === "done" ? "idle" : a.status;
      if (this.changed[a.address]?.s === s) continue;
      this.changed[a.address] = { s, at: now };
      dirty = true;
    }
    if (!dirty) return;
    // Gone and old: the list alone is empty right after a start.
    const listed = new Set(list.map((a) => a.address));
    for (const [k, c] of Object.entries(this.changed)) if (!listed.has(k) && now - c.at > 30 * 86400000) delete this.changed[k];
    localStorage.setItem("changed", JSON.stringify(this.changed));
  }

  // Keep offline pins until their terminal returns, and keep each pending until
  // core echoes the label so a failed write doesn't erase the old pin.
  migratePins(all) {
    const listed = new Map(all.filter((t) => t.state === "live").map((t) => [t.address, t]));
    const pending = this.pendingPins.filter((address) => {
      const terminal = listed.get(address);
      if (!terminal) return true;
      if (terminal.labels?.["herdr.pinned"]) return false;
      if (!this.migratingPins.has(address)) {
        this.migratingPins.add(address);
        run("terminal.pin", { terminal: address, pinned: true });
      }
      return true;
    });
    if (pending.length === this.pendingPins.length) return;
    this.pendingPins = pending;
    if (pending.length) localStorage.setItem("pins", JSON.stringify(pending));
    else localStorage.removeItem("pins");
  }

  since(a) {
    return this.changed[a.address]?.at ?? 0;
  }

  rank(a) {
    return RANK[a.status] ?? 0;
  }

  sortMenu(t) {
    const on = sortOf().id;
    return v_flex()
      .w_full()
      .p(5)
      .bg(t.popover)
      .text_size(12.8)
      .child(div().px(8).pt(4).pb(6).text_size(11).text_color(t.dim).child("Sort agents"))
      .children(SORTS.map((s) => h_flex()
        .id(`sort-${s.id}`)
        .h(31)
        .px(8)
        .gap(9)
        .rounded(7)
        .items_center()
        .text_color(t.foreground)
        .hover((el) => el.bg(t.hover))
        .on_click(() => {
          setShared("agents.sort", s.id);
          closeOverlay(props().overlay);
        })
        .child(svg(`mods/workspace-chrome/${s.icon}.svg`).size(14).flex_none().text_color(t.muted))
        .child(div().flex_1().child(s.label))
        .when(s.id === on, (el) => el.child(svg("mods/workspace-chrome/check.svg").size(14).flex_none().text_color(t.foreground)))));
  }

  peek(addr) {
    run("terminal.peek", { terminal: addr });
  }

  // Live sub-agents of `addr`, depth first, each with the tree lines in front of it.
  tree(all, addr, lead = []) {
    const kids = all.filter((k) => k.parent === addr && k.state === "live");
    return kids.flatMap((k, i) => {
      const last = i === kids.length - 1;
      return [
        { t: k, lines: [...lead, last ? "└" : "├"] },
        ...this.tree(all, k.address, [...lead, last ? "" : "│"]),
      ];
    });
  }

  subRow(t, s, shown, compact) {
    const k = s.t;
    const st = kidStatus(k, this.listed);
    const pic = icon(k.program, 14, t.foreground);
    const on = k.address === shown;
    return h_flex()
      .id(`sub-${k.address}`)
      .pl(39)
      .pr(8)
      .rounded(8)
      .h(26)
      .flex_none()
      .gap(0)
      .items_center()
      .text_size(12.5)
      .when(on, (el) => el.bg(t.raised))
      .hover((s) => s.bg(t.hover))
      .on_click(() => (this.listed.has(k.address) ? run("pane.focus", { terminal: k.address }) : this.peek(k.address)))
      .children(s.lines.map(l => div().self_start().mt(-4).w(9).h(17).mr(4).flex_none()
        .when(Boolean(l), el => el.border_l(1.5).border_color(t.input))
        .when(l === "└" || l === "├", el => el.border_b(1.5).rounded_bl(6))))
      .when(Boolean(pic), el => el.child(div().mr(8).child(pic)))
      .child(div().flex_1().truncate().text_color(on ? t.foreground : t.muted).child(k.name || k.template || k.program?.name || k.address))
      .child(this.status(t, { status: st }, compact));
  }

  // compact: a ! for blocked where a header already says "Needs you".
  status(t, a, compact = false) {
    const color = t[a.status] ?? t.dim;
    if (a.status === "working") return svg("mods/workspace-chrome/spinner.svg").size(12).mx(1).flex_none().text_color(t.working).spin(900);
    if (a.status === "blocked" && compact) return div().size(14).flex_none().rounded(4).bg(t.blocked + "26").text_size(10.5).font_bold().text_color(t.blocked).flex().items_center().justify_center().child("!");
    if (a.status === "blocked") return div().flex_none().px(6).h(18).rounded(5).bg(t.blocked + "26").text_size(10.5).font_semibold().text_color(t.blocked).flex().items_center().child("Needs you");
    // Idle: a ring; done: a dot.
    if (a.status === "idle") return div().size(7).mx(3).flex_none().rounded(4).border(1.5).border_color(t.idle ?? t.dim);
    return div().size(7).mx(3).flex_none().rounded(4).bg(a.status === "done" ? color : t.dim + "00");
  }

  render(cx) {
    const t = theme();
    if (props()?.sortMenu) return this.sortMenu(t);
    if (props()?.classMenu) return this.classMenu(t);
    if (props()?.demo) return this.demo(t);
    const collapsed = narrow();
    const sort = sortOf();
    let list = agents();
    this.listed = new Map(list.map((a) => [a.address, a.status]));
    const all = terminals();
    this.migratePins(all);
    const shown = focused()?.agent;
    const now = Date.now();
    this.track(list, now);
    this.gainXp(list);
    // A kept sub-agent (one with a pane) is in agents() too: where a tree shows
    // it, it gets no row of its own, unless it's pinned.
    const nested = new Set(collapsed ? [] : list.flatMap((a) => this.tree(all, a.address).map((s) => s.t.address)));
    list = list.filter((a) => a.pinned || !nested.has(a.address));
    const tabCounts = new Map();
    for (const a of list) tabCounts.set(a.tab, (tabCounts.get(a.tab) ?? 0) + 1);
    const byPriority = sort.id === "priority";
    // A helper's done is its own row's news: it doesn't pull a working parent out of Working.
    const kidRank = (k) => { const s = kidStatus(k, this.listed); return RANK[s === "done" ? "idle" : s] ?? 0; };
    const urgency = new Map(list.map((a) => [a.address, Math.max(this.rank(a), ...this.tree(all, a.address).map((s) => kidRank(s.t)))]));
    const rankOf = (a) => urgency.get(a.address);
    if (byPriority) list = [...list].sort((x, y) => rankOf(y) - rankOf(x) || this.since(y) - this.since(x) || y.seq - x.seq);
    const pinned = list.filter((a) => a.pinned);
    const rest = list.filter((a) => !a.pinned);
    list = [...pinned, ...rest];
    setAgentOrder(list.map((a) => a.address));

    const withKids = (a, i) => {
      const subs = collapsed ? [] : this.tree(all, a.address);
      const r = row(a, i, subs);
      if (this.folded.has(a.address)) return [r];
      return [r, ...subs.map((s) => this.subRow(t, s, shown, byPriority))];
    };

    // The fold chevron; folded, the count too, colored by the most urgent one.
    const fold = (a, subs) => {
      const sts = subs.map((s) => kidStatus(s.t, this.listed));
      const top = sts.reduce((m, s) => ((RANK[s] ?? 0) > (RANK[m] ?? 0) ? s : m), null);
      const open = !this.folded.has(a.address);
      return div()
        .id(`fold-${a.address}`)
        .h(18)
        .px(3)
        .gap(3)
        .flex()
        .items_center()
        .rounded(4)
        .text_size(11)
        .text_color(open ? t.dim : (t[top] ?? t.dim))
        .cursor_pointer()
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_click((_e, cx) => {
          cx.stop_propagation();
          open ? this.folded.add(a.address) : this.folded.delete(a.address);
          cx.notify();
        })
        .child(svg(`mods/workspace-chrome/chevron-${open ? "down" : "right"}.svg`).size(11).flex_none())
        .when(!open, (el) => el.child(String(subs.length)));
    };

    // A row reads "space \u00b7 detail": the detail is a tab someone named or the
    // agent's own title, never an automatic tab number unless two rows would
    // otherwise read the same.
    // Read the pane snapshot once: every host read copies the whole list into JS.
    const leads = leadPanes(panes());
    const tabs = new Map(spaces().flatMap(s => s.tabs).map(tab => [tab.id, tab]));
    const labels = new Map(list.map(a => {
      const tab = tabs.get(a.tab);
      const many = tabCounts.get(a.tab) > 1;
      return [a.address, tab ? title(many ? { ...tab, named: false } : tab, many ? a : leads.get(a.tab)) : (a.title || a.program?.name || "")];
    }));
    const label = (a) => labels.get(a.address);
    const detail = new Map(list.map(a => [a.address, /^\d+$/.test(label(a)) ? null : label(a)]));
    const seen = {};
    for (const a of list) { const k = `${a.space_name}\u0000${detail.get(a.address) ?? ""}`; seen[k] = (seen[k] ?? 0) + 1; }
    for (const a of list) {
      if (detail.get(a.address) == null && seen[`${a.space_name}\u0000`] > 1) detail.set(a.address, label(a));
    }

    const row = (a, i, subs = []) => {
      const pic = icon(a.program, 16, t.foreground);
      const more = detail.get(a.address);
      // An agent on another machine (`vps/t7`) says which.
      const machine = a.address.includes("/") ? a.address.split("/")[0] : null;
      if (collapsed) {
        return h_flex()
          .id(`ag-${a.address}`)
          .h(28)
          .mx(4)
          .px(0)
          .rounded(6)
          .flex_none()
          .items_center()
          .gap(4)
          .when(a.focused, (el) => el.bg(t.selected))
          .hover((s) => s.bg(t.hover))
          .on_click(() => run("pane.focus", { pane: a.pane }))
          .child(div().flex_1().min_w(0).flex().justify_center().child(sprite(this.classOf(a), a.status, false, 1)));
      }
      const when = this.since(a);
      const idle = a.status === "idle" && !a.focused;
      const isPinned = a.pinned;
      const pin = div()
        .id(`pin-${a.address}`)
        .flex_none()
        .p(2)
        .rounded(4)
        .text_color(t.dim)
        .cursor_pointer()
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .tooltip(isPinned ? "Unpin" : "Pin to the top")
        .on_click((_e, cx) => {
          cx.stop_propagation();
          run("terminal.pin", { terminal: a.address, pinned: !isPinned });
          // The row moves away from under the pointer, and no hover-out comes.
          this.hovered = null;
          cx.notify();
        })
        .child(svg(`mods/workspace-chrome/${isPinned ? "pin-off" : "pin"}.svg`).size(13));
      // Under a space header the space goes without saying; an automatic tab number says nothing.
      // Without a space header above (priority, pinned) the row names its space.
      const full = byPriority || isPinned;
      const name = full ? a.space_name || label(a) : more ?? (/^\d+$/.test(label(a)) ? a.program?.name || label(a) : label(a));
      return this.card(t, a, {
        label: label(a) || name,
        sub: a.space_name || (machine ?? ""),
        when: when ? duration(now - when) : null,
        click: () => run("pane.focus", { pane: a.pane }),
        onHover: (on, cx) => {
          if (on) this.hovered = a.address;
          else if (this.hovered === a.address) this.hovered = null;
          cx.notify();
        },
        extra: [subs.length > 0 ? fold(a, subs) : null, this.hovered === a.address ? pin : null].filter(Boolean),
      });
    };

    // Groups in list order: spaces (grouped) or priority sections. Agents of a
    // space are next to each other in agents(), so neighbours make a group.
    const groups = pinned.length ? [{ id: "pinned", label: "Pinned", status: null, members: pinned }] : [];
    for (const a of rest) {
      const r = rankOf(a) || RANK.idle;
      const id = byPriority ? `sec-${r}` : `sp-${a.space}`;
      if (groups.at(-1)?.id === id) groups.at(-1).members.push(a);
      else groups.push({ id, label: byPriority ? SECTION[r] : a.space_name || "", status: byPriority ? SECTION_STATUS[r] : null, members: [a] });
    }

    // A group's header; it folds the group. Folded, it says how many and the most urgent state.
    const header = (g) => {
      const open = !this.folded.has(g.id);
      const top = g.members.reduce((m, a) => ((RANK[a.status] ?? 0) > (RANK[m] ?? 0) ? a.status : m), null);
      return h_flex()
        .id(g.id)
        .px(8)
        .pt(8)
        .h(30)
        .flex_none()
        .gap(6)
        .items_center()
        .text_size(11)
        .font_medium()
        .cursor_pointer()
        .hover((s) => s.text_color(t.foreground))
        .on_click((_e, cx) => {
          open ? this.folded.add(g.id) : this.folded.delete(g.id);
          cx.notify();
        })
        .child(div().truncate().text_color(t[g.status] ?? t.dim).child(g.label))
        .when(byPriority || !open, (el) => el.child(div().text_color(t.dim).child(String(g.members.length))))
        .child(div().flex_1())
        .when(!open, (el) => el
          .when(!byPriority && top && top !== "idle", (el) => el.child(this.status(t, { status: top }, true)))
          .child(svg("mods/workspace-chrome/chevron-right.svg").size(11).flex_none().text_color(t.dim)));
    };
    const rows = collapsed
      ? list.flatMap(withKids)
      : groups.flatMap((g) => [header(g), ...(this.folded.has(g.id) ? [] : g.members.flatMap(withKids))]);

    return v_flex()
      .size_full()
      .min_h(0)
      .bg(t.chrome)
      .border_t(1)
      .border_color(t.border)
      .text_size(13)
      .when(!collapsed, (el) =>
        el.child(
          h_flex()
            .px(16)
            .h(41)
            .pt(14)
            .pb(5)
            .flex_none()
            .items_center()
            .justify_between()
            .child(h_flex().gap(10).items_center()
              .child(div().font_family(PIXEL).text_size(16).text_color(t.dim).child("PARTY"))
              .child(div().id("ag-anim").font_family(PIXEL).text_size(16).text_color(this.anim ? (t.accent ?? t.foreground) : t.dim)
                .cursor_pointer().hover((s) => s.text_color(t.foreground))
                .tooltip(this.anim ? "Animaciones: on (clic para pausar)" : "Animaciones: off (clic para activar)")
                .on_click((_e, cx) => { this.anim = !this.anim; localStorage.setItem("anim", this.anim ? "on" : "off"); cx.notify(); })
                .child(this.anim ? "♫" : "·")))
            .child(
              div()
                .id("ag-sort")
                .text_size(11)
                .text_color(t.dim)
                .hover((s) => s.text_color(t.foreground))
                .on_click(() => openOverlay({ mod: "clawd-party", kind: "popup", width: 200, height: 140, props: { sortMenu: true } }))
                .tooltip(`Sort agents: ${sort.label}`)
                .child(svg(`mods/workspace-chrome/${sort.icon}.svg`).size(14)),
            ),
        ),
      )
      .when(list.length === 0 && !collapsed, (el) =>
        el.child(div().px(12).text_size(12).text_color(t.dim).child("No agent status yet. Agents show up here when they report their status. Older versions and agents inside tmux may not.")),
      )
      .child(v_flex().id("ag-list").flex_1().min_h(0).px(collapsed ? 0 : 8).overflow_y_scrollbar().mode("always").children(rows))
      .when(collapsed, (el) =>
        el.child(
          h_flex()
            .h(28)
            .items_center()
            .justify_center()
            .child(
              div()
                .id("collapse")
                .text_size(13)
                .text_color(t.dim)
                .hover((s) => s.text_color(t.foreground))
                .on_click(toggleSidebar)
                .child("»"),
            ),
        ),
      );
  }
}
