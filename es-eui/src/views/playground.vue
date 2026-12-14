<template>
  <!--
    Playground（S15）—— es-eui 版。

    为什么要嵌主站而不是本站自建：Playground 的核心是**同一个配置运行起来**，
    而运行时依赖组件库。本站是 Vue 2 + Element UI，主站是 Vue 3 + Element Plus，
    两套 UI 库的交互组件无法在一份页面里共用（既有演进事实，不是取舍）。
    所以本站用 iframe 嵌主站的 Playground，并带上 \`?renderer=vue2\`：
    读者知道自己在看的是哪一端的运行时，配置本身三端通用。

    iframe 的替代方案（StackBlitz 模板）留给「读者要改代码」的场景，见页面下方链接。
  -->
  <div class="playground-embed">
    <h1>Playground</h1>
    <p class="embed-note">
      下面的演练场运行在<strong>主文档站</strong>（Vue 3 + Element Plus 运行时）。
      配置本身<strong>三端通用</strong> —— 同一份 JSON 在 Vue 2 + Element UI 上换的只是渲染包；
      Playground 展示的是运行效果，配置字段与本站完全一致。
    </p>
    <p class="embed-note">
      想改代码而不是改配置？用脚手架建一个本站渲染端的工程：
      <code>npm i @es-plus/vue2 element-ui</code>。
    </p>
    <iframe
      class="embed-frame"
      :src="src"
      title="ES-Plus Playground"
      loading="lazy"
      referrerpolicy="no-referrer"
    />
  </div>
</template>

<script>
export default {
  name: 'PlaygroundPage',
  data() {
    return {
      // ?renderer= 让主站知道读者来自哪一端（主站 Playground 会把它显示在标题旁）
      src: 'https://main.esplus-ai.com/#/playground?renderer=vue2'
    }
  }
}
</script>

<style lang="scss" scoped>
.playground-embed {
  max-width: 1200px;
  margin: 0 auto;
  padding: var(--es-space-4);
}
.embed-note {
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-normal);
}
.embed-frame {
  width: 100%;
  height: 78vh;
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-sm);
  background: var(--es-fill-light);
}
</style>
