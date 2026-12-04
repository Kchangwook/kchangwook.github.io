---
title: Factory Pattern
description: Factory Pattern(팩토리 패턴)의 개념과 필요성, Simple Factory·Factory Method·Abstract Factory의 구조와 차이, Java 코드 예시, 장단점 및 실무 주의사항을 정리합니다.
date: 2026-12-04 16:05:00 +0900
categories: [Design Pattern]
tags: [factory-pattern, factory-method, abstract-factory, design-pattern, gof, creational-pattern, java, oop]
mermaid: true
---

## 1. Factory Pattern(팩토리 패턴)이란?

**Factory Pattern(팩토리 패턴)**은 GoF(Gang of Four) 디자인 패턴 중 **생성(Creational) 패턴** 계열에 속하며, **객체를 생성하는 로직을 별도의 팩토리(Factory)로 캡슐화하여, 클라이언트 코드가 구체 클래스(`new ConcreteClass()`)에 직접 의존하지 않고 인터페이스나 추상 타입에 의존하도록 분리하는 패턴**입니다.

실무에서 흔히 "팩토리 패턴"이라고 통칭하지만, 구체적으로는 **Simple Factory(단순 팩토리)**, **Factory Method Pattern(팩토리 메서드 패턴)**, **Abstract Factory Pattern(추상 팩토리 패턴)** 세 가지 형태로 구분됩니다. 세 패턴 모두 **객체 생성 책임을 사용하는 쪽(Client)에서 떼어낸다**는 공통된 목적을 가집니다.

### 적용 전후 구조 비교

```mermaid
flowchart LR
    subgraph Before["Factory 적용 전 (구체 클래스에 직접 의존)"]
        C1["Client"] -->|"new EmailNotification()"| E1["EmailNotification"]
        C1 -->|"new SmsNotification()"| S1["SmsNotification"]
    end

    subgraph After["Factory 적용 후 (인터페이스에만 의존)"]
        C2["Client"] -->|"create(type)"| F["Factory"]
        C2 -->|"uses"| P["Notification (Interface)"]
        F -.->|"creates"| E2["EmailNotification"]
        F -.->|"creates"| S2["SmsNotification"]
        E2 -->|implements| P
        S2 -->|implements| P
    end
```

- **적용 전**: 클라이언트가 어떤 구현체를 생성할지 직접 판단하고 `new`로 인스턴스를 생성합니다. 구현체가 추가되거나 생성자 인자가 바뀔 때마다 클라이언트 코드를 모두 찾아 수정해야 합니다.
- **적용 후**: 클라이언트는 팩토리에 생성을 요청하고, 반환된 인터페이스(`Notification`)를 통해서만 객체를 사용합니다. 생성 로직이 변경되어도 클라이언트 코드는 영향을 받지 않습니다.

> **객체 생성과 사용의 분리 (DIP & OCP)**  
> `new` 키워드는 코드가 특정 구체 클래스에 강하게 결합되는 지점입니다. 팩토리 패턴은 이 생성 지점을 한곳으로 격리함으로써, 클라이언트가 **추상화(인터페이스)에만 의존하도록(DIP)** 만들고 새로운 구현체 확장에 유연하게 대응할 수 있게 해줍니다.
{: .prompt-info }

---

## 2. 팩토리 패턴의 3가지 유형 비교

세 가지 팩토리 패턴은 추상화 수준과 해결하려는 문제의 크기가 다릅니다.

| 구분 | Simple Factory (단순 팩토리) | Factory Method (팩토리 메서드) | Abstract Factory (추상 팩토리) |
| :--- | :--- | :--- | :--- |
| **GoF 공식 패턴 여부** | 관용구(Idiom)에 가까움 | GoF 생성 패턴 | GoF 생성 패턴 |
| **핵심 아이디어** | 단일 팩토리 클래스(또는 정적 메서드) 내부에서 조건 분기로 객체 생성 | 객체 생성을 **추상 메서드**로 정의하고, 실제 생성은 **서브클래스**에 위임 | 서로 연관된 **객체군(Product Family)**을 생성하는 인터페이스를 제공 |
| **생성 대상** | 단일 제품(1개 타입) | 단일 제품(1개 타입) | 서로 호환되는 여러 제품의 묶음(N개 타입) |
| **확장 시 변경점** | 새 타입 추가 시 팩토리 내부 분기문 수정 필요 | 기존 코드 수정 없이 새 Creator 서브클래스 추가 (OCP) | 새 제품군 추가 시 새 Factory 구현체 추가 (OCP) |
| **적합한 상황** | 분기가 단순하고 구현체 변화가 적은 경우 | 생성 로직을 서브클래스별로 다르게 확장해야 할 때 | 테마·플랫폼·환경별 호환 객체 세트를 일관되게 생성할 때 |

### Factory Method Pattern 기본 클래스 구조

GoF에서 가장 기본이 되는 **Factory Method Pattern**의 클래스 구조는 다음과 같습니다.

```mermaid
classDiagram
    class Product {
        <<interface>>
        +send(String message)
    }

    class ConcreteProductA {
        +send(String message)
    }

    class ConcreteProductB {
        +send(String message)
    }

    class Creator {
        <<abstract>>
        +notifyUser(String message)
        #createProduct()* Product
    }

    class ConcreteCreatorA {
        #createProduct() Product
    }

    class ConcreteCreatorB {
        #createProduct() Product
    }

    Product <|.. ConcreteProductA
    Product <|.. ConcreteProductB
    Creator <|-- ConcreteCreatorA
    Creator <|-- ConcreteCreatorB
    Creator ..> Product : uses
    ConcreteCreatorA ..> ConcreteProductA : creates
    ConcreteCreatorB ..> ConcreteProductB : creates
```

- **`Product` (제품 인터페이스)**: 팩토리가 생성할 객체들의 공통 인터페이스입니다.
- **`ConcreteProduct` (구체 제품)**: `Product` 인터페이스의 실제 구현체입니다.
- **`Creator` (추상 생성자)**: `createProduct()` 팩토리 메서드를 선언하며, 이 메서드가 반환한 `Product`를 사용하는 핵심 비즈니스 로직을 포함합니다.
- **`ConcreteCreator` (구체 생성자)**: `createProduct()`를 오버라이드해 어떤 `ConcreteProduct` 인스턴스를 생성할지 결정합니다.

> **Java / Spring 생태계의 대표적인 예시**  
> - **Simple Factory / 정적 팩토리 메서드**: `Calendar.getInstance()`, `LocalDate.of()`, `EnumSet.of()`, `LoggerFactory.getLogger()`  
> - **Factory Method**: `Collection.iterator()`(각 컬렉션 구현체가 자신에게 맞는 `Iterator` 반환), Spring의 `FactoryBean<T>`  
> - **Abstract Factory**: JDBC의 `Connection`(드라이버 벤더별 `Statement`, `PreparedStatement`, `CallableStatement` 객체군 생성), Spring의 `BeanFactory`
{: .prompt-tip }

---

## 3. 코드로 보는 Factory Pattern

사용자에게 **이메일(EMAIL)** 또는 **문자(SMS)**로 알림을 발송하는 기능을 예로 들어, 적용 전 코드에서 3가지 팩토리 패턴으로 어떻게 발전하는지 살펴보겠습니다.

### 1) 적용 전 (클라이언트가 구체 클래스에 직접 의존)

```java
public class NotificationService {

    public void notifyUser(String type, String message) {
        if ("EMAIL".equals(type)) {
            EmailNotification email = new EmailNotification();
            email.send(message);
        } else if ("SMS".equals(type)) {
            SmsNotification sms = new SmsNotification();
            sms.send(message);
        } else {
            throw new IllegalArgumentException("지원하지 않는 알림 타입입니다: " + type);
        }
    }
}
```

이 구조에서는 카카오 알림톡이나 푸시 알림 같은 새 채널이 추가될 때마다 `NotificationService`의 `if-else` 분기문을 직접 수정해야 합니다. 또한 다른 서비스에서도 알림 객체를 생성해야 한다면 동일한 분기 로직이 코드베이스 곳곳에 중복됩니다.

### 2) Simple Factory (단순 팩토리)

먼저 공통 인터페이스(`Notification`)와 구현체를 정의하고, 객체 생성 분기만 별도의 `NotificationFactory`로 분리합니다.

```java
// Product 인터페이스
public interface Notification {
    void send(String message);
}

// ConcreteProduct
public class EmailNotification implements Notification {
    @Override
    public void send(String message) {
        System.out.println("[EMAIL] 발송: " + message);
    }
}

public class SmsNotification implements Notification {
    @Override
    public void send(String message) {
        System.out.println("[SMS] 발송: " + message);
    }
}

// Simple Factory
public class NotificationFactory {

    public static Notification create(String type) {
        return switch (type) {
            case "EMAIL" -> new EmailNotification();
            case "SMS" -> new SmsNotification();
            default -> throw new IllegalArgumentException("지원하지 않는 알림 타입입니다: " + type);
        };
    }
}
```

이제 서비스 코드는 구체 클래스를 알 필요 없이 팩토리와 인터페이스에만 의존합니다.

```java
Notification notification = NotificationFactory.create("EMAIL");
notification.send("주문이 완료되었습니다.");
```

구조가 단순해 실무에서 가장 자주 쓰이지만, 새로운 알림 타입이 추가될 때마다 `NotificationFactory` 내부의 `switch` 문을 수정해야 한다는 한계가 남아 있습니다.

### 3) Factory Method Pattern (팩토리 메서드 패턴)

생성 자체를 추상 메서드(`createNotification()`)로 열어두고, 각 채널별 서브클래스가 어떤 객체를 만들지 결정하도록 위임합니다.

```java
// Creator (추상 클래스)
public abstract class NotificationSender {

    // 공통 비즈니스 흐름 (Template Method와 함께 자주 사용됨)
    public void notifyUser(String message) {
        Notification notification = createNotification();
        System.out.println("알림 발송 로그 기록 시작");
        notification.send(message);
    }

    // Factory Method: 실제 생성은 서브클래스에 위임
    protected abstract Notification createNotification();
}

// ConcreteCreator 1
public class EmailNotificationSender extends NotificationSender {
    @Override
    protected Notification createNotification() {
        return new EmailNotification();
    }
}

// ConcreteCreator 2
public class SmsNotificationSender extends NotificationSender {
    @Override
    protected Notification createNotification() {
        return new SmsNotification();
    }
}
```

클라이언트는 추상 타입(`NotificationSender`)에 의존해 실행합니다.

```java
NotificationSender sender = new EmailNotificationSender();
sender.notifyUser("비밀번호가 변경되었습니다.");
// 출력:
// 알림 발송 로그 기록 시작
// [EMAIL] 발송: 비밀번호가 변경되었습니다.
```

추후 푸시 알림을 추가할 때도 기존 `EmailNotificationSender`나 `NotificationSender`를 수정하지 않고 `PushNotification`과 `PushNotificationSender`만 새로 추가하면 되므로 **OCP(개방-폐쇄 원칙)**를 만족합니다.

### 4) Abstract Factory Pattern (추상 팩토리 패턴)

단일 객체가 아니라 **서로 궁합이 맞아야 하는 여러 객체의 묶음(제품군)**을 한 번에 생성해야 할 때 사용합니다. 예를 들어 국내 결제(국내 PG + 현금영수증)와 해외 결제(Stripe + 영문 인보이스)처럼 **결제 처리기와 영수증 발급기가 항상 같은 제품군으로 묶여야 하는 상황**에 적합합니다.

```java
// Product Family 인터페이스
public interface PaymentProcessor {
    void pay(int amount);
}

public interface ReceiptGenerator {
    void issue(int amount);
}

// Abstract Factory
public interface PaymentFactory {
    PaymentProcessor createProcessor();
    ReceiptGenerator createReceiptGenerator();
}

// Concrete Factory 1: 국내 결제 제품군
public class DomesticPaymentFactory implements PaymentFactory {
    @Override
    public PaymentProcessor createProcessor() {
        return amount -> System.out.println("[국내 PG] 결제 승인: " + amount + "원");
    }

    @Override
    public ReceiptGenerator createReceiptGenerator() {
        return amount -> System.out.println("[현금영수증] 발급 완료: " + amount + "원");
    }
}

// Concrete Factory 2: 해외 결제 제품군
public class GlobalPaymentFactory implements PaymentFactory {
    @Override
    public PaymentProcessor createProcessor() {
        return amount -> System.out.println("[Stripe] 결제 승인: $" + amount);
    }

    @Override
    public ReceiptGenerator createReceiptGenerator() {
        return amount -> System.out.println("[Invoice] 영문 영수증 발급 완료: $" + amount);
    }
}
```

클라이언트(`OrderCheckoutService`)는 `PaymentFactory` 하나만 주입받으면 서로 호환되는 결제 처리기와 영수증 발급기를 안전하게 조합해 사용할 수 있습니다.

```java
public class OrderCheckoutService {
    private final PaymentProcessor processor;
    private final ReceiptGenerator receiptGenerator;

    public OrderCheckoutService(PaymentFactory factory) {
        this.processor = factory.createProcessor();
        this.receiptGenerator = factory.createReceiptGenerator();
    }

    public void checkout(int amount) {
        processor.pay(amount);
        receiptGenerator.issue(amount);
    }
}
```

---

## 4. 장단점 및 실무 주의사항

### 장점

1. **결합도 감소 및 DIP 준수**: 클라이언트는 구체 클래스의 이름이나 생성자 파라미터 구성을 몰라도 인터페이스만으로 로직을 작성할 수 있습니다.
2. **객체 생성 로직의 중앙화**: 복잡한 초기화 과정(설정값 주입, 유효성 검증, 인스턴스 캐싱·풀링 등)을 팩토리 내부에 캡슐화해 코드 중복을 제거합니다.
3. **유연한 확장성(OCP)**: Factory Method와 Abstract Factory를 사용하면 새로운 구현체나 제품군을 추가할 때 기존 비즈니스 로직을 거의 수정하지 않아도 됩니다.

### 단점 및 실무 주의사항

1. **클래스 수 증가와 과도한 추상화(Over-engineering)**
   - 제품 종류가 2~3개로 고정되어 있고 생성 로직도 단순한데 무리하게 Factory Method나 Abstract Factory를 도입하면 인터페이스와 서브클래스만 불어나 코드 추적이 어려워집니다.
2. **Abstract Factory의 제품 종류 추가 부담**
   - 새로운 '제품군'(예: `CryptoPaymentFactory`)을 추가하는 것은 쉽지만, 기존 제품군에 새로운 '제품 종류'(예: `RefundProcessor` 추가)를 넣으려면 `PaymentFactory` 인터페이스와 모든 구체 팩토리 클래스를 함께 수정해야 합니다.
3. **Spring DI 환경에서의 역할 중복**
   - Spring에서는 IoC 컨테이너(`BeanFactory`)와 의존성 주입(DI)이 이미 객체 생성과 조립을 담당하므로, 모든 서비스나 컴포넌트에 별도 팩토리를 만들 필요는 없습니다.
   - 다만 **요청 파라미터에 따라 런타임에 구현체를 동적으로 선택**해야 하는 경우에는 `List<Notification>` 또는 `Map<String, Notification>`을 주입받아 팩토리/라우터 빈으로 활용하는 방식이 실무에서 가장 깔끔합니다.

> **처음부터 추상 팩토리로 설계하지 말고, 필요에 따라 점진적으로 진화시키세요**  
> 객체 생성을 캡슐화할 때는 가장 단순한 **정적 팩토리 메서드나 Simple Factory**로 시작하는 것이 좋습니다. 이후 생성 방식의 확장이 잦아져 조건문이 비대해지면 **Factory Method**로, 서로 호환되어야 하는 여러 객체 세트를 일관되게 조립해야 할 때 **Abstract Factory**로 발전시키는 편이 유지보수 비용을 크게 줄여줍니다.
{: .prompt-warning }

---

## 정리

- **Factory Pattern**은 객체 생성 로직을 별도의 팩토리로 캡슐화하여 **클라이언트가 구체 클래스가 아닌 인터페이스에 의존하도록 분리**하는 GoF 생성 패턴 계열입니다.
- 상황에 따라 단일 분기로 생성하는 **Simple Factory**, 서브클래스에 생성을 위임하는 **Factory Method**, 서로 연관된 객체군을 일관되게 생성하는 **Abstract Factory** 중 알맞은 수준을 선택합니다.
- 모든 객체에 무조건 도입하기보다 **런타임에 구현체를 동적으로 결정하거나, 복잡한 초기화·호환 객체군 조립이 필요한 지점**에 적용해 과도한 추상화를 피하는 것이 중요합니다.
