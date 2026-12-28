import { describe, expect, it, vi } from "vitest";
import { createSSRApp, defineComponent, h } from "vue";
import { renderToString } from "@vue/server-renderer";

/**
 * D10 的 antdv 对照：隔离我们自己的组件逻辑与 window 读取。
 *
 * 注意：ant-design-vue 4 的 a-modal 使用 CSS-in-JS（dynamicCSS），在没有 window/document
 * 的 Node 环境里会在库内部抛错。因此这里用轻量 mock 替换 Modal/Drawer/Button/Space/Spin，
 * 只验证 EsDialog 自身不触碰 window；真实 antdv SSR 仍受上游库限制（见 README 的 SSR 边界）。
 */
vi.mock("ant-design-vue", async (importOriginal) => {
  const actual = await importOriginal<typeof import("ant-design-vue")>();
  const slotHost = (name: string, tag = "div") =>
    defineComponent({
      name,
      setup(_, { slots }) {
        return () => h(tag, [slots.title?.(), slots.default?.(), slots.footer?.()]);
      },
    });
  return {
    ...actual,
    Modal: slotHost("AModalMock"),
    Drawer: slotHost("ADrawerMock"),
    Button: slotHost("AButtonMock", "button"),
    Space: slotHost("ASpaceMock"),
    Spin: slotHost("ASpinMock"),
  };
});

import EsDialog from "../src/components/es-dialog/src/component.vue";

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
  renderToString(
    createSSRApp(
      defineComponent({
        setup() {
          return () =>
            h(
              EsDialog,
              { visible: true, title: "SSR antdv 弹窗", maxHeight: "600px" } as never,
              () => h("div", "content"),
            );
        },
      }),
    ),
  );

describe("D10 — EsDialog（antdv）自身的 SSR 安全性", () => {
  it("没有 window 时也能渲染出 HTML", async () => {
    const html = await withoutWindow(renderDialog);
    expect(typeof html).toBe("string");
    expect(html.length).toBeGreaterThan(0);
  });

  it("SSR 输出不含 NaN / undefined 高度", async () => {
    const html = await withoutWindow(renderDialog);
    expect(html).not.toContain("NaN");
    expect(html).not.toContain("undefinedpx");
  });
});
