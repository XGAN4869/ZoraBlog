# SSE 流式通信与 AbortSignal 速查

## 流式方案对照速查

| 方案 | 读取方式 | 支持 POST + JSON + Token Header | 适用场景 |
| :--- | :--- | :--- | :--- |
| **`fetch` + `ReadableStream`** | 收到响应头后逐块 `reader.read()` | ✅ 完整支持 | **AI 大模型流式对话首选** |
| 原生 `EventSource` | 流式 | ❌ 仅支持 GET | 简单服务端单向推送 |
| `axios` / `res.json()` | 等响应体全部下载完一次返回 | ✅ | 普通接口 |

## SSE 流式切帧管线

```mermaid
flowchart LR
    CHK["reader.read() 拿到 Uint8Array chunk"] --> DEC["TextDecoder(utf-8, stream:true)"]
    DEC --> BUF["追加 textBuffer 并按行切分 (末尾留半行)"]
    BUF --> FIL{"行前缀判断"}
    FIL -->|": 注释"| IGN["忽略心跳行"]
    FIL -->|"data: ..."| ACC["收集进 dataLines"]
    FIL -->|"空行"| EMIT["dataLines.join -> 检查 [DONE] 或 JSON.parse"]
```

## SSE 关键规则与避坑表

| 项目 | 规则 / 坑点 |
| :--- | :--- |
| 服务端三响应头 | `Content-Type: text/event-stream`、`Cache-Control: no-cache`、`Connection: keep-alive` |
| 三个不等号 | `chunk !== event !== token/delta`；`reader.read()` 的 `done: true`（传输关闭）≠ `data: [DONE]`（业务结束） |
| 防中文/emoji 截断 | `new TextDecoder("utf-8").decode(value, { stream: true })`，结束时补一次无参 `decode()` |
| `AbortController` 复用坑 | `abort()` 后信号永久失效，**每次新请求必须 `new AbortController()`**；组件卸载时 `onUnmounted(() => controller?.abort())` |
| Vue 流式追加技巧 | `list.value.push(msg)` 后取 `const cur = list.value.at(-1)` 是响应式 Proxy 引用，直接 `cur.content += delta` 即可更新视图 |
| 长列表虚拟滚动 | 触底分页预加载 + 虚拟滚动（仅渲染可视区 DOM，优先组件库内置或 `vue-virtual-scroller`） |

## Fetch SSE + AbortController 完整模板

```ts
let controller: AbortController | null = null;

export function stopStream() {
  controller?.abort();
}

export async function streamChat(
  url: string,
  payload: unknown,
  onData: (data: unknown) => void,
) {
  controller?.abort();
  controller = new AbortController();

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify(payload),
    signal: controller.signal,
  });
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);

  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let textBuffer = "";
  let dataLines: string[] = [];

  while (true) {
    const { value, done } = await reader.read();
    if (value) textBuffer += decoder.decode(value, { stream: true });
    if (done) {
      textBuffer += decoder.decode();
      break;
    }

    const lines = textBuffer.split(/\r?\n/);
    textBuffer = lines.pop() ?? ""; // 保留未完整到达的半行

    for (const line of lines) {
      if (line.startsWith(":")) continue; // 忽略心跳注释行
      if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trimStart());
        continue;
      }
      if (line === "" && dataLines.length > 0) {
        const msg = dataLines.join("\n");
        dataLines = [];
        if (msg === "[DONE]") return;
        onData(JSON.parse(msg));
      }
    }
  }
}
```
