// Selector de proyectos (Ctrl+Shift+N): lista los repos de /storage/Projects y /storage/projects
// ordenados por el último uso de Claude. Enter: va al space si ya existe; si no, lo crea con Claude.

import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { exec, spaces, run, theme, props, closeOverlay, checking, appHome } from "herdr";

const ROOTS = ["/storage/Projects", "/storage/projects"];
const ROW = 34;
const MAX_H = 380;

function ago(sec) {
  const d = Math.max(0, Date.now() / 1000 - sec);
  if (d < 60) return "ahora";
  if (d < 3600) return `hace ${Math.floor(d / 60)} min`;
  if (d < 86400) return `hace ${Math.floor(d / 3600)} h`;
  if (d < 86400 * 30) return `hace ${Math.floor(d / 86400)} d`;
  return `hace ${Math.floor(d / (86400 * 30))} mes`;
}

export default class Projects extends View {
  init(_props, cx) {
    this.filter = "";
    this.at = 0;
    this.items = null;
    this.input = InputState.new({ placeholder: "Buscar proyecto…" });
    this.input.on("change", (_e, cx) => { this.filter = this.input.value(); this.at = 0; cx.notify(); });
    this.input.on("submit", (_e, cx) => this.go(this.rows()[this.at]));
    this.input.focus();
    cx.timer.after(600, () => this.input.focus());
    this.handle = cx.focus_handle();
    if (checking()) { this.items = []; return; }
    cx.spawn(async (cx) => {
      try {
        const r = await exec("sh", [appHome() + "/mods/projects/list.sh", ...ROOTS]);
        this.items = r.stdout.split("\n").filter(Boolean).map((l) => {
          const [path, git, t] = l.split("\t");
          return { path, name: path.split("/").pop(), git: git === "1", t: Number(t) || 0 };
        }).sort((a, b) => b.t - a.t);
      } catch { this.items = []; }
      cx.notify();
    });
  }

  close() { closeOverlay(props().overlay); }

  rows() {
    const f = this.filter.toLowerCase();
    const list = (this.items ?? []).filter((p) => !f || p.name.toLowerCase().includes(f));
    return [...list.map((p) => ({ kind: "project", p })), { kind: "empty" }];
  }

  go(r) {
    if (!r) return;
    this.close();
    if (r.kind === "empty") return run("space.new");
    const open = spaces().find((s) => !s.machine && s.folder.replace(/\/$/, "") === r.p.path);
    if (open) run("space.select", { id: open.id });
    else run("space.new", { name: r.p.name, folder: r.p.path, argv: ["claude"] });
  }

  render() {
    const t = theme();
    const rows = this.rows();
    this.at = Math.max(0, Math.min(this.at, rows.length - 1));
    const height = Math.min(MAX_H, rows.length * ROW);
    // Desplaza la lista lo justo para que la fila elegida se vea.
    const top = this.at * ROW;
    this.scroll = Math.max(0, Math.min(this.scroll ?? 0, rows.length * ROW - height));
    if (top < this.scroll) this.scroll = top;
    if (top + ROW > this.scroll + height) this.scroll = top + ROW - height;
    const openPaths = new Set(spaces().map((s) => s.folder.replace(/\/$/, "")));

    const row = (r, i) => {
      const on = i === this.at;
      const base = h_flex().id(`pj-${i}`).absolute().left(4).right(4).top(i * ROW - this.scroll).h(ROW - 2)
        .px(10).gap(10).items_center().rounded(7).cursor_pointer()
        .when(on, (el) => el.bg(t.hover)).hover((s) => s.bg(t.hover))
        .on_click(() => this.go(r));
      if (r.kind === "empty") {
        return base.text_color(t.muted).child(div().w(14).child("+")).child("Space vacío");
      }
      const p = r.p;
      return base
        .child(p.git ? svg("icons/git.svg").size(14).flex_none().text_color(t.accent) : div().w(14).flex_none().text_color(t.dim).child("·"))
        .child(div().flex_1().truncate().text_color(t.foreground).when(on, (d) => d.font_semibold()).child(p.name))
        .when(openPaths.has(p.path), (el) => el.child(div().text_size(11).text_color(t.done).child("abierto")))
        .child(div().text_size(11).text_color(t.dim).child(ago(p.t)));
    };

    return v_flex().id("projects").track_focus(this.handle).w_full().min_h(0).p(18).gap(10)
      .bg(t.popover).text_size(13)
      .on_key_down((e, cx) => {
        if (e.key === "escape") return this.close();
        if (e.key === "down") this.at = (this.at + 1) % rows.length;
        else if (e.key === "up") this.at = (this.at + rows.length - 1) % rows.length;
        else return;
        cx.stop_propagation();
        cx.notify();
      })
      .child(h_flex().items_center()
        .child(div().flex_1().text_size(15).font_semibold().text_color(t.foreground).child("Abrir proyecto"))
        .child(div().text_size(11).text_color(t.dim).child("↑↓ elegir · Enter abrir · Esc")))
      .child(h_flex().h(36).flex_none().px(10).gap(8).items_center().rounded(9).border_1().border_color(t.accent).bg(t.background)
        .child(svg("mods/workspace-chrome/search.svg").size(15).text_color(t.dim))
        .child(Input.new(this.input).flex_1().h_full().text_size(12.8).text_color(t.foreground)))
      .child(this.items === null
        ? div().py(8).text_color(t.dim).child("Cargando proyectos…")
        : div().relative().h(height).overflow_hidden()
            .on_scroll_wheel((e, cx) => {
              this.scroll = Math.max(0, Math.min(this.scroll - e.delta.y, rows.length * ROW - height));
              const first = Math.ceil(this.scroll / ROW), last = Math.floor((this.scroll + height) / ROW) - 1;
              this.at = Math.max(first, Math.min(this.at, last));
              cx.notify();
            })
            .children(rows.map((r, i) => (i * ROW + ROW > this.scroll && i * ROW < this.scroll + height ? row(r, i) : null)).filter(Boolean)));
  }
}
