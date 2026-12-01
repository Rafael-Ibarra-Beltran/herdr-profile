// Builds the clawd-party sprites: RPG characters drawn in the language of Claude Code's
// mascot (flat blocks, no outline, 1x2 slit eyes, stubby arm nubs, short legs).
// Run: node mods/clawd-party/art/build.mjs   (from anywhere)
// Every sprite is a full 24x22 art-pixel canvas, so layers stack at 0,0.
import { writeFileSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const W = 24, H = 22;
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "sprites");

const P = {
  O: "#D97757", o: "#B4573A",                                         // Claude orange
  T: "#F0C8A0", t: "#D9A57E", k: "#242933",                           // skin, eyes
  S: "#ECEFF4", s: "#C3CAD7", d: "#7B8496", D: "#4C566A", K: "#2E3440",// steel, Nord darks
  R: "#BF616A", r: "#8C3F47", G: "#EBCB8B", g: "#B89650",             // red, gold
  B: "#8B5E3C", b: "#5E3D25", N: "#5E81AC", n: "#4C6A8F",             // wood, Nord blue
  V: "#8E6BB5", v: "#6A4E8C", M: "#B48EAD", m: "#8F6E8A",             // violet, Nord purple
  E: "#5E7A55", e: "#46603F", F: "#A3BE8C", f: "#7C9466",             // greens
  L: "#D08770", W: "#FFFFFF", Y: "#FFE28A", C: "#88C0D0", Z: "#00000040",
};

class Pix {
  constructor() { this.a = Array.from({ length: H }, () => Array(W).fill(null)); }
  get(x, y) { return this.a[y]?.[x] ?? null; }
  px(x, y, c) { if (x >= 0 && x < W && y >= 0 && y < H) this.a[y][x] = c; return this; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c); return this; }
  rows(x, y, lines) { lines.forEach((l, j) => [...l].forEach((ch, i) => { if (ch !== ".") this.px(x + i, y + j, ch === "_" ? null : ch); })); return this; }
  clone() { const p = new Pix(); p.a = this.a.map((r) => [...r]); return p; }
  svg() {
    let r = "";
    for (let y = 0; y < H; y++) for (let x = 0; x < W;) {
      const c = this.a[y][x]; let z = x + 1;
      while (z < W && this.a[y][z] === c) z++;
      if (c) {
        const hex = P[c] ?? c;
        const op = hex.length === 9 ? ' fill-opacity="' + (parseInt(hex.slice(7), 16) / 255).toFixed(3) + '"' : "";
        r += '<rect x="' + x + '" y="' + y + '" width="' + (z - x) + '" height="1" fill="' + hex.slice(0, 7) + '"' + op + "/>";
      }
      x = z;
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" shape-rendering="crispEdges">' + r + "</svg>";
  }
}

// The shared chibi body, in Clawd's proportions: a 10x7 head block over a 10x6 body
// block, arm nubs on the sides (rows 12-13), two short legs. Eyes are 1x2 slits.
const EYES = [[9, 7], [14, 7]];
function chibi(p, { skin = "T", tunic, shade, sleeve, legs, boots = "b", robe = false }) {
  p.rect(7, 6, 10, 5, skin).rect(16, 6, 1, 5, "t");                  // face
  for (const [x, y] of EYES) p.rect(x, y, 1, 2, "k");
  const bottom = robe ? 18 : 16;
  p.rect(7, 11, 10, bottom - 10, tunic).rect(16, 11, 1, bottom - 10, shade).rect(7, bottom, 10, 1, shade);
  p.rect(5, 12, 2, 2, sleeve).rect(17, 12, 2, 2, sleeve);           // arm nubs
  if (robe) p.rect(8, 19, 2, 1, boots).rect(14, 19, 2, 1, boots);
  else p.rect(8, 17, 2, 2, legs).rect(14, 17, 2, 2, legs).rect(8, 19, 2, 1, boots).rect(14, 19, 2, 1, boots);
  return p;
}

const CLASSES = {
  guerrero: {
    face: "T",
    draw(p) {
      chibi(p, { tunic: "O", shade: "o", sleeve: "s", legs: "d", boots: "D" });
      p.rect(7, 15, 10, 1, "b").rect(11, 15, 2, 1, "G");                // belt
      p.rows(6, 2, [
        ".....GG.....",
        "..ssssssss..",
        ".sSSSsssssd.",
        "ssssssssssss",
        "DDDDDDDDDDDD",
      ]);
      p.rows(10, 0, [".RRR", "RRr."]);                                    // plume
      p.rect(6, 7, 1, 4, "s").rect(17, 7, 1, 4, "d");                   // cheek guards
      p.rows(1, 11, [".DDD.", "DNNND", "DNGND", "DGGGD", "DNGND", "DnNnD", ".DnD.", "..D.."]);
    },
    weapon(p) {
      p.px(19, 0, "S").rect(19, 1, 1, 10, "S").rect(20, 1, 1, 10, "s");
      p.rect(18, 11, 4, 1, "G").px(21, 11, "g").rect(19, 12, 2, 3, "B").px(20, 14, "b").rect(19, 15, 2, 1, "G");
    },
  },
  mago: {
    face: "T",
    draw(p) {
      chibi(p, { tunic: "V", shade: "v", sleeve: "V", robe: true, boots: "D" });
      p.rows(5, 0, [
        "........VV....",
        "......VVVV....",
        ".....VVYVV....",
        "....VYVVVVV...",
        "..GGGGGGGGGG..",
        "VVVVVVVVVVVVvv",
      ]);
      p.rows(8, 9, ["..WWWW..", ".WWSSWW.", ".WWWWWW.", "..WWWS..", "...WW..."]);   // beard
      p.px(9, 17, "Y").px(14, 15, "Y");                                 // stars on the robe
    },
    weapon(p) {
      p.rect(19, 4, 1, 15, "B").rect(20, 4, 1, 15, "b");
      p.rows(18, 0, [".CC.", "CWCC", "CCCC", ".CC."]);
    },
  },
  picaro: {
    face: "K",
    eyes: "Y",
    draw(p) {
      chibi(p, { skin: "K", tunic: "E", shade: "e", sleeve: "E", legs: "K", boots: "b" });
      p.rect(16, 6, 1, 5, "K");
      p.rows(6, 3, [
        "..DDDDDD....",
        ".DDDDDDDDD..",
        "DDDDDDDDDDD.",
        "DD........DD",
        "DD........DD",
        "DD........DD",
        "DD........DD",
        ".DDDDDDDDDD.",
      ]);
      p.rect(7, 15, 10, 1, "b").rect(13, 14, 2, 2, "B");                // belt and pouch
    },
    weapon(p) {
      p.rect(19, 7, 1, 4, "S").rect(20, 7, 1, 4, "s").px(19, 6, "S");
      p.rect(18, 11, 4, 1, "g").rect(19, 12, 2, 2, "b");
    },
  },
  clerigo: {
    face: "T",
    draw(p) {
      chibi(p, { tunic: "S", shade: "s", sleeve: "S", robe: true, boots: "D" });
      p.rows(7, 0, [
        "....WW....",
        "...WGGW...",
        "..WGGGGW..",
        ".WWWGGWWW.",
        ".WWWWWWWW.",
        "GGGGGGGGGG",
      ]);
      p.rect(11, 12, 2, 5, "G").rect(10, 13, 4, 1, "G");                // cross on the robe
    },
    weapon(p) {
      p.rect(19, 9, 1, 8, "B").rect(20, 9, 1, 8, "b");
      p.rows(17, 5, [".g.g.", "gGGGg", ".GGG.", "gGGGg", ".g.g."]);
    },
  },
  arquero: {
    face: "T",
    draw(p) {
      chibi(p, { tunic: "B", shade: "b", sleeve: "B", legs: "f", boots: "b" });
      p.rect(7, 11, 10, 1, "F");                                        // cape collar
      p.rows(5, 1, [
        "...........RW.",
        "..........RW..",
        "....FFFFFFF...",
        "...FFFFFFFFF..",
        "..FFFFFFFFFFf.",
        "FF.fffffffffff",
      ]);
      p.rect(3, 8, 2, 8, "b").rows(3, 6, ["WR", "WR"]);                  // quiver and fletching
    },
    weapon(p) {
      p.rows(18, 2, [
        "BB...",
        ".BB..",
        "S.BB.",
        "S..B.",
        "S..BB",
        "S..BB",
        "S..bB",
        "S..bB",
        "S..BB",
        "S..B.",
        "S.BB.",
        ".BB..",
        "BB...",
      ]);
    },
  },
  bardo: {
    face: "T",
    draw(p) {
      chibi(p, { tunic: "G", shade: "g", sleeve: "G", legs: "M", boots: "b" });
      p.rect(12, 11, 5, 5, "M").rect(16, 11, 1, 5, "m").rect(12, 16, 5, 1, "m");   // harlequin half
      p.rect(17, 12, 2, 2, "M").rect(14, 17, 2, 2, "G");
      p.rect(8, 11, 8, 1, "W");                                          // ruff
      p.rows(6, 2, [
        "..........GY",
        "..MMMMMMMG..",
        ".MMMMMMMMMMM",
        "mmmmmmmmmmm.",
      ]);
    },
    weapon(p) {
      p.rect(20, 6, 2, 6, "b").rows(19, 4, ["G..G", ".bb."]);
      p.rows(17, 11, [".LLLL.", "LLLLLL", "LLkkLL", "LLLLLL", ".LLLL."]);
    },
  },
};

// Sitting asleep: head and body move down 2, legs fold away, eyes close.
function sleeping(base, cls) {
  const p = new Pix();
  for (let y = 0; y <= 16; y++) for (let x = 0; x < W; x++) if (base.get(x, y)) p.px(x, y + 2, base.get(x, y));
  for (const [x, y] of EYES) p.rect(x, y + 2, 1, 2, cls.face);
  const c = cls.eyes ?? "k";
  p.rect(9, 10, 2, 1, c).rect(13, 10, 2, 1, c);
  return p;
}

const out = {};
for (const [id, cls] of Object.entries(CLASSES)) {
  const base = new Pix();
  cls.draw(base);
  if (cls.eyes) for (const [x, y] of EYES) base.rect(x, y, 1, 2, cls.eyes);
  const arm = new Pix();
  for (let y = 12; y <= 13; y++) for (let x = 17; x <= 18; x++) arm.px(x, y, base.get(x, y));
  const noarm = base.clone();
  for (let y = 12; y <= 13; y++) for (let x = 17; x <= 18; x++) noarm.px(x, y, null);
  const shadow = (p) => p.rect(6, 20, 12, 1, "Z");
  out[id + "-base"] = shadow(base.clone());
  out[id + "-base-noarm"] = shadow(noarm);
  out[id + "-arm"] = arm;
  out[id + "-sleep"] = shadow(sleeping(base, cls));
  const w = new Pix(); cls.weapon(w); out[id + "-weapon"] = w;
}
out["fx-bang"] = new Pix().rows(16, 0, [".DDDDD.", "DWWRWWD", "DWWRWWD", "DWWRWWD", "DWWWWWD", "DWWRWWD", ".DDDDD.", "..DD...", "..D...."]);
out["fx-zz"] = new Pix().rows(17, 2, ["CCCC...", "..C....", ".C.....", "CCCC...", ".....CC", "......C", ".....CC"]);
out["fx-stars"] = new Pix().rows(1, 3, [".Y.", "YWY", ".Y."]).rows(20, 7, [".Y.", "YWY", ".Y."])
  .rows(4, 0, ["G"]).rows(14, 0, ["G"]).rows(22, 2, ["Y"]).rows(2, 9, ["G"]);

mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (f.endsWith(".svg")) rmSync(join(OUT, f));
for (const [name, p] of Object.entries(out)) writeFileSync(join(OUT, name + ".svg"), p.svg());
console.log("wrote", Object.keys(out).length, "sprites:", Object.keys(CLASSES).join(", "));
