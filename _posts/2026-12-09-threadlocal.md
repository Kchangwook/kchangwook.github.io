---
title: ThreadLocal
description: Java ThreadLocal의 개념과 동시성 문제 해결 원리, 내부 동작 구조(ThreadLocalMap과 WeakReference), 주요 메서드와 실무 활용 사례, 그리고 스레드 풀 환경에서의 주의사항과 ScopedValue를 정리합니다.
date: 2026-12-09 16:58:00 +0900
categories: [Java]
tags: [java, threadlocal, concurrency, multithreading, memory-leak, thread-pool, scoped-value]
mermaid: true
---

## 1. ThreadLocal이란?

**`ThreadLocal`**(`java.lang.ThreadLocal`)은 **각 스레드(Thread)마다 독립적인 변수 저장 공간을 제공**하는 Java 클래스입니다. 동일한 `ThreadLocal` 인스턴스에 접근하더라도 스레드마다 자신만의 값을 읽고 쓸 수 있어, 별도의 락(Lock)이나 `synchronized` 없이도 **스레드 안전성(Thread Safety)**을 보장할 수 있습니다.

멀티스레드 환경(특히 Spring의 싱글톤 빈처럼 여러 요청 스레드가 하나의 객체를 공유하는 환경)에서 인스턴스 필드에 상태를 저장하면 **동시성 문제(Race Condition)**가 발생합니다. `ThreadLocal`은 공유 변수를 동기화하는 대신 **데이터 자체를 스레드별로 격리(Thread Confinement)**하는 방식으로 이 문제를 해결합니다.

```mermaid
flowchart LR
    subgraph Shared["일반 공유 필드 (동시성 문제 발생)"]
        T1["Thread A"] --> V["공유 변수 (name)"]
        T2["Thread B"] --> V
    end

    subgraph Isolated["ThreadLocal (스레드별 독립 저장)"]
        T3["Thread A"] --> TL["ThreadLocal"]
        T4["Thread B"] --> TL
        TL -.-> V1["Thread A 전용 값"]
        TL -.-> V2["Thread B 전용 값"]
    end
```

### 일반 변수 vs `synchronized` vs `ThreadLocal`

| 구분 | 일반 인스턴스 변수 | `synchronized` / `Lock` | `ThreadLocal` |
| :--- | :--- | :--- | :--- |
| **데이터 공유 여부** | 모든 스레드가 공유 | 모든 스레드가 공유 (순차 접근) | 스레드별 독립 저장 (공유 안 함) |
| **동시성 제어 방식** | 없음 (Race Condition 발생) | 임계 영역 잠금으로 경합 제어 | 데이터 격리(Thread Confinement) |
| **성능 특성** | 빠르지만 안전하지 않음 | 스레드 경합 시 대기 비용 발생 | 락 경합 없음 (높은 처리량) |
| **적합한 용도** | 불변(Immutable) 객체, Stateless 필드 | 여러 스레드가 함께 갱신해야 하는 공유 상태 | 요청별 컨텍스트(인증 정보, 트랜잭션, Trace ID 등) |

> **`ThreadLocal`은 캐시(Cache)가 아닙니다**  
> 메모리에 값을 잠시 보관한다는 점 때문에 캐시로 오해하기 쉽지만, `ThreadLocal`의 본질은 성능 향상을 위한 재사용 캐시가 아니라 **현재 요청(스레드) 동안만 유지되는 일회성 컨텍스트 격리 저장소**입니다. 캐시는 이후 요청에서도 재사용하기 위해 값을 유지하지만, 일반적인 `ThreadLocal`은 요청이 끝나면 반드시 즉시 삭제(`remove()`)해야 합니다.
{: .prompt-info }

---

## 2. 내부 동작 구조 (`ThreadLocalMap`)

`ThreadLocal`을 처음 접할 때 흔히 "`ThreadLocal` 객체 내부에 `Map<Thread, Object>`가 있어서 스레드를 키로 값을 저장한다"고 오해하기 쉽습니다. 하지만 실제 JDK 구현은 정반대입니다.

- **`ThreadLocalMap` (실제 저장소)**: 각 `Thread` 인스턴스가 `threadLocals` 필드로 1개씩 보유합니다.
- **`ThreadLocal` (Key 겸 접근 창구)**: 실제 데이터를 저장하지 않고, 현재 스레드의 `ThreadLocalMap`에서 값을 넣고(`set`) 꺼내기(`get`) 위한 **Key(자기 자신 `this`)** 역할만 수행합니다.

```mermaid
flowchart TD
    TH["Thread 인스턴스"] -->|"threadLocals (강한 참조)"| TLM["ThreadLocalMap"]
    TLM -->|"table (Entry[])"| E["Entry"]
    E -->|"Key (WeakReference)"| TL["ThreadLocal 인스턴스"]
    E -->|"Value (강한 참조)"| VAL["저장된 실제 값 (Object)"]
```

실제 JDK의 `set()`과 `get()` 동작 흐름을 보면 `ThreadLocal` 인스턴스 자신(`this`)이 Key로 전달되는 것을 확인할 수 있습니다.

```java
// java.lang.ThreadLocal (핵심 로직 요약)
public void set(T value) {
    Thread t = Thread.currentThread();
    ThreadLocalMap map = getMap(t);        // 현재 스레드의 t.threadLocals 조회
    if (map != null) {
        map.set(this, value);              // 자기 자신(this)을 Key로 저장
    } else {
        createMap(t, value);
    }
}

public T get() {
    Thread t = Thread.currentThread();
    ThreadLocalMap map = getMap(t);
    if (map != null) {
        ThreadLocalMap.Entry e = map.getEntry(this); // 자기 자신(this)을 Key로 조회
        if (e != null) {
            return (T) e.value;
        }
    }
    return setInitialValue();
}
```

예를 들어 `USER_ID`, `TRACE_ID` 두 개의 `ThreadLocal`을 선언하고 Thread A와 B가 모두 값을 저장했다면, 공용 Key(`ThreadLocal` 인스턴스)는 **2개**지만 Thread A의 `ThreadLocalMap`과 Thread B의 `ThreadLocalMap`에 각각 2개씩 총 **4개의 `Entry`(실제 값)**가 독립적으로 저장됩니다.

### 왜 `Thread` 내부에 저장하고 Key를 외부로 분리했을까?

1. **락(Lock) 경합 제거**: `ThreadLocal` 내부에 `Map<Thread, Value>`를 두고 여러 스레드가 공유했다면 동시 접근 시 동기화가 필요했을 것입니다. 각 `Thread`가 자기 전용 `ThreadLocalMap`을 가지므로 락 없이 독립적으로 접근할 수 있습니다.
2. **스레드 종료 시 자연스러운 정리**: 스레드가 종료되어 GC 대상이 되면 그 스레드가 보유한 `ThreadLocalMap`도 함께 수거됩니다.
3. **Key 충돌 방지**: `Thread`의 Map에 문자열 Key(`"user"`, `"context"`)로 직접 접근했다면 라이브러리·모듈 간 이름 충돌이 발생할 수 있습니다. `ThreadLocal` 인스턴스 자체가 Key이므로 서로 다른 곳에서 생성한 `ThreadLocal`은 절대 충돌하지 않습니다.
4. **타입 안전성과 캡슐화**: `ThreadLocal<UserContext>`처럼 제네릭을 통해 컴파일 타임에 타입이 보장되며, `private static final`로 선언하면 해당 Key를 아는 클래스만 스레드의 데이터에 접근하도록 캡슐화할 수 있습니다.
5. **`Thread` 클래스 수정 없는 확장**: `Thread` 클래스에 필드를 추가하지 않고도 각 모듈이 필요한 만큼 독립적인 `ThreadLocal` Key를 만들어 스레드별 상태를 확장할 수 있습니다.

### Key가 `WeakReference`인 이유와 메모리 누수 원리

`ThreadLocalMap`의 `Entry`는 `WeakReference<ThreadLocal<?>>`를 상속하여 구현되어 있습니다.

```java
static class Entry extends WeakReference<ThreadLocal<?>> {
    /** The value associated with this ThreadLocal. */
    Object value;

    Entry(ThreadLocal<?> k, Object v) {
        super(k);
        value = v;
    }
}
```

- **Key가 약한 참조(`WeakReference`)인 이유**: 외부 코드에서 `ThreadLocal` 변수에 대한 참조가 사라지면, `ThreadLocalMap`의 Key가 GC를 방해하지 않고 `ThreadLocal` 객체가 정상적으로 수거될 수 있도록 하기 위함입니다.
- **그럼에도 메모리 누수가 발생하는 이유**: Key가 GC로 수거되어 `null`이 되더라도, **Value는 여전히 `Thread -> ThreadLocalMap -> Entry -> Value`로 이어지는 강한 참조(Strong Reference)**로 묶여 있습니다. 스레드가 종료되면 `ThreadLocalMap`도 함께 수거되지만, **스레드 풀(Thread Pool)처럼 스레드가 종료되지 않고 재사용되는 환경**에서는 `remove()`를 호출하지 않으면 `key == null`인 stale Entry의 Value가 메모리에 계속 남아 누수를 유발합니다.

> **`ThreadLocalMap`의 내부 정리 동작에 의존하면 안 되는 이유**  
> `ThreadLocalMap`은 `get()`, `set()`, `remove()`가 호출될 때 `key == null`인 stale Entry를 발견하면 내부적으로 정리(expunge)하는 로직을 포함하고 있습니다. 하지만 해당 스레드에서 이후 `ThreadLocal` 연산이 호출되지 않거나 해시 슬롯을 거치지 않으면 정리가 지연되며, 무엇보다 **같은 `ThreadLocal` 키를 재사용하는 경우에는 스레드 풀에서 이전 요청의 데이터가 그대로 남아 있는 데이터 오염(Data Pollution)**이 발생하므로 반드시 명시적으로 `remove()`를 호출해야 합니다.
{: .prompt-info }

---

## 3. 주요 메서드와 기본 사용법

### 주요 메서드

| 메서드 | 설명 |
| :--- | :--- |
| `set(T value)` | 현재 스레드의 `ThreadLocalMap`에 값을 저장합니다. |
| `get()` | 현재 스레드에 저장된 값을 반환합니다. 저장된 값이 없으면 `initialValue()` 결과(기본 `null`)를 반환합니다. |
| `remove()` | 현재 스레드에 저장된 값을 삭제합니다. **작업 종료 후 반드시 호출해야 합니다.** |
| `ThreadLocal.withInitial(Supplier<T>)` | 초기값을 제공하는 `ThreadLocal`을 간결하게 생성하는 정적 팩토리 메서드(Java 8+)입니다. |

### 기본 사용 패턴 (`try-finally` + `remove()`)

`ThreadLocal`은 키 역할을 하므로 보통 `private static final`로 선언하며, 사용이 끝난 뒤 예외 발생 여부와 무관하게 정리되도록 **`try-finally` 블록에서 `remove()`를 호출**하는 것이 표준입니다.

```java
public class TraceIdHolder {

    private static final ThreadLocal<String> TRACE_ID = new ThreadLocal<>();

    public static void set(String traceId) {
        TRACE_ID.set(traceId);
    }

    public static String get() {
        return TRACE_ID.get();
    }

    public static void clear() {
        TRACE_ID.remove();
    }
}
```

```java
public void handleRequest(HttpServletRequest request) {
    String traceId = UUID.randomUUID().toString();
    TraceIdHolder.set(traceId);
    try {
        // 하위 서비스/리포지토리 계층 어디서든 파라미터 전달 없이 TraceIdHolder.get()으로 조회 가능
        orderService.processOrder(request);
    } finally {
        // 예외가 발생하더라도 반드시 현재 스레드의 값을 제거
        TraceIdHolder.clear();
    }
}
```

### `InheritableThreadLocal`

일반 `ThreadLocal`은 값을 설정한 스레드에서만 조회할 수 있고, 해당 스레드가 생성한 자식 스레드에는 전달되지 않습니다. `InheritableThreadLocal`을 사용하면 **자식 스레드가 생성되는 시점(`new Thread()`)에 부모 스레드의 값을 복사**해 전달합니다.

단, `ExecutorService` 같은 **스레드 풀 환경에서는 이미 생성된 스레드를 재사용**하므로 새 스레드가 생성되지 않아 `InheritableThreadLocal`이 의도대로 동작하지 않습니다.

---

## 4. 실무 활용 사례

`ThreadLocal`은 메서드 시그니처를 오염시키지 않으면서 **요청 처리 흐름 전체에 걸쳐 스레드 단위의 컨텍스트를 공유**해야 할 때 널리 사용됩니다.

| 활용 영역 | 대표 클래스 / 기능 | 역할 |
| :--- | :--- | :--- |
| **Spring Security** | `SecurityContextHolder` | 기본 전략(`MODE_THREADLOCAL`)으로 현재 요청 스레드의 인증 객체(`Authentication`) 보관 |
| **Spring 트랜잭션** | `TransactionSynchronizationManager` | `@Transactional` 범위 내에서 동일 스레드가 같은 DB 커넥션을 사용하도록 바인딩 |
| **분산 추적 / 로깅** | SLF4J `MDC` (Mapped Diagnostic Context) | 요청별 `traceId`, `userId` 등을 저장해 모든 로그 라인에 자동 출력 |
| **웹 요청 컨텍스트** | Spring `RequestContextHolder` | 컨트롤러 외 계층에서 현재 `HttpServletRequest` 속성 접근 |
| **비동기화 객체 격리** | `SimpleDateFormat` 등 (레거시) | Thread-safe하지 않은 객체를 스레드별로 하나씩 보유해 락 없이 사용 (현대 Java에서는 `DateTimeFormatter` 권장) |

---

## 5. 실무 주의사항

> **ThreadLocal 사용 시 반드시 피해야 할 4가지 함정**  
> 1. **스레드 풀 환경에서의 데이터 오염과 메모리 누수**: Tomcat 같은 WAS는 요청마다 스레드를 새로 만들지 않고 스레드 풀에서 꺼내 재사용합니다. 요청 종료 시 `remove()`를 호출하지 않으면 **이전 사용자의 인증 정보나 데이터가 다음 사용자의 요청에 그대로 노출**되는 치명적인 보안 사고가 발생할 수 있습니다. 반드시 서블릿 `Filter`의 `finally` 블록이나 Spring `HandlerInterceptor.afterCompletion()`에서 `remove()`를 호출해야 합니다.  
> 2. **비동기(`@Async`, `CompletableFuture`) 호출 시 컨텍스트 유실**: 요청 스레드에서 `@Async`나 별도 `Executor`로 작업을 위임하면 다른 스레드에서 실행되므로 기존 `ThreadLocal` 값이 보이지 않습니다. Spring의 `TaskDecorator`를 구현해 작업 제출 시점의 컨텍스트를 복사하고 실행 종료 후 `finally`에서 정리해야 합니다.  
> 3. **가상 스레드(Virtual Threads) 환경에서의 무거운 객체 캐싱 지양**: Java 21의 가상 스레드는 플랫폼 스레드와 달리 수만~수백만 개가 동시에 생성될 수 있습니다. 기존처럼 `ThreadLocal`에 큰 버퍼나 무거운 객체를 캐싱하면 가상 스레드 수만큼 객체가 복제되어 메모리가 급격히 증가합니다.  
> 4. **인스턴스 필드로 `ThreadLocal` 남용 지양**: `ThreadLocal` 인스턴스 자체를 매번 `new`로 생성해 인스턴스 필드에 두면 불필요한 Key가 계속 생성됩니다. 특별한 이유가 없다면 `private static final`로 선언하는 것이 원칙입니다.
{: .prompt-warning }

### 비동기 환경에서의 컨텍스트 전파 (`TaskDecorator` 예시)

```java
public class TraceIdTaskDecorator implements TaskDecorator {

    @Override
    public Runnable decorate(Runnable runnable) {
        // 1. 호출 스레드(부모)의 ThreadLocal 값을 캡처
        String traceId = TraceIdHolder.get();

        return () -> {
            try {
                // 2. 비동기 실행 스레드(워커)에 값 복사
                if (traceId != null) {
                    TraceIdHolder.set(traceId);
                }
                runnable.run();
            } finally {
                // 3. 워커 스레드 반환 전 반드시 정리
                TraceIdHolder.clear();
            }
        };
    }
}
```

### Java 21+ `ScopedValue`: `ThreadLocal`의 현대적 대안

`ThreadLocal`은 가변성(어디서든 `set()` 가능), 수동 해제(`remove()` 누락 위험), 가상 스레드 환경에서의 상속 비용이라는 구조적 한계가 있습니다. 이를 해결하기 위해 Java 21에서 프리뷰로 도입되고 Java 25에서 정식 기능(JEP 506)이 된 **`ScopedValue`**가 제공됩니다.

```java
private static final ScopedValue<String> TRACE_ID = ScopedValue.newInstance();

public void handleRequest(String traceId) {
    // 지정된 스코프(람다) 안에서만 값이 바인딩되며, 블록 종료 시 자동 해제됨
    ScopedValue.where(TRACE_ID, traceId).run(() -> {
        processOrder();
    });
}

private void processOrder() {
    String currentTraceId = TRACE_ID.get();
    // 불변(Immutable)이므로 하위 메서드에서 임의로 덮어쓸 수 없음
}
```

> **`ThreadLocal` vs `ScopedValue` 선택 기준**  
> `ScopedValue`는 **불변(Immutable)**이며 지정된 실행 범위(Scope)를 벗어나면 자동으로 해제되므로 `remove()` 누락으로 인한 메모리 누수나 데이터 오염이 원천적으로 발생하지 않습니다. Java 25 이상 또는 가상 스레드(Structured Concurrency) 기반 환경에서 **읽기 전용 컨텍스트 전달**이 목적이라면 `ThreadLocal` 대신 `ScopedValue` 도입을 우선 고려할 수 있습니다.
{: .prompt-tip }

---

## 정리

- **`ThreadLocal`**은 각 스레드가 보유한 `ThreadLocalMap`에 스레드별 독립 값을 저장하여, 락 없이 동시성 문제를 피하고 호출 스택 전반에 컨텍스트를 전달할 수 있게 해줍니다.
- `ThreadLocalMap`의 Key는 `WeakReference`지만 Value는 강한 참조이므로, 스레드 풀 환경에서 **`remove()`를 호출하지 않으면 메모리 누수와 사용자 간 데이터 오염**이 발생합니다.
- 실무에서는 `static final`로 선언하고 `try-finally`(또는 `Filter`/`Interceptor`)에서 반드시 `remove()`를 호출하며, 비동기 실행 시 `TaskDecorator`로 컨텍스트를 전파해야 합니다.
- 최신 Java(가상 스레드 환경)에서는 불변성과 자동 수명 주기 관리를 제공하는 **`ScopedValue`**가 `ThreadLocal`의 안전한 대안으로 자리 잡고 있습니다.
