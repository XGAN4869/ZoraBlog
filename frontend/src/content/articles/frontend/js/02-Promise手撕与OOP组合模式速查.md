# Promise 手撕与 OOP 组合模式速查

## Promise 核心机制速查

| 要点 | 规则 |
| :--- | :--- |
| 状态不可逆 | `pending → fulfilled` 或 `pending → rejected`，落定后不再改变 |
| `async` 函数 | 永远返回 Promise，需 `await` 或 `.then` 取值 |
| 链式与嵌套 Promise | `then` 同步返回新 `p2`；回调若返回 `p3`，通过 `p3.then(resolveP2, rejectP2)` 让 `p3` 驱动 `p2` |
| 微任务与值穿透 | 回调通过 `queueMicrotask` 异步执行；缺省回调补 `v => v` 与 `r => { throw r }` |

## 可直接运行的手写 Promise 模板

```js
class MyPromise {
  constructor(executor) {
    this.state = "pending";
    this.value = undefined;
    this.reason = undefined;
    this.callbacks = [];

    const resolve = (value) => {
      if (this.state !== "pending") return;
      this.state = "fulfilled";
      this.value = value;
      this.callbacks.forEach((cb) => cb.onFulfilled());
    };

    const reject = (reason) => {
      if (this.state !== "pending") return;
      this.state = "rejected";
      this.reason = reason;
      this.callbacks.forEach((cb) => cb.onRejected());
    };

    try {
      executor(resolve, reject);
    } catch (err) {
      reject(err);
    }
  }

  then(onFulfilled, onRejected) {
    const fulfilledFn = typeof onFulfilled === "function" ? onFulfilled : (v) => v;
    const rejectedFn = typeof onRejected === "function" ? onRejected : (r) => { throw r; };

    return new MyPromise((resolve, reject) => {
      const handle = (fn, arg) => {
        queueMicrotask(() => {
          try {
            const result = fn(arg);
            if (result instanceof MyPromise) {
              result.then(resolve, reject);
            } else {
              resolve(result);
            }
          } catch (err) {
            reject(err);
          }
        });
      };

      if (this.state === "fulfilled") handle(fulfilledFn, this.value);
      else if (this.state === "rejected") handle(rejectedFn, this.reason);
      else {
        this.callbacks.push({
          onFulfilled: () => handle(fulfilledFn, this.value),
          onRejected: () => handle(rejectedFn, this.reason),
        });
      }
    });
  }

  catch(onRejected) {
    return this.then(null, onRejected);
  }

  static resolve(value) {
    return value instanceof MyPromise ? value : new MyPromise((res) => res(value));
  }

  static reject(reason) {
    return new MyPromise((_, rej) => rej(reason));
  }
}
```

## OOP：继承式 vs 组合式 vs Mixin 速查

| 机制 | 关系 | 特点与选型 |
| :--- | :--- | :--- |
| `extends`（继承式） | **is-a** | 单继承，父子强耦合，运行时不可替换行为 |
| `abstract class` | **is-a** | 可同时含公共实体方法与 `abstract` 抽象签名 |
| `implements`（组合式） | **has-a** | 接口编译后消失；类中持有能力对象引用，**可运行时动态替换策略** |
| Mixin | 横向能力混入 | 用高阶函数包装类模拟多继承（如 `Draggable` / `Selectable`） |

```ts
// 组合式 (has-a) 策略可随时切换
interface BrakeBehavior { brake(): void }
class Car {
  constructor(private brakeBehavior: BrakeBehavior) {}
  setBrakeBehavior(b: BrakeBehavior) { this.brakeBehavior = b; }
  brake() { this.brakeBehavior.brake(); }
}
```
