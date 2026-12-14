<template>
  <!--
    Playground（S15）—— es-pc 版。

    为什么嵌主站：Playground 的运行时依赖主站的 Element Plus 组件与 monaco 编辑器；
    本站是 Ant Design Vue，把整套 Playground 搬过来等于维护第二份运行时。
    所以用 iframe 嵌主站并带 \`?renderer=antdv\`，同时把「配置三端通用」写清楚。

    iframe 的替代方案（StackBlitz 模板）留给「读者要改代码」的场景。
  -->
  <div class="playground-embed">
    <h1>Playground</h1>
    <p class="embed-note">
      下面的演练场运行在<strong>主文档站</strong>（Vue 3 + Element Plus 运行时）。
      配置本身<strong>三端通用</strong> —— 同一份 JSON 在 Ant Design Vue 上换的只是渲染包；
      Playground 展示的是运行效果，配置字段与本站完全一致。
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

<script setup>
// ?renderer= 让主站知道读者来自哪一端（主站 Playground 会把它显示在标题旁）
const src = 'https://main.esplus-ai.com/#/playground?renderer=antdv'
</script>

<style scoped>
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
