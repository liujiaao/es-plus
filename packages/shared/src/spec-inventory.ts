/**
 * `es-plus.spec@1` —— 宿主从 PRD / 线框 / 设计转写抽取出的结构化规格清单。
 *
 * 设计原则（抽取在外、裁判在库）：
 *   - 本模块不做自然语言解析、不调用模型、不生成代码；
 *   - 宿主（人或宿主 LLM）把每页的 `scene + intent` 与来源证据填成 JSON；
 *   - 这里只做确定性校验：契约形状、evidence.quote 是否在 source.text 中逐字出现；
 *   - 页面分级仍交给 `classifyCoverage` / `validate_intent`（MCP 侧还会叠加前门 Zod 形状）。
 *
 * 这样既能支持多页 PRD 的 inventory，又不会把“PRD 直出”伪装成服务端能力。
 */
import { classifyCoverage, type CoverageReport } from './scene/coverage.js';

export const SPEC_INVENTORY_CONTRACT = 'es-plus.spec@1' as const;

export const SPEC_SOURCE_KINDS = ['prd', 'wireframe', 'design-transcript', 'mixed'] as const;
export type SpecSourceKind = (typeof SPEC_SOURCE_KINDS)[number];

export interface SpecEvidence {
  /** 指向 inventory 里字段的路径，例如 `/pages/0/surfaces/query/0/label`。 */
  path: string;
  /** 必须逐字来自 source.text 的原文引用。 */
  quote: string;
}

export interface SpecInventorySource {
  kind: SpecSourceKind;
  text: string;
  refs?: string[];
}

export interface SpecPage {
  name?: string;
  scene?: string;
  intent?: Record<string, unknown>;
  parts?: Array<{ scene?: string; intent?: Record<string, unknown>; evidence?: SpecEvidence[] }>;
  extensionPoints?: unknown[];
  hostCode?: unknown[];
  evidence?: SpecEvidence[];
  [key: string]: unknown;
}

export interface SpecInventory {
  contract: typeof SPEC_INVENTORY_CONTRACT;
  source: SpecInventorySource;
  pages: SpecPage[];
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

function checkEvidence(
  value: unknown,
  specText: string,
  path: string,
  errors: string[],
): void {
  if (value === undefined) return;
  if (!Array.isArray(value)) {
    errors.push(`${path}.evidence 必须是数组`);
    return;
  }
  value.forEach((raw, i) => {
    const itemPath = `${path}.evidence[${i}]`;
    if (!isRecord(raw)) {
      errors.push(`${itemPath} 必须是对象`);
      return;
    }
    if (typeof raw.path !== 'string' || raw.path.length === 0) {
      errors.push(`${itemPath}.path 必须是非空字符串`);
    }
    if (typeof raw.quote !== 'string' || raw.quote.length === 0) {
      errors.push(`${itemPath}.quote 必须是非空字符串`);
      return;
    }
    if (!specText.includes(raw.quote)) {
      errors.push(`${itemPath}.quote 未在 source.text 中逐字出现：「${raw.quote}」`);
    }
  });
}

/**
 * 校验 `es-plus.spec@1`。只做确定性结构/证据校验，不做意图形状与 label 逐字检查
 * （后者由 validate_intent / coverage_report 的 validatePart 负责）。
 */
export function validateSpecInventory(input: unknown): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!isRecord(input)) return { valid: false, errors: ['spec inventory 必须是 JSON 对象'] };
  if (input.contract !== SPEC_INVENTORY_CONTRACT) {
    errors.push(`contract 必须是 ${SPEC_INVENTORY_CONTRACT}（实际 ${JSON.stringify(input.contract)}）`);
  }
  const source = input.source;
  let specText = '';
  if (!isRecord(source)) {
    errors.push('source 必须是对象');
  } else {
    if (!SPEC_SOURCE_KINDS.includes(source.kind as SpecSourceKind)) {
      errors.push(`source.kind 必须是 ${SPEC_SOURCE_KINDS.join(' / ')}`);
    }
    if (typeof source.text !== 'string' || source.text.length === 0) {
      errors.push('source.text 必须是非空字符串（PRD / 线框转写原文）');
    } else {
      specText = source.text;
    }
    if (source.refs !== undefined && !Array.isArray(source.refs)) {
      errors.push('source.refs 必须是字符串数组');
    }
  }
  if (!Array.isArray(input.pages)) {
    errors.push('pages 必须是数组');
  } else {
    if (input.pages.length === 0) errors.push('pages 不能为空（至少一页）');
    input.pages.forEach((raw, i) => {
      const pagePath = `pages[${i}]`;
      if (!isRecord(raw)) {
        errors.push(`${pagePath} 必须是对象`);
        return;
      }
      checkEvidence(raw.evidence, specText, pagePath, errors);
      if (raw.parts !== undefined) {
        if (!Array.isArray(raw.parts)) {
          errors.push(`${pagePath}.parts 必须是数组`);
        } else {
          raw.parts.forEach((part, j) => {
            const partPath = `${pagePath}.parts[${j}]`;
            if (!isRecord(part)) {
              errors.push(`${partPath} 必须是对象`);
              return;
            }
            checkEvidence(part.evidence, specText, partPath, errors);
          });
        }
      }
    });
  }
  return { valid: errors.length === 0, errors };
}

/**
 * 把已校验的 spec inventory 交给 shared 的覆盖分级（不再重复 JSON 结构）。
 * 注意：CLI 侧没有前门 Zod 形状校验器；MCP `coverage_report` 仍会传入 validatePart。
 */
export function classifySpecInventory(inventory: SpecInventory): CoverageReport {
  return classifyCoverage({ pages: inventory.pages });
}
