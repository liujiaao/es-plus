import { describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import EsTable from "../src/components/es-table/src/component.vue";

vi.mock("ant-design-vue", () => ({
  Table: {
    name: "ATable",
    template: '<div class="mock-table"><slot name="bodyCell" :column="{}" :text="{}" :record="{}" :index="0" /></div>',
    props: ["columns", "dataSource", "rowKey", "pagination", "loading", "bordered", "size", "showHeader", "rowSelection", "rowClassName", "customRow", "scroll", "sortDirections", "locale"],
  },
  Pagination: { name: "APagination", template: '<div class="mock-pagination" />', props: ["current", "pageSize", "total", "showSizeChanger", "showQuickJumper", "pageSizeOptions", "size", "showTotal"] },
  Spin: { name: "ASpin", template: '<div class="mock-spin"><slot /></div>', props: ["spinning", "tip"] },
  ConfigProvider: { name: "AConfigProvider", template: '<div class="mock-config"><slot /></div>', props: ["locale"] },
  Button: { name: "AButton", template: '<button class="mock-btn"><slot /></button>', props: ["type", "size", "loading", "disabled"] },
  Tooltip: { name: "ATooltip", template: '<div class="mock-tooltip"><slot /></div>', props: ["title", "placement"] },
}));

const mountTable = (props: Record<string, unknown> = {}) =>
  mount(EsTable, {
    props: {
      dataSource: [],
      columns: [{ prop: "name", label: "姓名" }],
      ...props,
    },
  });

describe("loading 时序 parity（antdv）", () => {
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
    expect(wrapper.find(".table_containers").attributes("aria-busy")).toBe("true");

    resolveSecond({ total: 1, rows: [{ name: "b" }] });
    await second;
    await flushPromises();
    expect(wrapper.find(".table_containers").attributes("aria-busy")).toBe("false");

    resolveFirst({ total: 1, rows: [{ name: "a" }] });
    await first;
    await flushPromises();
    expect(wrapper.find(".table_containers").attributes("aria-busy")).toBe("false");
  });
});
