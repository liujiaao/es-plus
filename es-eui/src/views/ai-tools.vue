<template>
  <div class="ai-tools-page">
    <div class="container">
      <h1 class="content-title">{{ ai.title }}</h1>
      <p class="subtitle">{{ ai.subtitle }}</p>

      <div ref="codeHost">
      <template v-for="section in ai.sections">
        <section
          :key="section.id"
          class="ai-section"
        >
          <h2 class="content-subtitle">{{ section.title }}</h2>
          <p>{{ rendererize(section.intro) }}</p>
          <el-card
            v-for="(block, i) in section.codeBlocks"
            :key="i"
            class="code-block"
            shadow="never"
          >
            <!-- 代码块统一走共享实现（语言标签 + 行号 + 复制）：本页放的是 MCP 安装命令，
                 此前是裸 <pre>，恰恰是最需要「一键复制」的那一条不能复制。 -->
            <div class="code-host" v-html="blockHtml(block)" />
          </el-card>
          <p v-if="section.flow">AI 的协作流程：{{ section.flow }}</p>
          <p v-if="section.links">
            <template v-for="(link, i) in section.links">
              <a
                :key="link.href"
                :href="rendererize(link.href)"
                target="_blank"
                rel="noopener"
              >{{ link.label }}</a><span
                v-if="i < section.links.length - 1"
                :key="'sep' + i"
              >、</span>
            </template>。
          </p>
        </section>
      </template>
      </div>
    </div>
  </div>
</template>

<script>
// AI 工具链文案单一真源：由 scripts/sync-ai.mjs 从 docs/ai/ai-tools.json 分发，禁止手改本文件
import ai from '@/ai/ai-tools.json'
// 高亮配置与主站同一份（sync-highlight.mjs 分发）；只注册文档用到的语言
import { highlightCode } from '@/utils/highlight.mjs'
import { enhanceCodeBlocks, inferLang, renderCodeBlockHtml } from '@/utils/code-block.js'

export default {
  name: 'AiTools',
  data() {
    return {
      ai
    }
  },
  mounted() {
    // 事件委托绑在一个容器上（enhanceCodeBlocks 的契约）
    this.$nextTick(() => enhanceCodeBlocks(this.$refs.codeHost))
  },
  methods: {
    // 本站渲染器（Vue 2 + Element UI），替换单源中的 {renderer} 占位
    // 本站渲染器占位替换：{renderer} 是展示名，{target} 是生成器/CLI 认的 key。
    rendererize(text) {
      return text.replaceAll('{renderer}', 'vue2').replaceAll('{target}', 'vue2')
    },
    // 结构与主站/es-pc 同一份实现（docs/theme/code-block.js → sync-theme 分发）。
    // 不折叠：安装命令只有一两行。
    blockHtml(block) {
      return renderCodeBlockHtml({
        raw: this.rendererize(block.code),
        // 高亮后的内层 HTML；高亮失败返回空串，renderCodeBlockHtml 会退回转义纯文本
        highlighted: highlightCode(this.rendererize(block.code), block.lang || inferLang(block.code)),
        lang: block.lang || inferLang(block.code),
        title: block.title || '',
        collapsible: false
      })
    }
  }
}
</script>

<style scoped>
.ai-tools-page {
  padding: 40px 20px;
}

.container {
  max-width: 860px;
  margin: 0 auto;
}

.subtitle {
  font-size: 16px;
  color: #606266;
  line-height: 1.8;
}

.ai-section {
  margin: 32px 0;
}

.code-block {
  margin: 16px 0;
  background: #f6f8fa;
  border: 1px solid #e4e7ed;
}

.code-block pre {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  /* 卡片自己就是浅底（--es-doc-code-block-bg 同档的浅灰），这里不能沿用站点全局
   * `pre` 的深色终端底：深底 + 下面那条深灰文字色实测只有 1.46:1。让 pre 透明，
   * 由 el-card 提供底色。 */
  background: transparent;
}

.code-block code {
  font-family: 'SFMono-Regular', Consolas, monospace;
  font-size: 14px;
  color: #303133;
}

.ai-section p {
  line-height: 1.8;
  color: #606266;
}

.ai-section a {
  color: var(--es-brand-primary);
}
</style>
