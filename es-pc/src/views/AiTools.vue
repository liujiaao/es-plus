<template>
  <div class="ai-tools-page">
    <h1>{{ ai.title }}</h1>
    <p class="subtitle" v-html="ai.subtitle"></p>

    <div ref="codeHost" class="ai-tools-body">
    <template v-for="section in ai.sections" :key="section.id">
      <a-divider />
      <section :id="section.id">
        <h2>{{ section.title }}</h2>
        <p>{{ rendererize(section.intro) }}</p>
        <!-- 代码块统一走共享实现（语言标签 + 行号 + 复制）：本页放的是 MCP 的一行安装命令，
             此前是裸 <pre>，恰恰是最需要「一键复制」的那一条不能复制。 -->
        <a-card v-for="(block, i) in section.codeBlocks" :key="i" class="code-block">
          <div class="code-host" v-html="blockHtml(block)" />
        </a-card>
        <p v-if="section.flow">AI 的协作流程：{{ section.flow }}</p>
        <p v-if="section.links">
          <template v-for="(link, i) in section.links" :key="link.href">
            <a :href="rendererize(link.href)" target="_blank">{{ link.label }}</a><span v-if="i < section.links.length - 1">、</span>
          </template>。
        </p>
      </section>
    </template>
    </div>
  </div>
</template>

<script setup>
// AI 工具链文案单一真源：由 scripts/sync-ai.mjs 从 docs/ai/ai-tools.json 分发，禁止手改本文件
import ai from '@/ai/ai-tools.json'
import { nextTick, onMounted, ref } from 'vue'
// 高亮配置与主站同一份（sync-highlight.mjs 分发）；只注册文档用到的语言
import { highlightCode } from '@/utils/highlight.mjs'
import { enhanceCodeBlocks, inferLang, renderCodeBlockHtml } from '@/utils/code-block.js'

// 本站渲染器（Ant Design Vue），替换单源中的 {renderer} 占位
/**
 * 本站渲染器占位替换：`{renderer}` 是展示名，`{target}` 是 target key
 * （生成器/CLI 认的那一个：vue3 / vue2 / antdv）。两者分开，是因为
 * 文案里"Ant Design Vue"与命令里的 `antdv` 不是同一个词。
 */
const rendererize = (text) =>
  text.replaceAll('{renderer}', 'antdv').replaceAll('{target}', 'antdv')

// 代码块结构与主站/es-eui 同一份实现（docs/theme/code-block.js → sync-theme 分发）。
// 本页代码块不折叠：安装命令只有一两行，折叠只会藏起内容。
// 事件委托绑在**一个容器**上（enhanceCodeBlocks 的契约），逐块注册回调没必要。
const codeHost = ref(null)
const blockHtml = (block) =>
  renderCodeBlockHtml({
    raw: rendererize(block.code),
    // 高亮后的内层 HTML；高亮失败返回空串，renderCodeBlockHtml 会退回转义纯文本
    highlighted: highlightCode(rendererize(block.code), block.lang || inferLang(block.code)),
    lang: block.lang || inferLang(block.code),
    title: block.title || '',
    collapsible: false,
  })

onMounted(() => nextTick(() => enhanceCodeBlocks(codeHost.value)))
</script>

<style scoped>
.ai-tools-page {
  max-width: 860px;
}

.subtitle {
  font-size: 16px;
  color: var(--es-text-secondary);
}

.code-block {
  margin: 16px 0;
  background: var(--es-doc-code-block-bg);
}

.code-block pre {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
}

.code-block code {
  font-family: 'SFMono-Regular', Consolas, monospace;
  font-size: 14px;
}

section p {
  color: var(--es-text-secondary);
  line-height: 1.8;
}

section a {
  color: var(--es-brand-primary);
}
</style>
