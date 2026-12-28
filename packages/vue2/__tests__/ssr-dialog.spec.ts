import { describe, expect, it } from "vitest";
import Vue from "vue";
import { createRenderer } from "vue-server-renderer";
import EsDialog from "../src/components/es-dialog/component.vue";

/** D10 的 vue2 对照：服务端渲染时不应因 window 读取而崩。 */
const renderer = createRenderer();

const withoutWindow = async <T,>(fn: () => Promise<T>): Promise<T> => {
  const g = globalThis as Record<string, unknown>;
  const saved = g.window;
  g.window = undefined;
  try {
    return await fn();
  } finally {
    g.window = saved;
  }
};

const renderDialog = () =>
  withoutWindow(
    () =>
      new Promise<string>((resolve, reject) => {
        const app = new Vue({
          render: (h) =>
            h(EsDialog, {
              props: { visible: true, title: "SSR vue2 弹窗", maxHeight: "600px" },
              on: {},
            }),
        });
        renderer.renderToString(app, (err, html) => {
          if (err) reject(err);
          else resolve(html);
        });
      }),
  );

describe("D10 — EsDialog（vue2）SSR 安全性", () => {
  it("没有 window 时也能渲染出 HTML", async () => {
    const html = await renderDialog();
    expect(html.length).toBeGreaterThan(0);
  });

  it("SSR 输出不含 NaN / undefined 高度", async () => {
    const html = await renderDialog();
    expect(html).not.toContain("NaN");
    expect(html).not.toContain("undefinedpx");
  });
});
