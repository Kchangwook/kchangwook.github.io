---
title: 객체지향 프로그래밍 5원칙 (SOLID)
description: 객체지향 설계 5원칙인 SOLID(SRP, OCP, LSP, ISP, DIP)의 개념, Java 코드 예시(적용 전후 비교), 원칙 간 관계, 그리고 실무 적용 시 주의사항을 정리합니다.
date: 2026-12-02 11:27:00 +0900
categories: [OOP]
tags: [solid, oop, srp, ocp, lsp, isp, dip, design-principle, architecture]
---

## 1. SOLID 원칙이란?

**SOLID**는 로버트 C. 마틴(Robert C. Martin, Uncle Bob)이 정리한 **객체지향 설계의 5가지 핵심 원칙**의 앞 글자를 딴 약어입니다.

시간이 지나 요구사항이 변하더라도 기존 코드의 수정 범위를 최소화하고, 기능을 안전하게 확장할 수 있도록 **높은 응집도(High Cohesion)**와 **낮은 결합도(Low Coupling)**를 달성하는 것이 궁극적인 목표입니다.

| 약자 | 영문명 | 한글명 | 핵심 내용 |
| :--- | :--- | :--- | :--- |
| **S** | Single Responsibility Principle | 단일 책임 원칙 | 하나의 클래스는 변경되어야 할 이유가 오직 하나뿐이어야 한다. |
| **O** | Open-Closed Principle | 개방-폐쇄 원칙 | 확장에는 열려 있고, 기존 코드의 변경에는 닫혀 있어야 한다. |
| **L** | Liskov Substitution Principle | 리스코프 치환 원칙 | 하위 타입은 상위 타입의 규약을 깨뜨리지 않고 대체할 수 있어야 한다. |
| **I** | Interface Segregation Principle | 인터페이스 분리 원칙 | 클라이언트는 자신이 사용하지 않는 메서드에 의존하지 않아야 한다. |
| **D** | Dependency Inversion Principle | 의존관계 역전 원칙 | 구체화가 아닌 추상화(인터페이스)에 의존해야 한다. |

다섯 원칙은 독립적으로 존재하는 것이 아니라 서로 긴밀하게 맞물려 있습니다. 특히 **DIP(추상화에 의존)**와 **LSP(안전한 다형성 보장)**가 지켜질 때 **OCP(기존 코드 변경 없이 확장)**가 자연스럽게 달성됩니다.

---

## 2. SRP (Single Responsibility Principle, 단일 책임 원칙)

> **"하나의 클래스는 변경되어야 할 이유가 오직 하나뿐이어야 한다."**

여기서 말하는 **책임(Responsibility)**은 단순히 "메서드가 하나다"라는 뜻이 아니라 **변경의 축(이해관계자, Actor)**을 의미합니다. 서로 다른 이유로 변경되는 로직이 한 클래스에 섞여 있으면, 한쪽 요구사항을 수정할 때 다른 쪽 기능까지 의도치 않게 영향을 받게 됩니다.

### 적용 전

주문 도메인 로직, 결제 금액 포맷팅, DB 저장 책임이 `OrderService` 한 곳에 모두 섞여 있습니다.

```java
public class OrderService {
    public void createOrder(Order order) {
        // 1. 주문 검증 및 생성 로직 (비즈니스 팀 요구사항)
        if (order.getItems().isEmpty()) {
            throw new IllegalArgumentException("주문 상품이 비어 있습니다.");
        }

        // 2. 영수증 텍스트 포맷팅 (디자인/고객지원 팀 요구사항)
        String receipt = "[영수증] 주문번호: " + order.getId()
                + ", 총액: " + order.getTotalAmount() + "원";
        System.out.println(receipt);

        // 3. DB 저장 (인프라/DB 스키마 변경)
        saveToDatabase(order);
    }

    private void saveToDatabase(Order order) { /* JDBC 저장 로직 */ }
}
```

영수증 출력 형식이 바뀌거나 DB 저장 방식이 바뀌어도 주문 핵심 로직이 들어 있는 `OrderService`를 매번 수정해야 합니다.

### 적용 후

변경의 이유에 따라 책임을 별도 클래스로 분리합니다.

```java
// 주문 영수증 포맷팅 책임
public class ReceiptFormatter {
    public String format(Order order) {
        return "[영수증] 주문번호: " + order.getId()
                + ", 총액: " + order.getTotalAmount() + "원";
    }
}

// 주문 영속성(저장) 책임
public class OrderRepository {
    public void save(Order order) { /* DB 저장 로직 */ }
}

// 주문 흐름 조율 및 검증 책임
public class OrderService {
    private final OrderRepository orderRepository;
    private final ReceiptFormatter receiptFormatter;

    public OrderService(OrderRepository orderRepository, ReceiptFormatter receiptFormatter) {
        this.orderRepository = orderRepository;
        this.receiptFormatter = receiptFormatter;
    }

    public void createOrder(Order order) {
        if (order.getItems().isEmpty()) {
            throw new IllegalArgumentException("주문 상품이 비어 있습니다.");
        }
        orderRepository.save(order);
        String receipt = receiptFormatter.format(order);
        System.out.println(receipt);
    }
}
```

> **SRP에 대한 흔한 오해**  
> SRP는 "클래스가 단 하나의 메서드만 가져야 한다"는 원칙이 아닙니다. 예를 들어 `OrderRepository` 안에 `save()`, `findById()`, `delete()`가 함께 있더라도, 모두 **주문 데이터의 영속성 관리**라는 동일한 변경 이유를 공유한다면 SRP를 잘 지키고 있는 것입니다.
{: .prompt-info }

---

## 3. OCP (Open-Closed Principle, 개방-폐쇄 원칙)

> **"소프트웨어 요소는 확장에는 열려 있어야 하고, 변경에는 닫혀 있어야 한다."**

새로운 기능이나 정책을 추가할 때 **기존에 잘 동작하던 코드를 수정하지 않고**, 새로운 코드를 추가(확장)하는 것만으로 요구사항을 반영할 수 있어야 한다는 원칙입니다. 객체지향에서는 **추상화(인터페이스)와 다형성**을 통해 OCP를 구현합니다.

### 적용 전

새로운 할인 정책이 추가될 때마다 `DiscountService`의 `if-else` 분기문을 계속 수정해야 합니다.

```java
public class DiscountService {
    public int calculateDiscount(String policyType, int price) {
        if ("FIXED".equals(policyType)) {
            return 1000;
        } else if ("RATE".equals(policyType)) {
            return (int) (price * 0.1);
        }
        // VIP 할인, 쿠폰 할인이 추가될 때마다 기존 코드를 수정해야 함
        return 0;
    }
}
```

### 적용 후

할인 계산이라는 변하는 부분을 `DiscountPolicy` 인터페이스로 추상화합니다.

```java
// 변하지 않는 추상화
public interface DiscountPolicy {
    int calculate(int price);
}

// 구체적인 할인 정책들 (확장 영역)
public class FixedDiscountPolicy implements DiscountPolicy {
    @Override
    public int calculate(int price) {
        return 1000;
    }
}

public class RateDiscountPolicy implements DiscountPolicy {
    @Override
    public int calculate(int price) {
        return (int) (price * 0.1);
    }
}

// 기존 코드를 수정하지 않고도 새로운 정책을 수용 가능
public class DiscountService {
    public int applyDiscount(DiscountPolicy policy, int price) {
        return price - policy.calculate(price);
    }
}
```

이제 `VipDiscountPolicy`를 새로 추가하더라도 `DiscountService` 코드는 단 한 줄도 수정할 필요가 없습니다.

> **디자인 패턴과 OCP**  
> 전략 패턴(Strategy Pattern), 템플릿 메서드 패턴(Template Method Pattern), 데코레이터 패턴(Decorator Pattern) 등 많은 GoF 디자인 패턴이 바로 이 OCP를 체계적으로 실현하기 위한 구조입니다.
{: .prompt-tip }

---

## 4. LSP (Liskov Substitution Principle, 리스코프 치환 원칙)

> **"프로그램의 객체는 프로그램의 정확성을 깨뜨리지 않으면서 하위 타입의 인스턴스로 바꿀 수 있어야 한다."**

바바라 리스코프(Barbara Liskov)가 제안한 원칙으로, 상위 타입(부모 클래스 또는 인터페이스)을 사용하는 코드에 하위 타입(자식 클래스 또는 구현체)을 대신 넣더라도 **클라이언트가 기대하는 행위 규약(계약)이 깨지지 않아야 한다**는 뜻입니다.

단순히 문법적으로 컴파일이 통과하는 수준이 아니라, **의미적·행위적 호환성**을 지켜야 합니다.

### 적용 전 (대표적인 위반 사례: 직사각형과 정사각형)

수학적으로는 "정사각형은 직사각형이다(IS-A)"가 성립하지만, 가변 상태를 가진 객체지향 코드에서는 규약이 깨집니다.

```java
public class Rectangle {
    protected int width;
    protected int height;

    public void setWidth(int width) { this.width = width; }
    public void setHeight(int height) { this.height = height; }
    public int getArea() { return width * height; }
}

public class Square extends Rectangle {
    @Override
    public void setWidth(int width) {
        this.width = width;
        this.height = width; // 가로를 바꾸면 세로도 강제로 변경됨
    }

    @Override
    public void setHeight(int height) {
        this.width = height;
        this.height = height;
    }
}
```

```java
// 클라이언트는 Rectangle 규약(가로와 세로가 독립적)을 기대함
public void resizeAndVerify(Rectangle rectangle) {
    rectangle.setWidth(5);
    rectangle.setHeight(10);
    // Rectangle이면 50을 기대하지만, Square가 들어오면 100이 되어 계약 위반!
    assert rectangle.getArea() == 50;
}
```

이 외에도 인터페이스를 구현하면서 특정 메서드에 `throw new UnsupportedOperationException()`을 던지거나, 클라이언트가 `instanceof`로 하위 타입을 검사해 분기 처리해야 한다면 LSP 위반 신호입니다.

### 적용 후

상위 타입과 하위 타입의 행위 계약이 다르다면 억지로 상속하지 않고, 공통 규약만 추상화(`Shape`)로 분리합니다.

```java
public interface Shape {
    int getArea();
}

public class Rectangle implements Shape {
    private final int width;
    private final int height;

    public Rectangle(int width, int height) {
        this.width = width;
        this.height = height;
    }

    @Override
    public int getArea() { return width * height; }
}

public class Square implements Shape {
    private final int side;

    public Square(int side) {
        this.side = side;
    }

    @Override
    public int getArea() { return side * side; }
}
```

> **코드 재사용만을 위한 상속을 피하세요**  
> 단순히 부모 클래스의 필드나 메서드를 재사용하려는 목적으로 `extends`를 사용하면 LSP 위반과 강한 결합으로 이어지기 쉽습니다. 행위적 IS-A 관계가 명확하지 않다면 **상속(Inheritance)보다 조합(Composition)**을 우선 고려하는 것이 안전합니다.
{: .prompt-warning }

---

## 5. ISP (Interface Segregation Principle, 인터페이스 분리 원칙)

> **"클라이언트는 자신이 사용하지 않는 메서드에 의존 관계를 맺으면 안 된다."**

거대한 범용 인터페이스 하나(Fat Interface)를 여러 클라이언트가 함께 쓰게 되면, 어떤 메서드가 변경될 때 그 메서드를 쓰지도 않는 구현체와 클라이언트까지 함께 영향을 받습니다. 따라서 **클라이언트 관점에 맞춰 인터페이스를 역할 단위로 잘게 분리**해야 합니다.

### 적용 전

복합기 인터페이스 하나에 인쇄, 스캔, 팩스 기능을 모두 넣어두었습니다.

```java
public interface MultiFunctionDevice {
    void print(String document);
    void scan(String document);
    void fax(String document);
}

// 인쇄만 지원하는 보급형 프린터가 스캔/팩스 구현을 강요받음
public class SimplePrinter implements MultiFunctionDevice {
    @Override
    public void print(String document) {
        System.out.println("인쇄: " + document);
    }

    @Override
    public void scan(String document) {
        throw new UnsupportedOperationException("스캔을 지원하지 않습니다.");
    }

    @Override
    public void fax(String document) {
        throw new UnsupportedOperationException("팩스를 지원하지 않습니다.");
    }
}
```

`SimplePrinter`는 지원하지도 않는 메서드를 억지로 구현해야 하며, 결과적으로 **LSP 위반**까지 유발합니다.

### 적용 후

기능별 인터페이스로 분리하고, 각 기기는 자신이 지원하는 인터페이스만 선택적으로 구현합니다.

```java
public interface Printer {
    void print(String document);
}

public interface Scanner {
    void scan(String document);
}

public interface Fax {
    void fax(String document);
}

public class SimplePrinter implements Printer {
    @Override
    public void print(String document) {
        System.out.println("인쇄: " + document);
    }
}

public class OfficeAllInOne implements Printer, Scanner, Fax {
    @Override
    public void print(String document) { /* 인쇄 */ }

    @Override
    public void scan(String document) { /* 스캔 */ }

    @Override
    public void fax(String document) { /* 팩스 */ }
}
```

- **SRP vs ISP**: SRP가 **클래스(구현체) 내부의 책임**을 변경 축 기준으로 나누는 원칙이라면, ISP는 **외부에 노출되는 인터페이스**를 클라이언트 관점의 역할별로 나누는 원칙입니다.

---

## 6. DIP (Dependency Inversion Principle, 의존관계 역전 원칙)

> **"고수준 모듈은 저수준 모듈에 의존해서는 안 되며, 둘 다 추상화에 의존해야 한다."**

- **고수준 모듈**: 핵심 비즈니스 정책과 흐름을 담당하는 모듈 (예: `OrderService`)
- **저수준 모듈**: 외부 API 연동, DB 접근, 파일 I/O 등 구체적인 기술 구현을 담당하는 모듈 (예: `TossPaymentGateway`, `MySqlOrderRepository`)

고수준 모듈이 저수준 구현 클래스에 직접 의존하면, 외부 결제사나 DB 기술이 바뀔 때마다 핵심 비즈니스 코드까지 함께 수정해야 합니다. 양쪽 모두 **추상화(인터페이스)**에 의존하도록 방향을 뒤집으면(역전시키면) 핵심 로직을 기술 세부사항으로부터 보호할 수 있습니다.

### 적용 전

`OrderService`가 구체 구현체인 `TossPaymentGateway`를 직접 생성해 의존합니다.

```java
public class TossPaymentGateway {
    public void pay(int amount) { /* 토스 결제 API 호출 */ }
}

public class OrderService {
    // 저수준 구체 클래스에 강하게 결합
    private final TossPaymentGateway paymentGateway = new TossPaymentGateway();

    public void checkout(int amount) {
        paymentGateway.pay(amount);
    }
}
```

### 적용 후

`PaymentGateway` 인터페이스를 두고, 구체 구현체는 생성자를 통해 외부에서 주입받습니다(**DI, 의존성 주입**).

```java
// 추상화 (고수준 모듈 쪽에서 정의하고 소유)
public interface PaymentGateway {
    void pay(int amount);
}

// 저수준 구현체
public class TossPaymentGateway implements PaymentGateway {
    @Override
    public void pay(int amount) { /* 토스 결제 API 호출 */ }
}

// 고수준 모듈은 인터페이스에만 의존
public class OrderService {
    private final PaymentGateway paymentGateway;

    public OrderService(PaymentGateway paymentGateway) {
        this.paymentGateway = paymentGateway;
    }

    public void checkout(int amount) {
        paymentGateway.pay(amount);
    }
}
```

이제 결제사를 카카오페이로 교체하거나 단위 테스트에서 가짜(Mock/Fake) 결제 객체를 주입하더라도 `OrderService` 코드는 전혀 수정하지 않아도 됩니다.

> **DIP와 DI(의존성 주입)의 관계**  
> **DIP**는 "추상화에 의존하라"는 **설계 원칙**이고, **DI(Dependency Injection)**는 그 추상화에 어떤 구체 구현체를 연결할지 외부(생성자, IoC 컨테이너 등)에서 주입해 주는 **구현 기법**입니다. 둘을 함께 적용할 때 비로소 느슨한 결합과 높은 테스트 용이성을 얻을 수 있습니다.
{: .prompt-info }

---

## 7. 실무 적용 시 주의사항

SOLID 원칙은 강력한 설계 나침반이지만, 모든 코드에 기계적으로 적용하면 오히려 생산성과 가독성이 떨어질 수 있습니다.

1. **과도한 추상화(Over-engineering) 경계**
   - 구현체가 앞으로도 하나뿐일 가능성이 높은 단순 클래스마다 기계적으로 `FooService` / `FooServiceImpl` 인터페이스를 만들면, 파일 수만 늘어나고 코드 탐색(Jump to Definition) 비용만 커집니다.
   - **YAGNI(You Aren't Gonna Need It)**, **KISS(Keep It Simple, Stupid)** 원칙과 균형을 맞추어, 실제 변경이나 다형성 확장이 예상되는 경계(외부 연동, 결제·알림 정책, 저장소 등)에 우선 적용하는 것이 실용적입니다.
2. **예측 기반 설계보다 점진적 리팩토링**
   - 처음부터 미래의 모든 변경 축을 완벽히 예측해 추상화하기는 어렵습니다. 잘못된 추상화는 추상화가 없는 것보다 유지보수 비용이 더 큽니다.
   - 우선 단순하고 명확하게 구현한 뒤, **실제로 두 번째 구현체나 새로운 변경 요구가 등장하는 시점**에 OCP·DIP를 적용해 리팩토링하는 편이 안전합니다.
3. **지나친 클래스 파편화 주의**
   - SRP와 ISP를 극단적으로 해석해 3~5줄짜리 클래스와 인터페이스를 수십 개로 쪼개면 전체 비즈니스 흐름을 한눈에 파악하기 어려워집니다.
   - 분리의 기준은 "코드 줄 수"가 아니라 **"함께 변하는 것은 모으고, 다르게 변하는 것은 나눈다"**는 응집도의 관점이어야 합니다.

> **SOLID는 '법칙'이 아니라 '트레이드오프를 판단하는 기준'입니다**  
> SOLID의 목적은 원칙 자체를 만족시키는 것이 아니라 **소프트웨어의 변경 비용을 낮추는 것**입니다. 원칙을 적용했을 때 코드가 더 단순해지고 테스트·확장이 쉬워지는지 항상 되물으며 적정선을 찾는 것이 중요합니다.
{: .prompt-warning }

---

## 정리

- **SRP(단일 책임 원칙)**: 클래스가 변경되어야 할 이유(책임)를 하나로 유지해 변경의 파급 범위를 줄입니다.
- **OCP(개방-폐쇄 원칙)**: 추상화와 다형성을 활용해 기존 코드를 수정하지 않고 새로운 기능을 확장할 수 있게 합니다.
- **LSP(리스코프 치환 원칙)**: 하위 타입이 상위 타입의 행위 규약을 지키도록 설계해 안전한 다형성을 보장합니다.
- **ISP(인터페이스 분리 원칙)**: 클라이언트가 사용하지 않는 메서드에 의존하지 않도록 인터페이스를 역할별로 분리합니다.
- **DIP(의존관계 역전 원칙)**: 고수준 비즈니스 로직이 저수준 구현이 아닌 추상화에 의존하도록 역전시켜 결합도를 낮춥니다.
- 실무에서는 모든 곳에 기계적으로 적용하기보다, **실제 변경이 발생하는 지점을 중심으로 점진적으로 추상화를 도입**하는 균형 감각이 중요합니다.
