---
title: Template Method Pattern
description: Template Method Pattern(템플릿 메서드 패턴)의 개념과 구조, Hook 메서드, Java 코드 예시, 장단점 및 실무 주의사항을 정리합니다.
date: 2026-12-02 16:42:00 +0900
categories: [Design Pattern]
tags: [template-method-pattern, design-pattern, gof, behavioral-pattern, java, oop]
mermaid: true
---

## 1. Template Method Pattern(템플릿 메서드 패턴)이란?

**Template Method Pattern(템플릿 메서드 패턴)**은 GoF(Gang of Four) 디자인 패턴 중 **행위(Behavioral) 패턴**에 속하며, **상위 추상 클래스에 변하지 않는 알고리즘의 전체 골격(템플릿)을 정의하고, 변하는 세부 단계의 구현은 하위 클래스에 위임하는 패턴**입니다.

실무에서 여러 기능이 **전체적인 실행 순서(뼈대)는 동일하지만, 중간의 특정 단계만 다르게 동작**하는 경우가 자주 발생합니다. 이때 공통 흐름을 매번 복사해 작성하면 중복 코드가 늘어나고, 흐름이 바뀔 때마다 모든 클래스를 수정해야 합니다. 템플릿 메서드 패턴은 **공통 로직은 상위 클래스에 한 번만 작성**하고 **달라지는 부분만 하위 클래스가 재정의(Override)**하도록 분리하여 코드 중복을 제거하고 확장성을 높입니다.

### 기본 클래스 구조

```mermaid
classDiagram
    class AbstractClass {
        <<abstract>>
        +templateMethod() final
        #step1()
        #step2()*
        #hook()
    }

    class ConcreteClassA {
        #step2()
    }

    class ConcreteClassB {
        #step2()
        #hook()
    }

    AbstractClass <|-- ConcreteClassA
    AbstractClass <|-- ConcreteClassB
```

- **`AbstractClass` (추상 클래스)**: 알고리즘의 전체 순서를 정의하는 **템플릿 메서드(`templateMethod()`)**와 공통 단계, 추상 단계, 훅(Hook) 메서드를 선언합니다.
- **`ConcreteClass` (구체 클래스)**: `AbstractClass`를 상속받아 변하는 단계(`step2()`)를 실제로 구현하고, 필요에 따라 훅 메서드(`hook()`)를 선택적으로 재정의합니다.

> **할리우드 원칙(Hollywood Principle)과 제어의 역전(IoC)**  
> 템플릿 메서드 패턴은 **"먼저 연락하지 마세요. 저희가 연락드리겠습니다(Don't call us, we'll call you)"**라는 **할리우드 원칙**을 잘 보여줍니다. 하위 클래스가 상위 클래스를 직접 호출해 흐름을 제어하는 것이 아니라, **상위 클래스의 템플릿 메서드가 전체 흐름을 제어하면서 필요한 시점에 하위 클래스의 메서드를 호출**합니다.
{: .prompt-info }

---

## 2. 템플릿 메서드의 3가지 구성 요소

상위 클래스의 템플릿 메서드 내부는 보통 다음 3가지 성격의 메서드로 구성됩니다.

| 메서드 유형 | 선언 방식 | 역할 | 하위 클래스 재정의 |
| :--- | :--- | :--- | :---: |
| **템플릿 메서드 (Template Method)** | `public final` | 변하지 않는 전체 알고리즘의 실행 순서를 정의 | **금지 (`final`)** |
| **추상 메서드 (Abstract Method)** | `protected abstract` | 하위 클래스마다 반드시 다르게 구현해야 하는 가변 단계 | **필수** |
| **훅 메서드 (Hook Method)** | `protected` (기본/빈 구현) | 기본 동작을 제공하며, 필요할 때만 확장·분기할 수 있는 지점 | **선택** |

```mermaid
flowchart TD
    Start["templateMethod() 호출 (final)"] --> S1["1. 공통 단계 (상위 클래스 구현)"]
    S1 --> S2["2. 추상 단계 (하위 클래스 필수 구현)"]
    S2 --> S3["3. 공통 후처리 (상위 클래스 구현)"]
    S3 --> H{"4. Hook 메서드 조건 확인<br/>(선택적 오버라이딩)"}
    H -- "true (기본값)" --> S4["추가 작업 실행 (예: 알림 발송)"]
    H -- "false" --> End["종료"]
    S4 --> End
```

- **템플릿 메서드에 `final`을 붙이는 이유**: 하위 클래스가 템플릿 메서드 자체를 오버라이딩해 전체 실행 순서를 임의로 바꿔버리면 패턴의 핵심 목적인 "알고리즘 골격 고정"이 깨지기 때문입니다.
- **훅(Hook) 메서드의 활용**: 기본 구현을 비워두어(`{}`) 특정 시점에 추가 로직을 끼워 넣거나, `boolean`을 반환하게 만들어 하위 클래스가 특정 단계의 실행 여부를 제어할 수 있습니다.

---

## 3. 코드로 보는 Template Method Pattern

온라인 커머스에서 결제 수단(신용카드, 계좌이체)에 따라 결제를 처리하는 상황을 예로 들어보겠습니다. 결제 수단은 다르지만 **① 요청 검증 → ② 실제 결제 승인 → ③ 결제 이력 저장 → ④ 알림 발송**이라는 전체 흐름은 동일합니다.

### 1) 적용 전 (중복 코드 발생)

```java
public class CardPaymentService {
    public void process(PaymentRequest request) {
        // 1. 공통 검증
        validate(request);
        // 2. 카드 결제 승인 (가변)
        System.out.println("신용카드 PG사 승인 요청: " + request.getAmount());
        // 3. 공통 이력 저장
        saveHistory(request);
        // 4. 알림 발송
        sendNotification(request);
    }
    // validate, saveHistory, sendNotification 구현...
}

public class BankTransferPaymentService {
    public void process(PaymentRequest request) {
        // 1. 공통 검증 (중복!)
        validate(request);
        // 2. 계좌이체 처리 (가변)
        System.out.println("오픈뱅킹 계좌이체 요청: " + request.getAmount());
        // 3. 공통 이력 저장 (중복!)
        saveHistory(request);
        // 계좌이체는 별도 알림 생략
    }
    // validate, saveHistory 중복 구현...
}
```

결제 수단이 늘어날수록 검증과 이력 저장 코드가 중복되며, 공통 검증 규칙이 하나라도 변경되면 모든 결제 클래스를 일일이 수정해야 합니다.

### 2) 적용 후 (템플릿 메서드 패턴)

변하지 않는 흐름은 `AbstractPaymentProcessor`로 끌어올리고, 결제 승인 방식(`executePayment`)은 추상 메서드로, 알림 발송 여부(`shouldNotify`)는 훅 메서드로 분리합니다.

```java
// 상위 추상 클래스: 전체 결제 흐름(템플릿) 정의
public abstract class AbstractPaymentProcessor {

    // 템플릿 메서드: 하위 클래스가 흐름을 바꾸지 못하도록 final 선언
    public final void process(PaymentRequest request) {
        validate(request);          // 1. 공통 단계
        executePayment(request);    // 2. 추상 단계 (하위 클래스 구현)
        saveHistory(request);       // 3. 공통 단계

        if (shouldNotify()) {       // 4. 훅(Hook) 메서드 (선택적 분기)
            sendNotification(request);
        }
    }

    private void validate(PaymentRequest request) {
        if (request.getAmount() <= 0) {
            throw new IllegalArgumentException("결제 금액은 0보다 커야 합니다.");
        }
    }

    // 하위 클래스가 반드시 구현해야 하는 핵심 가변 단계
    protected abstract void executePayment(PaymentRequest request);

    private void saveHistory(PaymentRequest request) {
        System.out.println("결제 이력 저장 완료: " + request.getOrderId());
    }

    // 훅 메서드: 기본값은 true, 필요 시 하위 클래스에서 재정의
    protected boolean shouldNotify() {
        return true;
    }

    private void sendNotification(PaymentRequest request) {
        System.out.println("결제 완료 알림 발송: " + request.getUserId());
    }
}
```

이제 각 결제 수단은 **자신에게 특화된 부분만 간결하게 구현**하면 됩니다.

```java
// 구체 클래스 1: 신용카드 결제
public class CardPaymentProcessor extends AbstractPaymentProcessor {

    @Override
    protected void executePayment(PaymentRequest request) {
        System.out.println("신용카드 PG사 승인 요청: " + request.getAmount());
    }
}

// 구체 클래스 2: 계좌이체 (훅 메서드 재정의)
public class BankTransferPaymentProcessor extends AbstractPaymentProcessor {

    @Override
    protected void executePayment(PaymentRequest request) {
        System.out.println("오픈뱅킹 계좌이체 요청: " + request.getAmount());
    }

    @Override
    protected boolean shouldNotify() {
        return false; // 계좌이체는 즉시 알림 생략
    }
}
```

클라이언트는 상위 추상 타입에 의존하여 다형적으로 호출합니다.

```java
AbstractPaymentProcessor cardProcessor = new CardPaymentProcessor();
cardProcessor.process(request); // 검증 -> 카드 승인 -> 이력 저장 -> 알림 발송

AbstractPaymentProcessor bankProcessor = new BankTransferPaymentProcessor();
bankProcessor.process(request); // 검증 -> 계좌이체 -> 이력 저장 (알림 생략)
```

---

## 4. 장단점 및 실무 주의사항

### 장점

1. **중복 코드 제거 (DRY)**: 변하지 않는 공통 로직을 상위 클래스 한 곳에 모아 유지보수성을 높입니다.
2. **OCP(개방-폐쇄 원칙) 준수**: 기존 공통 흐름을 수정하지 않고도 새로운 하위 클래스를 추가해 기능을 확장할 수 있습니다.
3. **제어 흐름의 중앙화**: 핵심 프로세스의 실행 순서를 상위 클래스에서 강제하므로 실수로 필수 단계(검증, 로깅, 자원 정리 등)가 누락되는 것을 방지합니다.

### 단점 및 실무 주의사항

1. **상속의 한계와 강한 결합**
   - Java는 단일 상속만 지원하므로 이미 다른 클래스를 상속 중인 클래스에는 적용할 수 없습니다.
   - 상위 추상 클래스의 구조나 시그니처가 변경되면 이를 상속받는 모든 하위 클래스가 영향을 받습니다.
   - 하위 클래스는 상위 클래스의 기능을 쓰지 않더라도 부모 클래스에 종속됩니다.
2. **클래스 수 증가 (Class Explosion)**
   - 변하는 단계가 세분화되거나 조합이 많아질수록, 사소한 차이를 위해 새로운 하위 클래스를 계속 만들어야 합니다.
3. **LSP(리스코프 치환 원칙) 위반 주의**
   - 하위 클래스가 추상 메서드나 훅 메서드를 재정의할 때 상위 클래스가 전제한 계약(예: 예외 규약, 상태 불변식)을 깨뜨리면 전체 템플릿 흐름이 예기치 않게 오작동할 수 있습니다.

> **상속보다 합성(Composition over Inheritance)을 먼저 검토하세요**  
> 템플릿 메서드 패턴은 구현이 직관적이지만 상속에 기반하기 때문에 유연성이 떨어집니다. 만약 추상 메서드가 지나치게 많아지거나, 하위 클래스가 늘어나는 것이 부담스럽거나, 런타임에 동작을 유연하게 바꿔야 한다면 **전략 패턴(Strategy Pattern)**이나 **Java 람다를 활용한 템플릿 콜백 패턴**으로 리팩토링하는 것이 실무에서 훨씬 유리합니다.
{: .prompt-warning }

---

## 정리

- **Template Method Pattern**은 상위 추상 클래스에 **변하지 않는 알고리즘의 골격(`final` 템플릿 메서드)**을 두고, **변하는 단계만 하위 클래스에 위임**하는 GoF 행위 패턴입니다.
- **추상 메서드**로 필수 구현 단계를 강제하고, **훅(Hook) 메서드**로 선택적인 확장 지점을 제공하여 중복 코드를 제거하고 전체 제어 흐름을 중앙에서 일관되게 관리할 수 있습니다.
- 다만 **상속에 따른 강한 결합과 런타임 교체 불가**라는 한계가 있으므로, 변경이 잦거나 유연한 교체가 필요한 경우라면 **상속보다 합성**을 기반으로 한 대안을 함께 고려하는 것이 좋습니다.
