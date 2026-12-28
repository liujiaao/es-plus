import { describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { ElTable, ElTableColumn, ElPagination, ElButton, ElConfigProvider } from "element-plus";
import EsTable from "../src/components/es-table/src/component.vue";

vi.stubGlobal(
  "ResizeObserver",
  vi.fn().mockImplementation(() => ({ observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() })),
);

const mountTable = (props: Record<string, unknown> = {}) =>
  mount(EsTable, {
    props: {
      dataSource: [],
      columns: [{ prop: "name", label: "姓名" }],
      ...props,
    },
    global: {
      components: { ElTable, ElTableColumn, ElPagination, ElButton, ElConfigProvider },
    },
  });

describe("loading 时序 parity（vue3）", () => {
  it("旧请求的响应不得提前收起最新请求的 loading", async () => {
    let resolveFirst!: (v: unknown) => void;
    let resolveSecond!: (v: unknown) => void;
    const httpRequest = vi
      .fn()
      .mockImplementationOnce(() => new Promise((r) => (resolveFirst = r)))
      .mockImplementationOnce(() => new Promise((r) => (resolveSecond = r)));
    const wrapper = mountTable({
      options: {
        httpRequest,
        apiParams: { url: "/api/list" },
        isInitRun: false,
        configTableOut: { total: "total", tableData: "rows" },
      },
    });
    const table = wrapper.vm as unknown as { httpRequestInstance: () => Promise<unknown> };
    const first = table.httpRequestInstance();
    const second = table.httpRequestInstance();
    await flushPromises();
    expect(wrapper.find(".page-loading-con").attributes("aria-busy")).toBe("true");

    resolveSecond({ total: 1, rows: [{ name: "b" }] });
    await second;
    await flushPromises();
    expect(wrapper.find(".page-loading-con").attributes("aria-busy")).toBe("false");

    resolveFirst({ total: 1, rows: [{ name: "a" }] });
    await first;
    await flushPromises();
    expect(wrapper.find(".page-loading-con").attributes("aria-busy")).toBe("false");
  });
});
