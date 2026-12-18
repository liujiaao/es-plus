<template>
  <div v-if="open" class="release-banner" role="note" aria-label="发布态提示">
    <div class="release-banner-inner">
      <strong class="release-banner-tag">发布态</strong>
      <span class="release-banner-text">
        发布态：main 未发布 · npm latest：{{ versionLine }} · 自由组合 / patch@1 / artifact@3 / verify_artifact 等尚未随 npm 发布
      </span>
      <router-link class="release-banner-link" to="/guide/installation">安装说明 →</router-link>
      <button class="release-banner-close" type="button" aria-label="关闭发布态提示" @click="open = false">×</button>
    </div>
  </div>
</template>

<script>
import releaseState from '@/data/generated/release-state.js'

export default {
  name: 'ReleaseBanner',
  data() {
    return { open: true }
  },
  computed: {
    versionLine() {
      const published = releaseState?.published || {}
      return Object.entries(published)
        .map(([pkg, ver]) => pkg.replace('@es-plus/', '') + ' ' + ver)
        .join(' · ')
    },
  },
}
</script>

<style scoped>
.release-banner {
  background: var(--es-info-tint);
  border-bottom: 1px solid var(--es-border);
  color: var(--es-text-regular);
}
.release-banner-inner {
  max-width: var(--es-landing-max);
  margin: 0 auto;
  padding: var(--es-space-2) var(--es-space-5);
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  font-size: var(--es-text-xs);
  line-height: var(--es-leading-relaxed);
}
.release-banner-tag {
  color: var(--es-accent-text);
  font-weight: 700;
}
.release-banner-text {
  flex: 1 1 auto;
  min-width: 240px;
}
.release-banner-link {
  color: var(--es-accent-text);
  text-decoration: none;
  white-space: nowrap;
}
.release-banner-link:hover {
  text-decoration: underline;
}
.release-banner-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--es-space-4);
  min-height: var(--es-space-4);
  border: 0;
  background: transparent;
  color: var(--es-text-secondary);
  cursor: pointer;
  font-size: var(--es-text-base);
  line-height: 1;
  padding: 0 var(--es-space-1);
}
</style>
