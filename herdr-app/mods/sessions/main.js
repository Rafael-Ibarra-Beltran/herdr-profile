// Historial de sesiones de Claude Code (Ctrl+Shift+R). Por defecto, las del proyecto del space
// actual; Tab cambia a todos los proyectos. Enter reanuda con claude --resume <id>.

import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { exec, spaces, run, theme, props, closeOverlay, checking, appHome, home } from "herdr";

const ROW = 46;
const MAX_H = 420;

function ago(sec) {
  const d = Math.max(0, Date.now() / 1000 - sec);
  if (d < 60) return "ahora";
  if (d < 3600) return `hace ${Math.floor(d / 60)} min`;
  if (d < 86400) return `hace ${Math.floor(d / 3600)} h`;
  if (d < 86400 * 30) return `hace ${Math.floor(d / 86400)} d`;
  return `hace ${Math.floor(d / (86400 * 30))} mes`;
}

export default class Sessions extends View {
  init(_props, cx) {
    this.filter = "";
    this.at = 0;
    this.scroll = 0;
    this.all = false;
    this.cache = {};
    const space = spaces().find((s) => s.active);
    this.folder = (space && !space.machine && space.folder) ? space.folder.replace(/\/$/, "") : home();
    this.input = InputState.new({ placeholder: "Buscar sesión…" });
    this.input.on("change", (_e, cx) => { this.filter = this.input.value(); this.at = 0; cx.notify(); });
    this.input.on("submit", () => this.go(this.rows()[this.at]));
    this.input.focus();
    cx.timer.after(600, () => this.input.focus());
    this.handle = cx.focus_handle();
    this.load(cx);
  }

  load(cx) {
    const key = this.all ? "all" : "dir";
    if (this.cache[key] || checking()) return;
    cx.spawn(async (cx) => {
      let list = [];
      try {
        const args = [appHome() + "/mods/sessions/list.sh", key];
        if (key === "dir") args.push(this.folder);
        const r = await exec("sh", args, { timeout: 60000 });
        for (const line of r.stdout.split("\n")) {
          try { if (line) list.push(JSON.parse(line)); } catch {}
        }
      } catch {}
      this.cache[key] = list;
      cx.notify();
    });
  }

  close() { closeOverlay(props().overlay); }

  rows() {
    const list = this.cache[this.all ? "all" : "dir"] ?? [];
    const f = this.filter.toLowerCase();
    return f ? list.filter((s) => (s.title + " " + s.prompt + " " + s.cwd).toLowerCase().includes(f)) : list;
  }

  go(s) {
    if (!s) return;
    this.close();
    const folder = s.cwd || this.folder;
    const argv = ["claude", "--resume", s.id];
    const here = spaces().find((x) => x.active);
    const target = spaces().find((x) => !x.machine && x.folder.replace(/\/$/, "") === folder);
    if (target) run("tab.new", { space: target.id, folder, argv });
    else if (here && folder.startsWith(this.folder)) run("tab.new", { folder, argv });
    else run("space.new", { name: folder.split("/").pop(), folder, argv });
  }

  render(cx) {
    const t = theme();
    const loading = !this.cache[this.all ? "all" : "dir"];
    const rows = this.rows();
    this.at = Math.max(0, Math.min(this.at, rows.length - 1));
    const height = Math.max(ROW, Math.min(MAX_H, rows.length * ROW));
    const top = this.at * ROW;
    this.scroll = Math.max(0, Math.min(this.scroll, rows.length * ROW - height));
    if (top < this.scroll) this.scroll = top;
    if (top + ROW > this.scroll + height) this.scroll = top + ROW - height;
    const projectName = this.folder === home() ? "~" : this.folder.split("/").pop();

    const row = (s, i) => {
      const on = i === this.at;
      const name = s.title || s.prompt;
      const sub = s.title ? s.prompt : "";
      return v_flex().id(`ss-${i}`).absolute().left(4).right(4).top(i * ROW - this.scroll).h(ROW - 2)
        .px(10).justify_center().rounded(7).cursor_pointer()
        .when(on, (el) => el.bg(t.hover)).hover((st) => st.bg(t.hover))
        .on_click(() => this.go(s))
        .child(h_flex().gap(10).items_center()
          .child(div().flex_1().truncate().text_color(t.foreground).when(on, (d) => d.font_semibold()).child(name))
          .when(this.all, (el) => el.child(div().text_size(11).text_color(t.accent).child((s.cwd || "").split("/").pop() || "~")))
          .child(div().text_size(11).text_color(t.dim).child(ago(s.t))))
        .when(Boolean(sub), (el) => el.child(div().truncate().text_size(11.5).text_color(t.muted).child(sub)));
    };

    const empty = loading ? "Leyendo sesiones…" : this.filter ? "Nada coincide." : "No hay sesiones de Claude aquí. Tab para ver todos los proyectos.";
    return v_flex().id("sessions").track_focus(this.handle).w_full().min_h(0).p(18).gap(10)
      .bg(t.popover).text_size(13)
      .on_key_down((e, cx) => {
        if (e.key === "escape") return this.close();
        if (e.key === "tab") { this.all = !this.all; this.at = 0; this.scroll = 0; this.load(cx); }
        else if (e.key === "down" && rows.length) this.at = (this.at + 1) % rows.length;
        else if (e.key === "up" && rows.length) this.at = (this.at + rows.length - 1) % rows.length;
        else return;
        cx.stop_propagation();
        cx.notify();
      })
      .child(h_flex().items_center().gap(10)
        .child(div().flex_1().text_size(15).font_semibold().text_color(t.foreground).child("Sesiones de Claude"))
        .child(div().px(8).py(2).rounded(6).text_size(11.5).bg(this.all ? t.raised : t.accent).text_color(this.all ? t.muted : t.accent_foreground).child(projectName))
        .child(div().px(8).py(2).rounded(6).text_size(11.5).bg(this.all ? t.accent : t.raised).text_color(this.all ? t.accent_foreground : t.muted).child("todos"))
        .child(div().text_size(11).text_color(t.dim).child("Tab · Enter reanudar · Esc")))
      .child(h_flex().h(36).flex_none().px(10).gap(8).items_center().rounded(9).border_1().border_color(t.accent).bg(t.background)
        .child(svg("mods/workspace-chrome/search.svg").size(15).text_color(t.dim))
        .child(Input.new(this.input).flex_1().h_full().text_size(12.8).text_color(t.foreground)))
      .child(rows.length === 0
        ? div().py(10).text_color(t.dim).child(empty)
        : div().relative().h(height).overflow_hidden()
            .on_scroll_wheel((e, cx) => {
              this.scroll = Math.max(0, Math.min(this.scroll - e.delta.y, rows.length * ROW - height));
              const first = Math.ceil(this.scroll / ROW), last = Math.floor((this.scroll + height) / ROW) - 1;
              this.at = Math.max(first, Math.min(this.at, last));
              cx.notify();
            })
            .children(rows.map((s, i) => (i * ROW + ROW > this.scroll && i * ROW < this.scroll + height ? row(s, i) : null)).filter(Boolean)));
  }
}
