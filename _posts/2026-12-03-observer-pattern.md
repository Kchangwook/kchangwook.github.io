---
title: Observer Pattern
description: Observer Pattern(옵저버 패턴)의 개념과 구조, Push vs Pull 방식, Java 코드 예시, 장단점 및 실무 주의사항을 정리합니다.
date: 2026-12-03 15:03:00 +0900
categories: [Design Pattern]
tags: [observer-pattern, design-pattern, gof, behavioral-pattern, java, oop]
mermaid: true
---

## 1. Observer Pattern(옵저버 패턴)이란?

**Observer Pattern(옵저버 패턴)**은 GoF(Gang of Four) 디자인 패턴 중 **행위(Behavioral) 패턴**에 속하며, **한 객체(Subject)의 상태가 변경되었을 때 그 객체에 의존하는 여러 객체(Observer)들에게 자동으로 알림을 보내고 상태를 갱신하도록 하는 일대다(1:N) 의존성 패턴**입니다.

어떤 객체의 상태 변화를 다른 객체들이 알아야 할 때, 각 객체가 주기적으로 상태를 물어보는 방식(**Polling**)은 불필요한 연산을 유발하고 결합도를 높입니다. 옵저버 패턴은 반대로 **관찰 대상(Subject)이 상태가 바뀌는 시점에 등록된 관찰자(Observer)들에게 직접 알림을 전달**하는 구조로 이 문제를 해결합니다.

### 기본 클래스 구조

```mermaid
classDiagram
    class Subject {
        <<interface>>
        +registerObserver(Observer)
        +removeObserver(Observer)
        +notifyObservers()
    }

    class Observer {
        <<interface>>
        +update(event)
    }

    class ConcreteSubject {
        -observers: List~Observer~
        -state
        +registerObserver(Observer)
        +removeObserver(Observer)
        +notifyObservers()
    }

    class ConcreteObserverA {
        +update(event)
    }

    class ConcreteObserverB {
        +update(event)
    }

    Subject <|.. ConcreteSubject
    Observer <|.. ConcreteObserverA
    Observer <|.. ConcreteObserverB
    ConcreteSubject o--> Observer : notifies
```

- **`Subject` (주체 인터페이스)**: 옵저버를 등록(`registerObserver`), 해지(`removeObserver`), 알림 발송(`notifyObservers`)하는 메서드를 정의합니다.
- **`ConcreteSubject` (구체 주체)**: 실제 상태를 보유하고 옵저버 목록을 관리합니다. 자신의 상태가 변경되면 `notifyObservers()`를 호출해 등록된 모든 옵저버에게 알립니다.
- **`Observer` (옵저버 인터페이스)**: 주체로부터 알림을 받을 때 호출되는 `update()` 메서드를 정의합니다.
- **`ConcreteObserver` (구체 옵저버)**: `Observer` 인터페이스를 구현하여 알림을 받았을 때 수행할 실제 반응 로직(알림 발송, UI 갱신, 포인트 적립 등)을 작성합니다.

> **느슨한 결합(Loose Coupling)과 OCP 준수**  
> `Subject`는 `Observer`의 구체 클래스가 무엇인지 전혀 알지 못하고, 오직 **`Observer` 인터페이스**에만 의존합니다. 덕분에 런타임에 옵저버를 자유롭게 추가하거나 제거할 수 있으며, 새로운 옵저버가 추가되더라도 `Subject`의 기존 코드는 수정할 필요가 없습니다.
{: .prompt-info }

---

## 2. 동작 흐름과 Push vs Pull 방식

### 기본 동작 흐름

```mermaid
sequenceDiagram
    participant Client
    participant Subject as ConcreteSubject
    participant ObsA as ConcreteObserverA
    participant ObsB as ConcreteObserverB

    Client->>Subject: registerObserver(ObsA)
    Client->>Subject: registerObserver(ObsB)
    Client->>Subject: 상태 변경 요청
    Subject->>Subject: 내부 상태 갱신
    Subject->>ObsA: update(event)
    Subject->>ObsB: update(event)
```

상태 변경 알림을 보낼 때 데이터를 전달하는 방식은 크게 **Push 방식**과 **Pull 방식**으로 나뉩니다.

| 구분 | Push 방식 (밀어넣기) | Pull 방식 (당겨오기) |
| :--- | :--- | :--- |
| **전달 방식** | `Subject`가 변경된 데이터를 `update(data)` 파라미터로 직접 전달 | `Subject`는 변경 사실(또는 자기 참조)만 알리고, `Observer`가 getter로 필요한 데이터만 조회 |
| **장점** | 옵저버가 `Subject`의 내부 메서드를 몰라도 되며, 변경된 스냅샷을 즉시 수신 | 옵저버가 자신에게 필요한 데이터만 선택적으로 가져올 수 있어 유연함 |
| **단점** | 옵저버마다 필요한 데이터가 다를 경우 `update()` 시그니처나 이벤트 객체가 비대해질 수 있음 | 옵저버가 `Subject`의 조회 메서드에 의존하게 되어 결합도가 다소 높아짐 |
| **적합한 경우** | 대부분의 옵저버가 동일한 이벤트 데이터를 필요로 할 때 (가장 일반적) | `Subject`의 상태가 크고 옵저버마다 필요한 필드가 제각각일 때 |

---

## 3. 코드로 보는 Observer Pattern

이커머스에서 **주문이 완료되었을 때 ① 이메일 알림 발송, ② 포인트 적립, ③ 통계 집계** 같은 후속 작업을 처리하는 상황을 예로 들어보겠습니다.

### 1) 적용 전 (강한 결합)

```java
public class OrderService {
    private final EmailNotificationService emailService;
    private final PointService pointService;
    private final AnalyticsService analyticsService;

    public OrderService(EmailNotificationService emailService,
                        PointService pointService,
                        AnalyticsService analyticsService) {
        this.emailService = emailService;
        this.pointService = pointService;
        this.analyticsService = analyticsService;
    }

    public void completeOrder(String orderId, String userId, int amount) {
        // 1. 핵심 주문 처리 로직
        System.out.println("주문 완료 처리: " + orderId);

        // 2. 후속 작업에 강하게 결합됨
        emailService.sendOrderConfirmation(userId, orderId);
        pointService.accumulate(userId, amount);
        analyticsService.recordOrder(orderId, amount);
    }
}
```

이 구조에서는 쿠폰 발급이나 Slack 알림 같은 후속 기능이 추가될 때마다 `OrderService`에 새로운 의존성을 주입하고 `completeOrder()` 메서드를 계속 수정해야 합니다. 핵심 주문 로직과 부가 기능이 한곳에 뒤섞여 **OCP(개방-폐쇄 원칙)**와 **SRP(단일 책임 원칙)**를 모두 위반하게 됩니다.

### 2) 적용 후 (옵저버 패턴)

먼저 이벤트 객체와 `Observer`, `Subject` 인터페이스를 정의합니다.

```java
// 전달할 이벤트 데이터 (Push 방식)
public record OrderCompletedEvent(String orderId, String userId, int amount) {}

// Observer 인터페이스
public interface OrderObserver {
    void onOrderCompleted(OrderCompletedEvent event);
}

// Subject 인터페이스
public interface OrderSubject {
    void registerObserver(OrderObserver observer);
    void removeObserver(OrderObserver observer);
    void notifyObservers(OrderCompletedEvent event);
}
```

이제 `OrderService`는 구체적인 후속 서비스들을 알지 않고 `OrderObserver` 목록만 관리합니다.

```java
import java.util.ArrayList;
import java.util.List;

// ConcreteSubject: 핵심 주문 로직과 옵저버 알림만 담당
public class OrderService implements OrderSubject {
    private final List<OrderObserver> observers = new ArrayList<>();

    @Override
    public void registerObserver(OrderObserver observer) {
        observers.add(observer);
    }

    @Override
    public void removeObserver(OrderObserver observer) {
        observers.remove(observer);
    }

    @Override
    public void notifyObservers(OrderCompletedEvent event) {
        for (OrderObserver observer : observers) {
            observer.onOrderCompleted(event);
        }
    }

    public void completeOrder(String orderId, String userId, int amount) {
        // 핵심 주문 처리 로직
        System.out.println("주문 완료 처리: " + orderId);

        // 등록된 옵저버들에게 이벤트 통지
        notifyObservers(new OrderCompletedEvent(orderId, userId, amount));
    }
}
```

각 후속 작업은 `OrderObserver`를 구현하는 독립된 클래스로 분리합니다.

```java
// ConcreteObserver 1: 이메일 알림
public class EmailNotificationObserver implements OrderObserver {
    @Override
    public void onOrderCompleted(OrderCompletedEvent event) {
        System.out.println("[이메일] 주문 완료 알림 발송 - userId: " + event.userId());
    }
}

// ConcreteObserver 2: 포인트 적립
public class PointAccumulateObserver implements OrderObserver {
    @Override
    public void onOrderCompleted(OrderCompletedEvent event) {
        int points = (int) (event.amount() * 0.01);
        System.out.println("[포인트] " + points + "P 적립 완료 - userId: " + event.userId());
    }
}
```

클라이언트는 필요한 옵저버를 런타임에 자유롭게 등록·해지할 수 있습니다.

```java
OrderService orderService = new OrderService();

OrderObserver emailObserver = new EmailNotificationObserver();
OrderObserver pointObserver = new PointAccumulateObserver();

orderService.registerObserver(emailObserver);
orderService.registerObserver(pointObserver);

// 주문 완료 -> 이메일 발송 + 포인트 적립 자동 실행
orderService.completeOrder("ORD-1001", "user-1", 50000);

// 런타임에 옵저버 해지
orderService.removeObserver(emailObserver);

// 주문 완료 -> 포인트 적립만 실행
orderService.completeOrder("ORD-1002", "user-2", 30000);
```

---

## 4. 장단점 및 실무 주의사항

### 장점

1. **느슨한 결합과 높은 확장성 (OCP)**: `Subject` 코드를 건드리지 않고 새로운 `Observer`를 자유롭게 추가하거나 제거할 수 있습니다.
2. **런타임 동적 구독/해지**: 애플리케이션 실행 도중에도 상황에 따라 특정 옵저버를 등록하거나 해제할 수 있습니다.
3. **관심사 분리 (SRP)**: 핵심 비즈니스 로직(`Subject`)과 알림·로깅·통계 같은 부가 로직(`Observer`)을 명확히 분리해 코드 가독성과 유지보수성을 높입니다.

### 단점 및 실무 주의사항

1. **메모리 누수 (Lapsed Listener Problem)**
   - 옵저버의 생명주기가 끝났음에도 `removeObserver()`를 호출하지 않으면 `Subject`가 옵저버 참조를 계속 붙잡고 있어 GC(Garbage Collection) 대상이 되지 못하고 메모리 누수가 발생합니다.
2. **실행 순서 비보장과 추적의 어려움**
   - 등록된 옵저버들이 어떤 순서로 실행되는지 보장하기 어렵습니다. 또한 호출 관계가 코드에 직접 드러나지 않아 규모가 커질수록 이벤트 흐름을 추적하고 디버깅하기 까다로워집니다.
3. **동기 실행 시 성능 저하 및 예외 전파**
   - 기본 옵저버 패턴은 `for` 루프로 동기 호출하기 때문에, 특정 옵저버(예: 외부 이메일 API 호출)가 느려지거나 예외를 던지면 뒤따르는 옵저버와 핵심 로직 전체에 영향을 줍니다.
4. **순환 참조(무한 루프) 주의**
   - `Observer`가 알림을 처리하는 과정에서 다시 `Subject`의 상태를 변경하고, 그 변경이 또다시 알림을 유발하면 무한 루프에 빠질 수 있으므로 이벤트 연쇄 구조를 신중히 설계해야 합니다.

> **핵심 로직과 부가 로직의 예외·성능 경계를 분리하세요**  
> 동기 방식으로 옵저버를 호출할 때 외부 알림 서버 장애로 예외가 발생하면 핵심 주문 로직까지 함께 실패(롤백)할 수 있습니다. 실패하더라도 핵심 비즈니스에 영향을 주면 안 되는 부가 기능이라면, 옵저버 내부에서 예외를 격리하거나 비동기 처리(별도 스레드 풀, 메시지 큐 등)로 분리하는 것이 안전합니다.
{: .prompt-warning }

---

## 정리

- **Observer Pattern**은 한 객체(`Subject`)의 상태 변화를 의존하는 여러 객체(`Observer`)에게 자동으로 통지하여 **느슨한 결합으로 일대다(1:N) 의존성을 관리**하는 GoF 행위 패턴입니다.
- 데이터를 직접 넘기는 **Push 방식**과 옵저버가 필요한 정보만 조회하는 **Pull 방식** 중 상황에 맞는 방식을 선택해 구현할 수 있으며, 핵심 로직과 부가 로직을 분리해 **OCP와 SRP**를 자연스럽게 지킬 수 있습니다.
- 도입 시에는 **옵저버 미해지로 인한 메모리 누수, 실행 순서 비보장, 동기 호출 시 예외 전파와 성능 병목**을 반드시 고려해 예외 격리나 비동기 처리를 함께 검토하는 것이 좋습니다.
