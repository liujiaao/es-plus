<template>
  <!-- id + tabindex 是 skip link 的落点：没有 tabindex，浏览器只会滚到这里，
       焦点仍留在链接上，再按 Tab 又回到导航。 -->
  <main id="es-main" tabindex="-1" class="app-content">
    <!-- 发布态横幅：主站顶栏是 fixed，放在 App.vue 的 header 之前会被盖住；放进 main（固定头的避让
         padding 之内）后位于页头下方、随正文滚动，三站都能看见。 -->
    <ReleaseBanner />
    <div class="content-wrapper">
      <slot />
    </div>
  </main>
</template>

<script setup>
import ReleaseBanner from './ReleaseBanner.vue'
</script>

<style lang="scss" scoped>
@use '../../styles/breakpoints' as bp;

/* flex: 1 让正文吃掉剩余高度，页脚贴底；min-height 交给外层 .app-wrapper，
   这里再写一次 100vh 会把页脚又推出视口一屏（路线图 1.8）。 */
.app-content {
  flex: 1 1 auto;
  margin-left: var(--es-sidebar-width);
  padding-top: var(--header-height);
  background-color: var(--bg-color-page);
}

/* 横向留白由各页面自行控制（文本页留白，Home 等落地页需全屏出血），
   这里保持 0，只负责固定头部的顶部避让与外壳最大宽度居中。
   1400 → var(--es-layout-max)：与另两站同一条外壳上限（docs/theme/docs-layout.css）。 */
.content-wrapper {
  max-width: var(--es-layout-max);
  margin: 0 auto;
  padding: 0;
}

// 与 AppHeader / AppSidebar 同一切换点：侧栏收起为抽屉时，正文立刻放掉左缩进
@media (max-width: bp.$nav-collapse) {
  .app-content {
    margin-left: 0;
  }
}
</style>
