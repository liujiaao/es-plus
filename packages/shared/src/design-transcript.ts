/**
 * `es-plus.design@1` —— 宿主视觉模型转写后的设计稿/截图结构化输入。
 *
 * 服务端**不接收图片、不做 OCR、不调用视觉模型**。宿主先把设计转写为文本与结构化
 * regions/controls/slots，再把本契约交给库：
 *   - 校验每个 label / evidence 都能在 source.text 中逐字找到；
 *   - 投影成候选 fields / layout / slots（`designTranscriptToCandidates`），
 *   - **不生成代码**、不推断 formtype；formtype / scene / intent 仍由宿主映射并经
 *     `validate_intent` / `coverage_report` 裁判。
 */
export const DESIGN_TRANSCRIPT_CONTRACT = 'es-plus.design@1' as const;

export const DESIGN_SOURCE_KINDS = ['figma', 'screenshot', 'wireframe', 'mixed'] as const;
export type DesignSourceKind = (typeof DESIGN_SOURCE_KINDS)[number];

export interface DesignControl {
  label: string;
  kind?: string;
  evidence?: string;
}

export interface DesignSlot {
  name: string;
  evidence?: string;
}

export interface DesignRegion {
  id: string;
  role?: string;
  label?: string;
  controls?: DesignControl[];
  slots?: DesignSlot[];
}

export interface DesignScreen {
  id: string;
  title?: string;
  regions: DesignRegion[];
}

export interface DesignTranscript {
  contract: typeof DESIGN_TRANSCRIPT_CONTRACT;
  source: { kind: DesignSourceKind; text: string; assetRefs?: string[] };
  screens: DesignScreen[];
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

/** 校验设计转写契约；返回结构/证据错误。不生成任何代码。 */
export function validateDesignTranscript(input: unknown): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!isRecord(input)) return { valid: false, errors: ['design transcript 必须是 JSON 对象'] };
  if (input.contract !== DESIGN_TRANSCRIPT_CONTRACT) {
    errors.push(`contract 必须是 ${DESIGN_TRANSCRIPT_CONTRACT}`);
  }
  const source = input.source;
  let text = '';
  if (!isRecord(source)) {
    errors.push('source 必须是对象');
  } else {
    if (!DESIGN_SOURCE_KINDS.includes(source.kind as DesignSourceKind)) {
      errors.push(`source.kind 必须是 ${DESIGN_SOURCE_KINDS.join(' / ')}`);
    }
    if (typeof source.text !== 'string' || source.text.length === 0) {
      errors.push('source.text 必须是非空字符串（宿主转写文本）');
    } else {
      text = source.text;
    }
    if (source.assetRefs !== undefined && !Array.isArray(source.assetRefs)) {
      errors.push('source.assetRefs 必须是字符串数组');
    }
  }
  const screens = input.screens;
  if (!Array.isArray(screens) || screens.length === 0) {
    errors.push('screens 必须是非空数组');
    return { valid: false, errors };
  }
  const checkQuote = (value: unknown, path: string, label: unknown) => {
    if (value === undefined) return;
    if (typeof value !== 'string' || value.length === 0) {
      errors.push(`${path} 必须是非空字符串`);
      return;
    }
    if (!text.includes(value)) {
      errors.push(`${path} 未在 source.text 中逐字出现：「${value}」`);
    }
    if (typeof label !== 'string' || label.length === 0) {
      errors.push(`${path} 需要非空 label`);
    }
  };
  screens.forEach((screen, i) => {
    const sp = `screens[${i}]`;
    if (!isRecord(screen)) {
      errors.push(`${sp} 必须是对象`);
      return;
    }
    if (typeof screen.id !== 'string' || screen.id.length === 0) errors.push(`${sp}.id 必须非空`);
    if (!Array.isArray(screen.regions)) {
      errors.push(`${sp}.regions 必须是数组`);
      return;
    }
    screen.regions.forEach((region, j) => {
      const rp = `${sp}.regions[${j}]`;
      if (!isRecord(region)) {
        errors.push(`${rp} 必须是对象`);
        return;
      }
      if (typeof region.id !== 'string' || region.id.length === 0) errors.push(`${rp}.id 必须非空`);
      if (region.label !== undefined) checkQuote(region.label, `${rp}.label`, region.label);
      if (region.controls !== undefined) {
        if (!Array.isArray(region.controls)) errors.push(`${rp}.controls 必须是数组`);
        else
          region.controls.forEach((control, k) => {
            const cp = `${rp}.controls[${k}]`;
            if (!isRecord(control)) {
              errors.push(`${cp} 必须是对象`);
              return;
            }
            checkQuote(control.label, `${cp}.label`, control.label);
            if (control.evidence !== undefined) {
              checkQuote(control.evidence, `${cp}.evidence`, control.label);
            }
          });
      }
      if (region.slots !== undefined) {
        if (!Array.isArray(region.slots)) errors.push(`${rp}.slots 必须是数组`);
        else
          region.slots.forEach((slot, k) => {
            const slp = `${rp}.slots[${k}]`;
            if (!isRecord(slot)) {
              errors.push(`${slp} 必须是对象`);
              return;
            }
            if (typeof slot.name !== 'string' || slot.name.length === 0) {
              errors.push(`${slp}.name 必须非空`);
            }
            if (slot.evidence !== undefined) {
              checkQuote(slot.evidence, `${slp}.evidence`, slot.name);
            }
          });
      }
    });
  });
  return { valid: errors.length === 0, errors };
}

export interface DesignCandidates {
  screens: Array<{
    id: string;
    title?: string;
    regions: Array<{
      id: string;
      role?: string;
      label?: string;
      fields: Array<{ label: string; kind?: string; evidence?: string }>;
      slots: Array<{ name: string; evidence?: string }>;
    }>;
  }>;
}

/** 设计转写 → 候选 fields / slots；不做 formtype / scene / code 推断。 */
export function designTranscriptToCandidates(input: DesignTranscript): DesignCandidates {
  return {
    screens: input.screens.map((screen) => ({
      id: screen.id,
      ...(screen.title ? { title: screen.title } : {}),
      regions: screen.regions.map((region) => ({
        id: region.id,
        ...(region.role ? { role: region.role } : {}),
        ...(region.label ? { label: region.label } : {}),
        fields: (region.controls ?? []).map((c) => ({
          label: c.label,
          ...(c.kind ? { kind: c.kind } : {}),
          ...(c.evidence ? { evidence: c.evidence } : {}),
        })),
        slots: (region.slots ?? []).map((s) => ({
          name: s.name,
          ...(s.evidence ? { evidence: s.evidence } : {}),
        })),
      })),
    })),
  };
}
