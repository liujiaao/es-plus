<template>
  <div class="tr-page" data-testid="two-routes-page">
    <header class="tr-hero">
      <span class="tr-eyebrow">{{ hero.eyebrow }}</span>
      <h1 data-testid="two-routes-title">{{ hero.title }}</h1>
      <p class="tr-lead">{{ hero.lead }}</p>
      <p class="tr-sub">{{ hero.sub }}</p>
      <ul class="tr-chips" aria-label="主题">
        <li v-for="chip in hero.chips" :key="chip" class="tr-chip">{{ chip }}</li>
      </ul>
      <div class="tr-actions">
        <router-link
          v-for="a in hero.actions"
          :key="a.to"
          :to="a.to"
          class="tr-btn"
          :class="{ 'tr-btn--primary': a.primary }"
        >
          {{ a.label }}
        </router-link>
      </div>
    </header>

    <section class="tr-section" aria-labelledby="tr-decision-title" data-testid="decision">
      <div class="tr-section-head">
        <h2 id="tr-decision-title">{{ decision.title }}</h2>
        <p>{{ decision.lead }}</p>
      </div>
      <div class="tr-table-wrap">
        <table class="tr-table">
          <thead>
            <tr>
              <th scope="col">你的需求</th>
              <th scope="col">推荐主路</th>
              <th scope="col">入口</th>
              <th scope="col">为什么</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in decision.rows" :key="row.need">
              <th scope="row">{{ row.need }}</th>
              <td>
                <span class="tr-rec" :class="{ 'tr-rec--na': row.recommend === '不适用' }">{{ row.recommend }}</span>
              </td>
              <td>
                <router-link :to="row.route" class="tr-link">
                  {{ row.recommend === '不适用' ? '看边界' : '打开入口' }}<span aria-hidden="true"> →</span>
                </router-link>
              </td>
              <td class="tr-muted">{{ row.note }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="tr-section" aria-labelledby="tr-tracks-title" data-testid="tracks">
      <div class="tr-section-head">
        <h2 id="tr-tracks-title">两张主卡：各管什么</h2>
        <p>标准页面与多区块页面不是二选一。先看输入、产物与修改方式，再决定把哪个放进你的工程。</p>
      </div>
      <div class="tr-tracks">
        <article
          v-for="track in tracks"
          :key="track.id"
          class="tr-track"
          :data-testid="'track-' + track.id"
        >
          <div class="tr-track-body">
            <span class="tr-track-eyebrow">{{ track.eyebrow }}</span>
            <h3>{{ track.title }}</h3>
            <p class="tr-track-tagline">{{ track.tagline }}</p>
            <ol class="tr-points">
              <li v-for="(point, index) in track.points" :key="point.title">
                <span class="tr-point-num" aria-hidden="true">{{ index + 1 }}</span>
                <div>
                  <strong>{{ point.title }}</strong>
                  <p>{{ point.text }}</p>
                </div>
              </li>
            </ol>
            <div class="tr-track-actions">
              <router-link
                v-for="cta in track.ctas"
                :key="cta.to"
                :to="cta.to"
                class="tr-btn tr-btn--sm"
                :class="{ 'tr-btn--primary': cta.primary }"
              >
                {{ cta.label }}
              </router-link>
            </div>
          </div>

          <figure v-if="track.image" class="tr-track-media">
            <img
              :src="track.image.src"
              :alt="track.image.alt"
              width="1600"
              height="1000"
              loading="lazy"
            />
            <figcaption>{{ track.image.caption }}</figcaption>
          </figure>

          <figure v-else-if="track.visual" class="tr-track-media tr-schematic">
            <div class="tr-tabs" role="presentation">
              <span
                v-for="(region, index) in track.visual.regions"
                :key="region.id"
                class="tr-tab"
                :class="{ 'is-active': index === 0 }"
              >
                {{ region.id }}
              </span>
            </div>
            <div class="tr-regions">
              <div v-for="region in track.visual.regions" :key="region.id" class="tr-region">
                <span class="tr-region-id">{{ region.id }}</span>
                <span
                  v-for="child in region.children"
                  :key="child.id"
                  class="tr-node"
                  :class="'tr-node--' + child.kind"
                >
                  {{ child.id }}
                  <em>{{ child.kind }}</em>
                </span>
              </div>
            </div>
            <div class="tr-legend" aria-hidden="true">
              <span class="tr-node tr-node--fragment">fragment</span>
              <span class="tr-node tr-node--component">component</span>
              <span class="tr-node tr-node--slot">slot</span>
            </div>
            <figcaption>{{ track.visual.caption }}</figcaption>
          </figure>
        </article>
      </div>
    </section>

    <section class="tr-section" aria-labelledby="tr-foundation-title" data-testid="foundation">
      <div class="tr-section-head">
        <h2 id="tr-foundation-title">{{ foundation.title }}</h2>
        <p>{{ foundation.lead }}</p>
      </div>
      <div class="tr-foundation-grid">
        <article v-for="item in foundation.items" :key="item.title" class="tr-foundation-card">
          <h3>{{ item.title }}</h3>
          <p>{{ item.text }}</p>
          <div class="tr-inline-links">
            <router-link v-for="link in item.links" :key="link.to" :to="link.to">
              {{ link.label }}<span aria-hidden="true"> →</span>
            </router-link>
          </div>
        </article>
      </div>
    </section>

    <section class="tr-section" aria-labelledby="tr-code-title" data-testid="code-compare">
      <div class="tr-section-head">
        <h2 id="tr-code-title">{{ code.title }}</h2>
        <p>{{ code.lead }}</p>
      </div>
      <div class="tr-code-grid">
        <article class="tr-code-card" data-testid="code-crud">
          <header class="tr-code-head">
            <h3>{{ code.crud.label }}</h3>
            <span class="tr-lang">{{ code.crud.language }}</span>
          </header>
          <pre tabindex="0" aria-label="整页 CRUD 意图 JSON"><code>{{ code.crud.code.join('\n') }}</code></pre>
          <p class="tr-note">{{ code.crud.note }}</p>
          <div class="tr-inline-links">
            <router-link v-for="link in code.crud.links" :key="link.to" :to="link.to">
              {{ link.label }}<span aria-hidden="true"> →</span>
            </router-link>
          </div>
        </article>
        <article class="tr-code-card" data-testid="code-composition">
          <header class="tr-code-head">
            <h3>{{ code.composition.label }}</h3>
            <span class="tr-lang">{{ code.composition.language }}</span>
          </header>
          <pre tabindex="0" aria-label="useComposition 手写组合页代码"><code>{{ code.composition.code.join('\n') }}</code></pre>
          <p class="tr-note">{{ code.composition.note }}</p>
          <div class="tr-inline-links">
            <router-link v-for="link in code.composition.links" :key="link.to" :to="link.to">
              {{ link.label }}<span aria-hidden="true"> →</span>
            </router-link>
          </div>
        </article>
      </div>
    </section>

    <section class="tr-section" aria-labelledby="tr-compare-title" data-testid="comparison">
      <div class="tr-section-head">
        <h2 id="tr-compare-title">{{ comparison.title }}</h2>
        <p>{{ comparison.lead }}</p>
      </div>
      <div class="tr-table-wrap">
        <table class="tr-table tr-compare">
          <thead>
            <tr>
              <th scope="col">维度</th>
              <th scope="col">整页 CRUD</th>
              <th scope="col">自由组合</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in comparison.rows" :key="row.dim">
              <th scope="row">{{ row.dim }}</th>
              <td>{{ row.crud }}</td>
              <td>{{ row.composition }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="tr-section" aria-labelledby="tr-paths-title" data-testid="paths">
      <div class="tr-section-head">
        <h2 id="tr-paths-title">{{ paths.title }}</h2>
        <p>{{ paths.lead }}</p>
      </div>
      <div class="tr-path-grid">
        <router-link v-for="item in paths.items" :key="item.to" :to="item.to" class="tr-path-card">
          <strong>{{ item.label }}</strong>
          <span class="tr-path-text">{{ item.text }}</span>
          <span class="tr-path-go">打开<span aria-hidden="true"> →</span></span>
        </router-link>
      </div>
    </section>

    <section class="tr-section tr-boundaries" aria-labelledby="tr-boundaries-title" data-testid="boundaries">
      <div class="tr-section-head">
        <h2 id="tr-boundaries-title">{{ boundaries.title }}</h2>
        <p>{{ boundaries.lead }}</p>
      </div>
      <ul class="tr-boundary-list">
        <li v-for="item in boundaries.items" :key="item">{{ item }}</li>
      </ul>
      <div class="tr-actions">
        <router-link
          v-for="link in boundaries.links"
          :key="link.to"
          :to="link.to"
          class="tr-btn tr-btn--sm"
        >
          {{ link.label }}
        </router-link>
      </div>
      <p class="tr-source">
        本页由单源 <code>docs/product/two-routes.json</code> 驱动；决策表、主卡、代码对照、路径与边界都在同一份数据里，
        修改后运行 <code>npm run site-data:gen</code> 同步。
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { PAGE_META, usePageMeta } from '@/utils/page-meta'
import TWO_ROUTES from '@/data/generated/two-routes.js'

const data = TWO_ROUTES as {
  hero: {
    eyebrow: string
    title: string
    lead: string
    sub: string
    chips: string[]
    actions: Array<{ label: string; to: string; primary?: boolean }>
  }
  decision: {
    title: string
    lead: string
    rows: Array<{ need: string; recommend: string; route: string; note: string }>
  }
  tracks: Array<{
    id: string
    eyebrow: string
    title: string
    tagline: string
    points: Array<{ title: string; text: string }>
    ctas: Array<{ label: string; to: string; primary?: boolean }>
    image?: { src: string; alt: string; caption: string }
    visual?: {
      layout: string
      regions: Array<{ id: string; children: Array<{ id: string; kind: string }> }>
      caption: string
    }
  }>
  foundation: {
    title: string
    lead: string
    items: Array<{ title: string; text: string; links: Array<{ label: string; to: string }> }>
  }
  code: {
    title: string
    lead: string
    crud: { label: string; language: string; code: string[]; note: string; links: Array<{ label: string; to: string }> }
    composition: { label: string; language: string; code: string[]; note: string; links: Array<{ label: string; to: string }> }
  }
  comparison: {
    title: string
    lead: string
    rows: Array<{ dim: string; crud: string; composition: string }>
  }
  paths: {
    title: string
    lead: string
    items: Array<{ label: string; to: string; text: string }>
  }
  boundaries: {
    title: string
    lead: string
    items: string[]
    links: Array<{ label: string; to: string }>
  }
}

const { hero, decision, tracks, foundation, code, comparison, paths, boundaries } = data
const meta = PAGE_META['two-routes']
usePageMeta(
  () =>
    meta ?? {
      title: '两条主线 · 整页 CRUD 与自由组合',
      description:
        '一份配置，两条主路：标准页面用整页 CRUD，多区块/自定义布局用自由组合；两条路共享三端渲染与可验证交付底座。',
    },
)
</script>

<style scoped>
.tr-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: var(--es-space-5) var(--es-space-5) var(--es-space-8);
  color: var(--es-text-primary);
}

.tr-hero {
  padding: var(--es-space-6) var(--es-space-5) var(--es-space-5);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-lg);
  background: linear-gradient(160deg, var(--es-brand-tint), var(--es-bg) 62%);
}

.tr-eyebrow {
  display: inline-block;
  padding: var(--es-space-1) var(--es-space-3);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-full);
  background: var(--es-bg);
  color: var(--es-brand-strong);
  font-size: var(--es-text-sm);
  font-weight: 600;
}

.tr-hero h1 {
  margin: var(--es-space-4) 0 var(--es-space-3);
  font-size: var(--es-text-32);
  line-height: var(--es-leading-tight);
  letter-spacing: -0.01em;
}

.tr-lead {
  margin: 0;
  max-width: 860px;
  font-size: var(--es-text-lg);
  line-height: var(--es-leading-relaxed);
  color: var(--es-text-regular);
}

.tr-sub {
  margin: var(--es-space-3) 0 0;
  max-width: 860px;
  font-size: var(--es-text-base);
  line-height: var(--es-leading-relaxed);
  color: var(--es-text-secondary);
}

.tr-chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin: var(--es-space-4) 0 0;
  padding: 0;
  list-style: none;
}

.tr-chip {
  padding: var(--es-space-1) var(--es-space-3);
  border-radius: var(--es-radius-full);
  background: var(--es-fill);
  color: var(--es-text-regular);
  font-size: var(--es-text-sm);
}

.tr-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-3);
  margin-top: var(--es-space-5);
}

.tr-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: var(--es-space-2) var(--es-space-4);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
  color: var(--es-text-primary);
  font-size: var(--es-text-base);
  font-weight: 500;
  text-decoration: none;
  transition:
    border-color var(--es-duration-base) var(--es-ease),
    color var(--es-duration-base) var(--es-ease),
    background var(--es-duration-base) var(--es-ease);
}

.tr-btn:hover {
  border-color: var(--es-brand-primary);
  color: var(--es-brand-strong);
}

.tr-btn--primary {
  border-color: var(--es-brand-strong);
  background: var(--es-brand-strong);
  color: var(--es-bg);
}

.tr-btn--primary:hover {
  border-color: var(--es-brand-strong);
  color: var(--es-bg);
  filter: brightness(1.06);
}

.tr-btn--sm {
  padding: var(--es-space-1) var(--es-space-3);
  font-size: var(--es-text-sm);
}

.tr-btn:focus-visible,
.tr-link:focus-visible,
.tr-inline-links a:focus-visible,
.tr-path-card:focus-visible,
.tr-track a:focus-visible {
  outline: 2px solid var(--es-brand-primary);
  outline-offset: 2px;
}

.tr-section {
  margin-top: var(--es-space-7);
}

.tr-section-head {
  margin-bottom: var(--es-space-4);
}

.tr-section-head h2 {
  margin: 0 0 var(--es-space-2);
  font-size: var(--es-text-2xl);
  line-height: var(--es-leading-snug);
}

.tr-section-head p {
  margin: 0;
  max-width: 860px;
  color: var(--es-text-secondary);
  line-height: var(--es-leading-relaxed);
}

.tr-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
}

.tr-table {
  width: 100%;
  min-width: 860px;
  border-collapse: collapse;
  font-size: var(--es-text-base);
  line-height: var(--es-leading-normal);
}

.tr-table th,
.tr-table td {
  padding: var(--es-space-3) var(--es-space-4);
  border-bottom: 1px solid var(--es-border-lighter);
  text-align: left;
  vertical-align: top;
}

.tr-table thead th {
  background: var(--es-table-header-bg);
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  font-weight: 600;
  white-space: nowrap;
}

.tr-table tbody tr:last-child th,
.tr-table tbody tr:last-child td {
  border-bottom: 0;
}

.tr-table tbody th {
  font-weight: 600;
  color: var(--es-text-primary);
}

.tr-rec {
  display: inline-block;
  padding: var(--es-space-1) var(--es-space-2);
  border-radius: var(--es-radius-xs);
  background: var(--es-brand-tint);
  color: var(--es-brand-strong);
  font-size: var(--es-text-sm);
  font-weight: 600;
  white-space: nowrap;
}

.tr-rec--na {
  background: var(--es-danger-tint);
  color: var(--es-danger-text);
}

.tr-muted {
  color: var(--es-text-secondary);
}

.tr-link {
  color: var(--es-brand-strong);
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;
}

.tr-link:hover {
  text-decoration: underline;
}

.tr-tracks {
  display: grid;
  gap: var(--es-space-5);
}

.tr-track {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  gap: var(--es-space-5);
  padding: var(--es-space-5);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-lg);
  background: var(--es-bg);
  box-shadow: var(--es-shadow-sm);
}

.tr-track-body {
  min-width: 0;
}

.tr-track-eyebrow {
  display: inline-block;
  padding: var(--es-space-1) var(--es-space-2);
  border-radius: var(--es-radius-xs);
  background: var(--es-info-tint);
  color: var(--es-info-text);
  font-size: var(--es-text-xs);
  font-weight: 600;
}

.tr-track-body h3 {
  margin: var(--es-space-2) 0 var(--es-space-2);
  font-size: var(--es-text-2xl);
}

.tr-track-tagline {
  margin: 0 0 var(--es-space-4);
  color: var(--es-text-regular);
  line-height: var(--es-leading-relaxed);
}

.tr-points {
  display: grid;
  gap: var(--es-space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}

.tr-points li {
  display: flex;
  gap: var(--es-space-3);
  align-items: flex-start;
}

.tr-point-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: var(--es-space-6);
  height: var(--es-space-6);
  border-radius: var(--es-radius-full);
  background: var(--es-brand-tint);
  color: var(--es-brand-strong);
  font-size: var(--es-text-sm);
  font-weight: 600;
}

.tr-points strong {
  display: block;
  margin-bottom: var(--es-space-1);
  font-size: var(--es-text-base);
}

.tr-points p {
  margin: 0;
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.tr-track-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin-top: var(--es-space-4);
}

.tr-track-media {
  min-width: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: var(--es-space-2);
}

.tr-track-media img {
  display: block;
  width: 100%;
  height: auto;
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
}

.tr-track-media figcaption {
  color: var(--es-text-secondary);
  font-size: var(--es-text-xs);
  line-height: var(--es-leading-normal);
}

.tr-schematic {
  justify-content: center;
  padding: var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg-subtle);
}

.tr-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
}

.tr-tab {
  padding: var(--es-space-1) var(--es-space-3);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
}

.tr-tab.is-active {
  border-color: var(--es-brand-primary);
  background: var(--es-brand-tint);
  color: var(--es-brand-strong);
  font-weight: 600;
}

.tr-regions {
  display: grid;
  gap: var(--es-space-3);
  margin-top: var(--es-space-3);
}

.tr-region {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--es-space-2);
  padding: var(--es-space-3);
  border: 1px dashed var(--es-border-strong);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
}

.tr-region-id {
  color: var(--es-text-tertiary);
  font-size: var(--es-text-xs);
  font-family: var(--es-font-mono);
}

.tr-node {
  display: inline-flex;
  align-items: baseline;
  gap: var(--es-space-1);
  padding: var(--es-space-1) var(--es-space-2);
  border-radius: var(--es-radius-xs);
  font-size: var(--es-text-sm);
  font-family: var(--es-font-mono);
}

.tr-node em {
  font-style: normal;
  font-size: var(--es-text-xs);
  opacity: 0.8;
  font-family: var(--es-font-sans);
}

.tr-node--fragment {
  background: var(--es-info-tint);
  color: var(--es-info-text);
}

.tr-node--component {
  background: var(--es-success-tint);
  color: var(--es-success-text);
}

.tr-node--slot {
  background: var(--es-warning-tint);
  color: var(--es-warning-text);
}

.tr-legend {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin-top: var(--es-space-3);
}

.tr-foundation-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  gap: var(--es-space-4);
}

.tr-foundation-card {
  padding: var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
}

.tr-foundation-card h3 {
  margin: 0 0 var(--es-space-2);
  font-size: var(--es-text-md);
}

.tr-foundation-card p {
  margin: 0;
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.tr-inline-links {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-3);
  margin-top: var(--es-space-3);
}

.tr-inline-links a {
  color: var(--es-brand-strong);
  font-size: var(--es-text-sm);
  font-weight: 500;
  text-decoration: none;
}

.tr-inline-links a:hover {
  text-decoration: underline;
}

.tr-code-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--es-space-4);
  align-items: start;
}

.tr-code-card {
  min-width: 0;
  padding: var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
}

.tr-code-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--es-space-2);
  margin-bottom: var(--es-space-3);
}

.tr-code-head h3 {
  margin: 0;
  font-size: var(--es-text-base);
}

.tr-lang {
  padding: var(--es-space-1) var(--es-space-2);
  border-radius: var(--es-radius-xs);
  background: var(--es-fill);
  color: var(--es-text-secondary);
  font-size: var(--es-text-xs);
  font-family: var(--es-font-mono);
  text-transform: uppercase;
}

.tr-code-card pre {
  margin: 0;
  padding: var(--es-space-3);
  overflow-x: auto;
  border: 1px solid var(--es-border-lighter);
  border-radius: var(--es-radius-sm);
  background: var(--es-code-bg);
  color: var(--es-text-primary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.tr-code-card code {
  font-family: var(--es-font-mono);
  white-space: pre;
}

.tr-note {
  margin: var(--es-space-3) 0 0;
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.tr-compare th[scope='row'] {
  width: 16%;
  white-space: nowrap;
}

.tr-compare td {
  width: 42%;
  color: var(--es-text-regular);
}

.tr-path-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: var(--es-space-3);
}

.tr-path-card {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-2);
  padding: var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
  color: var(--es-text-primary);
  text-decoration: none;
  transition:
    border-color var(--es-duration-base) var(--es-ease),
    box-shadow var(--es-duration-base) var(--es-ease);
}

.tr-path-card:hover {
  border-color: var(--es-brand-primary);
  box-shadow: var(--es-shadow-sm);
}

.tr-path-card strong {
  font-size: var(--es-text-base);
}

.tr-path-text {
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.tr-path-go {
  margin-top: auto;
  color: var(--es-brand-strong);
  font-size: var(--es-text-sm);
  font-weight: 500;
}

.tr-boundaries {
  padding: var(--es-space-5);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-lg);
  background: var(--es-bg-subtle);
}

.tr-boundary-list {
  display: grid;
  gap: var(--es-space-2);
  margin: 0;
  padding-left: var(--es-space-5);
  color: var(--es-text-regular);
  font-size: var(--es-text-base);
  line-height: var(--es-leading-relaxed);
}

.tr-source {
  margin: var(--es-space-5) 0 0;
  padding-top: var(--es-space-4);
  border-top: 1px solid var(--es-border-lighter);
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.tr-source code {
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
}

@media (max-width: 960px) {
  .tr-track {
    grid-template-columns: minmax(0, 1fr);
  }

  .tr-code-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .tr-page {
    padding: var(--es-space-4) var(--es-space-4) var(--es-space-7);
  }

  .tr-hero {
    padding: var(--es-space-5) var(--es-space-4);
  }

  .tr-hero h1 {
    font-size: var(--es-text-26);
  }

  .tr-boundaries {
    padding: var(--es-space-4);
  }
}
</style>
