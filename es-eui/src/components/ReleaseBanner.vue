<template>
  <div v-if="open" class="release-banner" role="note" aria-label="发布态提示">
    <div class="release-banner-inner">
      <strong class="release-banner-tag">发布态</strong>
      <span class="release-banner-text">
        发布态：master 未发布（{{ checkedAt }}） · npm latest：{{ versionLine }} · {{ toolsLine }} 当前已发布 · 本次 shared 2.2.1 尚未随 npm 发布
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
      const keyPackages = ['@es-plus/shared', '@es-plus/mcp-server', '@es-plus/vue3', '@es-plus/core', '@es-plus/vue2']
      return keyPackages
        .filter((pkg) => published[pkg])
        .map((pkg) => pkg.replace('@es-plus/', '') + ' ' + published[pkg])
        .join(' · ')
    },
    checkedAt() {
      return releaseState?.checkedAt || ''
    },
    toolsLine() {
      const tools = releaseState?.publishedTools || {}
      return (tools.full ?? '?') + ' tools / ' + (tools.frontDoor ?? '?') + ' front-door'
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
  display: inline-flex;
  align-items: center;
  min-height: var(--es-space-5);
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
  /* 触控/指针目标 ≥24×24（a11y target-size）：原先 16×16，肉眼也偏小。 */
  min-width: var(--es-space-5);
  min-height: var(--es-space-5);
  border: 0;
  border-radius: var(--es-radius-xs);
  background: transparent;
  color: var(--es-text-secondary);
  cursor: pointer;
  font-size: var(--es-text-base);
  line-height: 1;
  padding: 0 var(--es-space-1);
}
.release-banner-close:hover {
  color: var(--es-text-primary);
  background: var(--es-fill);
}
.release-banner-close:focus-visible {
  outline: 2px solid var(--es-link);
  outline-offset: 2px;
}
</style>
