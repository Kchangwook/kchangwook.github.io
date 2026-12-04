---
title: Chain of Responsibility Pattern
description: Chain of Responsibility Pattern(책임 연쇄 패턴)의 개념과 구조, 단일 처리형 vs 파이프라인형, Java 코드 예시, 장단점 및 실무 주의사항을 정리합니다.
date: 2026-12-04 14:35:00 +0900
categories: [Design Pattern]
tags: [chain-of-responsibility, design-pattern, gof, behavioral-pattern, java, oop]
mermaid: true
---

## 1. Chain of Responsibility Pattern(책임 연쇄 패턴)이란?

**Chain of Responsibility Pattern(책임 연쇄 패턴)**은 GoF(Gang of Four) 디자인 패턴 중 **행위(Behavioral) 패턴**에 속하며, **요청을 처리할 수 있는 여러 객체(Handler)를 사슬(Chain) 형태로 연결해 두고, 요청이 들어오면 체인을 따라 순차적으로 전달하며 각 핸들러가 요청을 직접 처리하거나 다음 핸들러로 넘기는 패턴**입니다.

실무에서 하나의 요청을 처리하기 위해 여러 조건을 검사하거나, 단계별 전처리(인증, 권한 검사, 유효성 검증, 로깅 등)를 거쳐야 하는 경우가 많습니다. 이를 하나의 메서드 안에 `if-else` 분기문으로 나열하면 코드가 빠르게 비대해지고, 단계를 추가하거나 순서를 바꾸기 어려워집니다. 책임 연쇄 패턴은 **각 처리 책임을 독립된 핸들러 객체로 분리하고 체인으로 연결**하여 이 문제를 해결합니다.

### 기본 클래스 구조

```mermaid
classDiagram
    class Client

    class Handler {
        <<interface>>
        +setNext(Handler) Handler
        +handle(Request)
    }

    class BaseHandler {
        <<abstract>>
        -next: Handler
        +setNext(Handler) Handler
        +handle(Request)
    }

    class ConcreteHandlerA {
        +handle(Request)
    }

    class ConcreteHandlerB {
        +handle(Request)
    }

    Client --> Handler : sends request
    Handler <|.. BaseHandler
    BaseHandler o--> Handler : next
    BaseHandler <|-- ConcreteHandlerA
    BaseHandler <|-- ConcreteHandlerB
```

- **`Handler` (핸들러 인터페이스)**: 요청을 처리하는 `handle()` 메서드와 다음 핸들러를 연결하는 `setNext()` 메서드를 정의합니다.
- **`BaseHandler` (추상 기본 핸들러)**: 다음 핸들러(`next`)에 대한 참조를 보관하고, 다음 핸들러로 요청을 위임하는 공통 로직을 구현해 구체 핸들러의 중복 코드를 줄입니다. (선택 사항이며, 구조가 단순하면 인터페이스 없이 추상 클래스만으로 구성하기도 합니다.)
- **`ConcreteHandler` (구체 핸들러)**: 자신이 맡은 단일 책임을 수행합니다. 요청을 직접 처리하고 흐름을 종료하거나, 필요한 작업을 수행한 뒤 다음 핸들러로 요청을 넘깁니다.
- **`Client` (클라이언트)**: 핸들러들을 체인으로 조립하고, 체인의 첫 번째 핸들러에 요청을 전달합니다.

> **요청자(Sender)와 처리자(Receiver)의 분리**  
> 클라이언트는 체인의 첫 번째 핸들러에게만 요청을 보낼 뿐, **실제로 어느 핸들러가 요청을 처리하는지 알 필요가 없습니다.** 덕분에 요청을 보내는 쪽의 코드를 수정하지 않고도 체인 내부의 핸들러를 자유롭게 추가·제거하거나 실행 순서를 바꿀 수 있습니다.
{: .prompt-info }

---

## 2. 동작 흐름과 2가지 활용 방식

### 기본 동작 흐름

```mermaid
sequenceDiagram
    participant Client
    participant H1 as AuthHandler
    participant H2 as RoleHandler
    participant H3 as RateLimitHandler

    Client->>H1: handle(request)
    alt 인증 실패
        H1-->>Client: 요청 차단 (Short-Circuit)
    else 인증 성공
        H1->>H2: next.handle(request)
        alt 권한 부족
            H2-->>Client: 요청 차단 (Short-Circuit)
        else 권한 확인
            H2->>H3: next.handle(request)
            H3-->>Client: 최종 처리 완료
        end
    end
```

책임 연쇄 패턴은 실무에서 요청을 끝까지 통과시키느냐, 하나만 처리하고 끝내느냐에 따라 크게 **단일 처리형**과 **파이프라인(필터)형**으로 나뉘어 활용됩니다.

| 구분 | 단일 처리형 (Pure CoR) | 파이프라인 / 필터형 (Pipeline CoR) |
| :--- | :--- | :--- |
| **처리 방식** | 체인 중 요청을 처리할 수 있는 **단 하나의 핸들러**가 처리하고 종료 | 여러 핸들러가 **순서대로 모두 실행**되며, 조건 미달 시 중간에 중단(Short-Circuit) |
| **다음 위임 기준** | 자신이 처리할 수 없는 요청일 때만 다음 핸들러로 위임 | 자신의 단계(검증·가공·로깅 등)를 통과하면 다음 핸들러로 위임 |
| **대표 사례** | 금액대별 결재 승인 라인, 고객 문의 등급별 라우팅, 예외 핸들러 체인 | Servlet `FilterChain`, Spring Security `SecurityFilterChain`, Netty `ChannelPipeline` |

> **Java / Spring 생태계의 대표적인 예시**  
> 웹 백엔드에서 가장 자주 마주치는 책임 연쇄 패턴은 **`jakarta.servlet.Filter`와 `FilterChain`**, 그리고 이를 기반으로 구성된 **Spring Security의 `SecurityFilterChain`**입니다. 각 필터는 요청 전처리 → `chain.doFilter(request, response)` 호출 → 응답 후처리 구조로 동작하며, 인증에 실패하면 다음 필터를 호출하지 않고 즉시 응답을 반환합니다.
{: .prompt-tip }

---

## 3. 코드로 보는 Chain of Responsibility Pattern

API 서버에 들어온 요청에 대해 **① 인증 토큰 검증 → ② 관리자 권한 확인 → ③ 요청 횟수 제한(Rate Limit)**을 순차적으로 검사하는 상황을 예로 들어보겠습니다.

### 1) 적용 전 (거대한 조건문과 강한 결합)

```java
public class ApiRequestProcessor {

    public void process(ApiRequest request) {
        // 1. 인증 검사
        if (request.token() == null || !request.token().startsWith("Bearer ")) {
            throw new IllegalArgumentException("유효하지 않은 인증 토큰입니다.");
        }

        // 2. 권한 검사
        if (!"ADMIN".equals(request.role())) {
            throw new SecurityException("관리자 권한이 필요합니다.");
        }

        // 3. 요청 횟수 제한 검사
        if (request.requestCount() > 100) {
            throw new IllegalStateException("요청 한도를 초과했습니다.");
        }

        // 4. 핵심 비즈니스 로직
        System.out.println("API 요청 처리 완료: " + request.path());
    }
}
```

이 구조에서는 IP 화이트리스트 검사나 요청 로깅 같은 단계가 추가될 때마다 `process()` 메서드를 계속 수정해야 합니다. 모든 검증 책임이 한 클래스에 몰려 **SRP(단일 책임 원칙)**와 **OCP(개방-폐쇄 원칙)**를 위반하게 되며, 특정 API에서만 권한 검사를 빼거나 순서를 바꾸기도 어렵습니다.

### 2) 적용 후 (책임 연쇄 패턴)

먼저 요청 객체와 다음 핸들러로의 위임을 담당하는 추상 핸들러(`RequestHandler`)를 정의합니다.

```java
// API 요청 데이터
public record ApiRequest(String path, String token, String role, int requestCount) {}

// 추상 핸들러 (BaseHandler)
public abstract class RequestHandler {
    private RequestHandler next;

    // 다음 핸들러를 연결하고 반환해 메서드 체이닝을 지원
    public RequestHandler setNext(RequestHandler next) {
        this.next = next;
        return next;
    }

    public final void handle(ApiRequest request) {
        if (!doHandle(request)) {
            return; // 현재 단계에서 실패/차단되면 체인 중단 (Short-Circuit)
        }
        if (next != null) {
            next.handle(request); // 통과 시 다음 핸들러로 위임
        }
    }

    // 각 구체 핸들러가 구현할 단일 책임 (true: 다음 단계 진행, false: 중단)
    protected abstract boolean doHandle(ApiRequest request);
}
```

이제 각 검증 단계를 독립된 구체 핸들러 클래스로 분리합니다.

```java
// ConcreteHandler 1: 인증 토큰 검증
public class AuthenticationHandler extends RequestHandler {
    @Override
    protected boolean doHandle(ApiRequest request) {
        if (request.token() == null || !request.token().startsWith("Bearer ")) {
            System.out.println("[차단] 유효하지 않은 인증 토큰입니다.");
            return false;
        }
        System.out.println("[통과] 인증 검증 완료");
        return true;
    }
}

// ConcreteHandler 2: 권한 확인
public class AuthorizationHandler extends RequestHandler {
    @Override
    protected boolean doHandle(ApiRequest request) {
        if (!"ADMIN".equals(request.role())) {
            System.out.println("[차단] 관리자 권한이 필요합니다.");
            return false;
        }
        System.out.println("[통과] 관리자 권한 확인 완료");
        return true;
    }
}

// ConcreteHandler 3: 요청 횟수 제한
public class RateLimitHandler extends RequestHandler {
    @Override
    protected boolean doHandle(ApiRequest request) {
        if (request.requestCount() > 100) {
            System.out.println("[차단] 요청 한도를 초과했습니다.");
            return false;
        }
        System.out.println("[통과] Rate Limit 통과 -> API 처리 완료: " + request.path());
        return true;
    }
}
```

클라이언트는 필요한 핸들러만 골라 원하는 순서대로 체인을 조립해 실행합니다.

```java
RequestHandler authHandler = new AuthenticationHandler();
RequestHandler roleHandler = new AuthorizationHandler();
RequestHandler rateLimitHandler = new RateLimitHandler();

// 체인 조립: 인증 -> 권한 -> Rate Limit
authHandler.setNext(roleHandler).setNext(rateLimitHandler);

// 케이스 1: 모든 검증 통과
ApiRequest validRequest = new ApiRequest("/admin/users", "Bearer valid-token", "ADMIN", 10);
authHandler.handle(validRequest);
// 출력:
// [통과] 인증 검증 완료
// [통과] 관리자 권한 확인 완료
// [통과] Rate Limit 통과 -> API 처리 완료: /admin/users

// 케이스 2: 권한 부족으로 중간 차단 (RateLimitHandler는 실행되지 않음)
ApiRequest guestRequest = new ApiRequest("/admin/users", "Bearer valid-token", "USER", 5);
authHandler.handle(guestRequest);
// 출력:
// [통과] 인증 검증 완료
// [차단] 관리자 권한이 필요합니다.
```

---

## 4. 장단점 및 실무 주의사항

### 장점

1. **요청자와 처리자의 결합도 감소**: 클라이언트는 체인의 진입점(첫 번째 핸들러)만 알면 되므로, 내부에 몇 개의 핸들러가 어떤 방식으로 동작하는지 몰라도 됩니다.
2. **SRP와 OCP 준수**: 각 핸들러가 하나의 검증·처리 책임에만 집중하므로 코드가 간결해지고 단위 테스트 작성이 쉬워집니다. 새로운 단계가 필요할 때도 기존 핸들러를 건드리지 않고 클래스만 추가하면 됩니다.
3. **유연한 조합과 순서 제어**: API 엔드포인트나 실행 환경에 따라 핸들러의 구성을 다르게 조립하거나, 런타임에 체인 순서를 동적으로 바꿀 수 있습니다.

### 단점 및 실무 주의사항

1. **요청 미처리(Unhandled Request) 위험**
   - 단일 처리형 체인에서는 요청이 마지막 핸들러까지 도달했는데도 아무도 처리하지 못하고 조용히 종료될 수 있습니다. 이를 막기 위해 체인 끝에 기본 동작이나 예외를 던지는 **Fallback 핸들러**를 두는 것이 안전합니다.
2. **실행 순서 의존성과 디버깅 난이도**
   - 핸들러 간 선행 조건이 있는 경우(예: 인증 완료 후 권한 검사) 체인 조립 순서가 어긋나면 미묘한 버그가 발생합니다. 또한 체인이 길어질수록 호출 스택이 깊어져 어느 단계에서 요청이 변형·차단되었는지 추적하기 까다로워집니다.
3. **순환 참조(무한 루프) 및 성능 오버헤드**
   - `A -> B -> A`처럼 핸들러 연결이 순환 구조로 잘못 설정되면 무한 재귀 호출로 `StackOverflowError`가 발생합니다. 체인이 과도하게 길거나 무거운 객체가 많다면 요청당 처리 지연(Latency)도 함께 증가합니다.

> **체인 조립 로직은 한곳에 캡슐화하고, 순서·종료 정책을 명확히 하세요**  
> 체인 조립 코드가 클라이언트 곳곳에 흩어지면 순서 실수나 순환 참조가 발생하기 쉽습니다. 실무에서는 **팩토리(Factory)나 빌더(Builder), 또는 Spring의 `List<Handler>` + `@Order` 주입**을 활용해 체인 구성을 중앙에서 관리하고, 마지막 단계의 미처리 요청에 대한 기본 응답/예외 정책을 명시적으로 두는 것이 좋습니다.
{: .prompt-warning }

---

## 정리

- **Chain of Responsibility Pattern**은 여러 핸들러를 사슬처럼 연결해 요청을 순차적으로 전달함으로써 **요청자와 처리자를 분리하고, 각 처리 단계의 책임을 독립적으로 확장**할 수 있게 해주는 GoF 행위 패턴입니다.
- 하나의 핸들러만 처리하고 끝내는 **단일 처리형**과, Servlet `FilterChain`처럼 여러 단계를 순차 통과하며 조건 미달 시 중단하는 **파이프라인형**으로 실무에서 폭넓게 활용됩니다.
- 도입 시에는 **핸들러 실행 순서 보장, 순환 참조 방지, 그리고 어떤 핸들러도 처리하지 못한 요청에 대한 Fallback 처리**를 함께 설계하는 것이 중요합니다.
