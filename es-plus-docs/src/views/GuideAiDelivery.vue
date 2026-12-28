<template>
  <div class="ad-page" data-testid="guide-ai-delivery-page">
    <header class="ad-hero">
      <span class="ad-eyebrow">AI 可验证交付</span>
      <h1 data-testid="guide-ai-delivery-title">AI 可验证交付：模型写配置，确定性层负责编译、补丁与验证</h1>
      <p class="ad-lead">
        AI 写后台页容易出四类问题：猜错 API、风格漂移、不可审、不可回归。es-plus 把模型约束在配置 / 意图上，
        再用确定性编译、内容指纹、配置补丁、验证协议与离线评测，把「AI 生成」变成可以审查、修改和复跑的交付物。
      </p>
      <ul class="ad-chips" aria-label="本页主题">
        <li v-for="chip in ['artifact@3', 'patch@1', 'host-protocol@1', 'verify_artifact', 'handoff@1', 'debug', 'eval']" :key="chip" class="ad-chip">
          {{ chip }}
        </li>
      </ul>
      <div class="ad-actions">
        <router-link to="/demos/crud" class="ad-btn ad-btn--primary">看真实改与验</router-link>
        <router-link to="/guide/benchmark" class="ad-btn">评测口径</router-link>
        <router-link to="/guide/mcp-server" class="ad-btn">MCP 工具面</router-link>
        <button type="button" class="ad-btn" @click="scrollTo('ad-release')">发布态与版本</button>
      </div>
      <p class="ad-hero-note">
        当前文档对应 <strong>master</strong> 分支；2.2.1 正在准备（仅 <code>@es-plus/shared</code> 补 npm README，尚未随 npm 发布）；npm latest 仍为 2.2.0。本文所述工具面与 npm latest 对齐。
        <button type="button" class="ad-text-btn" @click="scrollTo('ad-release')">查看发布态说明</button>
      </p>
    </header>

    <nav class="ad-toc" aria-label="本页目录">
      <button v-for="item in toc" :key="item.id" type="button" class="ad-toc-btn" @click="scrollTo(item.id)">
        {{ item.label }}
      </button>
    </nav>

    <section id="ad-why" class="ad-section" aria-labelledby="ad-why-title" data-testid="ad-why">
      <div class="ad-section-head">
        <h2 id="ad-why-title">为什么需要「可验证交付」</h2>
        <p>让模型直接写模板，短期看很快；问题会在 review、改动和回归时一起出现。</p>
      </div>
      <div class="ad-four">
        <article v-for="item in failures" :key="item.title" class="ad-card">
          <span class="ad-card-num" aria-hidden="true">{{ item.num }}</span>
          <h3>{{ item.title }}</h3>
          <p>{{ item.text }}</p>
        </article>
      </div>
      <div class="ad-approach">
        <h3>es-plus 的约束式做法</h3>
        <ul class="ad-list">
          <li><strong>模型只写配置 / 意图</strong>：<code>surfaces</code>、<code>StructuredCrudConfig</code>、片段 intent 或 composition intent；不写自由源码，不猜组件 API。</li>
          <li><strong>确定性编译</strong>：同一个生成器把同一份输入变成同一份产物；产物身份可复算（<code>artifact@3</code>）。</li>
          <li><strong>配置级补丁</strong>：改列 / 改按钮用 <code>patch@1</code> + <code>$id</code>，产出可审 diff，而不是让模型重写整页源码。</li>
          <li><strong>协议化闭环</strong>：<code>host-protocol@1</code> 给下一步建议；<code>verify_artifact</code> 只判不改；<code>handoff@1</code> 让宿主逐步接管。</li>
          <li><strong>诚实评测</strong>：固定语料 + 四口径 + 弱维 + 失败明细；公开读数带日期、模型、语料哈希与 commit。</li>
          <li><strong>可控回退</strong>：本地规则引擎、MCP stdio 与 CLI 的确定性步骤可离线运行；LLM 由宿主提供，不绑定单一供应商。</li>
        </ul>
      </div>
    </section>

    <section id="ad-loop" class="ad-section" aria-labelledby="ad-loop-title" data-testid="ad-loop">
      <div class="ad-section-head">
        <h2 id="ad-loop-title">闭环：从自然语言到可验证交付</h2>
        <p>模型只在其中一步做推理；其余步骤是确定性的、可复跑的、可审计的。</p>
      </div>
      <ol class="ad-steps">
        <li v-for="step in steps" :key="step.n">
          <span class="ad-step-num" aria-hidden="true">{{ step.n }}</span>
          <div class="ad-step-body">
            <div class="ad-step-head">
              <strong>{{ step.title }}</strong>
              <span class="ad-who" :class="'ad-who--' + step.whoKind">{{ step.who }}</span>
            </div>
            <p>{{ step.what }}</p>
          </div>
        </li>
      </ol>
      <div class="ad-branches">
        <article class="ad-branch">
          <h3>整页 CRUD 分支</h3>
          <p>
            <code>read_page</code> → <code>config</code> + <code>surfaces</code> + <code>CrudPageIR</code>；
            <code>patch@1</code> / <code>patch_config</code> 改配置；需要接管时用 <code>handoff@1</code> + <code>esplus_claim</code> / <code>esplus_eject</code>；
            最后 <code>verify_artifact</code>。
          </p>
        </article>
        <article class="ad-branch">
          <h3>自由组合分支</h3>
          <p>
            <code>read_page</code> → <code>compositionPlan</code>；改 intent 后重新 <code>generate_composition</code>；
            没有 <code>patch@1</code> / <code>$id</code>，也没有 handoff base；修改靠重生成或直接接管源码；运行时可用 <code>debug: true</code> 看三视图。
          </p>
        </article>
        <article class="ad-branch">
          <h3>共同部分</h3>
          <p>
            同一套 <code>artifact</code> 身份、<code>host</code> 协议、<code>verify_artifact</code>、三端渲染与离线 eval / claim 证据链。
            谁负责什么：模型只负责写配置 / 意图；确定性层负责编译、patch、验证与状态迁移；宿主负责挂载、编译、运行、业务与人工 review；eval 负责离线回归与公开读数。
          </p>
        </article>
      </div>
    </section>

    <section id="ad-contracts" class="ad-section" aria-labelledby="ad-contracts-title" data-testid="ad-contracts">
      <div class="ad-section-head">
        <h2 id="ad-contracts-title">契约表：保证什么、不保证什么、怎么复跑</h2>
        <p>每条契约都对应源码、守卫或 e2e；「不保证」与「保证」同等重要。</p>
      </div>
      <div class="ad-table-wrap">
        <table class="ad-table ad-contract-table">
          <thead>
            <tr>
              <th scope="col">契约</th>
              <th scope="col">保证什么</th>
              <th scope="col">不保证什么</th>
              <th scope="col">如何复跑 / 看真实结果</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in contracts" :key="row.id" data-testid="ad-contract-row" :data-contract="row.id">
              <th scope="row">
                <span class="ad-contract-name">{{ row.name }}</span>
                <code>{{ row.id }}</code>
              </th>
              <td>{{ row.guarantee }}</td>
              <td>{{ row.not }}</td>
              <td>{{ row.rerun }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section id="ad-evidence" class="ad-section" aria-labelledby="ad-evidence-title" data-testid="ad-evidence">
      <div class="ad-section-head">
        <h2 id="ad-evidence-title">真实结果与活例</h2>
        <p>本页不硬编码动态哈希。指纹、补丁结果、host 状态与 verify 结果由工作台用真实函数生成；下面只展示字段形状与源码里的固定值。</p>
      </div>
      <div class="ad-live">
        <router-link to="/demos/crud" class="ad-live-card">
          <span class="ad-live-tag">整页 CRUD</span>
          <strong>真实 patch / verify / host / artifact</strong>
          <span>同一份配置：最小 → 完整 → 生成物 → 改一次（<code>$id</code> rename、stale-base）→ verify → 三端。</span>
        </router-link>
        <router-link to="/demos/composition" class="ad-live-card">
          <span class="ad-live-tag">自由组合</span>
          <strong>真实组合 Page.vue 与 debug</strong>
          <span>composition@4 生成页、手写 useComposition 等价页、debug 三视图、verify 与 read_page / 重生成。</span>
        </router-link>
        <router-link to="/ai-gallery/workflows" class="ad-live-card">
          <span class="ad-live-tag">工具工作流</span>
          <strong>15 次真实 handler 调用</strong>
          <span>含 <code>generate_scene(handoff:true)</code>、<code>esplus_claim</code>、<code>esplus_eject</code> 的 handoff 链；入参与出参留档。</span>
        </router-link>
        <router-link to="/ai-gallery" class="ad-live-card">
          <span class="ad-live-tag">出处</span>
          <strong>origin / 本端 claim / replay</strong>
          <span>11 个案例逐条标注来源与证据等级；只有 origin=ai 的条目由模型生成。</span>
        </router-link>
      </div>

      <div class="ad-two-col">
        <div>
          <h3 class="ad-h3">artifact 信封（字段与固定值来自源码）</h3>
          <pre class="ad-code" tabindex="0" aria-label="artifact 信封形状"><code>{{ snippets.artifact }}</code></pre>
          <p class="ad-note">
            <code>fingerprint</code> 与 <code>regionHashes</code> 的值由当前配置决定；<code>host</code>、<code>capability</code>、<code>generator</code> 不进指纹。
            组合页信封是 <code>es-plus.composition@4</code>，指纹为 16 位 FNV，节点信封为 artifact@3。
          </p>
        </div>
        <div>
          <h3 class="ad-h3">host 块与 verify 结果（固定结构）</h3>
          <pre class="ad-code" tabindex="0" aria-label="host 与 verify 结构"><code>{{ snippets.hostVerify }}</code></pre>
          <p class="ad-note">
            真实 <code>host.state</code> 会随操作推进；<code>verify_artifact</code> 的检查项固定，<code>passed</code> 只代表这些结构 / 路径 / 日志检查通过。
          </p>
        </div>
      </div>
      <div class="ad-two-col">
        <div>
          <h3 class="ad-h3">patch@1 结果形状</h3>
          <pre class="ad-code" tabindex="0" aria-label="patch 结果形状"><code>{{ snippets.patch }}</code></pre>
          <p class="ad-note">
            <code>baseHash</code> / <code>nextHash</code> 是当前 config 与应用后 config 的 SHA-256；真实值见工作台。字段形状固定：<code>status</code> 三态、<code>changedRegions</code>、<code>fieldDiff.renamed</code>。
          </p>
        </div>
        <div>
          <h3 class="ad-h3">可复跑命令</h3>
          <pre class="ad-code" tabindex="0" aria-label="复跑命令"><code>{{ snippets.commands }}</code></pre>
          <p class="ad-note">
            契约守卫与单测是确定性步骤；<code>eval:llm</code> 需要 LLM key / 中继，约 1 小时；失败明细在
            <code>__tests__/golden/last-accuracy-misses.json</code>。
          </p>
        </div>
      </div>
    </section>

    <section id="ad-eval" class="ad-section" aria-labelledby="ad-eval-title" data-testid="ad-eval">
      <div class="ad-section-head">
        <h2 id="ad-eval-title">AI 评测：当前读数、弱维与口径</h2>
        <p>读数来自固定 golden 语料；它们衡量「与 golden 一致」与工程可编译性，不是业务正确率或可用率保证。</p>
      </div>
      <div class="ad-eval-meta" data-testid="ad-eval-meta">
        <span class="ad-meta-chip">测量日期：{{ evalMeta.measuredAt }}</span>
        <span class="ad-meta-chip">模型：{{ evalMeta.model }}</span>
        <span class="ad-meta-chip">基线：{{ evalMeta.baseline }}</span>
        <span class="ad-meta-chip">语料：{{ evalMeta.corpus }}</span>
        <span class="ad-meta-chip">corpusHash：<code>{{ evalMeta.corpusHash }}</code></span>
        <span class="ad-meta-chip">commit：<code>{{ evalMeta.commit }}</code></span>
      </div>
      <div class="ad-metrics">
        <article
          v-for="metric in metrics"
          :key="metric.id"
          class="ad-metric"
          :data-testid="'ad-metric-' + metric.id"
        >
          <span class="ad-metric-label">{{ metric.label }}</span>
          <strong class="ad-metric-value">{{ metric.value }}</strong>
          <span class="ad-metric-raw">{{ metric.raw }}</span>
          <p>{{ metric.detail }}</p>
        </article>
      </div>
      <div class="ad-eng">
        <h3 class="ad-h3">工程口径与整页/片段覆盖</h3>
        <ul class="ad-eng-list">
          <li v-for="item in engineeringMetrics" :key="item.label">
            <strong>{{ item.label }}</strong>
            <span class="ad-eng-value">{{ item.value }}</span>
            <span class="ad-eng-note">{{ item.note }}</span>
          </li>
        </ul>
      </div>
      <div class="ad-weak">
        <h3 class="ad-h3">弱维（命中 / 可判）</h3>
        <div class="ad-weak-grid">
          <div v-for="dim in weakDims" :key="dim.name" class="ad-weak-item">
            <span class="ad-weak-name">{{ dim.name }}</span>
            <span class="ad-weak-rate">{{ dim.rate }}</span>
            <span class="ad-weak-raw">{{ dim.raw }}</span>
          </div>
        </div>
        <p class="ad-note">
          这些维度仍需模型、提示词与语料继续补强；逐条失败样本在 <code>__tests__/golden/last-accuracy-misses.json</code>，
          口径与定义见 <router-link to="/guide/benchmark">评测页</router-link> 与 <code>README.md</code>。
        </p>
      </div>
      <div class="ad-callout ad-callout--warn" data-testid="ad-eval-caveat">
        <strong>不要把读数说成「AI 可用率 / 准确率保证」：</strong>
        <code>definition95</code> 含 23 条「≤3 轮脚本化收敛」，不是首轮一次答对；<code>exactIntentFull</code> 只有 32.56%，<code>core</code> 47.44%；
        评测只有单模型（deepseek-flash）、固定语料（239 例 / 留出 215）、一套 prompt。语料外的需求没有度量；换模型、换语料或换尺子，数字不可直接迁移。
      </div>
    </section>

    <section id="ad-can" class="ad-section" aria-labelledby="ad-can-title" data-testid="ad-can-cannot">
      <div class="ad-section-head">
        <h2 id="ad-can-title">AI 能做什么，不能做什么</h2>
        <p>把边界写进产品页，比让用户自己撞出来更负责。</p>
      </div>
      <div class="ad-two-col">
        <article class="ad-card ad-card--can">
          <h3>能</h3>
          <ul class="ad-list">
            <li>在受约束的范围内写整页 CRUD、片段或组合意图（surfaces / StructuredCrudConfig / composition intent）。</li>
            <li>确定性生成可编译产物：Page.vue、schema、CrudPageIR、组合 Page.vue + 片段；评测语料上 compile 100%（453/453）、typecheck 99.58%（238/239）。</li>
            <li>校验与修复：validate_intent / validate_config / refine_config；未知键与枚举错误带路径返回。</li>
            <li>回读与增量修改：read_page（整页 config / IR，或组合 compositionPlan）、patch@1 / $id、stale-base。</li>
            <li>验证与状态：verify_artifact（只判不改）、host 协议、handoff / claim / eject（整页 CRUD）。</li>
            <li>回放与出处：冻结配置重放（产物 → 渲染）、origin / 本端 claim、真实工作流记录。</li>
            <li>离线 / 本地：本地规则引擎、MCP stdio、CLI 的确定性步骤；LLM 可由宿主接 OpenAI 兼容接口。</li>
            <li>可复跑评测：四口径、弱维、失败明细、日期 / 模型 / 语料哈希 / commit。</li>
          </ul>
        </article>
        <article class="ad-card ad-card--cannot">
          <h3>不能</h3>
          <ul class="ad-list">
            <li>任意自然语言 → 任意 UI：不生成营销页、React 应用、自由代码或未见过的布局。</li>
            <li>业务正确性保证：评测是「与 golden 一致」，不是「业务一定对」；仍需人工 review 与业务验收。</li>
            <li>「可用率 / 准确率保证」：不把 95.35% 或其他读数当承诺；它是特定语料、模型、prompt、日期下的测量。</li>
            <li>无人工 review 的全自动合入；不替宿主接真实后端、鉴权、数据权限或跨请求事务。</li>
            <li>跨模型泛化：只测 deepseek-flash；单模型、固定语料、无第三方审计。</li>
            <li>自由生成组合页的冻结 AI 案例：AI 画廊暂无 origin=ai 的组合案例；组合工作台由真实 intent 生成。</li>
            <li>让 verify_artifact 证明运行时或业务正确：它不编译、不执行、不读盘，compileLog 由宿主提供。</li>
            <li>自动生成后台外壳、路由、登录或菜单；这些由宿主工程负责。</li>
          </ul>
        </article>
      </div>
    </section>

    <section id="ad-entrances" class="ad-section" aria-labelledby="ad-entrances-title" data-testid="ad-entrances">
      <div class="ad-section-head">
        <h2 id="ad-entrances-title">从哪里开始</h2>
        <p>先看真实结果，再看工具与评测；每一步都能回到运行中的页面或记录。</p>
      </div>
      <div class="ad-entrances">
        <router-link v-for="item in entrances" :key="item.to" :to="item.to" class="ad-entry">
          <strong>{{ item.label }}</strong>
          <span>{{ item.text }}</span>
          <em>打开<span aria-hidden="true"> →</span></em>
        </router-link>
      </div>
      <div class="ad-callout">
        <strong>离线 / 自部署：</strong>
        MCP 服务器走 stdio，不自带模型；LLM 由宿主（IDE / 自建网关 / OpenAI 兼容接口）提供。
        本地规则引擎与 CLI 的 validate / generate / patch 可在无 LLM 环境运行；确定性步骤（read / patch / verify）不调用模型。
        详见 <router-link to="/guide/mcp-server">MCP 指南</router-link> 与 <router-link to="/guide/cli">CLI 指南</router-link>。
      </div>
    </section>

    <section id="ad-moat" class="ad-section" aria-labelledby="ad-moat-title" data-testid="ad-moat">
      <div class="ad-section-head">
        <h2 id="ad-moat-title">差异化、护城河与边界</h2>
        <p>这些是「我们认为是差异化」的判断，不是「别人做不到」的断言；每条都给出证据与风险。</p>
      </div>
      <div class="ad-moats">
        <article v-for="moat in moats" :key="moat.title" class="ad-moat">
          <h3>{{ moat.title }}</h3>
          <p><strong>证据</strong> {{ moat.evidence }}</p>
          <p><strong>风险</strong> {{ moat.risk }}</p>
        </article>
      </div>
      <div class="ad-callout ad-callout--warn">
        <strong>什么会削弱护城河：</strong>
        模型能力提升让「受约束配置」的相对收益下降；竞品补齐可验证闭环或多 UI；生态与模板优势；后续发布滞后让用户拿不到 master 上的新能力；
        单模型 / 固定语料 / 无第三方审计；以及把「多 UI 适配」「AI 生成」本身当护城河（它们不是）。
      </div>
      <p class="ad-note">
        我们不说「区别于其他所有」「唯一」「彻底」；也不声称替代后台模板、低代码平台、AI 页面生成器或通用 coding agent。
        对任意布局 / 大屏 / 表单数组 / 移动端优先 / 非三套 UI 栈，es-plus 明确不适用：见 <router-link to="/guide/comparison">对比与边界</router-link>
        与 <router-link to="/capabilities">能力地图</router-link>。
      </p>
    </section>

    <section id="ad-release" class="ad-section" aria-labelledby="ad-release-title" data-testid="ad-release">
      <div class="ad-section-head">
        <h2 id="ad-release-title">发布态与版本（2.2.1 准备中）</h2>
        <p>2026-12-28：<code>master</code> 正在准备 2.2.1（仅 <code>@es-plus/shared</code> 2.2.1 补 npm README，尚未随 npm 发布）；最新 npm latest 仍为 2.2.0。以下发布读数来自单源 <code>docs/product/release-state.json</code>。</p>
      </div>
      <div class="ad-release-grid">
        <div class="ad-release-panel">
          <h3 class="ad-h3">已发布版本（npm latest）</h3>
          <ul class="ad-release-list">
            <li v-for="(version, pkg) in release.published" :key="pkg">
              <code>{{ pkg }}</code><span>{{ version }}</span>
            </li>
          </ul>
          <p class="ad-note">
            已发布 <code>@es-plus/mcp-server</code> 的工具面：full {{ release.publishedTools.full }} 个 / front-door {{ release.publishedTools.frontDoor }} 个；与 master 当前工具面一致。
          </p>
        </div>
        <div class="ad-release-panel">
          <h3 class="ad-h3">最新已发布批次（2.2.0 批次 + 三站同构建）</h3>
          <ul class="ad-release-list ad-release-list--plain">
            <li v-for="item in shipped" :key="item">{{ item }}</li>
          </ul>
          <p class="ad-note">
            截至 {{ release.checkedAt }}；pending changesets {{ release.pendingChangesets }} 个；发布态 <code>{{ release.status }}</code>。
            发版后同步已完成（本页、README、安装页、<code>GENERATOR_VERSION</code> 与 <code>server.json</code>）；后续核对见下。
          </p>
        </div>
      </div>
      <div v-if="nextSteps.length" class="ad-callout ad-callout--warn" data-testid="ad-release-next">
        <strong>发布后收尾：</strong>
        <ul class="ad-release-list ad-release-list--plain">
          <li v-for="item in nextSteps" :key="item">{{ item }}</li>
        </ul>
      </div>
      <div class="ad-callout ad-callout--warn" data-testid="ad-release-notice">
        <strong>发布态提示：</strong>
        {{ release.notice }}
        <div class="ad-callout-links">
          <router-link to="/guide/installation">安装与版本说明<span aria-hidden="true"> →</span></router-link>
          <router-link to="/two-routes">两条主线总览<span aria-hidden="true"> →</span></router-link>
        </div>
      </div>
    </section>

    <section id="ad-read" class="ad-section" aria-labelledby="ad-read-title" data-testid="ad-read">
      <div class="ad-section-head">
        <h2 id="ad-read-title">继续读</h2>
        <p>把本页的契约放回具体页面与工具文档里看。</p>
      </div>
      <div class="ad-read-links">
        <router-link to="/capabilities">能力地图<span aria-hidden="true"> →</span></router-link>
        <router-link to="/guide/comparison">对比与护城河<span aria-hidden="true"> →</span></router-link>
        <router-link to="/guide/composition">组合指南<span aria-hidden="true"> →</span></router-link>
        <router-link to="/guide/mcp-server">MCP 工具与资源<span aria-hidden="true"> →</span></router-link>
        <router-link to="/guide/cli">CLI 命令<span aria-hidden="true"> →</span></router-link>
        <router-link to="/guide/recipes">10 个配方<span aria-hidden="true"> →</span></router-link>
        <router-link to="/guide/benchmark">评测口径与复跑<span aria-hidden="true"> →</span></router-link>
        <router-link to="/two-routes">两条主线总览<span aria-hidden="true"> →</span></router-link>
      </div>
      <p class="ad-source">
        本页数据与断言来源：<code>__tests__/golden/last-accuracy.json</code>（读数）、<code>docs/product/release-state.json</code>（发布态）、
        <code>packages/shared/src/scene/artifact.ts</code>、<code>packages/shared/src/config-patch.ts</code>、<code>packages/shared/src/handoff.ts</code>、
        <code>packages/mcp-server/src/host-protocol.ts</code>、<code>packages/core/src/composition-runtime.ts</code>。
        评测读数是测量，不是承诺；能力状态见 <router-link to="/capabilities">能力地图</router-link>。
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { PAGE_META, usePageMeta } from '@/utils/page-meta'
import RELEASE from '@/data/generated/release-state.js'

const toc = [
  { id: 'ad-why', label: '为什么' },
  { id: 'ad-loop', label: '闭环' },
  { id: 'ad-contracts', label: '契约表' },
  { id: 'ad-evidence', label: '真实结果' },
  { id: 'ad-eval', label: '评测' },
  { id: 'ad-can', label: '能 / 不能' },
  { id: 'ad-entrances', label: '入口' },
  { id: 'ad-moat', label: '护城河' },
  { id: 'ad-release', label: '发布态' },
]

function scrollTo(id: string): void {
  if (typeof document === 'undefined') return
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const failures = [
  {
    num: '01',
    title: '幻觉 API / 猜错组件',
    text: '模型没见过的 props、事件、插槽被写成「看起来对」的代码；编译能过，运行时才炸，或静默不生效。',
  },
  {
    num: '02',
    title: '风格漂移 / 不可审',
    text: '每一页都是自由源码，字段、按钮、弹窗各写各的；review 变成逐行猜意图，规范落不了地。',
  },
  {
    num: '03',
    title: '改不动 / 不可回归',
    text: '需求改一列，模型重写整页；diff 不可读、行为不可比、回滚靠猜；没有可复跑的回归口径。',
  },
  {
    num: '04',
    title: '无法验证 / 无法证明',
    text: '「模型说能跑」不是证据；没有指纹、补丁、验证与评测，团队不敢把 AI 产物合进主干。',
  },
]

const steps = [
  { n: 1, title: '需求（自然语言 / 原型 / 现有页面）', who: '人', whoKind: 'human', what: '明确要建的产物：整页 CRUD、片段，还是组合页；标准页面与多区块页面分流。' },
  { n: 2, title: '工具面与约束', who: 'MCP / CLI', whoKind: 'tool', what: 'MCP 23 个工具（17 个前门）与资源（conventions / types / host-protocol 等）、Zod 形状与枚举，把可选值收窄；本地规则引擎可替代模型。' },
  { n: 3, title: 'LLM 写配置 / 意图', who: '宿主 LLM（唯一推理步）', whoKind: 'model', what: '只产出 surfaces / StructuredCrudConfig / 片段 intent / composition intent；不写自由源码。' },
  { n: 4, title: '预检与修复', who: '确定性层', whoKind: 'det', what: 'validate_intent / validate_config / refine_config：未知键、枚举、必填项带路径返回；可选，不是生成前置。' },
  { n: 5, title: '确定性编译', who: '确定性层', whoKind: 'det', what: 'generate_scene({ scene: \'crud\' }) / generate_crud_from_config / generate_composition：同一输入得到同一产物，不调用模型。' },
  { n: 6, title: '产物与协议', who: '确定性层', whoKind: 'det', what: '整页 / 片段产物盖 artifact@3（SHA-256 + regionHashes + generator）；组合页是 composition@4 信封；成功信封由 MCP 附加 host 块（不参与指纹）。' },
  { n: 7, title: '回读与修改', who: '确定性层 + 人审', whoKind: 'det', what: 'read_page 取回 config / surfaces / IR 或 compositionPlan；整页用 patch@1 + $id 产出可审 diff；组合页改 intent 重生成；handoff 页面可用 claim / eject。' },
  { n: 8, title: '验证与状态', who: '确定性层 + 宿主', whoKind: 'det', what: 'verify_artifact 只判不改（compileLog 由宿主提供）；host 状态机推进；失败则回到修改。' },
  { n: 9, title: '回归与公开证据', who: '离线评测', whoKind: 'eval', what: 'eval 四口径 / benchmark / claim 阶梯（measure / compile / execute）；读数与日期、模型、语料哈希、commit 一起公开。' },
]

const contracts = [
  {
    id: 'artifact@3',
    name: '产物信封',
    guarantee:
      '整页 / 片段产物信封为 es-plus.artifact@3：指纹是 SHA-256（64 位十六进制，规范化 JSON，纳入 files / config / warnings / regionHashes）；generator 记录 version 2.2.1 与 7 个契约；regionHashes 精确到 handoff 区域。组合页走 es-plus.composition@4 信封（FNV 指纹，节点信封为 artifact@3）。',
    not:
      '指纹是内容身份，不是防篡改签名；host、capability、generator 不参与指纹；信封不证明产物能编译、能运行或业务正确；不覆盖手工修改后的源码；组合信封与整页信封指纹算法不同。',
    rerun:
      'npm run check:artifact-envelope / check:artifact-freshness / check:artifact-ref；真实值见 /demos/crud 与 /demos/composition。',
  },
  {
    id: 'patch@1',
    name: '配置级补丁',
    guarantee:
      'applyConfigPatch 支持 add / remove / replace / test，path 限 /config/...；先克隆再顺序应用（原子）；baseHash 不匹配 → stale-base；无变化 → no-change；返回 baseHash / nextHash、regionHashes / changedRegions 与 fieldDiff（唯一 $id 时识别 renamed）；原型污染防护；不写盘。MCP patch_config 与 CLI es-plus patch 同源。',
    not:
      '只改 StructuredCrudConfig、只返回新配置与 diff，不写盘、不自动重新生成；不适用于组合页 / 源码；没有 $id 时 rename 只能表现为 remove + add；不是源码补丁，也不做三方合并或冲突解决。',
    rerun:
      'npm run check:patch-roundtrip；packages/shared/__tests__/config-patch.spec.ts；e2e crud-demo.spec.ts；真实结果见 /demos/crud。',
  },
  {
    id: 'host-protocol@1',
    name: '宿主闭环协议',
    guarantee:
      '三个生成工具的成功信封带 host 块（esplus.host@1）：state / states / ownership / preflight / runtime / preview / verify / next / budget；状态机为 draft → validated → generated → read / patched → verified；verify 指向 verify_artifact，next 给出 read_page / verify_artifact（整页）或 verify_artifact / generate_composition（组合）；budget.maxModelCalls = 1；host 不参与指纹。',
    not:
      '状态机是协议与纯函数，不是服务端强制；宿主必须自己按 next 调工具并维护状态；preflight 只是可选预检；budget 是指导值，不是配额；host 块不是安全边界；不保证宿主真的执行了 next。',
    rerun:
      'npm run check:host-protocol；packages/mcp-server/__tests__/host-protocol.spec.ts；真实块见 /demos/crud。',
  },
  {
    id: 'verify_artifact',
    name: '确定性校验',
    guarantee:
      'esplus.verify@1，只判不改、0 模型调用：检查 files.shape / files.unique / files.safePath / target.valid / mode.valid / vue.shape（<template> 与 <script>）/ compileLog.clean；返回 passed、checks[]、failures[]、summary（summary.compile = skipped/clean/error）；不读盘、不写文件。',
    not:
      '不编译、不执行；compileLog 由宿主提供，未提供则跳过；只扫描错误特征，不做语义 / API / 运行时 / 业务校验；passed 不代表页面能跑或业务正确；不验证三端视觉一致。真实编译证据由 CLI es-plus verify（es-plus.evidence@1）产出。',
    rerun:
      'MCP verify_artifact；npm run check:host-protocol；e2e crud-demo.spec.ts / composition-demo.spec.ts；CLI verify：packages/cli/__tests__/verify.spec.ts。',
  },
  {
    id: 'es-plus.evidence@1',
    name: '编译证据包',
    guarantee:
      'CLI es-plus verify 读取 envelope，按显式 build/typecheck 命令执行并落盘日志、日志哈希、退出码与最终 esplus.verify@1；summary.compile 报告 skipped/clean/error；不自动安装依赖。',
    not:
      '证据包取决于宿主提供的真实命令与退出码，不证明业务正确或运行时行为；不会执行 envelope 中未显式提供的命令，不自动修复失败；MCP verify_artifact 仍不编译。',
    rerun:
      'packages/cli/__tests__/verify.spec.ts；packages/shared/__tests__/verify-artifact.spec.ts；npm run check:host-protocol。',
  },
  {
    id: 'es-plus.spec@1 / es-plus.design@1',
    name: '第一公里契约',
    guarantee:
      'spec 带 source.text 与 page evidence[].quote；design 带 screens → regions → controls/slots；CLI intake 做确定性校验与投影；coverage_report 提供 spec 时逐字校验 evidence 并合并 inventoryErrors。',
    not:
      '不读图片 / PDF / Word、不做 OCR 或视觉推理；不生成代码；不替代宿主把需求转成结构化契约。',
    rerun:
      'packages/shared/__tests__/spec-intake.spec.ts；npm run check:prd-leg。',
  },
  {
    id: 'handoff@1',
    name: '接管与宿主区',
    guarantee:
      'es-plus.handoff@1 页面把文件拆成 managed / host 区；host 区正文在重生成时逐字节保留；esplus_claim 认领区域、esplus_eject 接管整页；冲突有明确 code：region-modified、ejected、region-claimed、no-handoff-meta、invalid-base、region-not-found；无宿主编辑且配置不变时重生成逐字节相同。',
    not:
      '只支持 scene: \'crud\' 的 handoff 页面（SFC / schema）；组合页与片段不走 handoff base；不做自动合并 / 冲突解决；没有元数据的旧产物 / 手写页直接报错，不猜测；managed 区被手改会拒绝覆盖。',
    rerun:
      'npm run check:host-protocol；packages/shared/__tests__/handoff.spec.ts；packages/mcp-server/__tests__/handoff-tools.spec.ts；e2e ai-gallery.spec.ts（S3 工具工作流）。',
  },
  {
    id: 'debug',
    name: '运行时三视图',
    guarantee:
      '手写 useComposition({ debug: true }) 返回 debug：resolution（解析）、wiring（最终接线 + 分组路由 + pageEvents）、dispatches（from → to；guard 拦截记 blocked: \'guard\'）与 clear()；关闭时返回形状与行为不变；只保留最近 200 条派发。',
    not:
      '不是生产遥测；生成器产出的 Page.vue 默认不传 debug；Vue2 内联生成页不经过 useComposition、没有 debug；整页 CRUD 页没有该三视图；不跨会话持久化。',
    rerun:
      'npm run check:debug-catalog；packages/core/__tests__/composition-runtime.spec.ts；e2e composition-demo.spec.ts。',
  },
]

const snippets = {
  artifact: [
    '{',
    '  "contract": "es-plus.artifact@3",',
    '  "scene": "crud",',
    '  "artifact": "crud-page",',
    '  "target": "vue3",',
    '  "mode": "schema",',
    '  "files": [ { "path": "schema.ts", "language": "typescript" }, { "path": "Page.vue", "language": "vue" } ],',
    '  "fingerprint": "<SHA-256：64 位十六进制；纳入 files / config / warnings / regionHashes>",',
    '  "regionHashes": { "<region>": "<SHA-256>" },',
    '  "generator": {',
    '    "version": "2.2.1",',
    '    "contracts": {',
    '      "artifact": "es-plus.artifact@3",',
    '      "composition": "es-plus.composition@4",',
    '      "compositionLegacy": "es-plus.composition@3",',
    '      "handoff": "es-plus.handoff@1",',
    '      "capability": "es-plus.capabilities@1",',
    '      "crudIr": "es-plus.crud@4",',
    '      "patch": "es-plus.patch@1"',
    '    }',
    '  }',
    '}',
  ].join('\n'),
  hostVerify: [
    '// host 块（esplus.host@1；成功信封上附加，不参与指纹）',
    '{',
    '  "contract": "esplus.host@1",',
    '  "state": "generated",',
    '  "states": ["draft", "validated", "generated", "read", "patched", "verified"],',
    '  "ownership": { "generator": "es-plus", "managed": "generator", "hostRegions": [],',
    '                 "patch": { "contract": "es-plus.patch@1", "via": "mcp-tool", "tool": "patch_config" } },',
    '  "runtime": { "target": "vue3", "mode": "schema", "entry": "Page.vue", "files": ["schema.ts", "Page.vue"] },',
    '  "verify": { "tool": "verify_artifact", "contract": "esplus.verify@1", "filesFrom": "envelope.files" },',
    '  "next": [ { "tool": "read_page" }, { "tool": "verify_artifact", "filesFrom": "envelope.files" } ],',
    '  "budget": { "maxModelCalls": 1, "maxTokens": 8000 }',
    '}',
    '',
    '// verify_artifact（esplus.verify@1；检查项固定）',
    '{ "contract": "esplus.verify@1", "passed": true,',
    '  "checks": [ files.shape, files.unique, files.safePath, target.valid, mode.valid, vue.shape, compileLog.clean ],',
    '  "failures": [], "summary": { "files": 2, "target": "vue3", "mode": "schema" } }',
  ].join('\n'),
  patch: [
    '{',
    '  "contract": "es-plus.patch@1",',
    '  "status": "applied",',
    '  "baseHash": "<当前 config 的 SHA-256>",',
    '  "nextHash": "<应用后的 SHA-256>",',
    '  "changedRegions": ["fields"],',
    '  "regionHashes": { "fields": "<SHA-256>", "...": "<其余顶层键>" },',
    '  "fieldDiff": {',
    '    "added": [], "removed": [], "changed": [],',
    '    "renamed": [ { "$id": "<字段唯一 $id>", "from": "state", "to": "status" } ]',
    '  },',
    '  "appliedOps": 1',
    '}',
  ].join('\n'),
  commands: [
    '# 契约与单测（确定性，不需要 LLM）',
    'npm run check:artifact-envelope',
    'npm run check:patch-roundtrip',
    'npm run check:host-protocol',
    'npm run check:debug-catalog',
    '# 评测（需要 LLM key / 中继；约 1 小时）',
    'npm run eval:llm -- --limit 5   # 先跑 5 条探针',
    'npm run eval:llm                # 全量',
    'npm run check:eval-freshness',
    'npm run check:ratchet',
  ].join('\n'),
}

const evalMeta = {
  measuredAt: '2026-12-16',
  model: 'deepseek-flash',
  baseline: 'v9',
  corpus: '239 例（留出 215）',
  corpusHash: '98ead2e9d6c56485',
  commit: '6bf0912a',
}

const metrics = [
  {
    id: 'definition95',
    label: 'definition95（门禁口径）',
    value: '95.35%',
    raw: '205 / 215',
    detail: '零编辑 84.65%（182/215）+ ≤3 轮脚本化收敛 23 条；目标 ≥95%。这是「与 golden 一致」的口径，不是业务正确率。',
  },
  {
    id: 'scoped',
    label: 'scoped zero-edit',
    value: '84.65%',
    raw: '182 / 215',
    detail: '只看首轮、只算需求明确锁定的维度；不包含收敛轮。',
  },
  {
    id: 'core',
    label: 'core',
    value: '47.44%',
    raw: 'zh',
    detail: '整份配置四维全等（不做维度裁剪）；比 definition95 更严。',
  },
  {
    id: 'exactIntentFull',
    label: 'exactIntentFull',
    value: '32.56%',
    raw: 'zh',
    detail: '字段集合 + 全部属性 + 操作 + 按钮 code 全对；最严口径，也是与「一次答对」最接近的读数。',
  },
]

const engineeringMetrics = [
  { label: 'en definition95', value: '75.79%', note: '144 / 190；en propSet 91.1%（173 / 190）' },
  { label: 'compileRate', value: '100% (453/453)', note: '产物经真实编译通过（Tier A）' },
  { label: 'typecheck', value: '99.58% (238/239)', note: '1 例 TS2304（未定义名称 ACTION_REQUESTS）' },
  { label: 'vxeConfig', value: '3 / 3 (100%)', note: 'vxe 一等公民 JSON 子集，逐键深等值' },
  { label: '片段 scoped', value: '95.65% (69 例)', note: '独立分母，不与 CRUD 的 definition95 互相稀释' },
]

const weakDims = [
  { name: 'permissions', rate: '40%', raw: '8 / 20' },
  { name: 'tableBtns', rate: '48%', raw: '12 / 25' },
  { name: 'operationColumn', rate: '60%', raw: '9 / 15' },
  { name: 'membership', rate: '64.65%', raw: '139 / 215' },
  { name: 'dataOptions', rate: '52.94%', raw: '63 / 119' },
]

const entrances = [
  { label: 'AI 工坊', to: '/ai-crud', text: '自然语言 / 本地规则 → 配置 → 预览 / code / trace；可接 OpenAI 兼容接口。' },
  { label: 'AI 与配置案例画廊', to: '/ai-gallery', text: '11 个案例：origin（ai / config / handcrafted）、本端 claim、replay 与可下载产物。' },
  { label: '工具工作流', to: '/ai-gallery/workflows', text: '15 个工具 / 15 次真实 handler 调用，含 handoff / claim / eject。' },
  { label: '整页 CRUD 完整示例', to: '/demos/crud', text: '真实 patch（$id / stale-base）、verify、host、artifact 与三端链接。' },
  { label: '组合工作台', to: '/demos/composition', text: 'composition@4 生成页、手写 useComposition、debug 三视图与 verify。' },
  { label: 'MCP 指南', to: '/guide/mcp-server', text: '工具清单、资源、接入配置、错误排查与边界。' },
  { label: 'CLI 指南', to: '/guide/cli', text: 'create / validate / generate / patch；--ai 与离线路径。' },
  { label: '评测口径', to: '/guide/benchmark', text: '四口径、当前读数、弱维、失败样例与「没证明什么」。' },
  { label: '10 个配方', to: '/guide/recipes', text: '整页、多弹窗、主从组合、手写组件、handoff、patch、接真实后端。' },
]

const moats = [
  {
    title: '三端同配置 + 行为契约',
    evidence: 'Vue 3 + Element Plus / Vue 3 + Ant Design Vue / Vue 2 + Element UI 三端加载同一配置 / pageSchema 可运行；三站实拍、e2e 矩阵、能力矩阵与守卫。',
    risk: '多 UI 并非独有（fast-crud 等也支持多 UI）；三端是行为 / 结构契约一致，视觉随组件库且有能力差异；Vue2 已 EOL；不能说「只差一行 import」或「界面一致」。',
  },
  {
    title: 'AI 可验证交付闭环',
    evidence: 'LLM 只写配置 / 意图 → 确定性编译 → artifact@3 → patch@1 / $id → verify_artifact / host → handoff / eject → eval；有守卫、单测、e2e 与可复跑读数。',
    risk: '单模型、固定语料、无第三方审计；exactIntentFull 32.56%、core 47.44%；不是业务正确率或可用率保证。',
  },
  {
    title: '两条主线 + 逃生舱',
    evidence: '整页 CRUD 不锁死：非标页面可走自由组合（stack / grid / tabs + component / slot / wires / guard），可手写 useComposition，也可 render / 原生 / 片段拼装。',
    risk: '组合只到受限布局，不是任意画布；组合工作台主站与 es-pc（AntDV）已运行；es-eui 保持 Vue 2.6，经 @es-plus/vue2/vue26 映射 + typescript:false 的 /demos/composition 已真实运行，但无映射时 as-is 仍 not-runnable-as-is（片段默认 TS、2.6 的 vue 不导出 Composition API；手写 useComposition 需 isRef/plain handle）；handoff / claim / eject 仅整页 CRUD；不能把它说成「任意布局编排」。',
  },
  {
    title: '迁移与离线路径',
    evidence: 'Vue2 迁移 / EOL 指南、三端同 schema、es-eui 渲染端；本地规则引擎、MCP stdio、CLI 离线确定性步骤；不绑定单一 LLM 供应商。',
    risk: '迁移只覆盖包重命名、原生 Element → es-plus 与 Vue2 EOL，不自动迁移其它 CRUD 框架 / 存量 SFC；Vue2 EOL 使窗口变窄；离线规则质量有限。',
  },
  {
    title: '工程可信度',
    evidence: '单源文档 / 导航 / 能力地图 / 两条主线；多项 check:* 守卫、e2e、eval、claim 阶梯与发布日期 / 哈希；有问题公开写「没测 / 不保证」。',
    risk: '守卫不保证叙事正确；守卫多也会拖慢迭代；发布滞后与版本同步仍会削弱信任；不能把「守卫数量」当用户价值。',
  },
]

const release = RELEASE as {
  channel: string
  checkedAt: string
  status?: string
  published: Record<string, string>
  publishedTools: { full: number; frontDoor: number }
  pendingChangesets: number
  notice: string
  next?: string[]
}

const shipped = [
  '2.2.0 批次：verify evidence / CLI verify / es-plus.evidence@1、es-plus.spec@1 / es-plus.design@1、capability ledger 站点化、公共类型与三端 SSR/loading parity',
  '2.1.1 批次：AntDV 图标按需注册（registerAntdIcons；es-pc 首屏 638.5→479.5 KB gz）、strict 类型收口、FormItemOption core 单源、英文文档 21/21',
  '2.1.0 系列：自由组合 useComposition + composition@4（含组合工作台与 Vue2 组合映射）、patch@1 / $id、artifact@3、host-protocol@1 / verify_artifact / handoff@1',
  '两条主线演示、AI 案例 origin / per-site claim / 回放真实化',
  '7 组导航与三站发布态横幅',
  'MCP 工具面 23 / 17（无新增工具；与 published 一致）',
]

const nextSteps = computed(() =>
  (release.next ?? []).filter((item) => typeof item === 'string' && item.trim().length > 0),
)

const pageMeta = PAGE_META['guide-ai-delivery']
usePageMeta(
  () =>
    pageMeta ?? {
      title: 'AI 可验证交付',
      description:
        'AI 只写配置/意图：artifact@3、patch@1、host-protocol@1、verify_artifact、handoff/eject 与 eval/claim 阶梯——保证什么、不保证什么、如何复跑。',
    },
)
</script>

<style scoped>
.ad-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: var(--es-space-5) var(--es-space-5) var(--es-space-8);
  color: var(--es-text-primary);
}

.ad-hero {
  padding: var(--es-space-6) var(--es-space-5) var(--es-space-5);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-lg);
  background: linear-gradient(160deg, var(--es-brand-tint), var(--es-bg) 62%);
}

.ad-eyebrow {
  display: inline-block;
  padding: var(--es-space-1) var(--es-space-3);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-full);
  background: var(--es-bg);
  color: var(--es-brand-strong);
  font-size: var(--es-text-sm);
  font-weight: 600;
}

.ad-hero h1 {
  margin: var(--es-space-4) 0 var(--es-space-3);
  font-size: var(--es-text-32);
  line-height: var(--es-leading-tight);
  letter-spacing: -0.01em;
}

.ad-lead {
  margin: 0;
  max-width: 900px;
  font-size: var(--es-text-lg);
  line-height: var(--es-leading-relaxed);
  color: var(--es-text-regular);
}

.ad-chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin: var(--es-space-4) 0 0;
  padding: 0;
  list-style: none;
}

.ad-chip {
  padding: var(--es-space-1) var(--es-space-3);
  border-radius: var(--es-radius-full);
  background: var(--es-fill);
  color: var(--es-text-regular);
  font-size: var(--es-text-sm);
}

.ad-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-3);
  margin-top: var(--es-space-5);
}

.ad-btn {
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
  cursor: pointer;
  transition:
    border-color var(--es-duration-base) var(--es-ease),
    color var(--es-duration-base) var(--es-ease),
    background var(--es-duration-base) var(--es-ease);
}

.ad-btn:hover {
  border-color: var(--es-brand-primary);
  color: var(--es-brand-strong);
}

.ad-btn--primary {
  border-color: var(--es-brand-strong);
  background: var(--es-brand-strong);
  color: var(--es-bg);
}

.ad-btn--primary:hover {
  color: var(--es-bg);
  filter: brightness(1.06);
}

.ad-hero-note {
  margin: var(--es-space-4) 0 0;
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.ad-text-btn {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--es-brand-strong);
  font-size: inherit;
  font-weight: 500;
  text-decoration: underline;
  cursor: pointer;
}

.ad-btn:focus-visible,
.ad-text-btn:focus-visible,
.ad-toc-btn:focus-visible,
.ad-live-card:focus-visible,
.ad-entry:focus-visible,
.ad-read-links a:focus-visible,
.ad-callout a:focus-visible,
.ad-note a:focus-visible,
.ad-source a:focus-visible {
  outline: 2px solid var(--es-brand-primary);
  outline-offset: 2px;
}

.ad-toc {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin-top: var(--es-space-4);
  padding: var(--es-space-3);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
}

.ad-toc-btn {
  padding: var(--es-space-1) var(--es-space-3);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-full);
  background: var(--es-bg-subtle);
  color: var(--es-text-regular);
  font-size: var(--es-text-sm);
  cursor: pointer;
}

.ad-toc-btn:hover {
  border-color: var(--es-brand-primary);
  color: var(--es-brand-strong);
}

.ad-section {
  margin-top: var(--es-space-7);
  scroll-margin-top: var(--es-space-8);
}

.ad-section-head {
  margin-bottom: var(--es-space-4);
}

.ad-section-head h2 {
  margin: 0 0 var(--es-space-2);
  font-size: var(--es-text-2xl);
  line-height: var(--es-leading-snug);
}

.ad-section-head p {
  margin: 0;
  max-width: 900px;
  color: var(--es-text-secondary);
  line-height: var(--es-leading-relaxed);
}

.ad-h3 {
  margin: var(--es-space-5) 0 var(--es-space-3);
  font-size: var(--es-text-lg);
}

.ad-card {
  min-width: 0;
  padding: var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
}

.ad-card h3 {
  margin: 0 0 var(--es-space-2);
  font-size: var(--es-text-lg);
}

.ad-card p {
  margin: 0;
  color: var(--es-text-regular);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.ad-card-num {
  display: inline-block;
  margin-bottom: var(--es-space-2);
  color: var(--es-brand-strong);
  font-family: var(--es-font-mono);
  font-size: var(--es-text-sm);
  font-weight: 600;
}

.ad-four {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr));
  gap: var(--es-space-4);
}

.ad-approach {
  margin-top: var(--es-space-4);
  padding: var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-left: 4px solid var(--es-brand-primary);
  border-radius: var(--es-radius-md);
  background: var(--es-bg-subtle);
}

.ad-approach h3 {
  margin: 0 0 var(--es-space-3);
  font-size: var(--es-text-lg);
}

.ad-list {
  display: grid;
  gap: var(--es-space-2);
  margin: 0;
  padding-left: var(--es-space-5);
  color: var(--es-text-regular);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.ad-list strong {
  color: var(--es-text-primary);
}

.ad-list code,
.ad-card code,
.ad-note code,
.ad-callout code,
.ad-table code,
.ad-read-links code,
.ad-source code,
.ad-live-card code,
.ad-entry code {
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
  overflow-wrap: anywhere;
}

.ad-steps {
  display: grid;
  gap: var(--es-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.ad-steps li {
  display: flex;
  gap: var(--es-space-3);
  padding: var(--es-space-3) var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
}

.ad-step-num {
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

.ad-step-body {
  min-width: 0;
}

.ad-step-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--es-space-2);
}

.ad-step-head strong {
  font-size: var(--es-text-base);
}

.ad-who {
  padding: var(--es-space-1) var(--es-space-2);
  border-radius: var(--es-radius-xs);
  font-size: var(--es-text-xs);
  font-weight: 600;
}

.ad-who--human {
  background: var(--es-fill);
  color: var(--es-text-regular);
}

.ad-who--tool {
  background: var(--es-info-tint);
  color: var(--es-info-text);
}

.ad-who--model {
  background: var(--es-warning-tint);
  color: var(--es-warning-text);
}

.ad-who--det {
  background: var(--es-success-tint);
  color: var(--es-success-text);
}

.ad-who--eval {
  background: var(--es-brand-tint);
  color: var(--es-brand-strong);
}

.ad-step-body p {
  margin: var(--es-space-1) 0 0;
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.ad-branches {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  gap: var(--es-space-3);
  margin-top: var(--es-space-4);
}

.ad-branch {
  padding: var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg-subtle);
}

.ad-branch h3 {
  margin: 0 0 var(--es-space-2);
  font-size: var(--es-text-base);
}

.ad-branch p {
  margin: 0;
  color: var(--es-text-regular);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.ad-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
}

.ad-table {
  width: 100%;
  min-width: 960px;
  border-collapse: collapse;
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-normal);
}

.ad-table th,
.ad-table td {
  padding: var(--es-space-3) var(--es-space-4);
  border-bottom: 1px solid var(--es-border-lighter);
  text-align: left;
  vertical-align: top;
}

.ad-table thead th {
  background: var(--es-table-header-bg);
  color: var(--es-text-secondary);
  font-size: var(--es-text-xs);
  font-weight: 600;
  white-space: nowrap;
}

.ad-table tbody tr:last-child th,
.ad-table tbody tr:last-child td {
  border-bottom: 0;
}

.ad-table tbody th {
  color: var(--es-text-primary);
  font-weight: 600;
}

.ad-table tbody td {
  color: var(--es-text-regular);
}

.ad-contract-name {
  display: block;
  margin-bottom: var(--es-space-1);
}

.ad-live {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  gap: var(--es-space-3);
}

.ad-live-card {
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

.ad-live-card:hover {
  border-color: var(--es-brand-primary);
  box-shadow: var(--es-shadow-sm);
}

.ad-live-tag {
  align-self: flex-start;
  padding: var(--es-space-1) var(--es-space-2);
  border-radius: var(--es-radius-xs);
  background: var(--es-brand-tint);
  color: var(--es-brand-strong);
  font-size: var(--es-text-xs);
  font-weight: 600;
}

.ad-live-card strong {
  font-size: var(--es-text-base);
}

.ad-live-card span:last-child {
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.ad-two-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--es-space-4);
  align-items: start;
  margin-top: var(--es-space-4);
}

.ad-two-col > * {
  min-width: 0;
}

.ad-code {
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

.ad-code code {
  font-family: var(--es-font-mono);
  white-space: pre;
}

.ad-note {
  margin: var(--es-space-3) 0 0;
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.ad-note a {
  color: var(--es-brand-strong);
  font-weight: 500;
  text-decoration: none;
}

.ad-note a:hover {
  text-decoration: underline;
}

.ad-eval-meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin-bottom: var(--es-space-4);
}

.ad-meta-chip {
  padding: var(--es-space-1) var(--es-space-3);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-full);
  background: var(--es-bg);
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
}

.ad-meta-chip code {
  color: var(--es-text-primary);
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
}

.ad-metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr));
  gap: var(--es-space-3);
}

.ad-metric {
  display: flex;
  flex-direction: column;
  padding: var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
}

.ad-metric-label {
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  font-weight: 600;
}

.ad-metric-value {
  margin-top: var(--es-space-2);
  color: var(--es-brand-strong);
  font-size: var(--es-text-32);
  line-height: var(--es-leading-tight);
}

.ad-metric-raw {
  color: var(--es-text-tertiary);
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
}

.ad-metric p {
  margin: var(--es-space-2) 0 0;
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.ad-eng {
  margin-top: var(--es-space-4);
  padding: var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg-subtle);
}

.ad-eng h3 {
  margin-top: 0;
}

.ad-eng-list {
  display: grid;
  gap: var(--es-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.ad-eng-list li {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--es-space-2);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-normal);
}

.ad-eng-list strong {
  min-width: 9em;
}

.ad-eng-value {
  color: var(--es-brand-strong);
  font-family: var(--es-font-mono);
  font-weight: 600;
}

.ad-eng-note {
  color: var(--es-text-secondary);
}

.ad-weak {
  margin-top: var(--es-space-4);
}

.ad-weak h3 {
  margin-top: 0;
}

.ad-weak-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr));
  gap: var(--es-space-2);
}

.ad-weak-item {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--es-space-2);
  padding: var(--es-space-2) var(--es-space-3);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
}

.ad-weak-name {
  color: var(--es-text-regular);
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
}

.ad-weak-rate {
  color: var(--es-warning-text);
  font-size: var(--es-text-base);
  font-weight: 600;
}

.ad-weak-raw {
  color: var(--es-text-tertiary);
  font-size: var(--es-text-xs);
}

.ad-callout {
  margin-top: var(--es-space-4);
  padding: var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-left: 4px solid var(--es-brand-primary);
  border-radius: var(--es-radius-md);
  background: var(--es-bg-subtle);
  color: var(--es-text-regular);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.ad-callout--warn {
  border-left-color: var(--es-warning);
  background: var(--es-warning-tint);
}

.ad-callout strong {
  color: var(--es-text-primary);
}

.ad-callout a {
  color: var(--es-brand-strong);
  font-weight: 500;
  text-decoration: none;
}

.ad-callout a:hover {
  text-decoration: underline;
}

.ad-callout-links {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-4);
  margin-top: var(--es-space-2);
}

.ad-card--can {
  border-top: 3px solid var(--es-success);
}

.ad-card--cannot {
  border-top: 3px solid var(--es-danger);
}

.ad-card--can h3 {
  color: var(--es-success-text);
}

.ad-card--cannot h3 {
  color: var(--es-danger-text);
}

.ad-entrances {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr));
  gap: var(--es-space-3);
}

.ad-entry {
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

.ad-entry:hover {
  border-color: var(--es-brand-primary);
  box-shadow: var(--es-shadow-sm);
}

.ad-entry strong {
  font-size: var(--es-text-base);
}

.ad-entry span {
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.ad-entry em {
  margin-top: auto;
  color: var(--es-brand-strong);
  font-style: normal;
  font-size: var(--es-text-sm);
  font-weight: 500;
}

.ad-moats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
  gap: var(--es-space-3);
}

.ad-moat {
  padding: var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
}

.ad-moat h3 {
  margin: 0 0 var(--es-space-2);
  font-size: var(--es-text-base);
}

.ad-moat p {
  margin: 0;
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.ad-moat p + p {
  margin-top: var(--es-space-2);
}

.ad-moat strong {
  color: var(--es-text-primary);
}

.ad-release-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--es-space-4);
}

.ad-release-panel {
  min-width: 0;
  padding: var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
}

.ad-release-panel .ad-h3 {
  margin-top: 0;
}

.ad-release-list {
  display: grid;
  gap: var(--es-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.ad-release-list li {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--es-space-2);
  padding-bottom: var(--es-space-2);
  border-bottom: 1px solid var(--es-border-lighter);
  font-size: var(--es-text-sm);
}

.ad-release-list li:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}

.ad-release-list code {
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
}

.ad-release-list span {
  color: var(--es-brand-strong);
  font-family: var(--es-font-mono);
  font-weight: 600;
}

.ad-release-list--plain {
  display: block;
  padding-left: var(--es-space-5);
  list-style: disc;
}

.ad-release-list--plain li {
  display: list-item;
  padding-bottom: var(--es-space-1);
  border-bottom: 0;
  color: var(--es-text-regular);
  line-height: var(--es-leading-relaxed);
}

.ad-read-links {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-3) var(--es-space-5);
}

.ad-read-links a {
  color: var(--es-brand-strong);
  font-size: var(--es-text-base);
  font-weight: 500;
  text-decoration: none;
}

.ad-read-links a:hover {
  text-decoration: underline;
}

.ad-source {
  margin: var(--es-space-5) 0 0;
  padding-top: var(--es-space-4);
  border-top: 1px solid var(--es-border-lighter);
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.ad-source a {
  color: var(--es-brand-strong);
  font-weight: 500;
  text-decoration: none;
}

.ad-source a:hover {
  text-decoration: underline;
}

@media (max-width: 960px) {
  .ad-two-col,
  .ad-release-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .ad-page {
    padding: var(--es-space-4) var(--es-space-4) var(--es-space-7);
  }

  .ad-hero {
    padding: var(--es-space-5) var(--es-space-4);
  }

  .ad-hero h1 {
    font-size: var(--es-text-26);
  }

  .ad-card,
  .ad-branch,
  .ad-callout,
  .ad-approach,
  .ad-eng,
  .ad-release-panel,
  .ad-moat {
    padding: var(--es-space-3);
  }

  .ad-steps li {
    padding: var(--es-space-3);
  }
}
</style>
