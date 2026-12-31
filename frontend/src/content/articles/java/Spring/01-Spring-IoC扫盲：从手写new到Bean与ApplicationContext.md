# Spring IoC 与 Bean 核心机制

> 定义参考：[二哥的 Java 进阶之路 - Spring IoC 扫盲](https://javabetter.cn/springboot/ioc.html#%E6%98%AF%E4%BD%95)。先用 5 个问题建立全局心智模型，下文再按 **① 开发源码 → ② 扫描注册 → ③ 创建蓝图 → ④ 创建与依赖注入（IoC/DI）→ ⑤ 准备对象 → ⑥ 业务执行** 逐个环节拆透。

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 562" style="max-width:760px" role="img" aria-labelledby="ioc-overview-title ioc-overview-desc">
  <title id="ioc-overview-title">Spring IoC 容器总览</title>
  <desc id="ioc-overview-desc">从类来源、注册 Bean、创建对象、容器管理到依赖注入与调用，五个连续阶段完整呈现 Spring IoC 容器职责。</desc>
  <style>
    .ioc-v2 { font-family: var(--font-body), "PingFang SC", "Noto Sans SC", system-ui, sans-serif; }
    .ioc-v2 .panel { fill: var(--card); stroke: var(--border); stroke-width: 1; }
    .ioc-v2 .row-card { fill: var(--card); stroke: var(--border); stroke-width: 1; }
    .ioc-v2 .chip { fill: var(--secondary); stroke: var(--border); stroke-width: 1; }
    .ioc-v2 .kicker { font-size: 11px; font-weight: 700; letter-spacing: 1.4px; fill: var(--primary); }
    .ioc-v2 .h-title { font-size: 19px; font-weight: 700; fill: var(--foreground); }
    .ioc-v2 .h-sub { font-size: 13px; font-weight: 400; fill: var(--muted-foreground); text-anchor: end; }
    .ioc-v2 .rail { fill: none; stroke: var(--border); stroke-width: 2; stroke-dasharray: 4 4; }
    .ioc-v2 .step-num { font-family: var(--mono), Consolas, monospace; font-size: 13px; font-weight: 700; text-anchor: middle; dominant-baseline: central; }
    .ioc-v2 .step-title { font-size: 15px; font-weight: 700; fill: var(--foreground); }
    .ioc-v2 .step-en { font-family: var(--mono), Consolas, monospace; font-size: 11px; fill: var(--muted-foreground); }
    .ioc-v2 .chip-title { font-size: 14px; font-weight: 600; fill: var(--foreground); text-anchor: middle; }
    .ioc-v2 .chip-sub { font-family: var(--mono), Consolas, monospace; font-size: 12px; fill: var(--muted-foreground); text-anchor: middle; }
    .ioc-v2 .divider { stroke: var(--border); stroke-width: 1; }
    .ioc-v2 .c1-bg { fill: rgba(16, 185, 129, 0.14); stroke: rgba(16, 185, 129, 0.45); }
    .ioc-v2 .c1-tx { fill: #10b981; }
    .ioc-v2 .c2-bg { fill: rgba(56, 189, 248, 0.14); stroke: rgba(56, 189, 248, 0.45); }
    .ioc-v2 .c2-tx { fill: #38bdf8; }
    .ioc-v2 .c3-bg { fill: rgba(245, 158, 11, 0.14); stroke: rgba(245, 158, 11, 0.45); }
    .ioc-v2 .c3-tx { fill: #f59e0b; }
    .ioc-v2 .c4-bg { fill: rgba(168, 85, 247, 0.14); stroke: rgba(168, 85, 247, 0.45); }
    .ioc-v2 .c4-tx { fill: #a855f7; }
    .ioc-v2 .c5-bg { fill: rgba(59, 130, 246, 0.14); stroke: rgba(59, 130, 246, 0.45); }
    .ioc-v2 .c5-tx { fill: #3b82f6; }
  </style>

  <g class="ioc-v2">
    <rect x="8" y="8" width="744" height="62" rx="14" class="panel"/>
    <rect x="8" y="8" width="4" height="62" rx="2" fill="var(--primary)"/>
    <text x="28" y="31" class="kicker">SPRING IOC LIFECYCLE</text>
    <text x="28" y="55" class="h-title">Spring IoC 容器总览</text>
    <text x="734" y="45" class="h-sub">从类扫描到业务调用的 5 个核心问题</text>

    <path d="M 38 116 V 512" class="rail"/>

    <g transform="translate(0 86)">
      <circle cx="38" cy="40" r="18" class="c1-bg"/>
      <text x="38" y="40" class="step-num c1-tx">01</text>
      <rect x="72" y="2" width="680" height="76" rx="12" class="row-card"/>
      <rect x="72" y="16" width="3.5" height="48" rx="1.75" class="c1-tx"/>
      <text x="92" y="36" class="step-title">类从哪里来</text>
      <text x="92" y="56" class="step-en">Class Source</text>
      <line x1="234" y1="16" x2="234" y2="64" class="divider"/>
      <rect x="252" y="13" width="234" height="54" rx="9" class="chip"/>
      <text x="369" y="35" class="chip-title">自己的源码</text>
      <text x="369" y="55" class="chip-sub">项目里写的业务类</text>
      <rect x="500" y="13" width="234" height="54" rx="9" class="chip"/>
      <text x="617" y="35" class="chip-title">第三方依赖</text>
      <text x="617" y="55" class="chip-sub">Maven 引入的 JAR</text>
    </g>

    <g transform="translate(0 180)">
      <circle cx="38" cy="40" r="18" class="c2-bg"/>
      <text x="38" y="40" class="step-num c2-tx">02</text>
      <rect x="72" y="2" width="680" height="76" rx="12" class="row-card"/>
      <rect x="72" y="16" width="3.5" height="48" rx="1.75" class="c2-tx"/>
      <text x="92" y="36" class="step-title">如何注册 Bean</text>
      <text x="92" y="56" class="step-en">BeanDefinition</text>
      <line x1="234" y1="16" x2="234" y2="64" class="divider"/>
      <rect x="252" y="13" width="152" height="54" rx="9" class="chip"/>
      <text x="328" y="35" class="chip-title">组件与专用扫描</text>
      <text x="328" y="55" class="chip-sub">@Component / @Mapper</text>
      <rect x="417" y="13" width="152" height="54" rx="9" class="chip"/>
      <text x="493" y="35" class="chip-title">@Configuration</text>
      <text x="493" y="55" class="chip-sub">+ @Bean 方法</text>
      <rect x="582" y="13" width="152" height="54" rx="9" class="chip"/>
      <text x="658" y="35" class="chip-title">自动配置</text>
      <text x="658" y="55" class="chip-sub">如 Jackson / Redis</text>
    </g>

    <g transform="translate(0 274)">
      <circle cx="38" cy="40" r="18" class="c3-bg"/>
      <text x="38" y="40" class="step-num c3-tx">03</text>
      <rect x="72" y="2" width="680" height="76" rx="12" class="row-card"/>
      <rect x="72" y="16" width="3.5" height="48" rx="1.75" class="c3-tx"/>
      <text x="92" y="36" class="step-title">如何创建对象</text>
      <text x="92" y="56" class="step-en">Instantiation</text>
      <line x1="234" y1="16" x2="234" y2="64" class="divider"/>
      <rect x="252" y="13" width="152" height="54" rx="9" class="chip"/>
      <text x="328" y="35" class="chip-title">构造器</text>
      <text x="328" y="55" class="chip-sub">反射调用构造</text>
      <rect x="417" y="13" width="152" height="54" rx="9" class="chip"/>
      <text x="493" y="35" class="chip-title">工厂方法</text>
      <text x="493" y="55" class="chip-sub">静态 / 实例工厂</text>
      <rect x="582" y="13" width="152" height="54" rx="9" class="chip"/>
      <text x="658" y="35" class="chip-title">FactoryBean</text>
      <text x="658" y="55" class="chip-sub">getObject()</text>
    </g>

    <g transform="translate(0 368)">
      <circle cx="38" cy="40" r="18" class="c4-bg"/>
      <text x="38" y="40" class="step-num c4-tx">04</text>
      <rect x="72" y="2" width="680" height="76" rx="12" class="row-card"/>
      <rect x="72" y="16" width="3.5" height="48" rx="1.75" class="c4-tx"/>
      <text x="92" y="36" class="step-title">如何管理对象</text>
      <text x="92" y="56" class="step-en">Lifecycle</text>
      <line x1="234" y1="16" x2="234" y2="64" class="divider"/>
      <rect x="252" y="13" width="234" height="54" rx="9" class="chip"/>
      <text x="369" y="35" class="chip-title">作用域 Scope</text>
      <text x="369" y="55" class="chip-sub">默认单例 singleton / 原型</text>
      <rect x="500" y="13" width="234" height="54" rx="9" class="chip"/>
      <text x="617" y="35" class="chip-title">生命周期回调</text>
      <text x="617" y="55" class="chip-sub">初始化、AOP 代理、销毁</text>
    </g>

    <g transform="translate(0 462)">
      <circle cx="38" cy="40" r="18" class="c5-bg"/>
      <text x="38" y="40" class="step-num c5-tx">05</text>
      <rect x="72" y="2" width="680" height="76" rx="12" class="row-card"/>
      <rect x="72" y="16" width="3.5" height="48" rx="1.75" class="c5-tx"/>
      <text x="92" y="36" class="step-title">如何使用对象</text>
      <text x="92" y="56" class="step-en">DI &amp; Runtime</text>
      <line x1="234" y1="16" x2="234" y2="64" class="divider"/>
      <rect x="252" y="13" width="234" height="54" rx="9" class="chip"/>
      <text x="369" y="35" class="chip-title">依赖注入（DI）</text>
      <text x="369" y="55" class="chip-sub">构造器 / @Autowired 装配</text>
      <rect x="500" y="13" width="234" height="54" rx="9" class="chip"/>
      <text x="617" y="35" class="chip-title">业务方法调用</text>
      <text x="617" y="55" class="chip-sub">service.doWork() 直接使用</text>
    </g>
  </g>
</svg>
```

## 0. 全局总览：从源码到运行的 ① → ⑥

下面这张完整运行图，把上面的 5 个问题按真实启动时间线展开成 **6 个环节**，后文严格按 **① → ⑥** 逐节讲解：

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 886" style="max-width:760px" role="img" aria-labelledby="flow-title flow-desc">
  <title id="flow-title">从编写代码到处理请求：Spring IoC 容器完整启动与运行图谱</title>
  <desc id="flow-desc">展示开发阶段的源码与配置如何经 ApplicationContext 扫描注册为 BeanDefinition，再由 BeanFactory 完成实例化、DI 注入、初始化与 AOP 代理，存入 singletonObjects 单例池，最终响应 HTTP 请求。</desc>
  <defs>
    <marker id="f-arr" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
      <path d="M1 1.5 L8.5 5 L1 8.5 Z" fill="var(--primary)"/>
    </marker>
    <marker id="f-arr-m" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M1 1.5 L8.5 5 L1 8.5 Z" fill="var(--muted-foreground)"/>
    </marker>
  </defs>
  <style>
    .flow-v1 { font-family: var(--font-body), "PingFang SC", "Noto Sans SC", system-ui, sans-serif; }
    .flow-v1 .outer-ctx { fill: rgba(56, 189, 248, 0.05); stroke: var(--primary); stroke-width: 1.4; stroke-dasharray: 6 4; rx: 16; }
    .flow-v1 .stage { fill: var(--card); stroke: var(--border); stroke-width: 1.1; rx: 12; }
    .flow-v1 .chip { fill: var(--secondary); stroke: var(--border); stroke-width: 1; rx: 8; }
    .flow-v1 .chip-hi { fill: rgba(56, 189, 248, 0.12); stroke: rgba(56, 189, 248, 0.45); stroke-width: 1; rx: 8; }
    .flow-v1 .chip-g { fill: rgba(16, 185, 129, 0.12); stroke: rgba(16, 185, 129, 0.42); stroke-width: 1; rx: 8; }
    .flow-v1 .chip-a { fill: rgba(245, 158, 11, 0.12); stroke: rgba(245, 158, 11, 0.42); stroke-width: 1; rx: 8; }
    .flow-v1 .chip-p { fill: rgba(168, 85, 247, 0.12); stroke: rgba(168, 85, 247, 0.42); stroke-width: 1; rx: 8; }
    .flow-v1 .ctx-tag { font-family: var(--mono), Consolas, monospace; font-size: 12px; font-weight: 700; fill: var(--primary); }
    .flow-v1 .st-title { font-size: 14.5px; font-weight: 700; fill: var(--foreground); }
    .flow-v1 .st-note { font-size: 12px; fill: var(--muted-foreground); text-anchor: end; }
    .flow-v1 .t-main { font-size: 13px; font-weight: 600; fill: var(--foreground); text-anchor: middle; }
    .flow-v1 .t-sub { font-family: var(--mono), Consolas, monospace; font-size: 11px; fill: var(--muted-foreground); text-anchor: middle; }
    .flow-v1 .edge { fill: none; stroke: var(--primary); stroke-width: 1.6; marker-end: url(#f-arr); }
    .flow-v1 .edge-m { fill: none; stroke: var(--muted-foreground); stroke-width: 1.3; marker-end: url(#f-arr-m); }
    .flow-v1 .edge-lbl { font-size: 11.5px; font-weight: 600; fill: var(--muted-foreground); }
  </style>

  <g class="flow-v1">
    <!-- ① 开发阶段 -->
    <rect x="20" y="10" width="720" height="104" class="stage"/>
    <text x="38" y="34" class="st-title">① 开发阶段 · 你编写的源码、依赖与配置</text>
    <text x="722" y="34" class="st-note">静态文件，此时内存里还没有任何 Bean 对象</text>
    <rect x="38" y="48" width="128" height="50" class="chip"/>
    <text x="102" y="69" class="t-main">Controller</text>
    <text x="102" y="86" class="t-sub">接口层类</text>
    <rect x="178" y="48" width="128" height="50" class="chip"/>
    <text x="242" y="69" class="t-main">Service / Impl</text>
    <text x="242" y="86" class="t-sub">业务逻辑类</text>
    <rect x="318" y="48" width="128" height="50" class="chip"/>
    <text x="382" y="69" class="t-main">Mapper 接口</text>
    <text x="382" y="86" class="t-sub">数据访问接口</text>
    <rect x="458" y="48" width="132" height="50" class="chip-g"/>
    <text x="524" y="69" class="t-main">Maven JAR</text>
    <text x="524" y="86" class="t-sub">第三方类库</text>
    <rect x="602" y="48" width="120" height="50" class="chip-a"/>
    <text x="662" y="69" class="t-main">application.*</text>
    <text x="662" y="86" class="t-sub">yml / properties</text>

    <path d="M 380 114 V 148" class="edge"/>
    <text x="392" y="136" class="edge-lbl">点击 Run → SpringApplication.run(...)</text>

    <!-- ApplicationContext 容器总框（包含 ②③④⑤） -->
    <rect x="8" y="152" width="744" height="592" class="outer-ctx"/>
    <text x="26" y="176" class="ctx-tag">ApplicationContext（Spring 升级版容器 = 内核 BeanFactory + Environment 配置 + 事件/预加载）</text>

    <!-- ② 扫描与注册 -->
    <rect x="24" y="190" width="530" height="122" class="stage"/>
    <text x="42" y="214" class="st-title">② 扫描与注册 · 发现哪些类需要交给容器管理</text>
    <rect x="42" y="228" width="120" height="68" class="chip-g"/>
    <text x="102" y="253" class="t-main">组件扫描</text>
    <text x="102" y="272" class="t-sub">@Component</text>
    <text x="102" y="286" class="t-sub">@Service 等</text>
    <rect x="172" y="228" width="120" height="68" class="chip-g"/>
    <text x="232" y="253" class="t-main">配置类注册</text>
    <text x="232" y="272" class="t-sub">@Configuration</text>
    <text x="232" y="286" class="t-sub">+ @Bean</text>
    <rect x="302" y="228" width="116" height="68" class="chip-a"/>
    <text x="360" y="253" class="t-main">自动配置</text>
    <text x="360" y="272" class="t-sub">Spring Boot</text>
    <text x="360" y="286" class="t-sub">Starter 默认</text>
    <rect x="428" y="228" width="110" height="68" class="chip-a"/>
    <text x="483" y="253" class="t-main">专用扫描器</text>
    <text x="483" y="272" class="t-sub">@MapperScan</text>
    <text x="483" y="286" class="t-sub">MyBatis 扫描</text>

    <!-- 右侧独立模块：Environment -->
    <rect x="568" y="190" width="168" height="122" class="stage"/>
    <text x="652" y="214" class="t-main">Environment</text>
    <text x="652" y="233" class="t-sub">配置环境对象</text>
    <rect x="582" y="246" width="140" height="50" class="chip-a"/>
    <text x="652" y="267" class="t-main">加载配置键值对</text>
    <text x="652" y="285" class="t-sub">@Value / 属性绑定</text>
    <path d="M 662 98 V 188" class="edge-m"/>

    <path d="M 289 312 V 342" class="edge"/>
    <text x="301" y="331" class="edge-lbl">收集图纸（尚未 new 对象）</text>

    <!-- ③ BeanDefinition -->
    <rect x="24" y="346" width="712" height="90" class="stage"/>
    <text x="42" y="370" class="st-title">③ BeanDefinition · 存入 BeanFactory 的“对象创建图纸”</text>
    <text x="718" y="370" class="st-note">beanDefinitionMap</text>
    <rect x="42" y="384" width="162" height="38" class="chip-hi"/>
    <text x="123" y="407" class="t-main">类元信息 (Class)</text>
    <rect x="214" y="384" width="162" height="38" class="chip-hi"/>
    <text x="295" y="407" class="t-main">构造方式 / 工厂方法</text>
    <rect x="386" y="384" width="162" height="38" class="chip-hi"/>
    <text x="467" y="407" class="t-main">作用域 (singleton)</text>
    <rect x="558" y="384" width="160" height="38" class="chip-hi"/>
    <text x="638" y="407" class="t-main">依赖与初始化回调</text>

    <path d="M 380 436 V 466" class="edge"/>
    <text x="392" y="455" class="edge-lbl">BeanFactory 按图纸批量生产（IoC + DI 核心执行期）</text>

    <!-- ④ 创建与装配流水线 -->
    <rect x="24" y="470" width="712" height="126" class="stage"/>
    <text x="42" y="494" class="st-title">④ 实例化 → 依赖注入 (DI) → 初始化与代理增强</text>
    <text x="718" y="494" class="st-note">按需递归触发依赖创建</text>

    <rect x="40" y="510" width="154" height="70" class="chip-hi"/>
    <text x="117" y="534" class="t-main">1. 实例化对象</text>
    <text x="117" y="553" class="t-sub">反射调构造器 / @Bean</text>
    <text x="117" y="569" class="t-sub">FactoryBean.getObject()</text>
    <path d="M 194 545 H 212" class="edge"/>

    <rect x="214" y="510" width="160" height="70" class="chip-hi"/>
    <text x="294" y="534" class="t-main">2. 依赖注入 (DI)</text>
    <text x="294" y="553" class="t-sub">按类型匹配接口实现</text>
    <text x="294" y="569" class="t-sub">构造器 / @Autowired / @Value</text>
    <path d="M 374 545 H 392" class="edge"/>

    <rect x="394" y="510" width="152" height="70" class="chip-p"/>
    <text x="470" y="534" class="t-main">3. 生命周期初始化</text>
    <text x="470" y="553" class="t-sub">Aware / @PostConstruct</text>
    <text x="470" y="569" class="t-sub">InitializingBean</text>
    <path d="M 546 545 H 564" class="edge"/>

    <rect x="566" y="510" width="154" height="70" class="chip-p"/>
    <text x="643" y="534" class="t-main">4. AOP 代理包装</text>
    <text x="643" y="553" class="t-sub">BeanPostProcessor</text>
    <text x="643" y="569" class="t-sub">@Transactional / 切面</text>

    <path d="M 380 596 V 624" class="edge"/>
    <text x="392" y="614" class="edge-lbl">成品 Bean 存入一级缓存</text>

    <!-- ⑤ 单例池 -->
    <rect x="24" y="628" width="712" height="100" class="stage"/>
    <text x="42" y="652" class="st-title">⑤ 一级缓存 singletonObjects · 容器中就绪的成品 Bean 池</text>
    <text x="718" y="652" class="st-note">平级驻留，彼此持有引用（无固定注入先后顺序）</text>
    <rect x="42" y="666" width="158" height="46" class="chip-hi"/>
    <text x="121" y="686" class="t-main">Controller Bean</text>
    <text x="121" y="702" class="t-sub">持有 Service 引用</text>
    <rect x="214" y="666" width="164" height="46" class="chip-hi"/>
    <text x="296" y="686" class="t-main">ServiceImpl 代理</text>
    <text x="296" y="702" class="t-sub">持有 Mapper 引用</text>
    <rect x="392" y="666" width="158" height="46" class="chip-hi"/>
    <text x="471" y="686" class="t-main">Mapper 动态代理</text>
    <text x="471" y="702" class="t-sub">由 FactoryBean 生成</text>
    <rect x="564" y="666" width="154" height="46" class="chip-g"/>
    <text x="641" y="686" class="t-main">基础设施 Bean</text>
    <text x="641" y="702" class="t-sub">DataSource / Jackson</text>

    <path d="M 380 744 V 778" class="edge"/>
    <text x="392" y="766" class="edge-lbl">启动完毕 · 收到 HTTP 请求 / 定时任务触发</text>

    <!-- ⑥ 业务运行期 -->
    <rect x="20" y="782" width="720" height="92" class="stage"/>
    <text x="38" y="806" class="st-title">⑥ 业务执行期 · 沿着持有的引用链跑你日常写的 CRUD</text>
    <rect x="38" y="820" width="142" height="40" class="chip"/>
    <text x="109" y="844" class="t-main">Spring MVC</text>
    <path d="M 180 840 H 214" class="edge"/>
    <rect x="216" y="820" width="142" height="40" class="chip"/>
    <text x="287" y="844" class="t-main">Controller / Service</text>
    <path d="M 358 840 H 392" class="edge"/>
    <rect x="394" y="820" width="142" height="40" class="chip"/>
    <text x="465" y="844" class="t-main">MyBatis 代理</text>
    <path d="M 536 840 H 570" class="edge"/>
    <rect x="572" y="820" width="148" height="40" class="chip-a"/>
    <text x="646" y="844" class="t-main">MySQL / Redis</text>
  </g>
</svg>
```

先把图里出现的 **6 个核心术语**一次性对号入座（后面 6 章会逐一展开）：

| 术语 | 图中位置 | 一句话定位 | 项目里的对应物 |
| :--- | :---: | :--- | :--- |
| **IoC（控制反转）** | ②~⑤ 整体思想 | 对象的创建权与依赖装配权从业务代码反转交给容器 | 业务类无需自己 `new` 所依赖的 Service、Mapper 和连接池 |
| **`BeanDefinition`** | 阶段 ③ | 描述 Bean 怎么造的“设计图纸”（类、构造器、作用域），此时还没真正创建对象 | 扫描 `@Component` / `@Bean` / `@Mapper` 后存入 `beanDefinitionMap` |
| **DI（依赖注入）** | 阶段 ④ 第 2 步 | 容器在构造/填充对象时，自动把匹配的依赖 Bean 传进去的具体动作 | `@RequiredArgsConstructor` 构造器注入（推荐）、`@Autowired` / `@Resource` |
| **Bean** | 阶段 ⑤ 成品 | 由 Spring 容器创建并管理的对象；默认作用域 `singleton`，同容器共享 1 份实例 | `Controller`、`ServiceImpl`、Mapper 代理、`ObjectMapper`、`DataSource` |
| **`BeanFactory`** | 阶段 ③④⑤ 内核 | Spring 最底层容器接口：管图纸、造对象、按需 `getBean()`（默认懒加载） | `DefaultListableBeanFactory` |
| **`ApplicationContext`** | 外层大虚线框 | **升级版容器**（继承 `BeanFactory`）：增加 `Environment` 读配置、事件发布、启动时预加载单例 | `SpringApplication.run(...)` 返回的 `context` 变量本身 |

---

## ① 开发阶段：写代码、引依赖与划分边界

### 1.1 为什么不自己手写 `new`？

没有 Spring 时，想跑通一个业务模块，必须在 `main()` 里自己排顺序手写一长串 `new`：

```java
DataSource ds = new DataSource("mysql://...", "root", "123456");
UserMapper userMapper = new UserMapper(ds);
UserCleanupService userService = new UserCleanupServiceImpl(userMapper, ...); // 依赖十几个对象
UserCleanupTask task = new UserCleanupTask(userMapper, userService);
```

用上 Spring Boot 后，你在开发阶段准备的只有三样静态原料：
1. **自己写的业务类**：`Controller`、`ServiceImpl`、`Mapper` 接口、`Task` 等。
2. **第三方依赖 JAR**：在 `pom.xml` 里引入类库（注意：**Maven 只负责把 `.class` 下载到项目里，不负责把它变成 Bean**）。
3. **配置文件**：`application.properties` / `application.yml`（启动后加载进 `Environment`，供 `@Value` 读取）。

### 1.2 哪些对象交给 Spring，哪些自己 `new`？

**原则只有一条：全站共用的无状态组件进容器当 Bean；每次请求的临时数据自己 `new`。**

```java
// ✅ 进容器当 Bean（固定工具链，全站共用 1 个，成员里不存某用户的临时数据）
@Service
@RequiredArgsConstructor
public class NoteServiceImpl implements NoteService {
    private final NoteMapper noteMapper; // ✅ Mapper 本身也是容器里的 Bean

    public NoteDetailVO detail(Long id) {
        Note note = noteMapper.selectById(id); // ❌ 查出来的临时数据，不是 Bean
        NoteDetailVO vo = new NoteDetailVO();  // ❌ 每次请求自己 new，绝不加 @Component
        vo.setTitle(note.getTitle());
        return vo;
    }
}
```

- **为什么 VO 和 Entity 自己 `new`？** 它们保存每次请求的数据；如果把 `NoteDetailVO` 注册成默认单例，张三和李四的请求就会互相覆盖 `title`。
- **为什么 `Controller` / `Service` / `Mapper` / `Task` 要进容器？** 它们成员里只放固定依赖或配置，全站共用 1 个不会串数据；且必须进容器，Spring 才能给它们注入依赖、套事务代理或挂 `@Scheduled`（删掉 `@Component` 就会静默失效）。

---

## ② 扫描与注册：有哪些对象需要交给容器管理？

### 2.1 四条注册入口速查

点击 Run 启动后，Spring 第一件事是**盘点“到底哪些类归我管”**，共有 **4 条注册入口**（同时把 `application.*` 加载进右上角的 `Environment`）：

| 注册方式 | 适用对象 | 典型写法 / 机制 |
| :--- | :--- | :--- |
| **1. 组件扫描** | 自己写的业务类 | `@Component` / `@Service` / `@RestController` / `@Repository` |
| **2. 配置类注册** | 不能改源码的第三方 JAR 类（如 `SmsClient`） | `@Configuration` 类里写 `@Bean` 方法，手动 `return new SmsClient(key)` |
| **3. Spring Boot 自动配置** | 常见官方/第三方 Starter（Jackson、Redis、DataSource） | Starter 自带自动配置类，按条件自动注册默认 `@Bean` |
| **4. 框架专用扫描** | 没有实现类的接口（如 MyBatis `UserMapper`） | `@MapperScan` / `@Mapper`，扫描器为每个接口注册 `MapperFactoryBean` |

### 2.2 第三方 JAR 与自动配置（短信 SDK & `ObjectMapper`）

Maven 解决「有没有这个类」，Spring 注册机制解决「这个对象怎么来」。沿下图中蓝色箭头往下看：

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 400" role="img" aria-labelledby="sms-map-title sms-map-desc">
  <title id="sms-map-title">从引入短信 SDK 到发送一条短信</title>
  <desc id="sms-map-desc">以虚构的短信客户端为例。Maven 提供类。Spring 可以通过组件扫描、配置类中的工厂方法或专门的工厂取得实例，再把客户端注入通知服务。</desc>
  <style>
    .sms-map text { fill: var(--foreground); font-size: 15px; text-anchor: middle; }
    .sms-map .head { fill: var(--primary); font-size: 17px; font-weight: 700; text-anchor: start; }
    .sms-map .bold { font-weight: 700; font-size: 16px; }
    .sms-map .note { fill: var(--muted-foreground); font-size: 14px; }
    .sms-map .panel { fill: var(--secondary); stroke: var(--border); rx: 12; }
    .sms-map .main { fill: var(--accent); stroke: var(--primary); rx: 12; }
    .sms-map .line { fill: none; stroke: var(--primary); stroke-width: 1.6; stroke-linejoin: round; }
    .sms-map .code { font: 14px Consolas, monospace; fill: #e7f2ff; }
  </style>
  <g class="sms-map">
    <rect x="4" y="3" width="752" height="63" class="panel"/>
    <text x="19" y="29" class="head">01　Maven 引入类</text>
    <text x="289" y="29" class="bold">pom.xml</text>
    <path d="M338 24h46l-6-5m6 5-6 5 M513 24h46l-6-5m6 5-6 5" class="line"/>
    <text x="449" y="29" class="bold">sms-sdk.jar</text>
    <text x="654" y="29" class="bold">可用 SmsClient</text>
    <text x="380" y="54" class="note">假设短信库没有自动配置，Spring 还不知道该用哪个密钥创建客户端。</text>

    <text x="18" y="96" class="head">02　Spring 怎么拿到客户端？</text>
    <text x="556" y="96" class="note">中间是短信库的例子，两侧是其他常见做法。</text>
    <rect x="4" y="111" width="200" height="131" class="panel"/>
    <text x="104" y="137" class="bold">自己写的组件</text>
    <text x="104" y="166">@Component</text>
    <text x="104" y="193">扫描到类，调用构造器</text>
    <text x="104" y="218">注册组件本身（1 项）</text>

    <rect x="217" y="111" width="326" height="131" class="main"/>
    <text x="380" y="137" class="bold">@Configuration + @Bean</text>
    <text x="380" y="160">注册配置类和它提供的客户端（共 2 项）</text>
    <rect x="230" y="171" width="300" height="57" rx="7" fill="#15263d"/>
    <text x="380" y="193" class="code">return new SmsClient(key);</text>
    <text x="380" y="216" class="code">或调用静态工厂 SmsClient.create(key)</text>

    <rect x="556" y="111" width="200" height="131" class="panel"/>
    <text x="656" y="137" class="bold">框架提供专用工厂</text>
    <text x="656" y="166">FactoryBean</text>
    <text x="656" y="193">Spring 调用 getObject()</text>
    <text x="656" y="218">拿到工厂提供的对象</text>

    <path d="M104 242v17h552v-17 M380 242v33l-6-6m6 6 6-6" class="line"/>
    <rect x="220" y="279" width="320" height="45" class="main"/>
    <text x="380" y="307" class="bold">Spring 管理的 SmsClient 实例（Bean）</text>

    <path d="M380 324v27l-6-6m6 6 6-6" class="line"/>
    <text x="472" y="343" class="note">传入构造器（注入）</text>
    <text x="18" y="379" class="head">03　业务代码使用它</text>
    <rect x="220" y="355" width="320" height="38" rx="8" fill="#15263d"/>
    <text x="380" y="379" class="code">NoticeService(SmsClient client)</text>
    <path d="M540 374h48l-6-5m6 5-6 5" class="line"/>
    <text x="671" y="379" class="bold">client.send()</text>
  </g>
</svg>
```

- **那 `ObjectMapper` 为什么不用自己写 `@Bean`？** 因为 Spring Boot 的 Jackson 自动配置类（[JacksonAutoConfiguration](https://github.com/spring-projects/spring-boot/blob/v3.5.0/spring-boot-project/spring-boot-autoconfigure/src/main/java/org/springframework/boot/autoconfigure/jackson/JacksonAutoConfiguration.java#L116-L126)）已经替你写好了默认 `@Bean` 方法；如果你没注册自己的 `ObjectMapper`，它就自动生效（详见 [DTO 分层与 Jackson 规范速查](/articles/java-dto-jackson-cheatsheet#section-0)）。

---

## ③ 创建蓝图（`BeanDefinition`）：先收集图纸再造对象

### 3.1 `BeanDefinition` 里存了什么？

第 ② 步扫描完成后，Spring **并不会立刻 `new` 对象**，而是先把每个候选 Bean 抽象成一份 **`BeanDefinition`（对象创建说明书）**，统一登记进 `BeanFactory` 的 `beanDefinitionMap` 中，里面记录：

- **类的信息**：`beanClass`（这个 Bean 对应哪个类）
- **构造方式**：走构造器、`@Bean` 工厂方法，还是 `FactoryBean`
- **作用域**：默认 `singleton`（单例），或 `prototype`（每次获取新建）
- **依赖与回调**：需要注入哪些属性、初始化/销毁方法是谁

### 3.2 为什么要先画蓝图？`BeanFactoryPostProcessor` 扩展点

把所有图纸收齐后，Spring 会在**真正造对象之前**触发容器级扩展点 **`BeanFactoryPostProcessor`**，允许统一加工蓝图：
- 把 `@Value("${...}")` 占位符对照 `Environment` 替换成真实配置值；
- 执行 `@ConditionalOnMissingBean` 等条件判断，决定是否启用自动配置；
- 让 MyBatis 把 `UserMapper` 的图纸改写成 `MapperFactoryBean`。

---

## ④ IoC / DI 核心执行期：按图纸造对象、注入依赖与增强

图纸齐备后，`BeanFactory` 开始批量生产对象，严格按 **4 个环节**走完每个 Bean 的诞生过程：

### 4.1 实例化对象：普通 Bean（反射构造）vs `FactoryBean`（代工厂）

大多数自己写的类（如 `UserCleanupServiceImpl`），Spring 直接通过反射调用构造器创建实例；但遇到**只有接口、没有实现类**的对象（如 MyBatis 的 `UserMapper`），就会用到 **`FactoryBean`**。

**`FactoryBean` 是什么？** Spring 规定的“代工厂”接口，核心只有一个 `getObject()` 方法。容器里先放 `FactoryBean` 占坑；真正需要该 Bean 时，Spring 自动调用 `getObject()` 把**成品对象**交出去，而不是把工厂本身塞给业务类。

对比 `UserCleanupTask` 里两个同样是 `interface` 的依赖字段，它们的创建路径完全不同：

```java
@Component
@RequiredArgsConstructor
public class UserCleanupTask {
    private final UserMapper userMapper;                 // 接口 + @Mapper，无 Impl → FactoryBean
    private final UserCleanupService userCleanupService; // 接口，有 Impl + @Service → 普通 Bean
}
```

```svg
<svg viewBox="0 0 800 290" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="DI 注入时普通 Bean 与 FactoryBean 的两条创建路径">
  <defs>
    <marker id="di-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M1 1 L9 5 L1 9 Z" fill="var(--primary)" />
    </marker>
    <marker id="di-arrow-muted" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M1 1 L9 5 L1 9 Z" fill="var(--muted-foreground)" />
    </marker>
  </defs>
  <style>
    .di-t { font-family: "PingFang SC", "Noto Sans SC", sans-serif; fill: var(--foreground); }
    .di-m { font-family: var(--mono); fill: var(--foreground); }
    .di-sub { font-family: "PingFang SC", "Noto Sans SC", sans-serif; fill: var(--muted-foreground); font-size: 11.5px; }
    .di-panel { fill: var(--secondary); stroke: var(--border); stroke-width: 1.2; rx: 10; }
    .di-box { fill: var(--card); stroke: var(--border); stroke-width: 1.2; rx: 8; }
    .di-hi { fill: var(--accent); stroke: var(--primary); stroke-width: 1.4; rx: 8; }
    .di-line { stroke: var(--primary); stroke-width: 1.5; fill: none; marker-end: url(#di-arrow); }
    .di-dash { stroke: var(--muted-foreground); stroke-width: 1.4; stroke-dasharray: 5 4; fill: none; marker-end: url(#di-arrow-muted); }
  </style>

  <rect x="14" y="14" width="772" height="48" class="di-hi" />
  <text x="400" y="36" text-anchor="middle" class="di-t" font-size="13" font-weight="700">UserCleanupTask (@Component) 声明两个 final 字段，向 Spring 发起 DI 注入</text>
  <text x="400" y="53" text-anchor="middle" class="di-m" font-size="11">private final UserCleanupService userCleanupService;   |   private final UserMapper userMapper;</text>

  <path d="M210 62 L210 88" class="di-line" />
  <path d="M590 62 L590 88" class="di-line" />

  <rect x="14" y="90" width="376" height="186" class="di-panel" />
  <text x="28" y="114" class="di-t" font-size="13" font-weight="700">路径 A：普通 Bean（Service）</text>
  <rect x="28" y="128" width="348" height="58" class="di-box" />
  <text x="42" y="149" class="di-m" font-size="12" font-weight="700">UserCleanupServiceImpl (@Service)</text>
  <text x="42" y="167" class="di-sub">业务规则千变万化 → 手写 Impl 实现类，Spring 直接 new</text>
  <path d="M202 186 L202 206" class="di-dash" />
  <rect x="28" y="208" width="348" height="54" class="di-box" />
  <text x="42" y="229" class="di-t" font-size="12" font-weight="700">DI 直接塞入仓库里的它自己（多态赋值）</text>
  <text x="42" y="247" class="di-m" font-size="9.8">UserCleanupService svc = new UserCleanupServiceImpl();</text>

  <rect x="410" y="90" width="376" height="186" class="di-panel" />
  <text x="424" y="114" class="di-t" font-size="13" font-weight="700">路径 B：FactoryBean（Mapper）</text>
  <rect x="424" y="128" width="348" height="58" class="di-box" />
  <text x="438" y="149" class="di-m" font-size="12" font-weight="700">UserMapper (@Mapper 只是空贴纸，无 Impl)</text>
  <text x="438" y="167" class="di-sub">SQL 读写是固定套路 → 扫描器往容器塞 MapperFactoryBean</text>
  <path d="M598 186 L598 206" class="di-line" />
  <rect x="424" y="208" width="348" height="54" class="di-box" />
  <text x="438" y="229" class="di-t" font-size="12" font-weight="700">DI 自动调 getObject()，塞入动态代理成品</text>
  <text x="438" y="247" class="di-m" font-size="9.8">UserMapper mapper = mapperFactoryBean.getObject();</text>
</svg>
```

```java
// ① Service（普通 Bean）：接口无注解，实现类贴 @Service → Spring 反射实例化，多态赋值给接口
public interface UserCleanupService { void cleanupExpiredUsers(); }

@Service
public class UserCleanupServiceImpl implements UserCleanupService { ... }

// ② Mapper（FactoryBean）：只有接口 + @Mapper，MyBatis 往容器注册 MapperFactoryBean
@Mapper
public interface UserMapper {
    @Select("SELECT id FROM tb_user WHERE status = 3 AND deleted = 0")
    List<Long> selectExpiredIds();
}

public class MapperFactoryBean<T> implements FactoryBean<T> {
    private Class<T> mapperInterface; // UserMapper.class

    @Override
    public T getObject() {
        // 动态代理生成实现类：调方法时读 @Select SQL -> 查库 -> 封装返回 List<Long>
        return sqlSession.getMapper(mapperInterface);
    }
}
```

### 4.2 依赖注入（DI）：底层触发原理与技术链路

在 `UserCleanupTask` 里只声明了 `private final` 字段，既没 `= new`，也没手动赋值，运行时为什么不为 `null`？底层由 **编译期 Lombok APT + 启动期注解/构造器识别 + `BeanFactory.resolveDependency()` + Java 反射** 4 步接力完成：

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 468" style="max-width:760px" role="img" aria-labelledby="di-mech-title di-mech-desc">
  <title id="di-mech-title">依赖注入 DI 底层触发与技术原理</title>
  <desc id="di-mech-desc">从 Lombok 编译期生成构造器，到 Spring 扫描元数据、resolveDependency 按类型查找 Bean，最终通过 Java 反射 Constructor.newInstance 完成注入。</desc>
  <defs>
    <marker id="dm-arr" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
      <path d="M1 1.5 L8.5 5 L1 8.5 Z" fill="var(--primary)"/>
    </marker>
  </defs>
  <style>
    .dm { font-family: var(--font-body), "PingFang SC", "Noto Sans SC", system-ui, sans-serif; }
    .dm .card { fill: var(--card); stroke: var(--border); stroke-width: 1.1; rx: 12; }
    .dm .codebox { fill: var(--secondary); stroke: var(--border); stroke-width: 1; rx: 8; }
    .dm .badge { rx: 6; stroke-width: 1; }
    .dm .b1 { fill: rgba(16, 185, 129, 0.14); stroke: rgba(16, 185, 129, 0.45); }
    .dm .b2 { fill: rgba(56, 189, 248, 0.14); stroke: rgba(56, 189, 248, 0.45); }
    .dm .b3 { fill: rgba(245, 158, 11, 0.14); stroke: rgba(245, 158, 11, 0.45); }
    .dm .b4 { fill: rgba(168, 85, 247, 0.14); stroke: rgba(168, 85, 247, 0.45); }
    .dm .t1 { fill: #10b981; }
    .dm .t2 { fill: #38bdf8; }
    .dm .t3 { fill: #f59e0b; }
    .dm .t4 { fill: #a855f7; }
    .dm .b-txt { font-family: var(--mono), Consolas, monospace; font-size: 11.5px; font-weight: 700; text-anchor: middle; }
    .dm .title { font-size: 14.5px; font-weight: 700; fill: var(--foreground); }
    .dm .code { font-family: var(--mono), Consolas, monospace; font-size: 12px; fill: var(--foreground); }
    .dm .code-m { font-family: var(--mono), Consolas, monospace; font-size: 11.5px; fill: var(--muted-foreground); }
    .dm .arrow { fill: none; stroke: var(--primary); stroke-width: 1.6; marker-end: url(#dm-arr); }
  </style>

  <g class="dm">
    <rect x="12" y="10" width="736" height="92" class="card"/>
    <rect x="28" y="24" width="154" height="24" class="badge b1"/>
    <text x="105" y="40" class="b-txt t1">01 编译期 · Lombok APT</text>
    <text x="196" y="41" class="title">javac 修改抽象语法树（AST），生成真实全参构造器</text>
    <rect x="28" y="56" width="704" height="34" class="codebox"/>
    <text x="42" y="77" class="code">public UserCleanupTask(UserMapper m, UserCleanupService s) { this.userMapper = m; ... }</text>

    <path d="M 380 102 V 126" class="arrow"/>

    <rect x="12" y="130" width="736" height="92" class="card"/>
    <rect x="28" y="144" width="154" height="24" class="badge b2"/>
    <text x="105" y="160" class="b-txt t2">02 启动期 · ASM / 注解识别</text>
    <text x="196" y="161" class="title">Spring 识别注入入口（触发 DI 的两种信号）</text>
    <rect x="28" y="176" width="344" height="34" class="codebox"/>
    <text x="42" y="197" class="code-m">构造器注入：唯一构造器自动隐式 @Autowired (Spring 4.3+)</text>
    <rect x="386" y="176" width="346" height="34" class="codebox"/>
    <text x="400" y="197" class="code-m">字段注入：AutowiredAnnotationBeanPostProcessor 扫描 @Autowired</text>

    <path d="M 380 222 V 246" class="arrow"/>

    <rect x="12" y="250" width="736" height="92" class="card"/>
    <rect x="28" y="264" width="154" height="24" class="badge b3"/>
    <text x="105" y="280" class="b-txt t3">03 解析期 · BeanFactory</text>
    <text x="196" y="281" class="title">调用 resolveDependency() 按类型（byType）查找依赖 Bean</text>
    <rect x="28" y="296" width="704" height="34" class="codebox"/>
    <text x="42" y="317" class="code-m">参数类型 UserMapper.class / UserCleanupService.class → 匹配 1 个直接返回；匹配多个则按 @Primary → @Qualifier → 参数名筛选</text>

    <path d="M 380 342 V 366" class="arrow"/>

    <rect x="12" y="370" width="736" height="88" class="card"/>
    <rect x="28" y="384" width="154" height="24" class="badge b4"/>
    <text x="105" y="400" class="b-txt t4">04 注入期 · Java 反射</text>
    <text x="196" y="401" class="title">底层通过 Reflection 完成对象实例化与字段赋值</text>
    <rect x="28" y="416" width="344" height="30" class="codebox"/>
    <text x="42" y="435" class="code">ctor.newInstance(mapperBean, serviceBean)</text>
    <rect x="386" y="416" width="346" height="30" class="codebox"/>
    <text x="400" y="435" class="code-m">字段注入等价于：field.setAccessible(true); field.set(obj, bean);</text>
  </g>
</svg>
```

> **关键认知**：Spring 并不认识 Lombok；它看到的是编译后 `.class` 里的唯一全参构造器，再用 **Java 反射**拿到参数类型、查出 Bean 并调用 `ctor.newInstance(...)` 传进去。

### 4.3 常见注入方式与构造器注入避坑

| 注入方式 | 触发点与底层 | 评价 |
| :--- | :--- | :--- |
| **构造器注入（推荐）** | 单构造器自动触发（配合 `@RequiredArgsConstructor` + `private final`），走 `Constructor.newInstance()` | 依赖不可变、必填依赖显式暴露、方便单测直接 `new` |
| **字段注入（`@Autowired` / `@Resource`）** | `AutowiredAnnotationBeanPostProcessor` 走反射 `Field.set()` | 写法短，但无法加 `final`、易掩盖过多依赖（`@Autowired` 按类型，`@Resource` 按名称） |
| **Setter 注入** | `@Autowired` 标在 `setXxx()` 上，走反射 `Method.invoke()` | 仅适合可选依赖 |

```java
@Component
@RequiredArgsConstructor // 编译期生成含所有 final 字段的构造方法 -> 触发构造器注入
public class UserCleanupTask {
    @Value("${user.cancel.batch-size:100}") // 从 Environment 读配置，缺省值 100
    private int batchSize;
    private final UserMapper userMapper;
    private final UserCleanupService userCleanupService;
}
```

- **高频坑 1（业务里绕开容器手动 `new`）**：手动 `new UserCleanupServiceImpl(...)` 拿不到 Spring 的事务代理和配置注入；而在第 ② 步的 `@Bean` 方法里 `return new ...` 是合法的，因为返回值会交回容器管理。
- **高频坑 2（构造器循环依赖）**：`A` 构造要 `B`、`B` 构造要 `A`，连半成品对象都造不出来，三级缓存救不了，启动直接报错（正解是拆出公共服务，不要拿字段注入掩盖循环依赖）。

### 4.4 接口多实现匹配（`@Primary` / `@Qualifier`）

上面第 03 步 `resolveDependency()` 按类型查找时，如果容器里发现**同一个接口有多个实现类**（比如支付接口 `PayProcessor` 同时有支付宝和微信），直接启动报错 `NoUniqueBeanDefinitionException`。

先看为什么不自己到处 `new`，而是一步步演进到 Spring DI 筛选（详见 [静态工厂方法：把 new 封装起来](../设计模式/创建型/常用创建技巧/静态工厂方法/01-OrderItem.md)）：

```svg
<svg viewBox="0 0 800 248" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="从到处 new 到工厂封装再到 Spring IoC DI 的三阶段演进">
  <defs>
    <marker id="evo-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M1 1 L9 5 L1 9 Z" fill="var(--primary)" />
    </marker>
    <marker id="evo-muted" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M1 1 L9 5 L1 9 Z" fill="var(--muted-foreground)" />
    </marker>
  </defs>
  <style>
    .evo-t { font-family: "PingFang SC", "Noto Sans SC", sans-serif; fill: var(--foreground); }
    .evo-m { font-family: var(--mono); fill: var(--foreground); }
    .evo-sub { font-family: "PingFang SC", "Noto Sans SC", sans-serif; fill: var(--muted-foreground); font-size: 11px; }
    .evo-panel { fill: var(--secondary); stroke: var(--border); stroke-width: 1.2; rx: 10; }
    .evo-box { fill: var(--card); stroke: var(--border); stroke-width: 1.2; rx: 7; }
    .evo-hi { fill: var(--accent); stroke: var(--primary); stroke-width: 1.4; rx: 7; }
    .evo-line { stroke: var(--primary); stroke-width: 1.5; fill: none; marker-end: url(#evo-arrow); }
    .evo-dash { stroke: var(--muted-foreground); stroke-width: 1.3; stroke-dasharray: 4 3; fill: none; marker-end: url(#evo-muted); }
  </style>

  <rect x="10" y="12" width="244" height="224" class="evo-panel" />
  <text x="24" y="34" class="evo-t" font-size="12.5" font-weight="700">❌ 1. 到处手写 new（反面）</text>
  <rect x="24" y="48" width="216" height="36" class="evo-box" />
  <text x="34" y="64" class="evo-m" font-size="10.5">MembershipService</text>
  <text x="34" y="78" class="evo-sub">new AlipayProcessor()</text>
  <rect x="24" y="92" width="216" height="36" class="evo-box" />
  <text x="34" y="108" class="evo-m" font-size="10.5">OrderService</text>
  <text x="34" y="122" class="evo-sub">new AlipayProcessor()</text>
  <rect x="24" y="136" width="216" height="36" class="evo-box" />
  <text x="34" y="152" class="evo-m" font-size="10.5">RefundService</text>
  <text x="34" y="166" class="evo-sub">new AlipayProcessor()</text>
  <text x="24" y="196" class="evo-sub">痛点：默认切微信或加构造参数，</text>
  <text x="24" y="213" class="evo-sub">得满项目翻代码改 N 处 new！</text>

  <path d="M256 124 L274 124" class="evo-line" />

  <rect x="278" y="12" width="244" height="224" class="evo-panel" />
  <text x="292" y="34" class="evo-t" font-size="12.5" font-weight="700">⚙️ 2. 静态工厂收口 return new</text>
  <rect x="292" y="48" width="216" height="44" class="evo-box" />
  <text x="400" y="67" text-anchor="middle" class="evo-sub">Membership / Order / Refund</text>
  <text x="400" y="83" text-anchor="middle" class="evo-m" font-size="10">PayProcessor.createDefault()</text>
  <path d="M400 92 L400 112" class="evo-dash" />
  <rect x="292" y="114" width="216" height="58" class="evo-hi" />
  <text x="400" y="134" text-anchor="middle" class="evo-m" font-size="11" font-weight="700">静态工厂方法（封装创建）</text>
  <text x="400" y="152" text-anchor="middle" class="evo-m" font-size="10.5">return new AlipayProcessor();</text>
  <text x="400" y="166" text-anchor="middle" class="evo-sub">只在一处 new，换微信只改这里</text>
  <text x="292" y="196" class="evo-sub">进步：把 new 集中收口到工厂；</text>
  <text x="292" y="213" class="evo-sub">局限：仍要手写工厂并管依赖/单例</text>

  <path d="M524 124 L542 124" class="evo-line" />

  <rect x="546" y="12" width="244" height="224" class="evo-panel" />
  <text x="560" y="34" class="evo-t" font-size="12.5" font-weight="700">✅ 3. Spring IoC 超级工厂 + DI</text>
  <rect x="560" y="48" width="216" height="48" class="evo-box" />
  <text x="668" y="67" text-anchor="middle" class="evo-m" font-size="11" font-weight="700">MembershipService (@Service)</text>
  <text x="668" y="84" text-anchor="middle" class="evo-m" font-size="10.5">构造器只认 PayProcessor 接口</text>
  <path d="M668 116 L668 97" class="evo-line" />
  <rect x="560" y="118" width="216" height="54" class="evo-hi" />
  <text x="668" y="138" text-anchor="middle" class="evo-m" font-size="11" font-weight="700">IoC 容器自动筛选并注入</text>
  <text x="668" y="156" text-anchor="middle" class="evo-sub">Alipay | Wechat (@Primary)</text>
  <text x="560" y="196" class="evo-sub">终极解：连手写工厂都省了，切实现</text>
  <text x="560" y="213" class="evo-sub">只改 @Primary/@Qualifier，业务零改动</text>
</svg>
```

**代码对照（`@Primary` 设默认首选，`@Qualifier` 按名字点名）：**

```java
@Component
public class AlipayProcessor implements PayProcessor {}

@Component
@Primary // 遇到多个 PayProcessor 候选时，默认优先注入微信
public class WechatProcessor implements PayProcessor {}

@Service
public class MembershipService {
    private final PayProcessor payProcessor;

    // 没点名 → 自动注入标了 @Primary 的 WechatProcessor（若去掉 @Primary 则启动报 NoUniqueBeanDefinitionException）
    public MembershipService(PayProcessor payProcessor) {
        this.payProcessor = payProcessor;
    }
}

@Service
public class OrderService {
    private final PayProcessor payProcessor;

    // 精准点名 → 覆盖 @Primary，强制注入 alipayProcessor
    public OrderService(@Qualifier("alipayProcessor") PayProcessor payProcessor) {
        this.payProcessor = payProcessor;
    }
}
```

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 470" style="max-width:620px" role="img" aria-labelledby="pay-choice-title pay-choice-desc">
  <title id="pay-choice-title">Spring 怎么为两个服务选择支付方式？</title>
  <desc id="pay-choice-desc">两个服务都需要一个 PayProcessor。微信和支付宝都符合。会员服务没指定，Spring 选标有 Primary 的微信。订单服务用 Qualifier 指定支付宝，只有支付宝符合。去掉 Primary 后，会员服务无法确定用哪个，订单服务的选择不变。</desc>
  <style>
    .pay-choice text { fill: var(--foreground); font-size: 17px; text-anchor: middle; }
    .pay-choice .label { font-size: 18px; font-weight: 700; }
    .pay-choice .panel { fill: var(--secondary); stroke: var(--border); rx: 13; }
    .pay-choice .option { fill: var(--card); stroke: var(--border); rx: 8; }
    .pay-choice .code { font: 15px Consolas, monospace; fill: #edf5ff; }
    .pay-choice .arrow { stroke: var(--primary); stroke-width: 1.8; fill: none; stroke-linejoin: round; }
    .pay-choice .result { fill: var(--accent); stroke: var(--primary); rx: 9; }
    .pay-choice .hint { fill: var(--muted-foreground); font-size: 15px; }
  </style>
  <g class="pay-choice">
    <rect x="4" y="3" width="612" height="100" class="panel"/>
    <text x="310" y="32" class="label">构造器需要一个 PayProcessor，Spring 找到两个</text>
    <rect x="20" y="47" width="281" height="41" class="option"/>
    <text x="63" y="74" class="label">微信</text>
    <rect x="99" y="54" width="186" height="27" rx="6" fill="#ffedbf"/>
    <text x="192" y="73" style="fill:#803f06;font-size:16px">@Primary 默认首选</text>
    <rect x="319" y="47" width="281" height="41" class="option"/>
    <text x="459" y="74">支付宝　alipayProcessor</text>

    <path class="arrow" d="M310 103v15 M153 136v-18h314v18 M148 130l5 6 5-6 M462 130l5 6 5-6"/>
    <rect x="4" y="140" width="298" height="200" class="panel"/>
    <rect x="318" y="140" width="298" height="200" class="panel"/>
    <text x="153" y="169" class="label">会员服务 · 没指定</text>
    <text x="467" y="169" class="label">订单服务 · 指定支付宝</text>
    <rect x="15" y="180" width="276" height="52" rx="7" fill="#15263d"/>
    <rect x="329" y="180" width="276" height="52" rx="7" fill="#15263d"/>
    <text x="153" y="201" class="code" style="fill:#bdd3ed">// 不指定支付方式</text>
    <text x="153" y="222" class="code">PayProcessor payProcessor</text>
    <text x="467" y="201" class="code" style="fill:#ffda82">@Qualifier("alipayProcessor")</text>
    <text x="467" y="222" class="code">PayProcessor payProcessor</text>
    <text x="153" y="255">两个都能用，选默认的微信</text>
    <text x="467" y="255">按名字筛选，只剩支付宝</text>
    <path class="arrow" d="M153 261v16l-5-6m5 6 5-6 M467 261v16l-5-6m5 6 5-6"/>
    <rect x="15" y="282" width="276" height="44" class="result"/>
    <rect x="329" y="282" width="276" height="44" class="result"/>
    <text x="153" y="310" class="label">把微信传给会员服务</text>
    <text x="467" y="310" class="label">把支付宝传给订单服务</text>

    <rect x="4" y="354" width="612" height="112" class="panel"/>
    <text x="310" y="382" class="label">只去掉微信的 @Primary，会怎样？</text>
    <path d="M310 396v53" stroke="var(--border)"/>
    <text x="153" y="414">会员服务创建失败</text>
    <text x="153" y="440" class="hint">两个都符合，Spring 无法选出一个</text>
    <text x="467" y="414">订单服务仍指定支付宝</text>
    <text x="467" y="440" class="hint">它已经点名，不需要默认选项</text>
  </g>
</svg>
```

### 4.5 生命周期初始化、`BeanPostProcessor` 与 AOP 代理

依赖全部注入完毕后，Spring 会执行两件收尾增强工作：
1. **初始化回调**（面试常考执行顺序）：`Aware` 接口回调 → `BeanPostProcessor.postProcessBeforeInitialization()`（执行 **`@PostConstruct`**）→ **`InitializingBean.afterPropertiesSet()`** → 自定义 **`init-method`**（容器关闭时触发 `@PreDestroy` / `DisposableBean`）。
2. **AOP 代理包装**：在 `BeanPostProcessor.postProcessAfterInitialization()` 阶段，如果该 Bean 标注了 `@Transactional`、`@Async` 或命中切面，Spring 会把原始对象包进一层**动态代理对象**，再放入容器。

| 两大后置处理器对比（面试高频） | 生效时机 | 拦截与修改对象 | 典型应用 |
| :--- | :--- | :--- | :--- |
| **`BeanFactoryPostProcessor`** | 阶段 ③ 后、阶段 ④ 实例化前 | 修改**蓝图 `BeanDefinition`** | 解析 `${...}` 占位符、修改 Bean 属性定义 |
| **`BeanPostProcessor`** | 阶段 ④ 初始化前后（`Before` / `After`） | 拦截并包装**具体 Bean 实例** | `@PostConstruct` 解析、**生成 AOP 动态代理** |

> **分清配置类与代理**：配置类（`@Configuration`）只在启动期负责把对象造出来；业务真正调用方法时，不会再经过配置类，只有套了代理（Proxy）的对象才会先经过代理记录日志/开事务，再转发给目标对象：

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 660 466" style="max-width:660px" role="img" aria-labelledby="sms-path-title sms-path-desc">
  <title id="sms-path-title">配置类决定对象怎么创建，业务代理决定调用如何转发</title>
  <desc id="sms-path-desc">Spring 调用 SmsConfig 的 Bean 方法创建短信客户端。通知服务拿到客户端就直接发送，拿到代理则先由代理记录日志，再转发给客户端。两条发送路径都不经过配置类。</desc>
  <style>
    .sms-path text { fill: var(--foreground); text-anchor: middle; font-size: 16px; }
    .sms-path .heading { fill: var(--primary); text-anchor: start; font-weight: 700; font-size: 18px; }
    .sms-path .box { rx: 10; stroke-width: 1.4; }
    .sms-path .name { font-size: 18px; font-weight: 700; }
    .sms-path .config { fill: #ffedc9; stroke: #e5a23d; }
    .sms-path .config + text { fill: #824708; }
    .sms-path .client { fill: #ddf5e9; stroke: #57ad86; }
    .sms-path .client + text { fill: #136743; }
    .sms-path .service { fill: var(--accent); stroke: var(--primary); }
    .sms-path .proxy { fill: #ede7ff; stroke: #9a80df; }
    .sms-path .proxy + text { fill: #54369b; }
    .sms-path .arrow { stroke: var(--primary); stroke-width: 2; fill: none; stroke-linejoin: round; }
    .sms-path .note { fill: var(--muted-foreground); }
  </style>
  <g class="sms-path">
    <text x="12" y="25" class="heading">01　准备对象｜配置类（@Configuration）</text>
    <rect x="12" y="49" width="172" height="55" class="box config"/>
    <text x="98" y="83" class="name">SmsConfig</text>
    <text x="330" y="65">Spring 调用 @Bean 方法创建</text>
    <path d="M184 77H471l-8-6m8 6-8 6" class="arrow"/>
    <rect x="476" y="49" width="172" height="55" class="box client"/>
    <text x="562" y="83" class="name">SmsClient</text>
    <text x="330" y="134">配置类也能创建代理，把客户端交给代理使用。</text>
    <path d="M12 159H236 M424 159H648" stroke="var(--muted-foreground)" stroke-dasharray="6 5"/>
    <text x="330" y="164" class="note">对象就绪，开始发短信</text>

    <text x="12" y="202" class="heading">02　调用 send()｜看通知服务拿到的是谁</text>
    <rect x="12" y="226" width="172" height="54" class="box service"/>
    <text x="98" y="259" class="name">NoticeService</text>
    <text x="330" y="243">直接调用 send()</text>
    <path d="M184 253H471l-8-6m8 6-8 6" class="arrow"/>
    <rect x="476" y="226" width="172" height="54" class="box client"/>
    <text x="562" y="259" class="name">SmsClient</text>

    <rect x="12" y="330" width="172" height="54" class="box service"/>
    <text x="98" y="363" class="name">NoticeService</text>
    <path d="M184 357H243l-8-6m8 6-8 6 M412 357H471l-8-6m8 6-8 6" class="arrow"/>
    <rect x="248" y="330" width="164" height="54" class="box proxy"/>
    <text x="330" y="363" class="name">SmsProxy</text>
    <text x="330" y="318">代理（Proxy）先记日志，再转发</text>
    <rect x="476" y="330" width="172" height="54" class="box client"/>
    <text x="562" y="363" class="name">SmsClient</text>

    <rect x="12" y="407" width="636" height="48" rx="10" fill="var(--secondary)" stroke="var(--border)"/>
    <text x="330" y="437" style="font-weight:600">两种调用都不经过 SmsConfig。只有下方这条路径会经过 SmsProxy。</text>
  </g>
</svg>
```

### 4.6 面试高频：三级缓存如何解决循环依赖？

如果 A 依赖 B、B 又依赖 A（字段/Setter 注入的单例 Bean），Spring 靠 `DefaultSingletonBeanRegistry` 里的**三级缓存**打破死循环：

| 缓存层级 | Map 名称 | 存的是什么 | 作用 |
| :---: | :--- | :--- | :--- |
| **一级缓存** | `singletonObjects` | 完全初始化好的成品 Bean | 正常业务调用直接从这里取 |
| **二级缓存** | `earlySingletonObjects` | 提前暴露的半成品（或提前生成的代理） | 防止多次循环引用重复创建代理 |
| **三级缓存** | `singletonFactories` | `ObjectFactory` 工厂 Lambda | **核心：发生循环依赖时才按需提前生成 AOP 代理** |

- **为什么二级缓存不够，非要三级缓存？** Spring 默认希望在生命周期最后一步（初始化后）再给 Bean 套 AOP 代理；只有撞上循环依赖时，才不得不提前暴露代理对象。三级缓存存工厂 Lambda，实现了**“无循环依赖走正常流程、有循环依赖才提前触发代理”**。
- **构造器循环依赖为什么解不了？** 构造器还没跑完，连半成品对象都分配不出来，根本没法放进三级缓存，所以启动直接抛 `BeanCurrentlyInCreationException`。

---

## ⑤ 准备对象：`singletonObjects` 单例池就绪

第 ④ 步全部跑完后，所有非懒加载的单例 Bean（`Controller`、`ServiceImpl` 代理、`Mapper` 代理、`DataSource`、`ObjectMapper` 等）都会被放进 `BeanFactory` 的**一级缓存 `singletonObjects`（一个 `ConcurrentHashMap`）** 里平级驻留，彼此持有引用，等待随时响应业务。

对照项目启动类 `CommunityShareApplication.java`，这一整套流程就是一行 `run(...)` 触发完毕的：

```java
// run(...) 一启动，就自动跑完上面的 ②③④⑤，返回已装满成品 Bean 的 ApplicationContext
ConfigurableApplicationContext context = SpringApplication.run(CommunityShareApplication.class, args);
ConfigurableEnvironment env = context.getEnvironment();
log.info("启动成功，端口：{}", env.getProperty("server.port"));
```

> **常见误区纠偏**：IoC **不是**“把 `new Mapper` 放进定时任务”，而是放进 **`ApplicationContext` 容器底座**。平时只需声明依赖让容器自动注入，不用手写 `context.getBean(...)`；只有进容器的 Bean，Spring 才能顺手给它加 `@Value`、`@Transactional`、`@Scheduled` 等能力。

---

## ⑥ 业务执行期：收到请求，跑你日常写的 CRUD

容器启动就绪后，项目进入运行期：

1. **HTTP 请求进来**（或 `@Scheduled` 定时任务触发）：`Spring MVC` 路由找到对应的 `Controller` 单例 Bean。
2. **沿着启动时已经装配好的引用链执行**：`Controller` → `Service`（经过 AOP 事务代理） → `MyBatis Mapper` 代理 → `MySQL / Redis`。
3. **临时数据随用随建**：请求参数 `Form`、查库得到的 `Entity`、组装返回的 `VO` 都在方法栈里临时创建，返回给前端后由 JVM 垃圾回收，不会留在单例容器里。

---

## 附录：IoC 在 Spring Framework 全家桶里的位置

本文讲的 `BeanFactory` 与 `ApplicationContext` 位于 Spring 最底层的 **Core Container（核心容器）**；上层的 Web（Spring MVC）、数据访问（JDBC / TX 事务）、AOP 和测试模块全部建立在这层底座之上：

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 668 461" style="max-width:668px" role="img" aria-labelledby="spring-mod-title spring-mod-desc">
  <title id="spring-mod-title">Spring Framework 6.2 常用模块与 IoC 的位置</title>
  <desc id="spring-mod-desc">数据访问、Web、AOP 和消息等功能都可以使用核心容器。Beans 模块提供 BeanFactory，Context 模块提供 ApplicationContext。Test 模块用于测试。</desc>
  <style>
    .spring-mod text { text-anchor: middle; font-size: 16px; font-weight: 600; fill: var(--foreground); }
    .spring-mod .area { fill: var(--secondary); stroke: var(--border); rx: 12; }
    .spring-mod .tile { fill: var(--card); stroke: var(--border); rx: 7; }
    .spring-mod .title { font-size: 18px; font-weight: 700; }
    .spring-mod .focus { fill: #dff6e8; stroke: #57b481; rx: 12; }
    .spring-mod .green { fill: #14643f; }
    .spring-mod .active { fill: #156844; rx: 8; }
    .spring-mod .active + text { fill: white; }
    .spring-mod .api { font: 14px Consolas, monospace; fill: #e1ffed; }
    .spring-mod .sub { font-size: 14px; font-weight: 400; fill: var(--muted-foreground); }
  </style>
  <g class="spring-mod">
    <text x="334" y="22" class="title">Spring Framework 6.2 · 常用模块</text>
    <rect x="4" y="38" width="324" height="149" class="area"/>
    <text x="166" y="66" class="title">数据访问与集成</text>
    <rect x="16" y="79" width="94" height="42" class="tile"/>
    <rect x="119" y="79" width="94" height="42" class="tile"/>
    <rect x="222" y="79" width="94" height="42" class="tile"/>
    <text x="63" y="106">JDBC</text>
    <text x="166" y="106">ORM</text>
    <text x="269" y="106">R2DBC</text>
    <rect x="16" y="130" width="94" height="44" class="tile"/>
    <rect x="119" y="130" width="94" height="44" class="tile"/>
    <rect x="222" y="130" width="94" height="44" class="tile"/>
    <text x="63" y="158">OXM</text>
    <text x="166" y="158">JMS</text>
    <text x="269" y="158">事务 TX</text>

    <rect x="340" y="38" width="324" height="149" class="area"/>
    <text x="502" y="66" class="title">Web 开发</text>
    <rect x="352" y="79" width="146" height="42" class="tile"/>
    <rect x="506" y="79" width="146" height="42" class="tile"/>
    <text x="425" y="106">Spring MVC</text>
    <text x="579" y="106">WebFlux</text>
    <rect x="352" y="130" width="146" height="44" class="tile"/>
    <rect x="506" y="130" width="146" height="44" class="tile"/>
    <text x="425" y="158">Web 基础</text>
    <text x="579" y="158">WebSocket</text>

    <rect x="4" y="199" width="156" height="60" class="area"/>
    <rect x="172" y="199" width="156" height="60" class="area"/>
    <rect x="340" y="199" width="156" height="60" class="area"/>
    <rect x="508" y="199" width="156" height="60" class="area"/>
    <text x="82" y="224">AOP</text>
    <text x="82" y="246" class="sub">面向切面编程</text>
    <text x="250" y="224">Aspects</text>
    <text x="250" y="246" class="sub">AspectJ 切面</text>
    <text x="418" y="224">Instrumentation</text>
    <text x="418" y="246" class="sub">类加载增强</text>
    <text x="586" y="224">Messaging</text>
    <text x="586" y="246" class="sub">消息处理</text>

    <rect x="4" y="271" width="660" height="122" class="focus"/>
    <text x="334" y="300" class="title green">核心容器 Core Container · IoC 与依赖注入</text>
    <rect x="16" y="313" width="125" height="66" class="tile"/>
    <text x="78" y="340">Core</text>
    <text x="78" y="363" class="sub">基础工具</text>
    <rect x="150" y="313" width="157" height="66" class="active"/>
    <text x="228" y="340">Beans</text>
    <text x="228" y="363" class="api">BeanFactory</text>
    <rect x="316" y="313" width="202" height="66" class="active"/>
    <text x="417" y="340">Context</text>
    <text x="417" y="363" class="api">ApplicationContext</text>
    <rect x="527" y="313" width="125" height="66" class="tile"/>
    <text x="589" y="340">SpEL</text>
    <text x="589" y="363" class="sub">表达式语言</text>

    <rect x="4" y="405" width="660" height="50" class="area"/>
    <text x="334" y="436">Test · 单元测试与集成测试支持</text>
  </g>
</svg>
```
