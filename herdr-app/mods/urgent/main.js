// Alt+Space: salta al agente que más te necesita (blocked > done; el más reciente primero).
// Se abre como overlay efímero con mod.open, actúa en init y se cierra solo.

import { View, div } from "gpui-kit";
import { agents, run, notify, props, closeOverlay, checking } from "herdr";

const RANK = { blocked: 2, done: 1 };

export default class Urgent extends View {
  init(_props, _cx) {
    if (checking()) return;
    const target = agents()
      .filter((a) => RANK[a.status] && !a.focused)
      .sort((a, b) => RANK[b.status] - RANK[a.status] || b.seq - a.seq)[0];
    if (target) run("agent.focus", { terminal: target.address });
    else notify({ title: "Nada pendiente", body: "Ningún agente te está esperando.", level: "info", timeout: 2000 });
    closeOverlay(props()?.overlay);
  }

  render() {
    return div();
  }
}
