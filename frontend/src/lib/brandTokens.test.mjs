import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

/**
 * design/specs/brand.md, "Palette": the Marquee pairs hold WCAG contrast in
 * both themes. Read straight from 01-tokens.css so a token edit can't drift.
 */
const tokensPath = join(dirname(fileURLToPath(import.meta.url)), "..", "styles", "01-tokens.css");
const css = readFileSync(tokensPath, "utf8");

function block(selector) {
  const start = css.indexOf(`${selector} {`);
  assert.ok(start >= 0, `missing ${selector}`);
  const body = css.slice(start, css.indexOf("\n}", start));
  const vars = {};
  for (const [, name, value] of body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) vars[name] = value.trim();
  return vars;
}

function hex(vars, name) {
  const value = vars[name];
  assert.match(value ?? "", /^#[0-9a-f]{6}$/i, `${name} should be a hex colour, got ${value}`);
  return value;
}

function luminance(value) {
  const channels = [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const THEMES = {
  "lights-down": block('html[data-theme="lights-down"]'),
  "lights-up": block('html[data-theme="lights-up"]'),
};
const TEXT = ["--text", "--muted", "--accent-ink", "--danger", "--success", "--warning"];
const GROUNDS = ["--bg", "--surface-2", "--surface-raised"];

describe("Marquee token contrast (brand.md)", () => {
  for (const [theme, vars] of Object.entries(THEMES)) {
    it(`${theme}: every text colour is ≥ 4.5:1 on bg, surface-2 and raised`, () => {
      for (const text of TEXT) {
        for (const ground of GROUNDS) {
          const ratio = contrast(hex(vars, text), hex(vars, ground));
          assert.ok(ratio >= 4.5, `${theme} ${text} on ${ground} is ${ratio.toFixed(2)}`);
        }
      }
    });

    it(`${theme}: button text on the accent is ≥ 4.5:1`, () => {
      const ratio = contrast(hex(vars, "--accent-text"), hex(vars, "--accent"));
      assert.ok(ratio >= 4.5, `${theme} accent-text on accent is ${ratio.toFixed(2)}`);
    });

    it(`${theme}: the accent and field borders are ≥ 3:1 against bg`, () => {
      for (const name of ["--accent", "--border-field"]) {
        const ratio = contrast(hex(vars, name), hex(vars, "--bg"));
        assert.ok(ratio >= 3, `${theme} ${name} vs bg is ${ratio.toFixed(2)}`);
      }
    });
  }

  it("the default :root block matches Lights Down", () => {
    const root = block(":root");
    for (const name of ["--bg", "--accent", "--accent-ink", "--text"]) {
      assert.equal(root[name], THEMES["lights-down"][name], name);
    }
  });
});
