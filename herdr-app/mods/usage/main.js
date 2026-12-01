// Uso del plan de Claude en la barra de estado: ventana de 5 h y de 7 días + hora de reinicio.
// El dato lo escribe ~/.claude/claude-usage-writer.sh desde la statusline de Claude Code
// en ~/.cache/claude-usage/usage.json.

import { View, div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { readTextFile, watchFolder, exec, theme, window, checking, home } from "herdr";

const STALE = 15 * 60;

function hhmm(sec) {
  const d = new Date(sec * 1000);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export default class Usage extends View {
  init(_props, cx) {
    this.dir = home() + "/.cache/claude-usage";
    this.data = null;
    if (checking()) return;
    this.read(cx);
    cx.spawn(async (cx) => {
      await exec("mkdir", ["-p", this.dir]).catch(() => {});
      for (;;) {
        this.watch = watchFolder(this.dir);
        await this.watch;
        this.read(cx);
      }
    });
    // Para la antigüedad y los reinicios; no hace nada con la ventana oculta.
    cx.timer.every(60000, (cx) => { if (window()?.visible !== false) this.read(cx); });
  }

  close() { this.watch?.cancel(); }

  read(cx) {
    cx.spawn(async (cx) => {
      try {
        const text = await readTextFile(this.dir + "/usage.json");
        this.data = text ? JSON.parse(text) : null;
      } catch { /* deja el último dato bueno */ }
      cx.notify();
    });
  }

  render() {
    const t = theme();
    const now = Date.now() / 1000;
    const rl = this.data?.rate_limits;
    const base = h_flex().size_full().px(14).gap(10).items_center().justify_end()
      .bg(t.chrome).border_t(1).border_color(t.border).text_size(11.8).text_color(t.muted);
    if (!rl) return base.child(div().text_color(t.dim).child("uso: —"));

    const color = (p) => (p >= 90 ? t.ansi1 : p >= 70 ? t.blocked : t.done);
    const win = (label, w) => {
      if (!w) return null;
      const reset = w.resets_at && now > w.resets_at;
      const p = reset ? 0 : Math.round(w.used_percentage ?? 0);
      const filled = Math.round(p / 25);
      return h_flex().gap(5).items_center()
        .child(div().text_color(t.dim).child(label))
        .when(label === "5h", (el) => el.child(div().text_color(reset ? t.dim : color(p)).child("▰".repeat(filled) + "▱".repeat(4 - filled))))
        .child(div().text_color(reset ? t.dim : color(p)).child(reset ? "—" : `${p}%`));
    };
    const five = rl.five_hour;
    const age = now - (this.data.at ?? now);
    return base
      .child(win("5h", five))
      .when(Boolean(rl.seven_day), (el) => el.child(div().text_color(t.dim).child("·")).child(win("7d", rl.seven_day)))
      .when(Boolean(five?.resets_at && now < five.resets_at), (el) => el.child(div().text_color(t.dim).child(`· ↻ ${hhmm(five.resets_at)}`)))
      .when(age > STALE, (el) => el.child(div().text_color(t.dim).child(`· hace ${Math.round(age / 60)} min`)));
  }
}
