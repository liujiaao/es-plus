import { describe, expect, it, vi } from "vitest";
import Vue from "vue";
import EsTable from "../src/components/es-table/component.vue";

function mountTable(props: Record<string, unknown> = {}): any {
  return new Vue({
    render: (h) =>
      h(EsTable as any, {
        props: {
          dataSource: [],
          columns: [{ prop: "name", label: "姓名" }],
          options: {},
          pagination: { current: 1, pageSize: 10, total: 0 },
          ...props,
        },
      }),
  }).$mount();
}

describe("loading 时序 parity（vue2）", () => {
  it("旧请求的响应不得提前收起最新请求的 loading", async () => {
    let resolveFirst!: (v: unknown) => void;
    let resolveSecond!: (v: unknown) => void;
    const httpRequest = vi
      .fn()
      .mockImplementationOnce(() => new Promise((r) => (resolveFirst = r)))
      .mockImplementationOnce(() => new Promise((r) => (resolveSecond = r)));
    const vm = mountTable({
      options: {
        httpRequest,
        apiParams: { url: "/api/list" },
        isInitRun: false,
        configTableOut: { total: "total", tableData: "rows" },
      },
    });
    await vm.$nextTick();
    const table = vm.$children[0];
    const first = table.httpRequestInstance();
    const second = table.httpRequestInstance();
    await vm.$nextTick();
    expect(vm.$el.querySelector(".page-loading-con")?.getAttribute("aria-busy")).toBe("true");

    resolveSecond({ total: 1, rows: [{ name: "b" }] });
    await second;
    await vm.$nextTick();
    expect(vm.$el.querySelector(".page-loading-con")?.getAttribute("aria-busy")).not.toBe("true");

    resolveFirst({ total: 1, rows: [{ name: "a" }] });
    await first;
    await vm.$nextTick();
    expect(vm.$el.querySelector(".page-loading-con")?.getAttribute("aria-busy")).not.toBe("true");
  });
});
