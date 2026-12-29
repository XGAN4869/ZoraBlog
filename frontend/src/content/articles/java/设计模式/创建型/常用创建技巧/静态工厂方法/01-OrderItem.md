# 静态工厂方法：OrderItem 源码与工厂模式辨析

> **先说结论**：`OrderItem.desc("id")` 是 Java 里的**静态工厂方法（Static Creation Method）**，它**不是** GoF 23 种设计模式里的**工厂方法模式（Factory Method）**。两者名字只差两个字，解决的却是完全不同的问题。

---

## 一、先分清：三种“工厂”到底差在哪？

参考 [Refactoring.Guru：Factory Method](https://refactoring.guru/design-patterns/factory-method)，日常代码里带“工厂”二字的有三个层级，先把边界钉死：

| 概念 | 方法写在哪 | 有没有子类多态 | 解决的第一性问题 | 算 GoF 模式吗 |
| :--- | :--- | :--- | :--- | :--- |
| **静态工厂方法**（静态创建方法） | **产品类自己身上**（`OrderItem.desc()`） | 没有 | 弥补构造器“不能起名字、同类型参数难区分”的缺陷 | 不算（Java 惯用技巧） |
| **简单工厂** | 单独的工厂类（`PayFactory.create(type)`） | 没有（内部 `switch`） | 把 `new` 集中收口，避免业务代码到处散落 `if/else new` | 不算（常用重构手法） |
| **工厂方法模式**（Factory Method） | **父类声明抽象方法，子类重写实现** | **有（核心）** | 核心流程只依赖产品接口，把“到底 `new` 谁”延迟到子类决定 | **是（GoF 创建型模式）** |

一句话抓住本质区别：
- **静态工厂方法**：只是给 `new` 换个见名知意的名字；
- **GoF 工厂方法模式**：靠**继承 + 多态**，让同一套业务流程在不改代码的前提下切换不同产品。

---

## 二、以 MyBatis-Plus 的 `OrderItem` 为例

```java
Page<Note> page = new Page<>(1, 10);
page.addOrder(
    OrderItem.desc("like_count"),
    OrderItem.desc("create_time")
);
```

`Page` 内部通过 `List<OrderItem> orders = new ArrayList<>()` 存储排序规则，其中 `List` 和 `ArrayList` 体现了向上转型，`OrderItem` 则指定了集合的泛型 `E`。

`OrderItem` 通过静态工厂方法 `asc()`、`desc()`，将字段名和排序方向封装成统一格式的对象（免去调用方猜 `new OrderItem("like_count", false)` 里 `false` 的含义）。随后 `Page` 通过 `addOrder()` 调用集合的 `addAll()`，将这些对象按顺序添加到 `orders` 中。

最终执行 [`selectPage()`](../../../../速查/04-MyBatis-Plus常用API速查.md) 时，分页拦截器读取 `orders`，将排序规则转换为 SQL 中的 `ORDER BY` 子句，交给数据库执行排序：

```java
// 1. 构造分页对象，并通过 OrderItem 挂载排序规则
Page<NoteComment> p = new Page<>(page, size);
p.addOrder(OrderItem.desc("id"));

// 2. 执行 selectPage：分页拦截器读取 p.orders() 自动拼上 ORDER BY id DESC LIMIT ...
noteCommentMapper.selectPage(p, new LambdaQueryWrapper<NoteComment>()
        .eq(NoteComment::getNoteId, noteId)
        .eq(NoteComment::getRootId, 0L));

// 3. 结果直接回填到 p 中，取出总条数和当前页列表组装 VO
List<NoteCommentVO> records = toVOList(p.getRecords(), note, me, true);
return NoteCommentPageVO.of(p.getTotal(), page, size, nvl(note.getCommentCount()), records);
```

> **实战对比**：排序字段固定时，业务里也常直接写在 `LambdaQueryWrapper` 上（`.orderByDesc(NoteComment::getId)`），避免手写字符串列名；需要按前端传参动态组装多列排序时，用 `p.addOrder(OrderItem.desc(...))` 更灵活。（顺便一提，上面代码里的 `NoteCommentPageVO.of(...)` 同样是典型的静态工厂方法。）

**本质就是**：`OrderItem` 负责描述规则，`ArrayList` 负责存储规则，`Page` 负责管理规则，分页拦截器负责翻译规则，数据库负责执行规则。

---

## 三、对照：真正的 GoF 工厂方法模式长什么样？

对照 Refactoring.Guru 的经典物流例子，看一眼就能体会到和 `OrderItem.desc()` 的本质差距：

```java
// 1. 产品接口：父类核心流程只认这个接口
interface Transport {
    void deliver();
}
class Truck implements Transport { public void deliver() { /* 陆运 */ } }
class Ship  implements Transport { public void deliver() { /* 海运 */ } }

// 2. 创建者基类：写死核心流程，把“造什么车”留成抽象工厂方法
abstract class Logistics {
    // 工厂方法（Factory Method）—— 留给子类决定到底 new 谁
    protected abstract Transport createTransport();

    // 核心业务流程：全程不出现 Truck 或 Ship，只面向 Transport 编程
    public void planDelivery() {
        Transport t = createTransport();
        t.deliver();
    }
}

// 3. 具体子类：只负责决定返回哪种具体产品
class RoadLogistics extends Logistics {
    @Override protected Transport createTransport() { return new Truck(); }
}
class SeaLogistics extends Logistics {
    @Override protected Transport createTransport() { return new Ship(); }
}
```

对比立刻清晰：
- 在 `Logistics` 里，以后新增空运 `Plane`，只需加一个 `AirLogistics` 子类，**核心流程 `planDelivery()` 一行都不用改**——这就是 GoF 工厂方法模式真正想解的耦。
- 而 `OrderItem.desc()` 从头到尾只有 `OrderItem` 这一个具体类，没有产品接口、没有子类扩展，本质是**语义化构造技巧**。

---

## 四、选型速记：什么时候用哪一种？

- **参数少、语义一眼看懂** → 直接用普通 `new` 构造器，别过度封装。
- **参数含布尔开关，或同类型参数有多种创建含义**（如 `OrderItem.desc`、`List.of`、`Integer.valueOf`）→ 用**静态工厂方法**。
- **核心业务流程固定，但具体产品会随需求扩展不断增加**（陆运/海运/空运、不同渠道支付/推送）→ 才需要上 **GoF 工厂方法模式**。

[返回设计模式目录](../../../00-设计模式目录.md)
