---
title: "@Transactional"
description: Spring의 선언적 트랜잭션 관리 어노테이션인 @Transactional의 개념, AOP 프록시 기반 동작 원리, 주요 속성, 그리고 실무 주의사항을 정리합니다.
date: 2026-11-29 15:55:00 +0900
categories: [Spring]
tags: [spring, transactional, transaction, aop, proxy, jpa]
mermaid: true
---

## 1. `@Transactional`이란?

`@Transactional`은 Spring Framework에서 **선언적 트랜잭션 관리(Declarative Transaction Management)**를 지원하는 어노테이션입니다. 클래스나 메서드에 선언하기만 하면 해당 범위의 데이터베이스 작업을 하나의 트랜잭션으로 묶어 **원자성(All or Nothing)**을 보장합니다.

트랜잭션을 코드로 직접 제어(명령형 트랜잭션)하면 매번 커넥션을 열고 `try-catch`로 커밋과 롤백을 처리하는 반복 코드가 비즈니스 로직과 뒤섞이게 됩니다. `@Transactional`을 사용하면 트랜잭션 경계 설정을 비즈니스 로직에서 깔끔하게 분리할 수 있습니다.

> **`org.springframework` vs `jakarta.transaction`**  
> Java 표준에도 `jakarta.transaction.Transactional`이 존재하지만, Spring 환경에서는 **`org.springframework.transaction.annotation.Transactional`**을 사용하는 것이 일반적입니다. Spring의 `@Transactional`은 `readOnly`, `isolation`, `timeout` 등 실무에서 자주 쓰는 세부 옵션을 모두 제공합니다.
{: .prompt-info }

---

## 2. 동작 원리 (Spring AOP와 프록시)

`@Transactional`은 **Spring AOP의 프록시(Proxy) 패턴**을 기반으로 동작합니다. 어노테이션이 선언된 빈(Bean)은 원본 객체 대신 이를 감싸는 프록시 객체가 스프링 컨테이너에 등록되며, 클라이언트는 이 프록시를 통해 메서드를 호출합니다.

```mermaid
sequenceDiagram
    participant Client as 클라이언트
    participant Proxy as 트랜잭션 프록시
    participant TM as TransactionManager
    participant Target as 실제 서비스 (Target)

    Client->>Proxy: 1. 메서드 호출
    Proxy->>TM: 2. 트랜잭션 시작 (커넥션 획득)
    Proxy->>Target: 3. 실제 비즈니스 로직 실행
    alt 정상 종료
        Target-->>Proxy: 반환
        Proxy->>TM: 4. Commit
    else 런타임 예외 발생
        Target-->>Proxy: 예외 전파
        Proxy->>TM: 4. Rollback
    end
    Proxy-->>Client: 5. 결과 반환 또는 예외 전달
```

1. 클라이언트가 `@Transactional`이 붙은 빈의 메서드를 호출하면, 실제 객체가 아닌 **트랜잭션 프록시**가 호출을 가로챕니다.
2. 프록시는 `PlatformTransactionManager`를 통해 트랜잭션을 시작하고 DB 커넥션을 획득합니다.
3. 실제 대상 객체(Target)의 비즈니스 메서드를 실행합니다.
4. 메서드가 정상적으로 끝나면 **커밋(Commit)**하고, 롤백 대상 예외가 발생하면 **롤백(Rollback)**한 뒤 커넥션을 반환합니다.

---

## 3. 주요 속성

`@Transactional`은 다양한 옵션을 통해 트랜잭션의 동작 방식을 세밀하게 제어할 수 있습니다.

| 속성 | 설명 | 기본값 / 주요 예시 |
| :--- | :--- | :--- |
| **`readOnly`** | 읽기 전용 트랜잭션 여부. `true` 설정 시 JPA 변경 감지(Dirty Checking) 생략 및 읽기 전용 DB(Replica) 라우팅에 활용됩니다. | `false` (`readOnly = true`) |
| **`propagation`** | 트랜잭션 전파 옵션. 이미 진행 중인 트랜잭션이 있을 때 새 메서드 호출을 어떻게 참여시킬지 결정합니다. | `REQUIRED` (기존 트랜잭션 참여, 없으면 신규 생성) |
| **`isolation`** | 트랜잭션 격리 수준. 동시 실행되는 트랜잭션 간 데이터 노출 범위를 제어합니다. | `DEFAULT` (DB 기본값), `READ_COMMITTED` 등 |
| **`rollbackFor`** | 롤백을 수행할 예외 타입을 명시적으로 지정합니다. | 기본은 `RuntimeException`, `Error` (`rollbackFor = Exception.class`) |
| **`noRollbackFor`** | 롤백하지 않고 커밋할 예외 타입을 지정합니다. | 없음 |
| **`timeout`** | 지정된 시간(초) 내에 트랜잭션이 끝나지 않으면 강제로 롤백합니다. | `-1` (제한 없음) |

### 자주 사용하는 전파 옵션 (`propagation`)

- **`REQUIRED` (기본값)**: 진행 중인 트랜잭션이 있으면 그대로 참여하고, 없으면 새 트랜잭션을 시작합니다. 대부분의 비즈니스 로직에 적합합니다.
- **`REQUIRES_NEW`**: 기존 트랜잭션의 유무와 관계없이 **항상 새로운 트랜잭션을 시작**합니다. 내부 로직의 실패 여부와 무관하게 별도로 커밋되어야 하는 감사 로그(Audit Log) 저장 등에 사용합니다.
- **`SUPPORTS`**: 진행 중인 트랜잭션이 있으면 참여하고, 없으면 트랜잭션 없이 실행합니다.

### 실무 기본 패턴

클래스 레벨에 `@Transactional(readOnly = true)`를 기본으로 두고, 데이터를 변경하는 메서드에만 `@Transactional`을 오버라이드하는 방식이 널리 쓰입니다.

```java
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true) // 조회 메서드의 기본값으로 읽기 전용 설정
public class OrderService {

    private final OrderRepository orderRepository;
    private final StockService stockService;

    public Order findOrder(Long orderId) {
        return orderRepository.findById(orderId)
                .orElseThrow(() -> new IllegalArgumentException("주문을 찾을 수 없습니다."));
    }

    @Transactional // 쓰기 작업에만 readOnly = false(기본값) 오버라이드
    public Long createOrder(OrderCreateRequest request) {
        Order order = orderRepository.save(request.toEntity());
        stockService.decrease(request.itemId(), request.quantity());
        return order.getId();
    }
}
```

> **`@Transactional(readOnly = true)`의 이점**  
> 1. **JPA 성능 최적화**: 영속성 컨텍스트가 스냅샷을 저장하지 않고 변경 감지(Dirty Checking)를 생략해 메모리 사용량과 CPU 비용을 줄입니다.  
> 2. **DB 읽기/쓰기 분리**: `AbstractRoutingDataSource` 등과 연동하면 `readOnly = true` 트랜잭션은 Read Replica로, 쓰기 트랜잭션은 Primary(Master) DB로 자동 라우팅할 수 있습니다.
{: .prompt-tip }

---

## 4. 실무 주의사항

> **`@Transactional` 사용 시 자주 겪는 함정**  
> 1. **내부 호출(Self-Invocation) 문제**: 같은 클래스 내부에서 `this.method()` 형태로 다른 `@Transactional` 메서드를 호출하면 프록시를 거치지 않고 원본 객체의 메서드가 직접 실행되므로 트랜잭션이 적용되지 않습니다. 별도의 스프링 빈으로 클래스를 분리해서 주입받아 호출해야 합니다.  
> 2. **`public` 메서드에만 적용**: Spring AOP 프록시 기반이므로 `private` 메서드에는 트랜잭션이 적용되지 않습니다. (`protected`, package-private 등도 프록시 방식에 따라 동작하지 않거나 제한될 수 있으므로 `public` 메서드에 선언하는 것이 원칙입니다.)  
> 3. **Checked Exception은 기본 롤백 대상이 아님**: Spring은 `RuntimeException`(Unchecked)과 `Error`만 기본적으로 롤백합니다. `IOException`이나 커스텀 Checked Exception 발생 시에도 롤백해야 한다면 `rollbackFor = Exception.class`를 명시해야 합니다.  
> 4. **예외를 `catch`로 삼키는 경우**: 메서드 내부에서 예외를 잡은 뒤 다시 던지지 않으면 프록시는 메서드가 정상 종료되었다고 판단해 트랜잭션을 그대로 **커밋**합니다.  
> 5. **트랜잭션 범위 내 외부 I/O 지양**: 트랜잭션 안에서 외부 HTTP API 호출이나 파일 업로드처럼 시간이 오래 걸리는 작업을 수행하면, 그동안 DB 커넥션을 계속 점유하게 되어 커넥션 풀 고갈로 이어질 수 있습니다. 외부 연동은 가급적 트랜잭션 밖으로 분리해야 합니다.
{: .prompt-warning }

---

## 정리

- **`@Transactional`**은 Spring AOP 프록시를 통해 트랜잭션 시작·커밋·롤백을 자동으로 처리하는 **선언적 트랜잭션 관리** 어노테이션입니다.
- 클래스에 `@Transactional(readOnly = true)`를 기본으로 두고 쓰기 메서드에만 `@Transactional`을 선언하면 **성능 최적화와 의도 명확화**를 함께 얻을 수 있습니다.
- 실무에서는 **내부 호출(Self-Invocation) 미적용, `public` 메서드 제약, Checked Exception 기본 미롤백, 외부 I/O 분리**를 반드시 염두에 두고 설계해야 안전합니다.
