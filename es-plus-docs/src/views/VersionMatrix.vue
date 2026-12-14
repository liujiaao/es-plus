<template>
  <!--
    版本支持策略（阶段 4 / WP-S5 · S29）。

    矩阵的每一格都从 `packages/*/package.json` 的 peerDependencies / engines **机械读取**
    （见 scripts/gen-version-matrix.mjs）—— 手写表格必然会随 peer 升级而过期，
    而过期的版本矩阵会让读者装上不兼容的组合，且不会有任何报错。
  -->
  <article class="guide-page version-matrix-page">
    <h1>版本支持策略</h1>
    <p class="vm-lead">
      各包的依赖版本范围由 <code>peerDependencies</code> 声明，本页由脚本从各包
      <code>package.json</code> 读取生成，**不是手写清单** —— 手写的版本矩阵一定会过期。
    </p>

    <h2>依赖矩阵</h2>
    <p class="vm-note">
      空白格 = 该包不声明这个依赖（不是「不支持」）。<code>peerDependencies</code> 的含义是
      「宿主项目必须自己装、且版本落在范围内」，ES-Plus 不会替你装它们。
    </p>
    <div class="vm-table-wrap">
      <table class="vm-table">
        <thead>
          <tr>
            <th>包</th>
            <th>当前版本</th>
            <th v-for="peer in peerNames" :key="peer">{{ peer }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.name">
            <td class="vm-pkg"><code>{{ row.name }}</code></td>
            <td class="vm-version">{{ row.version ? 'v' + row.version : '—' }}</td>
            <td v-for="peer in peerNames" :key="peer" class="vm-cell">
              <code v-if="row.peerDependencies[peer]">{{ row.peerDependencies[peer] }}</code>
              <span v-else class="vm-empty">—</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <h2>为什么这些范围不能再宽</h2>
    <ul class="vm-notes">
      <li v-for="row in rowsWithNotes" :key="row.name">
        <strong><code>{{ row.name }}</code></strong>
        <ul>
          <li v-for="note in row.notes" :key="note">{{ note }}</li>
        </ul>
      </li>
    </ul>

    <h2>Node 版本</h2>
    <p>
      <template v-if="nodeEngines.length">
        工具链包要求 Node <code>{{ nodeEngines.join(' / ') }}</code>。
      </template>
      <template v-else>运行时包不声明 <code>engines</code>（由宿主项目的构建工具决定）。</template>
    </p>

    <h2>弃用与兼容策略</h2>
    <ul class="vm-policy">
      <li>
        <strong>弃用周期</strong>：标记为 deprecated 的 API 至少保留**一个大版本**，
        期间继续工作并打运行时告警；移除时进 changelog 的「Breaking」小节。
      </li>
      <li>
        <strong>兼容别名</strong>：重命名的配置键保留旧名作为别名，别名与新名**同时**在本页与
        API 表里出现；别名期结束前至少经过一次 minor 版本。
      </li>
      <li>
        <strong>Vue 2 / Element UI 2.x</strong>：已 EOL，本库只做维护性更新，见
        <a href="#/guide/vue2-eol">Vue 2 支持周期</a>。
      </li>
      <li>
        <strong>UI 库大版本</strong>：<code>vxe-table</code> 的 major 与渲染端绑定
        （Vue 2 用 3.x、Vue 3 / Ant Design Vue 用 4.x），跨端共用配置时注意差异。
      </li>
    </ul>
  </article>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { usePageMeta } from '@/utils/page-meta'
import matrix from '@/data/generated/version-matrix.js'

usePageMeta('version-matrix')

const rows = matrix.rows
const peerNames = matrix.peerNames
const nodeEngines = matrix.nodeEngines
const rowsWithNotes = computed(() => rows.filter((r: { notes: string[] }) => r.notes.length > 0))
</script>

<style scoped>
.version-matrix-page {
  max-width: 1100px;
}
.vm-lead,
.vm-note {
  color: var(--es-text-secondary);
  line-height: var(--es-leading-relaxed);
}
.vm-table-wrap {
  overflow-x: auto;
  margin: var(--es-space-3) 0;
}
.vm-table {
  border-collapse: collapse;
  width: 100%;
  font-size: var(--es-text-sm);
}
.vm-table th,
.vm-table td {
  border: 1px solid var(--es-border-light);
  padding: var(--es-space-1) var(--es-space-2);
  text-align: left;
  vertical-align: top;
}
.vm-table th {
  background: var(--es-fill-light);
  font-weight: 600;
}
.vm-pkg code,
.vm-cell code {
  font-family: var(--es-font-mono);
}
.vm-version {
  white-space: nowrap;
}
.vm-empty {
  color: var(--es-text-tertiary);
}
.vm-notes > li,
.vm-policy > li {
  margin-bottom: var(--es-space-2);
  line-height: var(--es-leading-relaxed);
}
</style>
