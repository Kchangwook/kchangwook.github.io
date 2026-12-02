---
title: Singleton Pattern
description: Singleton Pattern(싱글톤 패턴)의 개념과 구조, Java에서의 다양한 구현 방식(DCL, Bill Pugh, Enum 등), 단점, Spring 싱글톤 컨테이너와의 차이 및 실무 주의사항을 정리합니다.
date: 2026-12-02 14:42:00 +0900
categories: [Design Pattern]
tags: [singleton-pattern, design-pattern, gof, creational-pattern, java, spring, oop]
mermaid: true
---

## 1. Singleton Pattern(싱글톤 패턴)이란?

**Singleton Pattern(싱글톤 패턴)**은 GoF(Gang of Four) 디자인 패턴 중 **생성(Creational) 패턴**에 속하며, **특정 클래스의 인스턴스가 애플리케이션 전체에서 오직 하나만 생성되도록 보장하고, 어디서든 그 인스턴스에 접근할 수 있는 전역 접근점(Global Access Point)을 제공하는 패턴**입니다.

요청이 들어올 때마다 동일한 역할을 하는 객체를 매번 `new`로 생성하면 메모리 낭비와 GC(Garbage Collection) 부담이 커집니다. 싱글톤 패턴은 최초 한 번만 인스턴스를 생성해 두고 이후 요청에서는 이미 만들어진 인스턴스를 공유함으로써 자원을 효율적으로 관리합니다.

### 적용 전후 구조 비교

```mermaid
flowchart LR
    subgraph Before["Singleton 적용 전 (매번 새 인스턴스 생성)"]
        C1["Client A"] --> I1["Instance #1"]
        C2["Client B"] --> I2["Instance #2"]
        C3["Client C"] --> I3["Instance #3"]
    end

    subgraph After["Singleton 적용 후 (단일 인스턴스 공유)"]
        C4["Client A"] --> S["Single Instance"]
        C5["Client B"] --> S
        C6["Client C"] --> S
    end
```

- **적용 전**: 클라이언트가 요청할 때마다 새로운 인스턴스가 생성되어 메모리 사용량이 늘어나고, 객체 간 상태나 자원을 일관되게 공유하기 어렵습니다.
- **적용 후**: 모든 클라이언트가 `getInstance()` 같은 단일 진입점을 통해 **동일한 하나의 인스턴스**를 공유합니다.

주로 **애플리케이션 설정 관리(Config), 로거(Logger), 커넥션 풀(DBCP), 스레드 풀, 인메모리 캐시**처럼 생성 비용이 크거나 시스템 전체에서 일관되게 공유해야 하는 객체에 사용됩니다.

> **싱글톤 패턴의 3가지 기본 구성 요소**  
> 1. 외부에서 `new`로 객체를 생성하지 못하도록 **`private` 생성자**를 선언합니다.  
> 2. 유일한 인스턴스를 보관할 **`private static` 필드**를 둡니다.  
> 3. 외부에서 해당 인스턴스를 얻을 수 있는 **`public static` 접근 메서드**(`getInstance()`)를 제공합니다.
{: .prompt-info }

---

## 2. Java에서의 구현 방식과 발전 과정

단일 스레드 환경에서는 싱글톤 구현이 단순하지만, **멀티스레드 환경**에서는 여러 스레드가 동시에 `getInstance()`를 호출할 때 인스턴스가 두 개 이상 생성되는 동시성 문제(Race Condition)를 고려해야 합니다. Java에서 주로 사용되는 5가지 구현 방식을 단계별로 살펴보겠습니다.

### 1) 이른 초기화 (Eager Initialization)

클래스가 JVM에 로드되는 시점에 `static final` 필드로 인스턴스를 미리 생성하는 가장 단순한 방식입니다.

```java
public class EagerSingleton {
    private static final EagerSingleton INSTANCE = new EagerSingleton();

    private EagerSingleton() {}

    public static EagerSingleton getInstance() {
        return INSTANCE;
    }
}
```

- **장점**: 구현이 매우 간결하고, 클래스 로딩 시점에 초기화되므로 **스레드 안전(Thread-safe)**합니다.
- **단점**: 인스턴스를 실제로 사용하지 않더라도 메모리를 점유합니다. 또한 생성 시점에 발생하는 예외를 별도로 처리하기 어렵습니다.

### 2) 지연 초기화 + `synchronized` (Thread-safe Lazy Initialization)

인스턴스가 실제로 처음 요청될 때 생성(지연 초기화)하고, 메서드에 `synchronized`를 붙여 동시 접근을 막습니다.

```java
public class SynchronizedSingleton {
    private static SynchronizedSingleton instance;

    private SynchronizedSingleton() {}

    public static synchronized SynchronizedSingleton getInstance() {
        if (instance == null) {
            instance = new SynchronizedSingleton();
        }
        return instance;
    }
}
```

- **장점**: 필요한 시점에만 인스턴스를 생성하고, 멀티스레드 환경에서도 안전합니다.
- **단점**: 이미 인스턴스가 생성된 이후에도 `getInstance()`를 호출할 때마다 락(Lock)을 획득·해제해야 하므로 **성능 저하**가 발생합니다.

### 3) Double-Checked Locking (DCL)

인스턴스가 `null`일 때만 `synchronized` 블록에 진입하도록 최적화한 방식입니다.

```java
public class DclSingleton {
    private static volatile DclSingleton instance;

    private DclSingleton() {}

    public static DclSingleton getInstance() {
        if (instance == null) { // 1차 검사 (락 없음)
            synchronized (DclSingleton.class) {
                if (instance == null) { // 2차 검사 (락 내부)
                    instance = new DclSingleton();
                }
            }
        }
        return instance;
    }
}
```

- **`volatile` 키워드가 필수인 이유**: `new DclSingleton()`은 내부적으로 ① 메모리 할당 → ② 생성자 호출(초기화) → ③ 변수에 참조 대입의 3단계로 실행됩니다. JVM과 CPU의 **명령어 재배치(Instruction Reordering)**로 인해 ②와 ③의 순서가 뒤바뀌면, 다른 스레드가 아직 초기화가 끝나지 않은 반쪽짜리 인스턴스를 참조할 수 있습니다. `volatile`은 메인 메모리 가시성을 보장하고 명령어 재배치를 방지합니다.
- **단점**: 코드가 다소 복잡하고 `volatile` 누락 시 미묘한 동시성 버그가 생길 수 있습니다.

### 4) Bill Pugh Solution (Static Inner Class / Lazy Holder) — 권장

정적 내부 클래스(`Holder`)를 활용하는 방식으로, Java에서 가장 널리 권장되는 구현입니다.

```java
public class HolderSingleton {
    private HolderSingleton() {}

    private static class Holder {
        private static final HolderSingleton INSTANCE = new HolderSingleton();
    }

    public static HolderSingleton getInstance() {
        return Holder.INSTANCE;
    }
}
```

- **동작 원리**: `HolderSingleton` 클래스가 로드될 때는 내부 클래스 `Holder`가 로드되지 않습니다. `getInstance()`가 처음 호출되어 `Holder.INSTANCE`를 참조하는 순간 JVM이 `Holder` 클래스를 로드하면서 인스턴스를 생성합니다.
- **장점**: JVM의 클래스 초기화 메커니즘 자체에 동기화가 보장되므로, 별도의 `synchronized`나 `volatile` 없이도 **지연 초기화, 스레드 안전성, 높은 성능**을 모두 깔끔하게 달성합니다.

### 5) Enum Singleton — Effective Java 권장

`enum`의 인스턴스는 JVM 차원에서 단 한 번만 생성됨이 보장된다는 특성을 활용합니다.

```java
public enum EnumSingleton {
    INSTANCE;

    public void execute() {
        // 비즈니스 로직 수행
    }
}
```

- **장점**: 구현이 극도로 간결하며, **리플렉션(Reflection)과 직렬화/역직렬화(Serialization) 공격에도 싱글톤이 깨지지 않습니다.** 조슈아 블로크(Joshua Bloch)의 *Effective Java*에서도 가장 안전한 싱글톤 구현 방법으로 추천합니다.
- **단점**: `enum`은 다른 클래스를 상속받을 수 없고(`extends` 불가), 지연 초기화를 지원하지 않습니다.

### 구현 방식 한눈에 비교

| 구현 방식 | 스레드 안전 | 지연 초기화 | 락 오버헤드 | 리플렉션·직렬화 방어 | 비고 |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Eager Initialization** | O | X | 없음 | X | 단순하지만 미사용 시 메모리 점유 |
| **`synchronized` Lazy** | O | O | **매 호출마다 발생** | X | 성능 저하로 실무 비권장 |
| **Double-Checked Locking** | O | O | 최초 1회 | X | `volatile` 필수, 코드 복잡 |
| **Bill Pugh (Lazy Holder)** | O | O | **없음** | X | **일반 클래스 기반 권장 방식** |
| **Enum Singleton** | O | X | **없음** | **O** | **가장 안전**, 상속 불가 |

---

## 3. 싱글톤 패턴의 한계와 안티패턴 논란

싱글톤 패턴은 메모리 효율 측면에서 매력적이지만, 객체지향 설계 원칙(SOLID)과 테스트 관점에서는 여러 단점이 있어 실무에서 **안티패턴**으로 지적되기도 합니다.

1. **높은 결합도와 DIP 위반**
   - 클라이언트가 추상화(인터페이스)가 아니라 `OrderConfig.getInstance()`처럼 구체 클래스의 정적 메서드에 직접 의존하게 됩니다.
2. **OCP 위반 가능성**
   - 구체 클래스에 강하게 결합되어 있어 구현체를 교체하거나 확장할 때 클라이언트 코드를 수정해야 할 가능성이 높습니다.
3. **테스트하기 어려움**
   - 생성자가 `private`이고 전역 상태를 공유하므로, 단위 테스트에서 Mock이나 Stub 객체로 대체(주입)하기 어렵습니다. 또한 한 테스트가 변경한 상태가 다른 테스트에 영향을 주어 테스트 격리가 깨집니다.
4. **유연성 저하 (상속 불가)**
   - `private` 생성자 때문에 자식 클래스를 만들기 어렵고, 내부 속성을 변경하거나 초기화 방식을 바꾸기 까다롭습니다.
5. **숨겨진 의존성**
   - 클래스의 생성자나 메서드 시그니처에 의존 관계가 드러나지 않고 코드 내부 곳곳에서 `getInstance()`로 직접 꺼내 쓰게 되어 의존성 추적이 어려워집니다.

---

## 4. Spring의 싱글톤 컨테이너 (Singleton Registry)

Spring 프레임워크는 **싱글톤 패턴의 장점은 그대로 취하면서, 위에서 살펴본 단점들을 모두 해결**합니다.

Spring IoC 컨테이너는 개발자가 직접 `private` 생성자나 `getInstance()` 같은 싱글톤 코드를 작성하지 않아도, 일반 Java 객체(POJO)로 작성된 빈(Bean)을 내부의 **싱글톤 레지스트리(Singleton Registry)**에 단 하나만 생성해 관리합니다.

| 구분 | 순수 GoF 싱글톤 패턴 | Spring 싱글톤 컨테이너 |
| :--- | :--- | :--- |
| **싱글톤 구현 코드** | 개발자가 직접 작성 (`private` 생성자, `static` 메서드) | 불필요 (일반 클래스로 작성, 컨테이너가 생명주기 관리) |
| **유일성 보장 범위** | **ClassLoader당 1개** (일반적으로 단일 JVM당 1개) | **`ApplicationContext`(컨테이너)당 + 빈 이름당 1개** |
| **DIP / OCP 준수** | 구체 클래스 직접 호출로 위반하기 쉬움 | 인터페이스 기반 의존성 주입(DI)으로 자연스럽게 준수 |
| **단위 테스트** | Mock 대체 및 상태 격리가 어려움 | 생성자 주입을 통해 쉽게 Mock 객체 주입 가능 |
| **상속 및 다형성** | `private` 생성자로 인해 제약 큼 | 제약 없음 (프록시 기반 AOP 적용도 자유로움) |

> **Spring 싱글톤의 범위는 JVM 전체가 아니라 `ApplicationContext` 단위입니다**  
> `@Component`, `@Service`, `@Repository`, `@Bean` 등으로 등록된 빈은 별도 설정(`@Scope("prototype")` 등)을 하지 않는 한 **컨테이너당, 그리고 빈 이름(Bean Definition)당 1개의 인스턴스**로 관리됩니다. 따라서 하나의 애플리케이션(단일 JVM) 안에서도 **Spring 컨텍스트가 2개 이상**(예: 전통적인 Spring MVC의 Root/Servlet 컨텍스트, 멀티 컨텍스트 구성 등)이거나, **같은 클래스를 서로 다른 빈 이름**(`primaryDataSource`, `replicaDataSource` 등)으로 등록하면 동일한 클래스의 인스턴스가 여러 개 생성될 수 있습니다.
{: .prompt-tip }

---

## 5. 실무 주의사항

싱글톤 패턴이나 Spring의 싱글톤 빈을 사용할 때는 반드시 다음 사항을 주의해야 합니다.

### 1) 반드시 무상태(Stateless)로 설계해야 한다

싱글톤 객체는 **여러 스레드가 동시에 하나의 인스턴스를 공유**합니다. 만약 싱글톤 객체 내부에 변경 가능한 상태(공유 필드)를 두면, 서로 다른 사용자의 요청이 같은 필드를 덮어쓰는 치명적인 동시성 버그가 발생합니다.

```java
// 잘못된 예: 상태를 유지하는(Stateful) 싱글톤 서비스
public class StatefulOrderService {
    private int price; // 여러 스레드가 공유하는 필드 (위험!)

    public void order(String userId, int price) {
        this.price = price; // A 사용자의 금액을 B 사용자가 덮어쓸 수 있음
    }

    public int getPrice() {
        return price;
    }
}
```

```java
// 올바른 예: 무상태(Stateless) 설계
public class StatelessOrderService {
    public int order(String userId, int price) {
        // 공유 필드 대신 지역 변수와 파라미터만 사용
        return price;
    }
}
```

> **Stateful 싱글톤은 실무에서 가장 흔하고 치명적인 장애 원인 중 하나입니다**  
> A 사용자가 10,000원을 결제하려는 찰나 B 사용자가 20,000원을 결제하면, A 사용자의 결제 금액이 20,000원으로 바뀌는 식의 데이터 오염이 발생합니다. 싱글톤 객체는 **특정 클라이언트에 의존적인 필드나 값을 변경할 수 있는 필드를 두지 말고**, 가급적 읽기 전용(`final`) 의존성만 보유하며 지역 변수·파라미터·`ThreadLocal` 등을 활용해야 합니다.
{: .prompt-warning }

### 2) 리플렉션과 직렬화/역직렬화에 의한 싱글톤 파괴

일반 클래스 기반 싱글톤(Bill Pugh 포함)은 Java 리플렉션으로 `private` 생성자에 강제 접근(`constructor.setAccessible(true)`)하거나, `Serializable` 구현 후 역직렬화를 수행하면 새로운 인스턴스가 생성되어 싱글톤이 깨질 수 있습니다.

- 역직렬화 방어가 필요하다면 `readResolve()` 메서드를 구현해 기존 싱글톤 인스턴스를 반환하도록 처리해야 합니다.
- 이러한 공격까지 원천적으로 막아야 하는 경우라면 **`Enum` 싱글톤**을 사용하는 것이 가장 안전합니다.

### 3) 싱글톤의 유일성 범위와 분산 환경(Scale-out) 이해

싱글톤이 보장하는 "단 하나의 인스턴스"는 절대적인 전역 유일성이 아니라 **특정 경계 내부**로 한정됩니다.

- **순수 GoF 싱글톤**: **단일 ClassLoader(일반적으로 단일 JVM)** 내부에서만 유일합니다.
- **Spring 싱글톤**: **단일 `ApplicationContext`와 빈 이름** 단위에서만 유일합니다. 하나의 JVM 안에서도 컨텍스트가 2개 이상이거나 같은 클래스를 다른 이름의 빈으로 중복 등록하면 인스턴스가 여러 개 생성됩니다.
- **분산 환경(Scale-out)**: 운영 환경에서 서버를 여러 대 띄우면 각 서버(JVM)마다 별도의 싱글톤 객체가 존재합니다. 따라서 분산 환경 전체에서 유일하게 공유되어야 하는 데이터(예: 분산 락, 공유 세션, 전역 캐시, 시퀀스 번호 등)는 애플리케이션 메모리 내 싱글톤이 아니라 **Redis나 데이터베이스 같은 외부 공유 저장소**를 통해 관리해야 합니다.

---

## 정리

- **Singleton Pattern**은 클래스의 인스턴스를 애플리케이션 내에서 **단 하나만 생성하고 공유**하여 메모리와 자원 생성 비용을 절감하는 GoF 생성 패턴입니다.
- 순수 Java에서 구현할 때는 스레드 안전성과 지연 초기화를 모두 깔끔하게 만족하는 **Bill Pugh(Static Inner Class)** 방식이나, 리플렉션·직렬화까지 안전하게 방어하는 **Enum** 방식을 권장합니다.
- 순수 싱글톤은 **높은 결합도와 테스트 어려움** 같은 단점이 크므로, Spring 환경에서는 직접 구현하기보다 **Spring 싱글톤 컨테이너(DI)**에 생명주기를 위임하고 객체를 **무상태(Stateless)**로 유지하는 것이 핵심입니다.
