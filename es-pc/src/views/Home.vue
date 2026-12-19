<template>
  <div class="home-page">
    <div class="hero">
      <div class="hero-copy">
        <!-- 审计 P0-1：H1 此前是 40px 渐变裁切的品牌名，定位语缩成 20px 蓝字。
             现在 H1 只说「这是什么」，品牌名交给顶栏（另两站同构）。
             渐变字同时是 WCAG 问题：青端在白底只有 2.43:1。 -->
        <span class="hero-eyebrow">{{ brand.name }} · 配置层</span>
        <h1 class="hero-title">{{ brand.positioning }}</h1>
        <p class="hero-lead">{{ brand.slogan.subtitle }}</p>

      <!-- 首屏身份行（S23）：写明本站渲染端 + 包名 + 一行安装命令，减少装错渲染端 -->
      <div class="hero-identity">
        <span class="hero-identity-label">本站渲染端</span>
        <code class="hero-identity-pkg">@es-plus/adapter-antdv</code>
        <code class="hero-identity-install">npm i @es-plus/adapter-antdv ant-design-vue</code>
      </div>
        <p class="hero-desc">
          同一份配置 / 同一 pageSchema 在 Vue 2 + Element UI / Vue 3 + Element Plus / Vue 3 + Ant Design Vue 三端可运行；wrapper、事件与可用能力按端适配，视觉随组件库。
        </p>
        <div class="hero-renderer">
          <span class="renderer-badge">本站渲染器：Ant Design Vue</span>
        </div>
        <a-space :size="16">
          <a-button type="primary" size="large" data-track="cta-start" @click="$router.push('/guide')">
            <RocketOutlined /> 快速上手
          </a-button>
          <a-button size="large" @click="$router.push('/es-form')">
            <ThunderboltOutlined /> 浏览组件
          </a-button>
        </a-space>
      </div>

      <!-- 产品实拍（路线图 2.1 / 2.2）：首屏右侧是本站**真实渲染**的旗舰案例，
           不是插画、不是另一端的截图。图由 scripts/gen-product-shots.mjs 现拍，
           三站同一份字节（npm run product:sync），check:product-assets 守住尺寸与引用。 -->
      <figure class="hero-shot">
        <img
          :src="assetUrl('product/pc-flagship-approval-light.png')"
          alt="Ant Design Vue 渲染端实拍：合同审批工作台的查询区、数据表格与行内审批按钮"
          width="1800"
          height="1125"
          loading="eager"
        />
        <figcaption>
          本站渲染端实拍 ·
          <router-link to="/flagship-approval">合同审批工作台</router-link>
          —— 一份纯 JSON，0 个函数
        </figcaption>
      </figure>
    </div>

    <!-- 两条主线：本端完整示例入口（CRUD = EsCrudPage；组合 = AntDV 组合工作台） -->
    <div class="routes">
      <div class="routes-head">
        <h2 class="section-title">两条主线：整页 CRUD 与自由组合</h2>
        <p class="section-desc">
          标准列表页用配置；多区块/自定义布局用组合（本端 AntDV 已真实运行同一 OrderOps 生成页）。
        </p>
      </div>
      <a-row :gutter="[24, 24]">
        <a-col :xs="24" :md="12">
          <a-card class="route-card" hoverable>
            <h3 class="route-title">整页 CRUD</h3>
            <p class="route-desc">
              查询、表格、弹窗、动作、权限、i18n 由一份 StructuredCrudConfig 统一驱动；本端 11 个完整示例可抄。
            </p>
            <div class="route-links">
              <router-link to="/es-crud-page">完整示例 · EsCrudPage</router-link>
              <router-link to="/flagship-approval">旗舰案例 · 合同审批</router-link>
              <a href="https://main.esplus-ai.com/#/two-routes" target="_blank" rel="noopener">两条主线总览（主站）</a>
            </div>
          </a-card>
        </a-col>
        <a-col :xs="24" :md="12">
          <a-card class="route-card" hoverable>
            <h3 class="route-title">自由组合</h3>
            <p class="route-desc">
              同一份 OrderOps composition@4 intent 在本端生成 AntDV Page.vue 并真实运行；片段 + 图表组件 + slot + wires/guard。
            </p>
            <div class="route-links">
              <router-link to="/demos/composition">组合工作台 · AntDV 运行</router-link>
              <router-link to="/fragment-dashboard">片段拼装看板</router-link>
              <a href="https://main.esplus-ai.com/#/guide/composition" target="_blank" rel="noopener">组合指南（主站）</a>
            </div>
          </a-card>
        </a-col>
      </a-row>
    </div>

    <!-- 四个可验证承诺（文案单一真源 docs/brand/slogan.json） -->
    <div class="promises">
      <a-row :gutter="[24, 24]">
        <a-col :span="6" :xs="24" :sm="12" :md="6" v-for="p in brand.promises" :key="p.key">
          <a-card class="promise-card" hoverable>
            <h3 class="promise-title">{{ p.title }}</h3>
            <div class="promise-claim">{{ p.claim }}</div>
            <p class="promise-desc">{{ p.desc }}</p>
          </a-card>
        </a-col>
      </a-row>
    </div>

    <!-- L2 头号案例：零事件代码的 CRUD -->
    <div class="l2-case">
      <h2 class="section-title">头号案例 · 零事件代码的 CRUD</h2>
      <p class="section-desc">
        原生「查询 → 重置 → 翻页」要写 4 个事件函数，还容易踩「拿最新表单值」的坑。
        es-plus 用 <code>EsForm 嵌套 EsTable</code> + <code>triggerEvent: true</code>，
        把整条联动链路收敛为 <strong>0 行事件代码</strong>。
      </p>
      <!-- 两段代码来自品牌单源（docs/brand/one-config/*.vue），行数徽章是实测值 -->
      <CodeDiff
        left-title="传统写法（Element Plus）"
        right-title="ES-Plus 配置写法（Element Plus）"
        :left-lines="`${oneConfig.breakdown.native.totalLines} 行`"
        :right-lines="`${oneConfig.breakdown.esplus.totalLines} 行`"
        :left-code="oneConfig.code.native.text"
        :right-code="oneConfig.code.esplus.text"
      />
      <!-- 本站是 Ant Design Vue 渲染端，而品牌单源的对比样例用的是 Element Plus 语法。
           不写这句，访客会以为本站的「ES-Plus」样例就是 antdv 写法（此前正是如此）。 -->
      <p class="l2-note">
        两段样例都用 Element Plus 语法，比较的是「同一页面、同一功能范围」的代码量（品牌单源实测）。
        本站是 <strong>Ant Design Vue 渲染端</strong>：同一份配置语义可在
        <code>@es-plus/adapter-antdv</code> 上运行（包名/注册/wrapper 按端切换，能力差异见三端矩阵）——
        三端实际渲染效果见下方「三端同源，按端适配」。
      </p>
    </div>

    <!-- 三端通用：同一份 Schema 源码 + 三端渲染快照 -->
    <div class="tri-section">
      <h2 class="section-title">三端同源，按端适配</h2>
      <p class="section-desc">
        同一份配置 / 同一 pageSchema 在 Vue 2 / Vue 3 / Ant Design Vue 三端可运行；
        <strong>wrapper、事件与可用能力按端适配，视觉随组件库</strong> —— 不是「一致界面 / 只换一行 import」。
      </p>
      <TriRenderTabs />
    </div>

    <!-- AI 一句话生成 CRUD 入口（指向主站 AiCrud） -->
    <div class="ai-entry">
      <a-card class="ai-entry-card" hoverable @click="openAiCrud">
        <div class="ai-entry-content">
          <h3>AI 一句话生成 CRUD</h3>
          <p>在 Claude Code / Cursor 里说一句话，生成可编译的三端通用 CRUD 页面。在线体验见主站 AiCrud。</p>
        </div>
      </a-card>
    </div>

    <a-divider />

    <div class="features">
      <h2 class="section-title">核心特性</h2>
      <a-row :gutter="[24, 24]">
        <a-col :span="8" :xs="24" :sm="12" :md="8" v-for="item in features" :key="item.title">
          <a-card class="feature-card" hoverable>
            <div class="feature-icon">
              <component :is="item.icon" />
            </div>
            <h3>{{ item.title }}</h3>
            <p>{{ item.desc }}</p>
          </a-card>
        </a-col>
      </a-row>
    </div>

    <a-divider />

    <!-- ES-Plus 配置化组件 -->
    <div class="es-plus-intro">
      <h2 class="section-title">ES-Plus 配置化组件</h2>
      <p class="section-desc">
        基于 <code>@es-plus/adapter-antdv</code> 适配器，使用 <strong>JSON 配置</strong> 即可驱动 Ant Design Vue
        表单、表格、弹窗和 CRUD 页面。<strong>同一份 Schema 跨 UI 框架复用</strong>（Element Plus / Ant Design Vue）。
      </p>
      <a-row :gutter="[16, 16]">
        <a-col :span="6" :xs="12" :sm="8" :md="6" v-for="comp in esPlusComps" :key="comp.name">
          <a-card hoverable class="esplus-comp-card" @click="$router.push(comp.route)">
            <div class="esplus-comp-name">{{ comp.name }}</div>
            <div class="esplus-comp-desc">{{ comp.desc }}</div>
          </a-card>
        </a-col>
      </a-row>
    </div>

    <a-divider />

    <div class="tech-stack">
      <h2 class="section-title">技术栈</h2>
      <a-row :gutter="[16, 16]">
        <a-col :span="6" :xs="12" :sm="8" :md="6" v-for="tech in techs" :key="tech.name">
          <a-card size="small" class="tech-card">
            <div class="tech-name">{{ tech.name }}</div>
            <div class="tech-ver">{{ tech.version }}</div>
          </a-card>
        </a-col>
      </a-row>
    </div>

    <a-divider />

    <!-- 适用 / 不适用（S24）：与另两站同一份单源 docs/product/fit-guide.json -->
    <div class="fit-guide">
      <h2 class="section-title">{{ fitGuide.title }}</h2>
      <p class="fit-guide-lead">{{ fitGuide.lead }}</p>
      <a-row :gutter="16">
        <a-col :xs="24" :md="12">
          <a-card class="fit-card fit-card--yes" :title="'适合'">
            <ul>
              <li v-for="item in fitGuide.fit" :key="item.title">
                <strong>{{ item.title }}</strong>
                <span>{{ item.detail }}</span>
              </li>
            </ul>
          </a-card>
        </a-col>
        <a-col :xs="24" :md="12">
          <a-card class="fit-card fit-card--no" :title="'不适合'">
            <ul>
              <li v-for="item in fitGuide.notFit" :key="item.title">
                <strong>{{ item.title }}</strong>
                <span>{{ item.detail }}</span>
              </li>
            </ul>
          </a-card>
        </a-col>
      </a-row>
    </div>

    <div class="quick-start">
      <h2 class="section-title">快速开始</h2>
      <a-card class="code-card">
        <pre><code># 安装依赖
npm install @es-plus/adapter-antdv @es-plus/core ant-design-vue @ant-design/icons-vue

# 在 main.js 中注册
import ESPlus from '@es-plus/adapter-antdv'
import '@es-plus/adapter-antdv/dist/style.css'

app.use(ESPlus, {
  globalProperties: true,
  permission: (value) => true,
})

# 启动开发服务器
cd es-pc && npm run dev

# 构建生产版本
npm run build</code></pre>
      </a-card>
    </div>
  </div>
</template>

<script setup>
import { h } from 'vue'
// 适用/不适用卡片：单源 docs/product/fit-guide.json（三站同一份）
import fitGuide from '@/data/generated/fit-guide.js'
import {
  RocketOutlined,
  ThunderboltOutlined,
  DeploymentUnitOutlined,
  FileSearchOutlined,
  CodeOutlined,
  RobotOutlined,
  ApiOutlined,
  InteractionOutlined,
} from '@ant-design/icons-vue'
// 品牌文案单一真源：由 scripts/sync-brand.mjs 从 docs/brand/slogan.json 分发，禁止手改本文件
import brand from '@/brand/slogan.json'
import { assetUrl } from '@/utils/asset-url.js'
import { ADAPTER_ANTDV_VERSION, CORE_VERSION } from '@/utils/versions'
import CodeDiff from '@/components/CodeDiff.vue'
// 「一份配置」对比的实测数据（单源 docs/brand/one-config-diff.json，由 gen-one-config-diff.mjs 生成）
import oneConfig from '@/brand/one-config-diff.json'
import TriRenderTabs from '@/components/TriRenderTabs.vue'

const openAiCrud = () => {
  window.open('https://main.esplus-ai.com/#/ai-crud', '_blank')
}

const features = [
  // 数字不手写：直接引用品牌单源的 claim（此前这里写的是 77%，与主站 76.5% 冲突）
  { title: 'JSON 配置驱动', desc: `通过 formItemList / columns / schema 即可生成完整页面；${brand.promises.find((p) => p.key === 'one-config')?.claim ?? '模板与事件胶水代码减少 76.5%'}（口径与源码见主文档站「一份配置」一节）`, icon: DeploymentUnitOutlined },
  { title: '跨框架复用', desc: '同一份 Schema 可在 Element Plus / Ant Design Vue 之间复用，降低迁移成本', icon: InteractionOutlined },
  { title: 'AI 代码生成', desc: '配套 CLI 与 MCP Server（详见主文档站），支持从自然语言或配置直接生成可编译页面', icon: RobotOutlined },
  { title: '表单表格联动', desc: 'triggerEvent 自动联动查询/重置/分页，无需手写事件回调', icon: FileSearchOutlined },
  { title: '命令式弹窗', desc: 'useDialog 编程式调用弹窗，支持嵌套、拖拽、全屏、自定义渲染', icon: CodeOutlined },
  { title: 'Vue 2 / Vue 3 兼容', desc: '提供 @es-plus/vue2 / @es-plus/vue3 / adapter-antdv 三套渲染包', icon: ApiOutlined },
]

const esPlusComps = [
  { name: 'EsForm', desc: '动态表单 · 16 种控件 · JSON 驱动', route: '/es-form' },
  { name: 'EsTable', desc: '动态表格 · 分页排序 · 自定义渲染', route: '/es-table' },
  { name: 'EsDialog', desc: '动态弹窗 · 命令式API · 表单/表格弹窗', route: '/es-dialog' },
  { name: 'EsCrudPage', desc: 'CRUD编排 · 多弹窗 · 权限控制', route: '/es-crud-page' },
]

const techs = [
  { name: 'Vue', version: '3.5+' },
  { name: 'Vite', version: '6.3+' },
  { name: 'Ant Design Vue', version: '4.2+' },
  { name: 'Vue Router', version: '4.5+' },
  { name: '@es-plus/adapter-antdv', version: ADAPTER_ANTDV_VERSION },
  { name: '@es-plus/core', version: CORE_VERSION },
]

// ── L2 头号案例「零事件代码的 CRUD」并排 diff 内容 ──
// 首页不再内联节选伪代码（旧的节选带「...」省略，配的 ~250/~30 行徽章其实是
// CodeDiff 的默认 prop，与任何真实代码都对不上）：完整两版源码与实测行数来自品牌单源，
// 单源文件是 docs/brand/one-config/{native,esplus}.vue —— 同一页面、同一功能范围，无省略号。
</script>

<style scoped>
/* 首屏两列：左「价值 + 主 CTA」，右「产品实拍」（路线图 2.1 的 T1 结构）。
   窄屏回落成单列、居中 —— 图仍在首屏内，只是排到文案下面。 */
.hero {
  display: grid;
  grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);
  align-items: center;
  gap: 48px;
  text-align: left;
  padding: 48px 0 32px;
}

.hero-copy {
  min-width: 0;
}

.hero-shot {
  margin: 0;
  border: 1px solid var(--es-border-light);
  border-radius: 12px;
  overflow: hidden;
  background: var(--es-bg);
  box-shadow: var(--es-shadow-md);
}

.hero-shot img {
  display: block;
  width: 100%;
  height: auto;
}

.hero-shot figcaption {
  padding: 10px 14px;
  border-top: 1px solid var(--es-border-lighter);
  font-size: 13px;
  color: var(--es-text-secondary);
}

.hero-shot figcaption a {
  color: var(--es-brand-strong);
  text-decoration: none;
}

.hero-shot figcaption a:hover {
  text-decoration: underline;
}

@media (max-width: 1023px) {
  .hero {
    grid-template-columns: 1fr;
    gap: 28px;
    text-align: center;
  }

  .hero-desc {
    margin-left: auto;
    margin-right: auto;
  }
}

.hero-eyebrow {
  display: inline-block;
  margin-bottom: 12px;
  font-size: var(--es-text-sm);
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--es-accent-text);
}

.hero-title {
  margin: 0 0 12px;
  font-size: var(--es-text-4xl);
  line-height: var(--es-leading-tight);
  letter-spacing: -0.02em;
  font-weight: 700;
  color: var(--es-text-primary);
}

.hero-lead {
  margin: 0 0 8px;
  font-size: var(--es-text-lg);
  font-weight: 500;
  color: var(--es-text-regular);
}

.hero-renderer {
  margin-bottom: 28px;
}

.renderer-badge {
  display: inline-block;
  padding: 4px 14px;
  font-size: 13px;
  font-weight: 500;
  color: var(--es-brand-strong);
  background: var(--es-brand-primary-light);
  border: 1px solid var(--es-border-light);
  border-radius: 20px;
}

.hero-desc {
  font-size: 17px;
  color: var(--es-text-secondary);
  margin-bottom: 32px;
  max-width: 640px;
  line-height: 1.8;
}

.promises {
  max-width: 1080px;
  margin: 0 auto 32px;
}

.promise-card {
  text-align: center;
  border-radius: 12px;
  height: 100%;
  border: 1px solid var(--es-border-lighter);
}

.promise-title {
  margin: 0 0 8px;
  font-size: 20px;
  font-weight: 700;
  color: var(--es-text-primary);
}

.promise-claim {
  display: inline-block;
  margin-bottom: 12px;
  padding: 4px 14px;
  font-size: 13px;
  font-weight: 600;
  color: var(--es-accent-text);
  background: var(--es-info-tint);
  border-radius: 20px;
}

.promise-desc {
  margin: 0;
  color: var(--es-text-secondary);
  font-size: 14px;
  line-height: 1.7;
}

.l2-case {
  max-width: 1080px;
  margin: 0 auto 32px;
}

.tri-section {
  max-width: 1080px;
  margin: 0 auto 32px;
}

.ai-entry {
  max-width: 1080px;
  margin: 0 auto 32px;
}

.ai-entry-card {
  border-radius: var(--es-radius-md);
  background: var(--es-brand-tint);
  border: 1px solid var(--es-border-lighter);
  cursor: pointer;
  transition:
    border-color var(--es-duration-base) var(--es-ease),
    transform var(--es-duration-base) var(--es-ease);
}

.ai-entry-card:hover {
  border-color: var(--es-brand-strong);
  transform: translateY(-2px);
}

.ai-entry-content {
  text-align: center;
  padding: 8px 0;
}

.ai-entry-content h3 {
  margin: 0 0 8px;
  font-size: 20px;
  font-weight: 700;
  color: var(--es-text-primary);
}

.ai-entry-content p {
  margin: 0;
  color: var(--es-text-secondary);
  font-size: 14px;
}

.section-title {
  font-size: 24px;
  font-weight: 600;
  margin-bottom: 24px;
  color: var(--es-text-primary);
}

.section-desc {
  color: var(--es-text-secondary);
  font-size: 14px;
  margin-bottom: 20px;
  line-height: 1.8;
}

.section-desc code {
  background: var(--es-brand-tint);
  color: var(--es-brand-strong);
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 13px;
}

/* 对比卡下方的口径说明：本站是 antdv 渲染端，而样例源码是 Element Plus 语法 */
.l2-note {
  margin-top: 16px;
  padding: 12px 16px;
  background: var(--es-bg-page);
  border-left: 3px solid var(--es-brand-primary);
  border-radius: 4px;
  color: var(--es-text-secondary);
  font-size: 13px;
  line-height: 1.8;
}

.l2-note code {
  background: var(--es-brand-tint);
  color: var(--es-brand-strong);
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 12px;
}

.feature-card {
  text-align: center;
  border-radius: 8px;
}

.feature-card h3 {
  margin: 12px 0 8px;
  font-size: 17px;
}

.feature-card p {
  color: var(--es-text-secondary);
  font-size: 14px;
  margin: 0;
}

.feature-icon {
  font-size: 36px;
  color: var(--es-brand-strong);
}

.es-plus-intro {
  margin-bottom: 16px;
}

.esplus-comp-card {
  text-align: center;
  border-radius: 8px;
  cursor: pointer;
  transition: color var(--es-duration-base) var(--es-ease), background-color var(--es-duration-base) var(--es-ease), border-color var(--es-duration-base) var(--es-ease), box-shadow var(--es-duration-base) var(--es-ease), transform var(--es-duration-base) var(--es-ease), opacity var(--es-duration-base) var(--es-ease);
  border: 2px solid transparent;
}

.esplus-comp-card:hover {
  border-color: var(--es-brand-strong);
  transform: translateY(-2px);
  box-shadow: var(--es-shadow-md);
}

.esplus-comp-name {
  font-size: 18px;
  font-weight: 600;
  color: var(--es-brand-strong);
  margin-bottom: 6px;
}

.esplus-comp-desc {
  font-size: 13px;
  color: var(--es-text-secondary);
}

.tech-card {
  text-align: center;
  border-radius: 8px;
}

.tech-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--es-text-primary);
}

.tech-ver {
  font-size: 13px;
  color: var(--es-text-secondary);
  margin-top: 4px;
}

.code-card {
  border-radius: 8px;
  background: #1e1e2e;
}

.code-card pre {
  margin: 0;
  padding: 0;
}

.code-card code {
  color: #e0e0e0;
  font-family: 'Fira Code', 'Cascadia Code', Consolas, monospace;
  font-size: 14px;
  line-height: 2;
}

.hero-identity {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--es-space-2);
  margin-top: var(--es-space-2);
  font-size: var(--es-text-sm);
}
.hero-identity-label {
  color: var(--es-text-tertiary);
}
.hero-identity-pkg,
.hero-identity-install {
  font-family: var(--es-font-mono);
  padding: var(--es-space-1) var(--es-space-2);
  border-radius: var(--es-radius-sm);
  background: var(--es-fill-light);
}
.fit-guide {
  margin-top: var(--es-space-5);
}
.fit-guide-lead {
  color: var(--es-text-secondary);
  line-height: var(--es-leading-relaxed);
}
.fit-card {
  margin-bottom: var(--es-space-3);
}
.fit-card ul {
  margin: 0;
  padding-left: var(--es-space-3);
}
.fit-card li {
  margin-bottom: var(--es-space-2);
  line-height: var(--es-leading-relaxed);
}
.fit-card li span {
  display: block;
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
}
.fit-card--yes :deep(.ant-card-head-title) {
  /* 文字用 *-text 变体（AA 5.02:1），状态色留给图标/边框 */
  color: var(--es-success-text);
}
.fit-card--no :deep(.ant-card-head-title) {
  color: var(--es-warning-text);
}
.routes {
  padding: var(--es-space-7) 0 0;
}

.routes-head {
  margin-bottom: var(--es-space-5);
}

.route-card {
  border-radius: var(--es-radius-md);
}

.route-title {
  margin: 0 0 var(--es-space-2);
  font-size: var(--es-text-lg);
  color: var(--es-text-primary);
}

.route-desc {
  margin: 0;
  color: var(--es-text-secondary);
  line-height: var(--es-leading-relaxed);
}

.route-links {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-3);
  margin-top: var(--es-space-4);
  font-size: var(--es-text-sm);
}
</style>
