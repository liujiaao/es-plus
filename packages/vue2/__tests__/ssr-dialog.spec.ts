import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import Vue from "vue";
import EsDialog from "../src/components/es-dialog/component.vue";

const require = createRequire(import.meta.url);

/**
 * npm workspaces 会把 vue-server-renderer 提升到根 node_modules；它内部的
 * `require("vue")` 在 CI 会解析到根目录的 Vue 3（文档站依赖），而测试本身
 * 用的是 packages/vue2 下的 Vue 2。这里只在加载 renderer 时把它的 `vue`
 * 解析指回本测试的 Vue 2，避免把版本不匹配误报成组件 SSR 失败。
 * 这是测试环境的模块解析补丁，不改变宿主真实的 Vue 2 + vue-server-renderer 组合。
 */
const { createRenderer } = (() => {
  const Module = require("node:module") as {
    _load: (request: string, parent: { filename?: string } | undefined, isMain: boolean) => unknown;
  };
  const previousLoad = Module._load;
  Module._load = function (request, parent, isMain) {
    if (request === "vue" && parent?.filename?.includes("vue-server-renderer")) return Vue;
    return previousLoad.call(Module, request, parent, isMain);
  };
  try {
    return require("vue-server-renderer") as { createRenderer: () => { renderToString: Function } };
  } finally {
    Module._load = previousLoad;
  }
})();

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
