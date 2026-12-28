<template>
  <div class="crud-demo">
    <!-- ── Hero ───────────────────────────────────────────────────────────── -->
    <header class="hero">
      <p class="hero-eyebrow">整页 CRUD 完整示例 · /demos/crud</p>
      <h1>从一份配置，到能跑、能审、能改、能验的整页 CRUD</h1>
      <p class="hero-lead">
        这一页只回答一个问题：一份 <code>StructuredCrudConfig</code> 怎么变成能运行、能审查、能修改、能验证的整页 CRUD。
        下面的配置、生成物、补丁 diff 与 verify 结果，全部由真实函数与 MCP 工具 handler 在构建期算好并冻结到
        <code>docs/demos/crud/</code>；页面只读这些产物，没有手抄的数字与哈希。
      </p>
      <div class="hero-badges" aria-label="本页形态与边界">
        <span class="badge">手写 intent（非模型）</span>
        <span class="badge">确定性生成</span>
        <span class="badge">本地 mock 运行</span>
        <span class="badge">artifact@3 · patch@1 · verify</span>
        <span class="badge">三端同一份配置</span>
      </div>
      <div class="hero-actions">
        <a class="cta is-primary" :href="sectionHref('run')" @click.prevent="goSection('run')">运行页面</a>
        <button type="button" class="cta" @click="downloadText('full.config.json', codes.full)">下载完整配置</button>
        <a class="cta" :href="sectionHref('artifacts')" @click.prevent="goSection('artifacts')">看生成源码</a>
        <a class="cta" :href="sectionHref('ai-origin')" @click.prevent="goSection('ai-origin')">看 AI 来路</a>
      </div>
      <p class="hero-note">
        不新增重复业务页：运行区是一份紧凑的「用户管理」配置。更完整的业务闭环看
        <router-link to="/flagship-approval">旗舰案例 · 合同审批工作台</router-link>；组件级写法看
        <router-link to="/components/es-crud-page">EsCrudPage 的完整 SFC 示例</router-link>；AI 来路看
        <router-link to="/ai-gallery">AI 案例画廊</router-link> 与
        <router-link to="/ai-generated">AI 生成 · 一句话成页</router-link>。
      </p>
    </header>

    <nav class="section-nav" aria-label="页内章节" data-testid="section-nav">
      <a
        v-for="section in sections"
        :key="section.id"
        class="section-link"
        :href="sectionHref(section.id)"
        @click.prevent="goSection(section.id)"
      >{{ section.label }}</a>
    </nav>

    <!-- ── 1. 运行 ────────────────────────────────────────────────────────── -->
    <section id="run" class="demo-section" aria-labelledby="run-title">
      <h2 id="run-title" class="section-title"><span class="sec-index" aria-hidden="true">1</span>先跑起来：一份配置驱动的整页</h2>
      <p class="lead">
        运行区是一个真实的 <code>&lt;es-crud-page&gt;</code>，它挂载的 schema 来自
        <code>generated/page-schema.json</code>（<code>generateFromConfig</code> 的真实产出）。查询、分页、新增、编辑、删除、导出都由这份 schema 驱动。
      </p>
      <p class="callout is-warning" data-testid="mock-banner">
        <strong>本地 mock，不连真实后端。</strong>
        列表请求、保存、删除都在浏览器内存里模拟（<code>mock.js</code>）；刷新页面恢复 14 条初始数据，没有登录、权限或接口错误处理。
        接真实后端见 <router-link to="/guide/recipes">配方 10 · 接真实后端</router-link>。
      </p>
      <div class="live-panel">
        <div class="live-head">
          <div>
            <h3 class="live-title">用户管理 <span class="live-tag">本地 mock</span></h3>
            <p class="panel-sub">
              查询：姓名 / 部门 / 状态 · 每页 {{ fullStats.pageSize }} 条 · mock {{ fullStats.mockRows }} 条 ·
              actions：{{ fullStats.actions.join(' / ') }}
            </p>
          </div>
          <p class="live-source">驱动它的是 <code>generated/page-schema.json</code>（来自 <code>configs/full.json</code>）</p>
        </div>
        <es-crud-page
          ref="crudRef"
          :schema="pageSchema"
          :http-request="mockHttp"
          @dialog-open="onDialogOpen"
          @dialog-confirm="onDialogConfirm"
          @btn-click="onBtnClick"
        />
        <p class="panel-foot">
          可试：输入姓名后点「查询」看 mock 请求；点「新增」填表保存；行内「编辑」「删除」；「导出」下载当前内存数据的 CSV。
          生成物 <code>Page.vue</code> 是同一份 schema 的包装 SFC（走全局 <code>httpRequest</code>）；本页实跑区换成 mock 宿主，等价于把它的 <code>fetchData</code> 接到本地数据。
        </p>
      </div>
      <div class="inline-links">
        <span class="muted">继续看：</span>
        <router-link to="/flagship-approval">旗舰案例 · 合同审批（更完整业务闭环）</router-link>
        <router-link to="/guide/crud-page">整页 CRUD 指南</router-link>
        <router-link to="/guide/recipes">接真实后端（配方 10）</router-link>
      </div>
    </section>

    <!-- ── 2. 配置 ────────────────────────────────────────────────────────── -->
    <section id="config" class="demo-section" aria-labelledby="config-title">
      <h2 id="config-title" class="section-title"><span class="sec-index" aria-hidden="true">2</span>配置：最小 / 完整 / AI 来路</h2>
      <p class="lead">
        三份配置来自三个真实来源：<strong>最小配置</strong>是手写 <code>StructuredCrudConfig</code>（显式写全，不靠修复）；
        <strong>完整配置</strong>是手写 intent 经 <code>generate_scene</code> 生成的生效配置，驱动上面的实跑区；
        <strong>AI 来路</strong>是独立 AI 案例「员工花名册」的冻结配置 —— 不是这页用户管理的 AI 版本。
      </p>

      <div class="tabs" role="tablist" aria-label="配置版本">
        <button
          v-for="tab in configTabs"
          :id="`config-tab-${tab.id}`"
          :key="tab.id"
          type="button"
          role="tab"
          class="tab"
          :aria-selected="configTab === tab.id"
          aria-controls="config-panel"
          :tabindex="configTab === tab.id ? 0 : -1"
          @click="configTab = tab.id"
          @keydown="onTabKeydown($event, 'config')"
        >{{ tab.label }}</button>
      </div>
      <div id="config-panel" class="tab-panel" role="tabpanel" :aria-labelledby="`config-tab-${configTab}`" tabindex="0" data-testid="config-panel">
        <template v-if="configTab === 'minimal'">
          <h3>最小配置 · 手写 StructuredCrudConfig</h3>
          <p class="why">
            <strong>为什么重要：</strong>它回答「最少要写多少」—— 3 个字段、2 个弹窗，直接走 <code>generateFromConfig</code> 高级入口，零告警、零自动修复。
            <strong>边界：</strong>它不驱动上面的实跑区；这份验证只证明最小配置能干净产出，不代表实跑页的功能范围。
          </p>
          <div class="stat-grid">
            <div class="stat"><span class="stat-k">prepareConfig</span><span class="stat-v">valid = {{ minimalCheck.prepared.valid ? 'true' : 'false' }} · 自动修复 changes = {{ minimalCheck.prepared.changes.length }}</span></div>
            <div class="stat"><span class="stat-k">generateFromConfig</span><span class="stat-v">warnings = {{ minimalCheck.generateFromConfig.warnings.length }} · semanticWarnings = {{ minimalCheck.generateFromConfig.semanticWarnings.length }}</span></div>
            <div class="stat"><span class="stat-k">产出</span><span class="stat-v">{{ minimalCheck.generateFromConfig.schema.columns }} 列 · {{ minimalCheck.generateFromConfig.schema.formItems }} 个查询项 · 弹窗 {{ minimalCheck.generateFromConfig.schema.dialogs.join(' / ') }}</span></div>
            <div class="stat"><span class="stat-k">规模</span><span class="stat-v">schema.ts {{ minimalCheck.generateFromConfig.schemaLines }} 行 · Page.vue {{ minimalCheck.generateFromConfig.pageLines }} 行</span></div>
          </div>
          <div class="action-row">
            <el-button size="small" @click="copyJson('minimal-check', minimalCheck)">{{ copiedKey === 'minimal-check' ? '已复制' : '复制验证结果' }}</el-button>
            <el-button size="small" @click="downloadText('minimal-check.json', pretty(minimalCheck))">下载验证结果</el-button>
            <span class="hash-inline">configHash <code class="hash">{{ minimalCheck.configHash }}</code></span>
          </div>
        </template>

        <template v-else-if="configTab === 'full'">
          <h3>完整配置 · 手写 intent → generate_scene（确定性）</h3>
          <p class="why">
            <strong>为什么重要：</strong>它就是驱动上面整页的配置 —— 查询 {{ fullStats.queryFields }}、列 {{ fullStats.tableColumns }}、表单 {{ fullStats.formFields }}、弹窗 {{ fullStats.dialogs.join(' / ') }}、actions {{ fullStats.actions.join(' / ') }}、每页 {{ fullStats.pageSize }} 条；生成器 warnings = 0。
            <strong>边界：</strong>上游是手写 <code>sources/intent.json</code>，<code>generate_scene</code> 只做确定性组合与生成 —— 它是「手写 intent」，不是「模型生成」；AI 生成是另一条来路（下一个 tab 与第 5 节）。
          </p>
          <div class="stat-grid">
            <div class="stat"><span class="stat-k">字段矩阵</span><span class="stat-v">查询 {{ fullStats.queryFields }} · 表格 {{ fullStats.tableColumns }} · 表单 {{ fullStats.formFields }} · 弹窗 {{ fullStats.dialogs.join(' / ') }}</span></div>
            <div class="stat"><span class="stat-k">动作</span><span class="stat-v">{{ fullStats.actions.join(' / ') }}（运行时由 actions 派生按钮）</span></div>
            <div class="stat"><span class="stat-k">分页 / mock</span><span class="stat-v">pageSize {{ fullStats.pageSize }} · mock {{ fullStats.mockRows }} 条（{{ Math.ceil(fullStats.mockRows / fullStats.pageSize) }} 页）</span></div>
            <div class="stat"><span class="stat-k">configHash</span><span class="stat-v hash">{{ fullHash }}</span></div>
          </div>
          <div class="action-row">
            <el-button size="small" @click="downloadText('intent.json', codes.intent)">下载 intent（输入）</el-button>
            <el-button size="small" @click="copyText('full-hash', fullHash)">{{ copiedKey === 'full-hash' ? '已复制' : '复制 configHash' }}</el-button>
          </div>
        </template>

        <template v-else>
          <h3>AI 来路 · 独立 AI 案例「{{ aiProvenance.title }}」</h3>
          <p class="why">
            <strong>为什么重要：</strong>这是 <code>origin=ai</code> 的真实冻结案例：模型只写 <code>StructuredCrudConfig</code>（0 个函数），保存了 config，因此可机械重放。
            <strong>边界：</strong>它不是「用户管理」的 AI 版本 —— 两者 intent 不同；本页没有运行模型，也没有把独立案例混说成同一页面的 AI 版。采购申请审批页另属「AI 生成但不可重放」（见第 5 节）。
          </p>
          <div class="stat-grid">
            <div class="stat"><span class="stat-k">origin / claim</span><span class="stat-v">{{ aiOriginLabel }} · 主站 claim {{ aiClaimLabel }}</span></div>
            <div class="stat"><span class="stat-k">模型 / 日期</span><span class="stat-v">{{ aiProvenance.provenance.model }} · {{ aiProvenance.provenance.generatedAt }} · attempts {{ aiProvenance.provenance.attempts }}</span></div>
            <div class="stat"><span class="stat-k">replay</span><span class="stat-v">{{ aiReplayLabel }}</span></div>
            <div class="stat"><span class="stat-k">提示词试跑</span><span class="stat-v">{{ aiProvenance.meta.promptTrials?.count }} 次（含失败试跑；只收录通过的那次）</span></div>
            <div class="stat"><span class="stat-k">configHash</span><span class="stat-v hash">{{ aiProvenance.configHash }}</span></div>
          </div>
          <details class="fold">
            <summary>看模型收到的自然语言需求（nl）与提示词试跑说明</summary>
            <p class="quote">{{ aiProvenance.provenance.nl }}</p>
            <p class="muted">{{ aiProvenance.meta.promptTrials?.note }}</p>
          </details>
          <div class="action-row">
            <router-link class="text-link" to="/ai-gallery/employee-roster">打开 AI 来路案例 · 员工花名册 →</router-link>
            <el-button size="small" @click="downloadText('ai-origin.provenance.json', codes.aiProvenance)">下载来路 provenance</el-button>
          </div>
        </template>

        <div class="viewer" data-testid="config-viewer">
          <div class="viewer-bar">
            <span class="viewer-file">{{ configActive.file }}</span>
            <span class="viewer-meta">{{ configView.total }} 行 · {{ configView.long && !configView.open ? `默认展示前 ${previewCount} 行` : '全文' }}</span>
            <div class="viewer-actions">
              <el-button size="small" @click="copyText(configView.key, configActive.code)">{{ copiedKey === configView.key ? '已复制' : '复制' }}</el-button>
              <el-button size="small" @click="downloadText(configActive.downloadName, configActive.downloadText)">下载</el-button>
              <el-button v-if="configView.long" size="small" text @click="toggle(configView.key)">{{ configView.open ? '收起' : `展开全部 ${configView.total} 行` }}</el-button>
            </div>
          </div>
          <pre class="code-pre" data-testid="config-code"><code><span v-for="(line, index) in configView.shown" :key="index" class="code-line"><span class="code-ln" aria-hidden="true">{{ index + 1 }}</span>{{ line || ' ' }}</span></code></pre>
        </div>
      </div>

      <h3>字段矩阵：同一字段在查询 / 表格 / 表单 / 弹窗里的位置</h3>
      <div class="table-wrap" data-testid="field-matrix">
        <table class="data-table">
          <caption class="es-visually-hidden">完整配置的字段矩阵：查询、表格、表单、弹窗与必填</caption>
          <thead>
            <tr>
              <th scope="col">字段</th>
              <th scope="col">控件</th>
              <th scope="col">查询</th>
              <th scope="col">表格</th>
              <th scope="col">表单</th>
              <th scope="col">弹窗</th>
              <th scope="col">必填</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="field in fieldMatrix.fields" :key="field.prop">
              <th scope="row"><code>{{ field.prop }}</code><span class="cell-sub">{{ field.label }}</span></th>
              <td>{{ field.formtype }}</td>
              <td><span aria-hidden="true">{{ field.inQuery ? '✓' : '—' }}</span><span class="es-visually-hidden">{{ field.inQuery ? '是' : '否' }}</span></td>
              <td><span aria-hidden="true">{{ field.inTable ? '✓' : '—' }}</span><span class="es-visually-hidden">{{ field.inTable ? '是' : '否' }}</span></td>
              <td><span aria-hidden="true">{{ field.inForm ? '✓' : '—' }}</span><span class="es-visually-hidden">{{ field.inForm ? '是' : '否' }}</span></td>
              <td>{{ field.inDialogs.length ? field.inDialogs.join(' / ') : '—' }}</td>
              <td><span aria-hidden="true">{{ field.required ? '✓' : '—' }}</span><span class="es-visually-hidden">{{ field.required ? '是' : '否' }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="muted">
        矩阵来自 <code>generated/field-matrix.json</code>（从完整配置与 mock 数据计算）；「弹窗」列直接读 <code>config.dialogs[*].formItems</code>，不是照抄字段面。
        按钮不在矩阵里：本页 config 未显式声明 <code>toolbarBtns</code> / <code>operationColumn</code>，运行时由 <code>actions</code> 派生。
      </p>
    </section>

    <!-- ── 3. 生成物 ──────────────────────────────────────────────────────── -->
    <section id="artifacts" class="demo-section" aria-labelledby="artifacts-title">
      <h2 id="artifacts-title" class="section-title"><span class="sec-index" aria-hidden="true">3</span>生成物：五件东西，各自被谁消费</h2>
      <p class="lead">
        同一份完整配置，真实函数产出五件东西。代码块展示的就是 <code>docs/demos/crud/generated/</code> 里的真实内容；长文件默认折叠前 {{ previewCount }} 行，按需展开或下载。
      </p>

      <div class="tabs" role="tablist" aria-label="生成物">
        <button
          v-for="tab in artifactTabs"
          :id="`artifact-tab-${tab.id}`"
          :key="tab.id"
          type="button"
          role="tab"
          class="tab"
          :aria-selected="artifactTab === tab.id"
          aria-controls="artifact-panel"
          :tabindex="artifactTab === tab.id ? 0 : -1"
          @click="artifactTab = tab.id"
          @keydown="onTabKeydown($event, 'artifact')"
        >{{ tab.label }}</button>
      </div>
      <div id="artifact-panel" class="tab-panel" role="tabpanel" :aria-labelledby="`artifact-tab-${artifactTab}`" tabindex="0" data-testid="artifact-panel">
        <h3>{{ artifactActive.title }}</h3>
        <p class="why">
          <strong>是什么：</strong>{{ artifactActive.what }}<br />
          <strong>被谁消费：</strong>{{ artifactActive.consumer }}<br />
          <strong>怎么复跑：</strong><code>{{ artifactActive.replay }}</code><br />
          <strong>边界：</strong>{{ artifactActive.boundary }}
        </p>

        <div v-if="artifactTab === 'page'" class="stat-grid">
          <div class="stat"><span class="stat-k">行数 / 字节</span><span class="stat-v">{{ pageFileMeta.lines }} 行 · {{ pageFileMeta.bytes }} 字节</span></div>
          <div class="stat"><span class="stat-k">入口</span><span class="stat-v"><code>&lt;es-crud-page :schema="pageSchema"&gt;</code></span></div>
          <div class="stat"><span class="stat-k">请求</span><span class="stat-v">全局 <code>httpRequest</code> + <code>ACTION_REQUESTS</code></span></div>
          <div class="stat"><span class="stat-k">实跑区</span><span class="stat-v">同一份 <code>pageSchema</code> + 本地 mock 宿主</span></div>
        </div>
        <div v-else-if="artifactTab === 'schema'" class="stat-grid">
          <div class="stat"><span class="stat-k">查询项 / 列</span><span class="stat-v">{{ schemaCounts.query }} 个查询项 · {{ schemaCounts.columns }} 列</span></div>
          <div class="stat"><span class="stat-k">弹窗 / actions</span><span class="stat-v">{{ schemaCounts.dialogs.join(' / ') }} · {{ schemaCounts.actions.join(' / ') }}</span></div>
          <div class="stat"><span class="stat-k">出处</span><span class="stat-v">含 <code>__esPlusSource</code>（read_page 解压用）</span></div>
          <div class="stat"><span class="stat-k">规模</span><span class="stat-v">{{ schemaFileMeta.lines }} 行 · {{ schemaFileMeta.bytes }} 字节</span></div>
        </div>
        <div v-else-if="artifactTab === 'ir'" class="stat-grid">
          <div class="stat"><span class="stat-k">IR 字段 / 写请求</span><span class="stat-v">{{ irCounts.fields }} 个字段 · {{ irCounts.write }} 个写请求（{{ irCounts.writeKeys.join(' / ') }}）</span></div>
          <div class="stat"><span class="stat-k">read_page</span><span class="stat-v">isError = {{ readPage.handler.isError ? 'true' : 'false' }} · lossy {{ readPage.result.lossy.length }} · surfacesLossy {{ readPage.result.surfacesLossy.length }}</span></div>
          <div class="stat"><span class="stat-k">IR 投影损失</span><span class="stat-v">{{ readPage.result.irLosses.length }} 条：{{ readPage.result.irLosses.map((loss) => loss.path).join(' / ') }}（由 read_page 管理，IR 不携带）</span></div>
          <div class="stat"><span class="stat-k">回读 config 哈希</span><span class="stat-v hash">{{ readPage.result.configHash }}</span></div>
        </div>
        <div v-else-if="artifactTab === 'artifact'" class="stat-grid">
          <div class="stat"><span class="stat-k">fingerprint</span><span class="stat-v hash">{{ artifactSummary.fingerprint }}</span></div>
          <div class="stat"><span class="stat-k">files</span><span class="stat-v">{{ artifactSummary.files.map((file) => `${file.path}（${file.lines} 行）`).join(' · ') }}</span></div>
          <div class="stat"><span class="stat-k">generator</span><span class="stat-v">v{{ artifactSummary.generator.version }} · contracts {{ Object.keys(artifactSummary.generator.contracts).length }} 项</span></div>
          <div class="stat"><span class="stat-k">capability</span><span class="stat-v">ok = {{ artifactSummary.capability?.ok }} · declared {{ artifactSummary.capability?.declared?.length ?? 0 }} · missing {{ artifactSummary.capability?.missing?.length ?? 0 }} · unsupported {{ artifactSummary.capability?.unsupported?.length ?? 0 }}</span></div>
        </div>
        <div v-else class="stat-grid">
          <div class="stat"><span class="stat-k">contract / state</span><span class="stat-v">{{ host.contract }} · {{ host.state }}</span></div>
          <div class="stat"><span class="stat-k">next</span><span class="stat-v">{{ host.next.map((step) => step.tool).join(' → ') }}</span></div>
          <div class="stat"><span class="stat-k">patch</span><span class="stat-v">{{ host.ownership.patch.tool }} · {{ host.ownership.patch.contract }}（{{ host.ownership.patch.via }}）</span></div>
          <div class="stat"><span class="stat-k">budget</span><span class="stat-v">maxModelCalls {{ host.budget.maxModelCalls }} · maxTokens {{ host.budget.maxTokens }}</span></div>
        </div>

        <div class="viewer" data-testid="artifact-viewer">
          <div class="viewer-bar">
            <span class="viewer-file">{{ artifactActive.file }}</span>
            <span class="viewer-meta">{{ artifactView.total }} 行 · {{ artifactView.long && !artifactView.open ? `默认展示前 ${previewCount} 行` : '全文' }}<template v-if="artifactActive.fileNote"> · {{ artifactActive.fileNote }}</template></span>
            <div class="viewer-actions">
              <el-button size="small" @click="copyText(artifactView.key, artifactActive.code)">{{ copiedKey === artifactView.key ? '已复制' : '复制' }}</el-button>
              <el-button size="small" @click="downloadText(artifactActive.downloadName, artifactActive.downloadText)">下载</el-button>
              <el-button v-if="artifactView.long" size="small" text @click="toggle(artifactView.key)">{{ artifactView.open ? '收起' : `展开全部 ${artifactView.total} 行` }}</el-button>
            </div>
          </div>
          <pre class="code-pre" data-testid="artifact-code"><code><span v-for="(line, index) in artifactView.shown" :key="index" class="code-line"><span class="code-ln" aria-hidden="true">{{ index + 1 }}</span>{{ line || ' ' }}</span></code></pre>
        </div>
        <p class="muted">
          artifact@3 tab 展示的是**投影摘要**（为可读性省略 <code>files[].code</code>）；点「下载」得到含完整源码的 <code>crud-page.artifact.json</code>。
          指纹覆盖 files（path/code/language）、config、warnings、regionHashes；<code>generator</code> 与 <code>capability</code> 是出处/解释视图，不参与指纹。
        </p>
      </div>
    </section>

    <!-- ── 4. 改一次 + verify ─────────────────────────────────────────────── -->
    <section id="patch" class="demo-section" aria-labelledby="patch-title">
      <h2 id="patch-title" class="section-title"><span class="sec-index" aria-hidden="true">4</span>改一次：patch → 重新生成 → verify</h2>
      <p class="lead">
        改一列不需要改源码：<code>patch@1</code> 只对配置打补丁，返回新 config + diff + 哈希，<strong>不写盘</strong>；改完用同一条
        <code>generateFromConfig</code> 重新生成，再用 <code>verify_artifact</code> 做确定性校验。下面的 baseHash / nextHash / fieldDiff / verify 结果都由构建期真实调用算出。
      </p>
      <p class="callout is-info" data-testid="no-write-banner">
        <strong>不写盘。</strong><code>patch_config</code> / <code>applyConfigPatch</code> 只返回新配置与 diff；本页的 <code>configs/full.json</code> 没有被改。
        改后的配置单独存为 <code>patch/renamed.config.json</code>，是否落盘由宿主决定。
      </p>

      <div class="patch-steps">
        <article class="card patch-card" data-testid="patch-step1">
          <div class="card-head">
            <span class="step-tag">第 1 步</span>
            <h3>{{ patch1.title }}</h3>
            <span class="pill is-ok">applied</span>
          </div>
          <p class="why"><strong>为什么先补 <code>$id</code>：</strong>{{ patch1.why }}</p>
          <div class="viewer" data-testid="step1-ops-viewer">
            <div class="viewer-bar">
              <span class="viewer-file">step1.ops.json</span>
              <span class="viewer-meta">{{ step1View.total }} 行 · ops</span>
              <div class="viewer-actions">
                <el-button size="small" @click="copyText(step1View.key, codes.step1Ops)">{{ copiedKey === step1View.key ? '已复制' : '复制' }}</el-button>
                <el-button size="small" @click="downloadText('step1.ops.json', codes.step1Ops)">下载</el-button>
              </div>
            </div>
            <pre class="code-pre" data-testid="step1-ops-code"><code><span v-for="(line, index) in step1View.shown" :key="index" class="code-line"><span class="code-ln" aria-hidden="true">{{ index + 1 }}</span>{{ line || ' ' }}</span></code></pre>
          </div>
          <div class="result-block">
            <p class="result-line">
              <span class="pill is-ok">applied</span>
              <span class="muted">appliedOps {{ p1.appliedOps }} · changedRegions {{ p1.changedRegions.join(', ') }} · fieldDiff.changed {{ p1.fieldDiff.changed.join(', ') }} · renamed {{ p1.fieldDiff.renamed.length }}</span>
            </p>
            <p class="hash-line"><span class="hash-k">baseHash</span><code class="hash">{{ p1.baseHash }}</code></p>
            <p class="hash-line"><span class="hash-k">nextHash</span><code class="hash">{{ p1.nextHash }}</code></p>
            <div class="action-row">
              <el-button size="small" @click="copyJson('p1-result', patch1)">{{ copiedKey === 'p1-result' ? '已复制' : '复制结果 JSON' }}</el-button>
              <el-button size="small" @click="downloadText('step1-add-id.json', codes.patch1)">下载 step1-add-id.json</el-button>
            </div>
          </div>
        </article>

        <article class="card patch-card" data-testid="patch-rename">
          <div class="card-head">
            <span class="step-tag">第 2 步</span>
            <h3>{{ patch2.title }}</h3>
            <span class="pill is-ok">applied</span>
          </div>
          <p class="why"><strong>为什么三处一起改：</strong>{{ patch2.why }}</p>
          <div class="viewer" data-testid="step2-ops-viewer">
            <div class="viewer-bar">
              <span class="viewer-file">step2.ops.json</span>
              <span class="viewer-meta">{{ step2View.total }} 行 · ops</span>
              <div class="viewer-actions">
                <el-button size="small" @click="copyText(step2View.key, codes.step2Ops)">{{ copiedKey === step2View.key ? '已复制' : '复制' }}</el-button>
                <el-button size="small" @click="downloadText('step2.ops.json', codes.step2Ops)">下载</el-button>
              </div>
            </div>
            <pre class="code-pre" data-testid="step2-ops-code"><code><span v-for="(line, index) in step2View.shown" :key="index" class="code-line"><span class="code-ln" aria-hidden="true">{{ index + 1 }}</span>{{ line || ' ' }}</span></code></pre>
          </div>
          <div class="result-block">
            <p class="result-line">
              <span class="pill is-ok">applied</span>
              <span class="muted">appliedOps {{ p2.appliedOps }} · changedRegions {{ p2.changedRegions.join(', ') }}</span>
            </p>
            <p class="fielddiff-label">fieldDiff.renamed（按 <code>$id</code> 匹配，不再误报成 remove + add）</p>
            <div class="table-wrap">
              <table class="data-table compact">
                <caption class="es-visually-hidden">fieldDiff.renamed：按 $id 匹配到的改名</caption>
                <thead>
                  <tr><th scope="col">$id</th><th scope="col">from</th><th scope="col">to</th></tr>
                </thead>
                <tbody>
                  <tr v-for="rename in p2.fieldDiff.renamed" :key="rename.$id">
                    <td><code>{{ rename.$id }}</code></td>
                    <td><code>{{ rename.from }}</code></td>
                    <td><code>{{ rename.to }}</code></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p class="muted">added {{ p2.fieldDiff.added.length }} · removed {{ p2.fieldDiff.removed.length }} · changed {{ p2.fieldDiff.changed.length }}；rename 同时在 <code>fields</code> 与 <code>dialogs</code> 两个区域发生。</p>
            <p class="hash-line"><span class="hash-k">baseHash</span><code class="hash">{{ p2.baseHash }}</code></p>
            <p class="hash-line"><span class="hash-k">nextHash</span><code class="hash">{{ p2.nextHash }}</code></p>
            <div class="action-row">
              <el-button size="small" @click="copyJson('p2-result', patch2)">{{ copiedKey === 'p2-result' ? '已复制' : '复制结果 JSON' }}</el-button>
              <el-button size="small" @click="downloadText('step2-rename.json', codes.patch2)">下载 step2-rename.json</el-button>
            </div>
          </div>
        </article>
      </div>

      <div class="grid-2">
        <article class="card" data-testid="patch-stale">
          <div class="card-head">
            <h3>stale-base：拿旧 baseHash 打补丁</h3>
            <span class="pill is-reject">rejected</span>
          </div>
          <p class="why"><strong>为什么拒绝：</strong>{{ patchStale.why }}</p>
          <p class="muted">收到（旧版 config 的哈希）：<code class="hash">{{ patchStale.receivedBaseHash }}</code></p>
          <p class="muted">当前（补过 <code>$id</code> 的 config）：<code class="hash">{{ patchStale.currentBaseHash }}</code></p>
          <p class="error-line" data-testid="stale-error"><code>{{ patchStale.result.error.code }}</code> {{ patchStale.result.error.message }}</p>
          <p class="muted">返回结果里没有 config：<code>hasConfig = {{ patchStale.hasConfig }}</code>；不会返回半截修改。</p>
          <div class="action-row">
            <el-button size="small" @click="copyJson('stale-result', patchStale)">{{ copiedKey === 'stale-result' ? '已复制' : '复制结果 JSON' }}</el-button>
            <el-button size="small" @click="downloadText('stale-base.json', codes.stale)">下载 stale-base.json</el-button>
          </div>
        </article>

        <article class="card" data-testid="patch-nochange">
          <div class="card-head">
            <h3>no-change：同一补丁重放</h3>
            <span class="pill">no-change</span>
          </div>
          <p class="why"><strong>为什么幂等：</strong>{{ patchNoChange.why }}</p>
          <p class="muted">status <code>{{ ncResult.status }}</code> · appliedOps <code>{{ ncResult.appliedOps }}</code> · changedRegions <code>{{ ncResult.changedRegions.length }}</code> · fieldDiff 为空</p>
          <p class="hash-line"><span class="hash-k">baseHash</span><code class="hash">{{ ncResult.baseHash }}</code></p>
          <p class="hash-line"><span class="hash-k">nextHash</span><code class="hash">{{ ncResult.nextHash }}</code></p>
          <p class="muted">nextHash === baseHash：<strong>{{ ncResult.nextHash === ncResult.baseHash ? '相同' : '不同' }}</strong>；同一份补丁重放不产生新内容，可以安全重试。</p>
          <div class="action-row">
            <el-button size="small" @click="copyJson('nochange-result', patchNoChange)">{{ copiedKey === 'nochange-result' ? '已复制' : '复制结果 JSON' }}</el-button>
            <el-button size="small" @click="downloadText('no-change.json', codes.noChange)">下载 no-change.json</el-button>
          </div>
        </article>
      </div>

      <article class="card" data-testid="patch-regenerate">
        <div class="card-head">
          <h3>改完重新生成：查询 / 列 / 弹窗三面同步，IR 带上 $id</h3>
          <span class="pill is-ok">applied → generateFromConfig</span>
        </div>
        <div class="stat-grid">
          <div class="stat"><span class="stat-k">列</span><span class="stat-v">{{ regen.columns.join(' / ') }}</span></div>
          <div class="stat"><span class="stat-k">弹窗表单</span><span class="stat-v">add：{{ regen.dialogProps.add.join(' / ') }} · edit：{{ regen.dialogProps.edit.join(' / ') }}</span></div>
          <div class="stat"><span class="stat-k">IR</span><span class="stat-v">{{ regen.irField.prop }} 带上 <code>$id</code> = <code>{{ regen.irField.$id }}</code></span></div>
          <div class="stat"><span class="stat-k">generateFromConfig</span><span class="stat-v">warnings = {{ regen.warnings.length }} · schema.ts {{ regen.schemaLines }} 行 · Page.vue {{ regen.pageLines }} 行</span></div>
        </div>
        <p class="muted">
          改后重生成的 verify：<code>passed = {{ verifyAfterResult.passed }}</code>（{{ verifyAfter.files.map((file) => `${file.path}（${file.lines} 行）`).join(' · ') }}），详见下方与 <code>verify/after-patch.json</code>。
          <a class="text-link" :href="sectionHref('verify')" @click.prevent="goSection('verify')">跳到 verify 结果 →</a>
        </p>
        <div class="action-row">
          <el-button size="small" @click="copyJson('regen-result', patchRegen)">{{ copiedKey === 'regen-result' ? '已复制' : '复制重新生成结果' }}</el-button>
          <el-button size="small" @click="downloadText('regenerate.json', codes.regenerate)">下载 regenerate.json</el-button>
          <el-button size="small" @click="downloadText('renamed.config.json', codes.renamedConfig)">下载改后的 config</el-button>
        </div>
      </article>

      <h3>命令：MCP 与 CLI 同源</h3>
      <div class="cmd-grid">
        <div class="cmd"><span class="cmd-k">MCP</span><code>patch_config({ config, ops, baseHash })</code></div>
        <div class="cmd"><span class="cmd-k">CLI · rename</span><code>{{ provenance.commands.patchRenameCli }}</code></div>
        <div class="cmd"><span class="cmd-k">CLI · stale</span><code>{{ provenance.commands.patchStaleCli }}</code></div>
      </div>
      <p class="muted">
        ops 文件是真实产物：<code>patch/step1.ops.json</code>、<code>patch/step2.ops.json</code>（上面 viewer 可下载）；base 配置是 <code>patch/step1.config.json</code>。
        CLI 与 MCP 调的是同一个 <code>applyConfigPatch</code>；本页生成时对「handler 结果」与「直接调 shared 函数」做了逐字段交叉校验。
      </p>

      <article class="card" data-testid="host-trail">
        <div class="card-head">
          <h3>host 状态机：draft → verified</h3>
          <span class="pill">{{ hostStates.contract }}</span>
        </div>
        <ol class="trail" aria-label="host 状态迁移轨迹">
          <li v-for="(step, index) in hostStates.trail" :key="index" class="trail-step">
            <span class="trail-state">{{ step.to }}</span>
            <span class="trail-action">{{ step.action }}</span>
          </li>
        </ol>
        <p class="muted">
          从 <code>draft</code> 起、经真实 <code>transitionHostState</code> 逐步校验到 <code>{{ hostStates.final }}</code>；非法迁移
          <code>{{ hostStates.invalidTransition.from }} --{{ hostStates.invalidTransition.action }}--&gt;</code> 会抛错（已验：{{ hostStates.invalidTransition.throws ? '抛错' : '未抛错' }}）。
          生成成功时 <code>host.state = {{ hostStates.envelopeState }}</code>；之后 read → patch → verify 是宿主按 <code>host.next</code> / <code>ownership.patch</code> 走的闭环。
        </p>
        <div class="action-row">
          <el-button size="small" @click="downloadText('host-states.json', pretty(hostStates))">下载 host-states.json</el-button>
          <span class="hash-inline">states：<code>{{ hostStates.states.join(' → ') }}</code></span>
        </div>
      </article>

      <h3 id="verify">verify_artifact：只判不改</h3>
      <p class="lead">
        宿主把生成物文件交给 <code>verify_artifact</code>，它做确定性检查（文件形状 / 路径安全 / target·mode / SFC 结构 / compileLog），不运行编译器、不改文件、不调模型。
        下面同时给出「生成物通过」与「compileLog 命中编译错误」两个真实结果。
      </p>
      <div class="grid-2">
        <article class="card" data-testid="verify-pass">
          <div class="card-head">
            <h3>生成物：通过</h3>
            <span class="pill is-ok">passed = {{ verifyPassResult.passed }}</span>
          </div>
          <p class="why">
            <strong>为什么重要：</strong>{{ verifyPassResult.checks.length }} 项确定性检查全部通过；其中 <code>compileLog.clean</code> 因未传日志而跳过。
            <strong>边界：</strong>verify 不运行编译器 —— pass 不等于「已通过 tsc / vite 构建」，真实构建由宿主执行。
          </p>
          <div class="table-wrap">
            <table class="data-table compact">
              <caption class="es-visually-hidden">verify_artifact 生成物检查项</caption>
              <thead><tr><th scope="col">检查项</th><th scope="col">结果</th><th scope="col">说明</th></tr></thead>
              <tbody>
                <tr v-for="check in verifyPassResult.checks" :key="check.id">
                  <td><code>{{ check.id }}</code></td>
                  <td><span :class="check.ok ? 'ok-mark' : 'fail-mark'">{{ check.ok ? '通过' : '失败' }}</span></td>
                  <td>{{ check.detail || '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="muted">files：{{ verifyPass.files.map((file) => `${file.path}（${file.lines} 行）`).join(' · ') }} · args：target={{ verifyPass.args.target }} / mode={{ verifyPass.args.mode }}</p>
          <div class="action-row">
            <el-button size="small" @click="copyJson('verify-pass', verifyPass)">{{ copiedKey === 'verify-pass' ? '已复制' : '复制结果 JSON' }}</el-button>
            <el-button size="small" @click="downloadText('pass.json', codes.verifyPass)">下载 pass.json</el-button>
          </div>
        </article>

        <article class="card" data-testid="verify-fail">
          <div class="card-head">
            <h3>失败样例：compileLog 命中 TS 错误</h3>
            <span class="pill is-reject">passed = {{ verifyFailResult.passed }}</span>
          </div>
          <p class="why">
            <strong>为什么放失败样例：</strong>宿主把 tsc / vite 输出作为 <code>compileLog</code> 传入，命中错误模式即判失败。
            这是<strong>构造的样例</strong>（<code>construct: true</code>），不是本页产物真的编译失败。
          </p>
          <pre class="code-inline"><code>{{ verifyFail.compileLog }}</code></pre>
          <p class="error-line">{{ verifyFailResult.failures.join('；') }}</p>
          <div class="table-wrap">
            <table class="data-table compact">
              <caption class="es-visually-hidden">verify_artifact 失败样例的失败检查项</caption>
              <thead><tr><th scope="col">检查项</th><th scope="col">结果</th><th scope="col">说明</th></tr></thead>
              <tbody>
                <tr v-for="check in failedChecks" :key="check.id">
                  <td><code>{{ check.id }}</code></td>
                  <td><span class="fail-mark">失败</span></td>
                  <td>{{ check.detail }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="muted">其余 {{ verifyFailResult.checks.length - failedChecks.length }} 项通过；失败项只来自 compileLog。</p>
          <div class="action-row">
            <el-button size="small" @click="copyJson('verify-fail', verifyFail)">{{ copiedKey === 'verify-fail' ? '已复制' : '复制结果 JSON' }}</el-button>
            <el-button size="small" @click="downloadText('fail.json', codes.verifyFail)">下载 fail.json</el-button>
          </div>
        </article>
      </div>
      <div class="inline-links">
        <span class="muted">改后重生成 verify：</span>
        <code>passed = {{ verifyAfterResult.passed }}</code>
        <span class="muted">· {{ verifyAfter.files.map((file) => `${file.path}（${file.lines} 行）`).join(' · ') }}</span>
        <el-button size="small" @click="downloadText('after-patch.json', codes.verifyAfter)">下载 after-patch.json</el-button>
        <router-link to="/playground">在 Playground 试改配置 →</router-link>
      </div>
    </section>

    <!-- ── 5. AI 来路 ─────────────────────────────────────────────────────── -->
    <section id="ai-origin" class="demo-section" aria-labelledby="ai-origin-title">
      <h2 id="ai-origin-title" class="section-title"><span class="sec-index" aria-hidden="true">5</span>AI 来路：模型只写配置，确定性管线负责落地</h2>
      <p class="lead">
        AI 在 es-plus 里的角色是<strong>填写 intent / 写配置</strong>，不是写模板或函数；生成、回读、补丁、校验都是确定性步骤。
        本页把「手写 intent」「AI 生成且可重放」「AI 生成但不可重放」三种来路并排摆出来，不混写。
      </p>

      <div class="grid-3">
        <article class="card">
          <div class="card-head"><h3>本页「用户管理」</h3><span class="pill">手写 intent</span></div>
          <ul class="check-list">
            <li><strong>origin：</strong>手写 intent（<code>sources/intent.json</code>）→ 确定性生成；不是模型输出。</li>
            <li><strong>入口：</strong><code>generate_scene({ scene: 'crud', intent })</code>。</li>
            <li><strong>replay：</strong>同一 input 两次调用 fingerprint 相同（见 <code>generated/scene-call.json</code> 的 deterministic）。</li>
            <li><strong>证据：</strong>本页实跑区 + <code>crud-demo.spec.ts</code> e2e。</li>
          </ul>
        </article>

        <article class="card">
          <div class="card-head"><h3>{{ aiProvenance.title }}</h3><span class="pill is-ai">{{ aiOriginLabel }}</span></div>
          <ul class="check-list">
            <li><strong>模型：</strong>{{ aiProvenance.provenance.model }} · {{ aiProvenance.provenance.generatedAt }} · attempts {{ aiProvenance.provenance.attempts }}</li>
            <li><strong>提示词试跑：</strong>{{ aiProvenance.meta.promptTrials?.count }} 次（前 {{ (aiProvenance.meta.promptTrials?.count ?? 1) - 1 }} 次失败；只收录通过的那次）</li>
            <li><strong>claim：</strong>主站 {{ CLAIM_LABEL[aiProvenance.sites['es-plus-docs']] }} · es-pc {{ CLAIM_LABEL[aiProvenance.sites['es-pc']] }} · es-eui {{ CLAIM_LABEL[aiProvenance.sites['es-eui']] }}</li>
            <li><strong>replay：</strong>{{ aiReplayLabel }}；模型只写 JSON，保存了 config。</li>
            <li><strong>证据：</strong><router-link to="/ai-gallery/employee-roster">AI 画廊详情</router-link>（主站 e2e 覆盖）。</li>
          </ul>
        </article>

        <article class="card">
          <div class="card-head"><h3>{{ purchase.title }}</h3><span class="pill is-ai">{{ ORIGIN_LABEL[purchase.origin] }}</span></div>
          <ul class="check-list">
            <li><strong>模型：</strong>{{ purchase.provenance.model }} · {{ purchase.provenance.generatedAt }} · attempts {{ purchase.provenance.attempts }}</li>
            <li><strong>claim：</strong>{{ CLAIM_LABEL[purchase.claim] }}（三站均为 {{ purchase.sites['es-plus-docs'] }}）</li>
            <li><strong>replay：</strong>{{ purchaseReplayLabel }}。</li>
            <li><strong>为什么：</strong>{{ purchase.replay.reason }}</li>
            <li><strong>边界：</strong>不可重放 ≠ 不可信 —— 它的可信度由 <code>check:generated-case</code> 的逐条断言承担；但确实不能机械重放，也不写成可重放。</li>
            <li><strong>证据：</strong><router-link to="/ai-generated">AI 生成 · 一句话成页</router-link>。</li>
          </ul>
        </article>
      </div>

      <h3>MCP 调用序列（本页生成时真实执行）</h3>
      <ol class="chain" aria-label="MCP 调用序列">
        <li v-for="(step, index) in mcpSequence" :key="step" class="chain-step">
          <span class="chain-index" aria-hidden="true">{{ index + 1 }}</span>
          <code>{{ step }}</code>
        </li>
      </ol>
      <p class="muted">
        <code>detect_project_target</code> 读的是 <code>es-plus-docs/package.json</code>：target = <strong>{{ detectOutcome.target }}</strong>（confidence = {{ detectOutcome.confidence }}）。
        下表是本页生成期真实调用的工具 handler 与结果摘要（来自 <code>provenance.json</code>）；生成器还对「MCP handler 结果」与「直接调 shared 纯函数」做了逐字段交叉校验。
      </p>
      <div class="table-wrap">
        <table class="data-table">
          <caption class="es-visually-hidden">本页生成期真实调用的 MCP 工具与结果摘要</caption>
          <thead><tr><th scope="col">#</th><th scope="col">工具</th><th scope="col">入参 / 场景</th><th scope="col">结果摘要</th></tr></thead>
          <tbody>
            <tr v-for="(call, index) in provenance.toolCalls" :key="`${call.tool}-${index}`">
              <td class="num">{{ index + 1 }}</td>
              <td><code>{{ call.tool }}</code></td>
              <td><code>{{ call.scenario || call.input || '—' }}</code></td>
              <td>{{ call.summary }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <details class="fold">
        <summary>交叉校验 {{ provenance.crossChecks.length }} 项：MCP handler ≡ shared 纯函数 / 复跑逐字节 / 两次生成一致</summary>
        <ul class="check-list">
          <li v-for="check in provenance.crossChecks" :key="check.name">
            <span :class="check.ok ? 'ok-mark' : 'fail-mark'">{{ check.ok ? '通过' : '失败' }}</span> {{ check.name }}
          </li>
        </ul>
      </details>

      <h3>这次 <code>generate_scene</code> 的输入（手写 intent）</h3>
      <p class="muted">
        AI 场景里，这一步由模型填写 <code>surfaces</code>；本页的 intent 是人写的（<code>sources/intent.json</code>），所以产物来源记为「手写 intent」，不是「AI 生成」。
      </p>
      <div class="viewer" data-testid="intent-viewer">
        <div class="viewer-bar">
          <span class="viewer-file">intent.json</span>
          <span class="viewer-meta">{{ intentView.total }} 行 · {{ intentView.long && !intentView.open ? `默认展示前 ${previewCount} 行` : '全文' }}</span>
          <div class="viewer-actions">
            <el-button size="small" @click="copyText(intentView.key, codes.intent)">{{ copiedKey === intentView.key ? '已复制' : '复制' }}</el-button>
            <el-button size="small" @click="downloadText('intent.json', codes.intent)">下载</el-button>
            <el-button v-if="intentView.long" size="small" text @click="toggle(intentView.key)">{{ intentView.open ? '收起' : `展开全部 ${intentView.total} 行` }}</el-button>
          </div>
        </div>
        <pre class="code-pre" data-testid="intent-code"><code><span v-for="(line, index) in intentView.shown" :key="index" class="code-line"><span class="code-ln" aria-hidden="true">{{ index + 1 }}</span>{{ line || ' ' }}</span></code></pre>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3>claim / origin / replay 的含义</h3>
          <ul class="check-list">
            <li><strong>origin</strong>：只有 <code>ai</code> 是模型产物；<code>config</code> 是冻结配置（非模型）；<code>handcrafted</code> 是手写页。</li>
            <li><strong>claim</strong>：<code>execute</code> = 本端有 e2e 可交互；<code>compile</code> = 产物可编译；<code>measure</code> = 仅被度量。</li>
            <li><strong>replay</strong>：<code>frozen-config</code> 保存了模型输出的 config、可机械重放；<code>unavailable</code> 没存、不可重放；<code>handcrafted</code> 手写页不属生成。</li>
          </ul>
        </div>
        <div class="card">
          <h3>本页没有做什么</h3>
          <ul class="check-list">
            <li>没有做「同一 intent 的 AI 版本」；<strong>不把员工花名册说成用户管理的 AI 版</strong>。</li>
            <li>没有在页面里调用模型；AI 案例的 config 与元数据直接取自冻结文件（<code>employee-roster.config.json</code> / <code>meta.json</code> / <code>ai-cases.json</code>）。</li>
            <li>没有把 <code>purchase-approval</code> 写成可重放，也没有拿它当「本页的 AI 版本」。</li>
          </ul>
        </div>
      </div>
      <div class="inline-links">
        <span class="muted">AI 来路：</span>
        <router-link to="/ai-generated">/ai-generated</router-link>
        <router-link to="/ai-gallery">/ai-gallery</router-link>
        <router-link to="/ai-gallery/employee-roster">员工花名册</router-link>
        <router-link to="/ai-crud">/ai-crud</router-link>
        <router-link to="/guide/ai-delivery">AI 可验证交付</router-link>
        <router-link to="/guide/mcp-server">MCP 工具</router-link>
      </div>
    </section>

    <!-- ── 6. 三端 ────────────────────────────────────────────────────────── -->
    <section id="tri" class="demo-section" aria-labelledby="tri-title">
      <h2 id="tri-title" class="section-title"><span class="sec-index" aria-hidden="true">6</span>三端：同一份配置/契约，三套 UI 适配</h2>
      <p class="lead">
        同一份 <code>StructuredCrudConfig</code> / <code>CrudPageSchema</code> 在 Vue 3 + Element Plus、Vue 3 + Ant Design Vue、Vue 2 + Element UI 上可运行；
        但「可运行」不等于「像素一致」或「只差一行 import」—— wrapper、组件与能力按端适配，视觉跟随各自的 UI 库。
      </p>

      <div class="tri-shots">
        <figure v-for="shot in shots" :key="shot.key" class="tri-shot">
          <a :href="shot.href" target="_blank" rel="noopener noreferrer">
            <img :src="shot.src" :alt="shot.alt" width="1440" height="900" loading="lazy" />
          </a>
          <figcaption><strong>{{ shot.label }}</strong><span>{{ shot.caption }}</span></figcaption>
        </figure>
      </div>
      <p class="muted">
        实拍：同一份合同审批 schema 在三站的真实页面（<code>docs/product/shots.json</code>，由 <code>scripts/gen-product-shots.mjs</code> 拍摄），不是设计稿、不是占位图。
        这三张图证明「同一份 schema 换 UI 库能渲染」；它们<strong>不</strong>证明像素一致。
      </p>

      <h3>同名示例逐行实测（tri-render）</h3>
      <div class="stat-grid">
        <div v-for="renderer in triPairs.renderers" :key="renderer.key" class="stat">
          <span class="stat-k">{{ renderer.label }}</span>
          <span class="stat-v">{{ renderer.pairs }} 对同名示例 · 中位差 {{ renderer.medianDelta }} 行 · ≤10 行 {{ renderer.le10 }} 对 · ≤20 行 {{ renderer.le20 }} 对</span>
        </div>
      </div>
      <p class="muted">
        口径：相对「{{ triPairs.sourceLabel }}」的同名示例逐行比对（LCS；一处替换计 1 行），共 {{ triPairs.totalPairs }} 对；数据 <code>docs/tri-render/pairs.json</code>（脚本 <code>npm run tri-render:pairs</code>）。
        <strong>不是「只差一行 import」</strong>：中位差 AntDV {{ antdvRenderer?.medianDelta }} 行、Vue 2 {{ vue2Renderer?.medianDelta }} 行。
      </p>

      <h3>三端入口</h3>
      <div class="link-columns">
        <div class="card">
          <h4>主站 · Vue 3 + Element Plus</h4>
          <ul class="link-list">
            <li><router-link to="/demos/crud">/demos/crud（本页）</router-link></li>
            <li><router-link to="/flagship-approval">旗舰案例 · 合同审批</router-link></li>
            <li><router-link to="/components/es-crud-page">EsCrudPage 组件示例</router-link></li>
            <li><router-link to="/ai-gallery/employee-roster">AI 画廊 · 员工花名册（execute）</router-link></li>
          </ul>
        </div>
        <div class="card">
          <h4>es-pc · Vue 3 + Ant Design Vue</h4>
          <ul class="link-list">
            <li><a :href="links.pcCrud" target="_blank" rel="noopener noreferrer">/es-crud-page（EsCrudPage 示例与代码）</a></li>
            <li><a :href="links.pcFlagship" target="_blank" rel="noopener noreferrer">旗舰案例 · 合同审批</a></li>
            <li><a :href="links.pcCase" target="_blank" rel="noopener noreferrer">AI 画廊 · 员工花名册（compile）</a></li>
            <li><a :href="links.pcAiGenerated" target="_blank" rel="noopener noreferrer">/ai-generated</a></li>
          </ul>
        </div>
        <div class="card">
          <h4>es-eui · Vue 2 + Element UI</h4>
          <ul class="link-list">
            <li><a :href="links.euiCrud" target="_blank" rel="noopener noreferrer">/component/escrudpage（EsCrudPage）</a></li>
            <li><a :href="links.euiFlagship" target="_blank" rel="noopener noreferrer">旗舰案例 · 合同审批</a></li>
            <li><a :href="links.euiCase" target="_blank" rel="noopener noreferrer">AI 画廊 · 员工花名册（compile）</a></li>
            <li><a :href="links.euiAiGenerated" target="_blank" rel="noopener noreferrer">/ai-generated</a></li>
          </ul>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3>一致的是什么</h3>
          <ul class="check-list">
            <li>同一份 <code>StructuredCrudConfig</code> / <code>CrudPageSchema</code> 的字段三面、按钮、弹窗、权限与请求约定。</li>
            <li>同一份 AI 产物（员工花名册）三站同字节（<code>cases:check</code> 逐字节）；三站 claim 在 <code>ai-cases.json</code> 登记。</li>
            <li>确定性工具链与 UI 库无关：artifact@3 / patch@1 / verify_artifact / host@1。</li>
            <li>能力差异由能力矩阵登记（<router-link to="/capabilities">/capabilities</router-link>），不靠「多 UI 适配」一句话带过。</li>
          </ul>
        </div>
        <div class="card">
          <h3>不一致的是什么</h3>
          <ul class="check-list">
            <li>wrapper / 组件 / 导入包不同：<code>@es-plus/vue3</code> / <code>@es-plus/vue2</code> / <code>@es-plus/adapter-antdv</code>；同名示例并非只差一行 import。</li>
            <li>能力按端适配：例如 <code>virtual</code> 引擎、<code>editConfig</code> 等只在部分端可用（见能力矩阵）；Vue 2 端是 Vue 2.6 + composition-api，Vue 2 已 EOL。</li>
            <li>DOM / 样式跟随各自 UI 库：不承诺像素级一致；主题/暗色支持也不同（es-eui 站为 light-only）。</li>
            <li>claim 不同：员工花名册主站 <code>execute</code>（有 e2e），es-pc / es-eui 为 <code>compile</code>；不把主站 e2e 说成三端运行证据。</li>
            <li><strong>本页的用户管理只在主站运行</strong>：它的生成物与实跑区是主站这份；三端证据看同一份合同审批 / 员工花名册案例。</li>
          </ul>
        </div>
      </div>
      <div class="inline-links">
        <span class="muted">继续读：</span>
        <router-link to="/capabilities">能力地图</router-link>
        <router-link to="/guide/comparison">与其它方案对比</router-link>
        <router-link to="/cases">同名示例实测（/cases）</router-link>
        <router-link to="/guide/vue2-eol">Vue 2 支持周期</router-link>
        <router-link to="/guide/benchmark">性能与准确率基准</router-link>
      </div>
    </section>

    <!-- ── 7. 成本与边界 ──────────────────────────────────────────────────── -->
    <section id="cost" class="demo-section" aria-labelledby="cost-title">
      <h2 id="cost-title" class="section-title"><span class="sec-index" aria-hidden="true">7</span>成本与边界：数字带口径，反例也放上来</h2>
      <p class="lead">
        降幅只在同一页面、同一功能范围、同一把尺子下才有意义。下面两组数字分别来自 <code>docs/brand/one-config-diff.json</code> 与
        <code>docs/cases/cases-metrics.json</code> 的实测产物，页面没有手写百分比。
      </p>

      <h3>同一页面的两种口径：{{ pct(oneConfigDiff.metrics.markupPlusGlue.reduction) }} 与 {{ pct(oneConfigDiff.metrics.wholeFile.reduction) }}</h3>
      <div class="table-wrap">
        <table class="data-table">
          <caption class="es-visually-hidden">同一页面的模板胶水与整页行数两种口径</caption>
          <thead>
            <tr><th scope="col">口径</th><th scope="col">原生</th><th scope="col">es-plus</th><th scope="col">降幅</th><th scope="col">拆解 / 计数规则</th></tr>
          </thead>
          <tbody>
            <tr v-for="row in costRows" :key="row.key">
              <td>{{ row.label }}</td>
              <td class="num">{{ row.native }} 行</td>
              <td class="num">{{ row.esplus }} 行</td>
              <td class="num"><strong>{{ pct(row.reduction) }}</strong></td>
              <td>{{ row.rule }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="muted">
        口径原文：{{ oneConfigDiff.metric }}<br />
        场景：{{ oneConfigDiff.scope }}。源码 <code>docs/brand/one-config/{native,esplus}.vue</code>；脚本 <code>npm run one-config:gen</code>；对照页
        <router-link to="/native-vs-ai">原生 · 手写 · AI 三栏对照</router-link> 与 <router-link to="/guide/comparison">与其它方案对比</router-link>。
        <strong>只报 {{ pct(oneConfigDiff.metrics.markupPlusGlue.reduction) }} 是不诚实的</strong>：整页分母里还有 schema 本身，所以同时给出 {{ pct(oneConfigDiff.metrics.wholeFile.reduction) }}。
      </p>

      <h3>反例与另一把更严的尺子</h3>
      <p class="callout is-warning" data-testid="counterexample">
        <strong>反例：码值列场景 {{ costLine('status-column').native }} → {{ costLine('status-column').es }} 行（{{ pct(costLine('status-column').reduction) }}）。</strong>
        小场景下配置比手写长：用 <code>dataOptions</code> 写三个码值与空值占位，比模板里写三条 <code>v-if</code> 多出几行 JSON；换来的是 <code>v-if</code> 归零、码值集中、换端不用重写。别用 {{ pct(oneConfigDiff.metrics.markupPlusGlue.reduction) }} 盖过它。
      </p>
      <div class="table-wrap">
        <table class="data-table">
          <caption class="es-visually-hidden">同一把尺子（整文件非空行）量两个场景</caption>
          <thead>
            <tr><th scope="col">场景</th><th scope="col">原生行数</th><th scope="col">es-plus 行数</th><th scope="col">行数变化</th><th scope="col">模板事件</th><th scope="col">自写函数</th><th scope="col">v-if</th></tr>
          </thead>
          <tbody>
            <tr v-for="scenario in casesMetrics.scenarios" :key="scenario.id">
              <td>{{ scenario.title }}</td>
              <td class="num">{{ scenario.native.lines }}</td>
              <td class="num">{{ scenario.es.lines }}</td>
              <td class="num"><strong :class="scenario.reduction.lines < 0 ? 'plus' : ''">{{ pct(scenario.reduction.lines) }}</strong></td>
              <td class="num">{{ scenario.native.events }} → {{ scenario.es.events }}</td>
              <td class="num">{{ scenario.native.functions }} → {{ scenario.es.functions }}</td>
              <td class="num">{{ scenario.native.vIf }} → {{ scenario.es.vIf }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="muted">
        口径：整文件非空行（含数据与 schema，不藏配置成本），比上面的「模板 + 胶水」更严，所以数字更保守；事件 / 自写函数 / <code>v-if</code> 同尺统计。
        数据 <code>docs/cases/cases-metrics.json</code>（脚本 <code>npm run cases:metrics</code>）；完整对比见 <router-link to="/cases">核心案例总览</router-link>。
      </p>

      <div class="grid-2">
        <div class="card">
          <h3>不适合 / 不做</h3>
          <ul class="check-list">
            <li>任意布局编排、仪表盘、可视化大屏、拖拽搭建：整页 schema 不做任意布局，组合只到 <code>stack / grid / tabs</code> + component / slot。</li>
            <li>表单数组 / 子表单 / 复杂布局：表单只到一层嵌套字段；页面只有一两张表单或 CRUD 页面 &lt; 5 个时，配置层的间接性大于收益。</li>
            <li>不用 Element Plus / Element UI / Ant Design Vue 的工程：渲染端绑定是刻意的。</li>
            <li>移动端卡片模式、严格键盘网格、像素级三端一致：不在当前能力内。</li>
            <li>想让 AI 自由生成任意界面 / 全栈应用：es-plus 是工具提供者与落地层，自身不调用模型。</li>
          </ul>
          <p class="muted">更完整的取舍与「何时不要选」见 <router-link to="/guide/comparison">与其它方案对比</router-link>。</p>
        </div>
        <div class="card">
          <h3>mock / 真实后端边界</h3>
          <ul class="check-list">
            <li>本页<strong>不连真实后端</strong>：列表 / 保存 / 删除 / 导出都在浏览器内存里模拟；没有登录、权限、接口错误处理与重试；刷新恢复 {{ fullStats.mockRows }} 条初始数据。</li>
            <li>接真实后端：把 <code>mock.js</code> 的 <code>createHttpRequest</code> 换成你的 axios / fetch；写请求按 <code>Page.vue</code> 的 <code>ACTION_REQUESTS</code> 或 <code>IR.data.write</code> 约定；分页 / 筛选参数映射按后端适配。</li>
            <li>三端实拍与 AI 案例页的 mock 也各有边界（见各自页脚与案例说明）；它们是演示数据，不是线上接口。</li>
            <li>配方 10 给了接真实后端的做法与错误三通道：<router-link to="/guide/recipes">/guide/recipes</router-link>。</li>
          </ul>
        </div>
      </div>

      <div class="card">
        <h3>生成器与校验的边界</h3>
        <ul class="check-list">
          <li>不生成路由 / 菜单 / 登录 / 权限壳：<code>Page.vue</code> 要宿主挂进自己的路由，并配置全局 <code>httpRequest</code>。</li>
          <li><code>sfc</code> 模式保真度低于 <code>schema</code> 模式（<code>dialogs</code> / <code>toolbarBtns</code> / <code>operationColumn</code> 不会全量发射）；本页用 schema 模式。</li>
          <li><code>patch</code> 不写盘、<code>verify</code> 只判不改且不运行编译器、<code>host</code> 不参与指纹、<code>fingerprint</code> 不是安全签名 —— 四者都不要越界解读。</li>
          <li>schema 不表达任意 <code>render</code> / JSX 逃生舱；多区块与自定义布局走自由组合（<router-link to="/demos/composition">/demos/composition</router-link>、<router-link to="/guide/composition">组合指南</router-link>）。</li>
          <li>发布状态：<strong>已随 2.1.0 发布（2026-12-18）</strong>（artifact@3 / patch@1 / host@1 等；见 <code>docs/product/release-state.json</code>）；本页展示的是仓库当前实现与构建期冻结产物，与当前已发布工具面一致。</li>
        </ul>
      </div>
    </section>

    <!-- ── 8. 延伸 ────────────────────────────────────────────────────────── -->
    <section id="more" class="demo-section" aria-labelledby="more-title">
      <h2 id="more-title" class="section-title"><span class="sec-index" aria-hidden="true">8</span>延伸：下一步去哪</h2>
      <div class="link-grid">
        <router-link class="card link-card" to="/guide/crud-page">
          <h3>整页 CRUD 指南</h3>
          <p>配置字段、按钮面、弹窗、请求约定与常见错误。</p>
        </router-link>
        <router-link class="card link-card" to="/guide/recipes">
          <h3>10 个实战配方</h3>
          <p>标准 CRUD、只读报表、多弹窗、handoff、patch、权限与 i18n、接真实后端。</p>
        </router-link>
        <router-link class="card link-card" to="/flagship-approval">
          <h3>旗舰案例 · 合同审批</h3>
          <p>手写 JSON + 完整业务闭环（查询联动、跨页勾选、批量审批、行级权限）。</p>
        </router-link>
        <router-link class="card link-card" to="/ai-gallery">
          <h3>AI 案例画廊</h3>
          <p>AI 生成 / 冻结配置 / 手写案例；每张卡标注 origin、claim、replay 与产物。</p>
        </router-link>
        <router-link class="card link-card" to="/guide/ai-delivery">
          <h3>AI 可验证交付</h3>
          <p>artifact@3 → read_page → patch@1 → verify_artifact → handoff / eject 的闭环。</p>
        </router-link>
        <router-link class="card link-card" to="/two-routes">
          <h3>两条主线</h3>
          <p>整页 CRUD 与自由组合：什么时候用哪条，以及怎么选。</p>
        </router-link>
        <router-link class="card link-card" to="/playground">
          <h3>Playground</h3>
          <p>在线改配置，实时看表单、表格与弹窗；产物可复制回项目。</p>
        </router-link>
        <router-link class="card link-card" to="/native-vs-ai">
          <h3>原生 · 手写 · AI 三栏对照</h3>
          <p>同一功能的三种写法，用同一把尺子量成本。</p>
        </router-link>
        <router-link class="card link-card" to="/guide/mcp-server">
          <h3>MCP 工具参考</h3>
          <p>工具面、profile、host 协议、verify 与 patch 的契约细节。</p>
        </router-link>
      </div>

      <div class="card">
        <h3>EsCrudPage 的完整 SFC 示例（组件级代码字典）</h3>
        <p class="muted">
          下面每个链接都落到 <router-link to="/components/es-crud-page">/components/es-crud-page</router-link> 的具体示例（完整 SFC + 预览 + 复制）；本页不搬运它们。
          另外 12 个示例里的 <code>CustomRender</code> / <code>ProgramOpen</code> / <code>Permission</code> 等逃生舱写法，是 schema 之外的手写层，别和本页的「纯配置」混为一谈。
        </p>
        <ul class="example-links">
          <li v-for="example in exampleLinks" :key="example.anchor">
            <router-link :to="`/components/es-crud-page#${example.anchor}`">{{ example.label }}</router-link>
          </li>
        </ul>
      </div>

      <div class="card evidence-card" data-testid="evidence">
        <h3>证据与复跑</h3>
        <p class="muted">
          本页 {{ manifest.count }} 个冻结产物、{{ provenance.crossChecks.length }} 项交叉校验、{{ provenance.sources.length }} 个输入源（SHA-256 在 <code>provenance.json</code>）；
          页面没有手写数字。所有产物在 <code>docs/demos/crud/</code>，页面只读它们。
        </p>
        <div class="cmd-grid">
          <div class="cmd"><span class="cmd-k">重新生成</span><code>{{ provenance.commands.generate }}</code></div>
          <div class="cmd"><span class="cmd-k">CI 校验</span><code>{{ provenance.commands.check }}</code></div>
        </div>
        <div class="action-row">
          <el-button size="small" @click="downloadText('provenance.json', codes.provenance)">下载 provenance.json</el-button>
          <el-button size="small" @click="downloadText('manifest.json', codes.manifest)">下载 manifest.json</el-button>
          <el-button size="small" @click="copyText('gen-command', provenance.commands.check)">{{ copiedKey === 'gen-command' ? '已复制' : '复制校验命令' }}</el-button>
        </div>
        <p class="muted">
          生成器：<code>{{ provenance.generator }}</code>；契约：{{ provenance.contracts.artifact }} · {{ provenance.contracts.patch }} · {{ provenance.contracts.verify }} · {{ provenance.contracts.host }} · {{ provenance.contracts.crudIr }}；
          发布状态：已随 2.1.0 发布（2026-12-18）（见 <code>docs/product/release-state.json</code>）；当前仍以 2.2.0 已发布工具面为准。
        </p>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { EsCrudPage } from '@es-plus/vue3'
import { crossSiteUrl } from '@/utils/sites'
import { assetUrl } from '@/utils/asset-url.js'
import { usePageMeta } from '@/utils/page-meta'

// ── 构建期产物（docs/demos/crud/ 为单源；页面只读，不手写数字）────────────────
import fullConfig from '../../../docs/demos/crud/configs/full.json'
import minimalConfig from '../../../docs/demos/crud/configs/minimal.json'
import aiConfig from '../../../docs/demos/crud/configs/ai-origin.json'
import aiProvenance from '../../../docs/demos/crud/configs/ai-origin.provenance.json'
import pageSchema from '../../../docs/demos/crud/generated/page-schema.json'
import artifact from '../../../docs/demos/crud/generated/artifact.json'
import artifactSummary from '../../../docs/demos/crud/generated/artifact-summary.json'
import host from '../../../docs/demos/crud/generated/host.json'
import readPage from '../../../docs/demos/crud/generated/read-page.json'
import sceneCall from '../../../docs/demos/crud/generated/scene-call.json'
import fieldMatrix from '../../../docs/demos/crud/generated/field-matrix.json'
import minimalCheck from '../../../docs/demos/crud/generated/minimal-check.json'
import hostStates from '../../../docs/demos/crud/generated/host-states.json'
import patch1 from '../../../docs/demos/crud/patch/step1-add-id.json'
import patch2 from '../../../docs/demos/crud/patch/step2-rename.json'
import patchStale from '../../../docs/demos/crud/patch/stale-base.json'
import patchNoChange from '../../../docs/demos/crud/patch/no-change.json'
import patchRegen from '../../../docs/demos/crud/patch/regenerate.json'
import verifyPass from '../../../docs/demos/crud/verify/pass.json'
import verifyAfter from '../../../docs/demos/crud/verify/after-patch.json'
import verifyFail from '../../../docs/demos/crud/verify/fail.json'
import renamedConfig from '../../../docs/demos/crud/patch/renamed.config.json'
import provenance from '../../../docs/demos/crud/provenance.json'
import manifest from '../../../docs/demos/crud/manifest.json'
import { createHttpRequest, handleDialogConfirm, handleRowAction, listUsers, toCsv } from '../../../docs/demos/crud/mock.js'

// ── 站点内已有的单源数据（成本 / 三端实测）───────────────────────────────────
import oneConfigDiff from '@/brand/one-config-diff.json'
import casesMetrics from '@/cases/cases-metrics.json'
import triPairs from '@/tri-render/pairs.json'

usePageMeta('demos-crud')

const route = useRoute()
const router = useRouter()
const pretty = (value) => JSON.stringify(value, null, 2)
const pct = (value) => (value > 0 ? `−${value}%` : value < 0 ? `+${Math.abs(value)}%` : '0%')

// ── 页面数据视图 ────────────────────────────────────────────────────────────
const ORIGIN_LABEL = { ai: 'AI 生成', config: '冻结配置 · 非模型', handcrafted: '手写页' }
const CLAIM_LABEL = { execute: '可交互（有 e2e）', compile: '产物可编译', measure: '仅被度量' }
const REPLAY_LABEL = {
  'frozen-config': '可机械重放（冻结配置）',
  unavailable: '不可重放（模型输出的 config 未保存）',
  handcrafted: '手写页（非生成）',
}
const aiOriginLabel = ORIGIN_LABEL[aiProvenance.origin] ?? aiProvenance.origin
const aiClaimLabel = CLAIM_LABEL[aiProvenance.claim] ?? aiProvenance.claim
const aiReplayLabel = REPLAY_LABEL[aiProvenance.replay.kind] ?? aiProvenance.replay.kind
const purchase = aiProvenance.contrast['purchase-approval']
const purchaseReplayLabel = REPLAY_LABEL[purchase.replay.kind] ?? purchase.replay.kind

const fullStats = fieldMatrix.stats
const fullHash = artifactSummary.config.hash
const pageFileMeta = artifactSummary.files.find((file) => file.path === 'Page.vue')
const schemaFileMeta = artifactSummary.files.find((file) => file.path === 'schema.ts')
const schemaCounts = {
  query: (pageSchema.formItems ?? []).length,
  columns: (pageSchema.columns ?? []).length,
  dialogs: Object.keys(pageSchema.dialogs ?? {}),
  actions: pageSchema.actions ?? [],
}
const irCounts = {
  fields: readPage.result.ir.fields.length,
  write: Object.keys(readPage.result.ir.data.write ?? {}).length,
  writeKeys: Object.keys(readPage.result.ir.data.write ?? {}),
}
const failedChecks = verifyFail.result.checks.filter((check) => !check.ok)
const p1 = patch1.result
const p2 = patch2.result
const ncResult = patchNoChange.result
const regen = patchRegen.generateFromConfig
const verifyPassResult = verifyPass.result
const verifyFailResult = verifyFail.result
const verifyAfterResult = verifyAfter.result
const detectOutcome = provenance.toolCalls.find((call) => call.tool === 'detect_project_target')?.outcome ?? {}
const mcpSequence = [
  'detect_project_target',
  "generate_scene({ scene: 'crud', intent })",
  "read_page({ code: 'generated/schema.ts', ir: true })",
  'patch_config',
  'verify_artifact',
]
const costLine = (id) => {
  const scenario = casesMetrics.scenarios.find((item) => item.id === id)
  return { native: scenario?.native.lines ?? 0, es: scenario?.es.lines ?? 0, reduction: scenario?.reduction.lines ?? 0 }
}
const costRows = computed(() => {
  const breakdown = oneConfigDiff.breakdown
  return [
    {
      key: 'glue',
      label: oneConfigDiff.metrics.markupPlusGlue.label,
      native: oneConfigDiff.metrics.markupPlusGlue.native,
      esplus: oneConfigDiff.metrics.markupPlusGlue.esplus,
      reduction: oneConfigDiff.metrics.markupPlusGlue.reduction,
      rule: `模板 ${breakdown.native.templateLines} + 胶水 ${breakdown.native.glueLines} = ${breakdown.native.templateLines + breakdown.native.glueLines} → 模板 ${breakdown.esplus.templateLines} + 胶水 ${breakdown.esplus.glueLines} = ${breakdown.esplus.templateLines + breakdown.esplus.glueLines}；字段与列的声明两侧都写，不计入降幅`,
    },
    {
      key: 'whole',
      label: oneConfigDiff.metrics.wholeFile.label,
      native: oneConfigDiff.metrics.wholeFile.native,
      esplus: oneConfigDiff.metrics.wholeFile.esplus,
      reduction: oneConfigDiff.metrics.wholeFile.reduction,
      rule: `整页行数（含空行与数据）${breakdown.native.totalLines} → ${breakdown.esplus.totalLines}`,
    },
  ]
})
const sections = [
  { id: 'run', label: '1 运行' },
  { id: 'config', label: '2 配置' },
  { id: 'artifacts', label: '3 生成物' },
  { id: 'patch', label: '4 改一次 + verify' },
  { id: 'ai-origin', label: '5 AI 来路' },
  { id: 'tri', label: '6 三端' },
  { id: 'cost', label: '7 成本与边界' },
  { id: 'more', label: '8 延伸' },
]
const exampleLinks = [
  { anchor: 'demo-basic', label: '基础 CRUD：一行 actions 派生' },
  { anchor: 'demo-ir-mode', label: 'IR 模式：一份 CrudPageIR 同时表达渲染与请求' },
  { anchor: 'demo-multi-dialog', label: '多弹窗绑定' },
  { anchor: 'demo-custom-render', label: '自定义弹窗内容（render 逃生舱）' },
  { anchor: 'demo-dynamic-title', label: '动态标题与回填' },
  { anchor: 'demo-row-confirm', label: '行确认与删除' },
  { anchor: 'demo-permission', label: '权限控制按钮' },
  { anchor: 'demo-custom-footer', label: '自定义弹窗底部' },
  { anchor: 'demo-program-open', label: '程序化控制弹窗' },
  { anchor: 'demo-hidden-column', label: '隐藏操作列' },
  { anchor: 'demo-export-fallback', label: '导出按钮兜底' },
  { anchor: 'demo-full-business', label: '完整业务：多弹窗 + 导出' },
]
const shots = [
  {
    key: 'vue3',
    label: '主站 · Vue 3 + Element Plus',
    src: assetUrl('product/docs-flagship-approval-light.png'),
    href: crossSiteUrl('vue3', '/flagship-approval'),
    alt: '合同审批工作台在三站实拍的对照图：主站 Vue 3 + Element Plus',
    caption: '合同审批工作台（docs/cases/flagship-approval.json）',
  },
  {
    key: 'antdv',
    label: 'es-pc · Vue 3 + Ant Design Vue',
    src: assetUrl('product/pc-flagship-approval-light.png'),
    href: crossSiteUrl('antdv', '/flagship-approval'),
    alt: '合同审批工作台在三站实拍的对照图：es-pc Vue 3 + Ant Design Vue',
    caption: '同一份 schema 换 Ant Design Vue 渲染',
  },
  {
    key: 'vue2',
    label: 'es-eui · Vue 2 + Element UI',
    src: assetUrl('product/eui-flagship-approval-light.png'),
    href: crossSiteUrl('vue2', '/flagship-approval'),
    alt: '合同审批工作台在三站实拍的对照图：es-eui Vue 2 + Element UI',
    caption: '同一份 schema 在 Vue 2.6 + Element UI 渲染',
  },
]
const links = {
  pcCrud: crossSiteUrl('antdv', '/es-crud-page'),
  euiCrud: crossSiteUrl('vue2', '/component/escrudpage'),
  pcCase: crossSiteUrl('antdv', '/ai-gallery/employee-roster'),
  euiCase: crossSiteUrl('vue2', '/ai-gallery/employee-roster'),
  pcFlagship: crossSiteUrl('antdv', '/flagship-approval'),
  euiFlagship: crossSiteUrl('vue2', '/flagship-approval'),
  pcAiGenerated: crossSiteUrl('antdv', '/ai-generated'),
  euiAiGenerated: crossSiteUrl('vue2', '/ai-generated'),
}
const antdvRenderer = triPairs.renderers.find((renderer) => renderer.key === 'antdv')
const vue2Renderer = triPairs.renderers.find((renderer) => renderer.key === 'vue2')

// ── 代码块字符串（全部来自生成物；无手写示例）─────────────────────────────────
const pageVue = artifact.files.find((file) => file.path === 'Page.vue').code
const codes = {
  minimal: pretty(minimalConfig),
  full: pretty(fullConfig),
  ai: pretty(aiConfig),
  aiProvenance: pretty(aiProvenance),
  pageVue,
  pageSchema: pretty(pageSchema),
  ir: pretty(readPage.result.ir),
  artifactSummary: pretty(artifactSummary),
  artifactFull: pretty(artifact),
  host: pretty(host),
  intent: pretty(sceneCall.args.intent),
  step1Ops: pretty(patch1.ops),
  step2Ops: pretty(patch2.ops),
  patch1: pretty(patch1),
  patch2: pretty(patch2),
  stale: pretty(patchStale),
  noChange: pretty(patchNoChange),
  regenerate: pretty(patchRegen),
  renamedConfig: pretty(renamedConfig),
  verifyPass: pretty(verifyPass),
  verifyAfter: pretty(verifyAfter),
  verifyFail: pretty(verifyFail),
  provenance: pretty(provenance),
  manifest: pretty(manifest),
}
const PREVIEW = 34
const previewCount = PREVIEW
const splitLines = (text) => String(text).replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n')
const expanded = reactive({})
const copiedKey = ref('')
let copiedTimer = null
function makeView(key, text) {
  const lines = splitLines(text)
  const long = lines.length > PREVIEW
  const open = expanded[key] === true
  return { key, total: lines.length, long, open, shown: open || !long ? lines : lines.slice(0, PREVIEW) }
}
function toggle(key) {
  expanded[key] = !expanded[key]
}
function copyText(key, text) {
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  textarea.remove()
  if (!ok && navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).catch(() => {})
  }
  copiedKey.value = key
  if (copiedTimer) clearTimeout(copiedTimer)
  copiedTimer = setTimeout(() => {
    if (copiedKey.value === key) copiedKey.value = ''
  }, 2000)
}
function copyJson(key, value) {
  copyText(key, pretty(value))
}
function downloadText(name, text, mime = 'application/json;charset=utf-8') {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

// ── 页内锚点（hash 路由：不能直接改 location.hash，会把路由顶成 404）──────────
function sectionHref(id) {
  return router.resolve({ path: route.path, hash: `#${id}` }).href
}
function goSection(id, updateUrl = true) {
  const el = document.getElementById(id)
  if (el) {
    const top = el.getBoundingClientRect().top + window.scrollY - 88
    window.scrollTo({ top, behavior: 'smooth' })
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1')
  }
  if (updateUrl) {
    try {
      history.replaceState(history.state, '', sectionHref(id))
    } catch {
      /* 不支持 history 的环境忽略：滚动已经发生 */
    }
  }
}
onMounted(() => {
  if (!route.hash) return
  const id = decodeURIComponent(route.hash.replace(/^#/, ''))
  nextTick(() => {
    requestAnimationFrame(() => requestAnimationFrame(() => goSection(id, false)))
  })
})

// ── 配置 tabs ────────────────────────────────────────────────────────────────
const configTab = ref('full')
const configTabs = [
  { id: 'minimal', label: '最小配置' },
  { id: 'full', label: '完整配置' },
  { id: 'ai', label: 'AI 来路' },
]
const configActive = computed(() => {
  if (configTab.value === 'minimal') {
    return { key: 'config-minimal', code: codes.minimal, file: 'minimal.config.json', downloadName: 'minimal.config.json', downloadText: codes.minimal }
  }
  if (configTab.value === 'ai') {
    return { key: 'config-ai', code: codes.ai, file: 'employee-roster.config.json', downloadName: 'employee-roster.config.json', downloadText: codes.ai }
  }
  return { key: 'config-full', code: codes.full, file: 'full.config.json', downloadName: 'full.config.json', downloadText: codes.full }
})
const configView = computed(() => makeView(configActive.value.key, configActive.value.code))

// ── 生成物 tabs ──────────────────────────────────────────────────────────────
const artifactTab = ref('page')
const artifactTabs = [
  { id: 'page', label: 'Page.vue' },
  { id: 'schema', label: 'CrudPageSchema' },
  { id: 'ir', label: 'CrudPageIR' },
  { id: 'artifact', label: 'artifact@3' },
  { id: 'host', label: 'host' },
]
const artifactActive = computed(() => {
  switch (artifactTab.value) {
    case 'page':
      return {
        key: 'artifact-page',
        code: codes.pageVue,
        file: 'Page.vue',
        fileNote: '',
        downloadName: 'Page.vue',
        downloadText: codes.pageVue,
        title: 'Page.vue · 包装 SFC（schema 模式）',
        what: '把 CrudPageSchema 挂进 <es-crud-page> 的页面壳，带 fetchData、ACTION_REQUESTS、handleDialogConfirm、handleDelete、handleBtnClick。',
        consumer: '宿主挂进自己的路由；请求走全局 httpRequest。',
        replay: "generate_scene({ scene: 'crud', intent }) 的 files[1]；或 generateFromConfig(config, { mode: 'schema' }) 的 wrapperCode",
        boundary: '依赖全局 httpRequest 与动作请求约定；不启动路由 / 菜单 / 登录壳。本页实跑区改用同一份 pageSchema + 本地 mock 宿主，没有直接挂这个 SFC。',
      }
    case 'schema':
      return {
        key: 'artifact-schema',
        code: codes.pageSchema,
        file: 'page-schema.json',
        fileNote: '',
        downloadName: 'page-schema.json',
        downloadText: codes.pageSchema,
        title: 'CrudPageSchema · 渲染面（实跑区挂的就是它）',
        what: '查询表单、列、分页、弹窗、actions 与 __esPlusSource 出处；0 个函数、0 段 JSX。',
        consumer: '<es-crud-page :schema>（本页实跑区）、Page.vue、es-pc / es-eui 的同源宿主。',
        replay: "generateFromConfig(config, { mode: 'schema' }).schema",
        boundary: 'schema 不表达任意 render / JSX 逃生舱；render 函数形态只在手写 config 或组合页里出现。__esPlusSource 是出处，运行时组件不使用，read_page 用它解压回配置。',
      }
    case 'ir':
      return {
        key: 'artifact-ir',
        code: codes.ir,
        file: 'crud-page-ir.json',
        fileNote: '',
        downloadName: 'crud-page-ir.json',
        downloadText: codes.ir,
        title: 'CrudPageIR · 回读投影（es-plus.crud@4）',
        what: 'data.list / data.write、fields（inQuery/inTable/inForm）、buttons、dialogs、actions、pagination。',
        consumer: '<es-crud-page :ir> 可直接消费；宿主也可照 data.write 自动发请求；read_page 回读用。',
        replay: "read_page({ code: 'generated/schema.ts', ir: true })，与 crudIrFromConfig(config).ir 同一份",
        boundary: 'IR 不携带 __esPlusSource（irLosses 1 条）；旧版 dialogFormItems 模式会记 losses。它不是「另一套页面定义」，而是 schema 的机械投影。',
      }
    case 'artifact':
      return {
        key: 'artifact-envelope',
        code: codes.artifactSummary,
        file: 'artifact-summary.json',
        fileNote: '摘要；下载为完整信封',
        downloadName: 'crud-page.artifact.json',
        downloadText: codes.artifactFull,
        title: 'artifact@3 信封 · 身份与指纹',
        what: 'contract / scene / artifact / target / mode / files / config / warnings / fingerprint / regionHashes / generator / capability。',
        consumer: '宿主去重、缓存、比对；eval 与验收；artifact 引用与指纹校验。',
        replay: 'generate_scene 成功响应的 structuredContent（去掉 host 块即信封）',
        boundary: 'fingerprint 是 SHA-256 内容身份，不是安全签名；generator 与 capability 是出处 / 解释视图，不参与指纹。展示的是投影摘要（省略 files[].code），下载得到含源码的完整信封。',
      }
    default:
      return {
        key: 'artifact-host',
        code: codes.host,
        file: 'host.json',
        fileNote: '',
        downloadName: 'host.json',
        downloadText: codes.host,
        title: 'host 块 · 宿主闭环（esplus.host@1）',
        what: 'ownership（generator / managed / patch 工具）、preflight、runtime、preview、verify、next、budget；state = generated。',
        consumer: '宿主按 next[] 依次调 read_page → verify_artifact；改配置走 ownership.patch.tool = patch_config。',
        replay: '每次生成成功响应都会带 host 块；失败分支没有。',
        boundary: 'host 不是产物身份，不参与 fingerprint；next[] 里的工具必须在当前 profile 注册（本页用 full 档）。状态机轨迹见第 4 节。',
      }
  }
})
const artifactView = computed(() => makeView(artifactActive.value.key, artifactActive.value.code))

// ── 其余 code viewer ─────────────────────────────────────────────────────────
const intentView = computed(() => makeView('intent', codes.intent))
const step1View = computed(() => makeView('step1-ops', codes.step1Ops))
const step2View = computed(() => makeView('step2-ops', codes.step2Ops))

// ── tabs 键盘（← → Home End）─────────────────────────────────────────────────
function onTabKeydown(event, kind) {
  const tabs = kind === 'config' ? configTabs : artifactTabs
  const current = kind === 'config' ? configTab.value : artifactTab.value
  // 以「当前聚焦的 tab」为基准（而不是已选中的 tab）：focus() 落在未选中 tab 上时方向键仍符合直觉。
  const prefix = `${kind}-tab-`
  const focusedId = typeof event.currentTarget?.id === 'string' && event.currentTarget.id.startsWith(prefix)
    ? event.currentTarget.id.slice(prefix.length)
    : current
  const index = Math.max(0, tabs.findIndex((tab) => tab.id === focusedId))
  let next = index
  if (event.key === 'ArrowRight') next = (index + 1) % tabs.length
  else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = tabs.length - 1
  else return
  event.preventDefault()
  const id = tabs[next].id
  if (kind === 'config') configTab.value = id
  else artifactTab.value = id
  nextTick(() => document.getElementById(`${kind}-tab-${id}`)?.focus())
}

// ── 运行区：真实 es-crud-page + 本地 mock ─────────────────────────────────────
const crudRef = ref(null)
const mockHttp = createHttpRequest({ delay: 140 })
let openedRow = null
function onDialogOpen(key, row) {
  openedRow = row ?? null
}
function onDialogConfirm(key, data) {
  const message = handleDialogConfirm(key, data, openedRow)
  openedRow = null
  if (!message) return
  ElMessage.success(message)
  crudRef.value?.refresh?.()
}
function onBtnClick(key, row) {
  if (key === 'export') {
    const rows = listUsers()
    downloadText('用户列表.csv', toCsv(rows), 'text/csv;charset=utf-8')
    ElMessage.success(`已导出 ${rows.length} 条用户`)
    return
  }
  const message = handleRowAction(key, row)
  if (message) {
    ElMessage.success(message)
    crudRef.value?.refresh?.()
  }
}
</script>

<style lang="scss" scoped>
/* 所有字号 / 间距 / 颜色走设计 token（--es-* 或 Element Plus 既有别名），不写新字面量。 */
.crud-demo {
  max-width: 1280px;
  margin: 0 auto;
  padding: var(--es-space-2) var(--es-space-5) var(--es-space-7);
  color: var(--text-color-regular);
  line-height: 1.7;
}

a {
  color: var(--es-link);
  text-underline-offset: 2px;
}

a:hover {
  color: var(--es-link-hover);
}

code {
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
  padding: 0 var(--es-space-1);
  border-radius: var(--es-radius-xs);
  background: var(--es-fill);
  color: var(--es-text-primary);
}

/* ── Hero ─────────────────────────────────────────────────────────────── */
.hero {
  padding: var(--es-space-6);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-lg);
  background: linear-gradient(135deg, var(--es-brand-tint), var(--es-bg) 70%);
  margin-bottom: var(--es-space-5);
}

.hero-eyebrow {
  display: inline-flex;
  align-items: center;
  margin: 0;
  padding: var(--es-space-1) var(--es-space-3);
  border-radius: var(--es-radius-full);
  background: var(--es-brand-tint);
  color: var(--es-brand-strong);
  font-size: var(--es-text-xs);
  font-weight: 600;
  letter-spacing: 0.02em;
}

.hero h1 {
  margin: var(--es-space-3) 0 var(--es-space-3);
  font-size: var(--es-text-32);
  line-height: 1.28;
  color: var(--es-text-primary);
  max-width: 30ch;
}

.hero-lead {
  margin: 0;
  max-width: 86ch;
  font-size: var(--es-text-md);
  line-height: 1.85;
  color: var(--es-text-regular);
}

.hero-badges {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin-top: var(--es-space-4);
}

.badge {
  display: inline-flex;
  align-items: center;
  padding: var(--es-space-1) var(--es-space-3);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-full);
  background: var(--es-bg);
  color: var(--es-text-regular);
  font-size: var(--es-text-xs);
  font-weight: 500;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-3);
  margin-top: var(--es-space-5);
}

.cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: var(--es-space-2) var(--es-space-4);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
  color: var(--es-text-primary);
  font-size: var(--es-text-base);
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition: background-color var(--es-duration-fast) var(--es-ease), border-color var(--es-duration-fast) var(--es-ease);
}

.cta:hover {
  border-color: var(--es-brand-strong);
  color: var(--es-brand-strong);
}

.cta.is-primary {
  background: var(--es-brand-strong);
  border-color: var(--es-brand-strong);
  color: var(--es-bg);
}

.cta.is-primary:hover {
  color: var(--es-bg);
  filter: brightness(1.06);
}

.cta:focus-visible,
.tab:focus-visible,
.section-link:focus-visible {
  outline: none;
  box-shadow: var(--es-focus-ring);
}

.hero-note {
  margin: var(--es-space-4) 0 0;
  max-width: 90ch;
  font-size: var(--es-text-sm);
  line-height: 1.8;
  color: var(--es-text-secondary);
}

/* ── 页内导航 ─────────────────────────────────────────────────────────── */
.section-nav {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  padding: var(--es-space-3);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
  margin-bottom: var(--es-space-6);
}

.section-link {
  padding: var(--es-space-1) var(--es-space-3);
  border-radius: var(--es-radius-full);
  background: var(--es-fill-light);
  color: var(--es-text-regular);
  font-size: var(--es-text-xs);
  font-weight: 500;
  text-decoration: none;
}

.section-link:hover {
  background: var(--es-brand-tint);
  color: var(--es-brand-strong);
}

/* ── 章节 ─────────────────────────────────────────────────────────────── */
.demo-section {
  margin-top: var(--es-space-7);
  padding-top: var(--es-space-6);
  border-top: 1px solid var(--es-border-lighter);
  scroll-margin-top: 88px;
}

.section-title {
  display: flex;
  align-items: baseline;
  gap: var(--es-space-2);
  margin: 0 0 var(--es-space-3);
  font-size: var(--es-text-2xl);
  line-height: 1.35;
  color: var(--es-text-primary);
}

.sec-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  flex: none;
  border-radius: var(--es-radius-full);
  background: var(--es-brand-tint);
  color: var(--es-brand-strong);
  font-size: var(--es-text-sm);
  font-weight: 700;
}

.demo-section h3 {
  margin: var(--es-space-5) 0 var(--es-space-2);
  font-size: var(--es-text-lg);
  line-height: 1.45;
  color: var(--es-text-primary);
}

.demo-section h4 {
  margin: 0 0 var(--es-space-2);
  font-size: var(--es-text-base);
  color: var(--es-text-primary);
}

.lead {
  margin: 0 0 var(--es-space-3);
  max-width: 88ch;
  font-size: var(--es-text-md);
  line-height: 1.85;
  color: var(--es-text-regular);
}

.muted {
  margin: var(--es-space-2) 0 0;
  font-size: var(--es-text-sm);
  line-height: 1.8;
  color: var(--es-text-secondary);
}

.why {
  margin: 0 0 var(--es-space-3);
  max-width: 92ch;
  font-size: var(--es-text-sm);
  line-height: 1.85;
  color: var(--es-text-regular);
}

/* ── 提示条 ───────────────────────────────────────────────────────────── */
.callout {
  margin: var(--es-space-3) 0;
  padding: var(--es-space-3) var(--es-space-4);
  border-left: 3px solid var(--es-info);
  border-radius: var(--es-radius-sm);
  background: var(--es-info-tint);
  color: var(--es-info-text);
  font-size: var(--es-text-sm);
  line-height: 1.8;
}

.callout.is-warning {
  border-left-color: var(--es-warning);
  background: var(--es-warning-tint);
  color: var(--es-warning-text);
}

.callout a {
  color: inherit;
  font-weight: 600;
}

.callout strong {
  margin-right: var(--es-space-1);
}

/* ── 运行区 ───────────────────────────────────────────────────────────── */
.live-panel {
  margin-top: var(--es-space-4);
  padding: var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-lg);
  background: var(--es-bg);
}

.live-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin-bottom: var(--es-space-3);
}

.live-title {
  display: flex;
  align-items: center;
  gap: var(--es-space-2);
  margin: 0;
  font-size: var(--es-text-lg);
  color: var(--es-text-primary);
}

.live-tag {
  padding: 0 var(--es-space-2);
  border-radius: var(--es-radius-full);
  background: var(--es-warning-tint);
  color: var(--es-warning-text);
  font-size: var(--es-text-xs);
  font-weight: 600;
  line-height: 1.8;
}

.live-source,
.panel-sub,
.panel-foot {
  margin: 0;
  font-size: var(--es-text-sm);
  line-height: 1.8;
  color: var(--es-text-secondary);
}

.panel-sub {
  margin-top: var(--es-space-1);
}

.panel-foot {
  margin-top: var(--es-space-3);
  padding-top: var(--es-space-3);
  border-top: 1px dashed var(--es-border-lighter);
}

.inline-links {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--es-space-2) var(--es-space-4);
  margin-top: var(--es-space-4);
  font-size: var(--es-text-sm);
}

.inline-links .muted {
  margin: 0;
}

/* ── Tabs ─────────────────────────────────────────────────────────────── */
.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin: var(--es-space-4) 0 var(--es-space-3);
}

.tab {
  padding: var(--es-space-2) var(--es-space-3);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
  color: var(--es-text-regular);
  font-size: var(--es-text-sm);
  font-weight: 500;
  cursor: pointer;
  transition: background-color var(--es-duration-fast) var(--es-ease), color var(--es-duration-fast) var(--es-ease);
}

.tab:hover {
  border-color: var(--es-brand-strong);
  color: var(--es-brand-strong);
}

.tab[aria-selected='true'] {
  border-color: var(--es-brand-strong);
  background: var(--es-brand-tint);
  color: var(--es-brand-strong);
  font-weight: 700;
}

.tab-panel {
  padding: var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
}

.tab-panel > h3:first-child {
  margin-top: 0;
}

/* ── 统计 / 卡片 ──────────────────────────────────────────────────────── */
.stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--es-space-2);
  margin: var(--es-space-3) 0;
}

.stat {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-1);
  padding: var(--es-space-3);
  border: 1px solid var(--es-border-lighter);
  border-radius: var(--es-radius-sm);
  background: var(--es-fill-light);
}

.stat-k {
  font-size: var(--es-text-xs);
  font-weight: 700;
  color: var(--es-text-secondary);
  letter-spacing: 0.02em;
}

.stat-v {
  font-size: var(--es-text-sm);
  line-height: 1.7;
  color: var(--es-text-primary);
  word-break: break-word;
}

.stat-v.hash,
.hash {
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
  color: var(--es-text-secondary);
  word-break: break-all;
}

.card {
  padding: var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
}

.card + .card {
  margin-top: var(--es-space-3);
}

.card h3 {
  margin-top: var(--es-space-3);
}

.card > h3:first-child,
.card-head h3 {
  margin: 0;
  font-size: var(--es-text-base);
}

.card-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin-bottom: var(--es-space-2);
}

.card-head h3 {
  flex: 1 1 auto;
}

.grid-2,
.grid-3 {
  display: grid;
  gap: var(--es-space-3);
  margin: var(--es-space-3) 0;
}

.grid-2 {
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
}

.grid-3 {
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
}

.grid-2 > .card + .card,
.grid-3 > .card + .card,
.link-grid > .card + .card {
  margin-top: 0;
}

/* ── 代码 viewer ──────────────────────────────────────────────────────── */
.viewer {
  margin-top: var(--es-space-3);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  overflow: hidden;
  background: var(--es-bg);
}

.viewer-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  padding: var(--es-space-2) var(--es-space-3);
  background: var(--es-fill-light);
  border-bottom: 1px solid var(--es-border-lighter);
}

.viewer-file {
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
  font-weight: 700;
  color: var(--es-text-primary);
}

.viewer-meta {
  font-size: var(--es-text-xs);
  color: var(--es-text-secondary);
}

.viewer-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--es-space-1);
  margin-left: auto;
}

.code-pre {
  margin: 0;
  padding: var(--es-space-3) var(--es-space-4);
  background: var(--es-code-bg);
  overflow: auto;
  max-height: 560px;
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
  line-height: 1.75;
  color: var(--es-text-primary);
  tab-size: 2;
}

.code-pre code {
  padding: 0;
  background: transparent;
  font-size: inherit;
  color: inherit;
}

.code-line {
  display: block;
  white-space: pre;
}

.code-ln {
  display: inline-block;
  width: 2.6em;
  margin-right: var(--es-space-3);
  text-align: right;
  color: var(--es-text-tertiary);
  user-select: none;
}

.code-inline {
  margin: var(--es-space-2) 0;
  padding: var(--es-space-2) var(--es-space-3);
  border-radius: var(--es-radius-sm);
  background: var(--es-code-bg);
  overflow-x: auto;
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
  line-height: 1.7;
  color: var(--es-text-primary);
}

.code-inline code {
  padding: 0;
  background: transparent;
  color: inherit;
}

/* ── 表格 ─────────────────────────────────────────────────────────────── */
.table-wrap {
  margin: var(--es-space-3) 0;
  overflow-x: auto;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--es-text-sm);
}

.data-table th,
.data-table td {
  padding: var(--es-space-2) var(--es-space-3);
  border-bottom: 1px solid var(--es-border-lighter);
  text-align: left;
  vertical-align: top;
}

.data-table thead th {
  background: var(--es-fill-light);
  color: var(--es-text-primary);
  font-weight: 600;
  white-space: nowrap;
}

.data-table tbody th {
  font-weight: 500;
  color: var(--es-text-primary);
}

.data-table .num {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.data-table.compact th,
.data-table.compact td {
  padding: var(--es-space-1) var(--es-space-2);
  font-size: var(--es-text-xs);
}

.cell-sub {
  display: inline-block;
  margin-left: var(--es-space-2);
  color: var(--es-text-secondary);
  font-size: var(--es-text-xs);
}

/* ── 状态 / 徽章 ──────────────────────────────────────────────────────── */
.pill {
  display: inline-flex;
  align-items: center;
  padding: 0 var(--es-space-2);
  border-radius: var(--es-radius-full);
  background: var(--es-fill);
  color: var(--es-text-regular);
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
  font-weight: 600;
  line-height: 1.8;
  white-space: nowrap;
}

.pill.is-ok {
  background: var(--es-success-tint);
  color: var(--es-success-text);
}

.pill.is-reject {
  background: var(--es-danger-tint);
  color: var(--es-danger-text);
}

.pill.is-ai {
  background: var(--es-brand-tint);
  color: var(--es-brand-strong);
}

.ok-mark {
  color: var(--es-success-text);
  font-weight: 700;
}

.fail-mark {
  color: var(--es-danger-text);
  font-weight: 700;
}

.plus {
  color: var(--es-danger-text);
}

.error-line {
  margin: var(--es-space-2) 0;
  padding: var(--es-space-2) var(--es-space-3);
  border-left: 3px solid var(--es-danger);
  border-radius: var(--es-radius-sm);
  background: var(--es-danger-tint);
  color: var(--es-danger-text);
  font-size: var(--es-text-xs);
  line-height: 1.75;
  word-break: break-word;
}

.error-line code {
  background: transparent;
  color: inherit;
  font-weight: 700;
}

/* ── 补丁区 ───────────────────────────────────────────────────────────── */
.patch-steps {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(360px, 1fr));
  gap: var(--es-space-3);
  margin: var(--es-space-3) 0;
}

.patch-steps > .card + .card {
  margin-top: 0;
}

.patch-card {
  display: flex;
  flex-direction: column;
}

.step-tag {
  padding: 0 var(--es-space-2);
  border-radius: var(--es-radius-xs);
  background: var(--es-brand-tint);
  color: var(--es-brand-strong);
  font-size: var(--es-text-xs);
  font-weight: 700;
  line-height: 1.8;
}

.result-block {
  margin-top: var(--es-space-3);
  padding-top: var(--es-space-3);
  border-top: 1px dashed var(--es-border-lighter);
}

.result-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin: 0 0 var(--es-space-2);
}

.hash-line {
  margin: var(--es-space-1) 0;
  font-size: var(--es-text-xs);
  line-height: 1.8;
}

.hash-k {
  display: inline-block;
  min-width: 4.5em;
  margin-right: var(--es-space-2);
  color: var(--es-text-secondary);
  font-weight: 600;
}

.py-0 {
  padding: 0;
}

.fielddiff-label {
  margin: var(--es-space-3) 0 var(--es-space-1);
  font-size: var(--es-text-sm);
  font-weight: 600;
  color: var(--es-text-primary);
}

.action-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin-top: var(--es-space-3);
}

.hash-inline {
  font-size: var(--es-text-xs);
  color: var(--es-text-secondary);
}

.cmd-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--es-space-2);
  margin: var(--es-space-2) 0;
}

.cmd {
  display: flex;
  align-items: baseline;
  gap: var(--es-space-2);
  padding: var(--es-space-2) var(--es-space-3);
  border: 1px solid var(--es-border-lighter);
  border-radius: var(--es-radius-sm);
  background: var(--es-fill-light);
  font-size: var(--es-text-xs);
  overflow-x: auto;
}

.cmd-k {
  flex: none;
  color: var(--es-text-secondary);
  font-weight: 700;
  white-space: nowrap;
}

.cmd code {
  background: transparent;
  padding: 0;
  white-space: nowrap;
}

.trail {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--es-space-2);
  list-style: none;
  margin: var(--es-space-3) 0;
  padding: 0;
}

.trail-step {
  display: inline-flex;
  align-items: center;
  gap: var(--es-space-1);
  padding: var(--es-space-1) var(--es-space-3);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-full);
  background: var(--es-fill-light);
}

.trail-step:not(:last-child)::after {
  content: '→';
  margin-left: var(--es-space-2);
  color: var(--es-text-tertiary);
}

.trail-state {
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
  font-weight: 700;
  color: var(--es-text-primary);
}

.trail-action {
  font-size: var(--es-text-xs);
  color: var(--es-text-secondary);
}

/* ── AI / 列表 ────────────────────────────────────────────────────────── */
.chain {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  list-style: none;
  margin: var(--es-space-3) 0;
  padding: 0;
}

.chain-step {
  display: inline-flex;
  align-items: center;
  gap: var(--es-space-2);
  padding: var(--es-space-2) var(--es-space-3);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-sm);
  background: var(--es-fill-light);
  font-size: var(--es-text-xs);
}

.chain-step:not(:last-child)::after {
  content: '→';
  margin-left: var(--es-space-1);
  color: var(--es-text-tertiary);
}

.chain-step code {
  background: transparent;
  padding: 0;
}

.chain-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: var(--es-radius-full);
  background: var(--es-brand-tint);
  color: var(--es-brand-strong);
  font-size: var(--es-text-xs);
  font-weight: 700;
}

.check-list {
  margin: var(--es-space-2) 0;
  padding-left: var(--es-space-5);
  font-size: var(--es-text-sm);
  line-height: 1.85;
  color: var(--es-text-regular);
}

.check-list li {
  margin-bottom: var(--es-space-1);
}

.check-list li::marker {
  color: var(--es-brand-primary);
}

.fold {
  margin: var(--es-space-3) 0;
  padding: var(--es-space-3) var(--es-space-4);
  border: 1px solid var(--es-border-lighter);
  border-radius: var(--es-radius-sm);
  background: var(--es-fill-light);
  font-size: var(--es-text-sm);
}

.fold summary {
  cursor: pointer;
  color: var(--es-text-primary);
  font-weight: 600;
}

.quote {
  margin: var(--es-space-3) 0;
  padding: var(--es-space-2) var(--es-space-3);
  border-left: 3px solid var(--es-border);
  background: var(--es-bg);
  font-size: var(--es-text-sm);
  line-height: 1.85;
  color: var(--es-text-regular);
}

/* ── 三端 ─────────────────────────────────────────────────────────────── */
.tri-shots {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: var(--es-space-3);
  margin: var(--es-space-3) 0;
}

.tri-shot {
  margin: 0;
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  overflow: hidden;
  background: var(--es-bg);
}

.tri-shot img {
  display: block;
  width: 100%;
  height: auto;
  border-bottom: 1px solid var(--es-border-lighter);
}

.tri-shot figcaption {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-1);
  padding: var(--es-space-3);
  font-size: var(--es-text-sm);
  line-height: 1.7;
  color: var(--es-text-secondary);
}

.tri-shot figcaption strong {
  color: var(--es-text-primary);
}

.link-columns {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: var(--es-space-3);
  margin: var(--es-space-3) 0;
}

.link-list,
.example-links {
  margin: var(--es-space-2) 0;
  padding-left: var(--es-space-5);
  font-size: var(--es-text-sm);
  line-height: 1.9;
}

.example-links {
  columns: 2;
  column-gap: var(--es-space-6);
}

.example-links li {
  break-inside: avoid;
}

/* ── 延伸 ─────────────────────────────────────────────────────────────── */
.link-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--es-space-3);
  margin: var(--es-space-3) 0;
}

.link-card {
  display: block;
  text-decoration: none;
  color: inherit;
  transition: border-color var(--es-duration-fast) var(--es-ease), box-shadow var(--es-duration-fast) var(--es-ease);
}

.link-card:hover {
  border-color: var(--es-brand-strong);
  box-shadow: var(--es-shadow-sm);
  color: inherit;
}

.link-card h3 {
  margin: 0 0 var(--es-space-1);
  font-size: var(--es-text-base);
  color: var(--es-text-primary);
}

.link-card p {
  margin: 0;
  font-size: var(--es-text-sm);
  line-height: 1.7;
  color: var(--es-text-secondary);
}

.evidence-card {
  margin-top: var(--es-space-4);
}

.text-link {
  font-size: var(--es-text-sm);
  font-weight: 600;
}

/* ── 响应式 ───────────────────────────────────────────────────────────── */
@media (max-width: 768px) {
  .crud-demo {
    padding-left: var(--es-space-4);
    padding-right: var(--es-space-4);
  }

  .hero {
    padding: var(--es-space-4);
  }

  .hero h1 {
    font-size: var(--es-text-26);
  }

  .example-links {
    columns: 1;
  }

  .patch-steps {
    grid-template-columns: 1fr;
  }

  .tab-panel {
    padding: var(--es-space-3);
  }
}
</style>
