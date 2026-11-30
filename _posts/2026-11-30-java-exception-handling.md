---
title: Java 예외 처리
description: Java의 예외 계층 구조(Error, Checked Exception, Unchecked Exception), 예외 처리 문법(try-catch-finally, try-with-resources, throws), 예외 처리 전략, 그리고 실무 주의사항을 정리합니다.
date: 2026-11-30 11:45:00 +0900
categories: [Java]
tags: [java, exception, try-catch, try-with-resources, checked-exception, unchecked-exception]
mermaid: true
---

## 1. Java 예외(Exception) 계층 구조

Java에서 프로그램 실행 중 발생하는 비정상적인 상황은 모두 최상위 클래스인 **`Throwable`**을 상속합니다. `Throwable`은 크게 시스템 수준의 심각한 오류인 **`Error`**와 애플리케이션 코드에서 다룰 수 있는 **`Exception`**으로 나뉩니다.

```mermaid
flowchart TD
    T["Throwable"]
    E["Error (JVM 시스템 오류)"]
    EX["Exception"]
    CE["Checked Exception (IOException, SQLException 등)"]
    RE["RuntimeException (Unchecked Exception)"]
    RE_EX["NullPointerException, IllegalArgumentException 등"]

    T --> E
    T --> EX
    EX --> CE
    EX --> RE
    RE --> RE_EX
```

### `Error` vs `Checked Exception` vs `Unchecked Exception`

| 구분 | `Error` | `Checked Exception` | `Unchecked Exception` (`RuntimeException`) |
| :--- | :--- | :--- | :--- |
| **발생 원인** | JVM 자원 부족, 메모리 고갈 등 시스템 오류 | 외부 환경 요인(파일, 네트워크, DB 등) | 주로 개발자의 로직 실수나 비즈니스 규칙 위반 |
| **컴파일 시점 검사** | 검사하지 않음 | **반드시 처리 강제** (`try-catch` 또는 `throws`) | 검사하지 않음 |
| **복구 가능성** | 애플리케이션에서 복구 불가 | 호출자가 복구할 수 있는 상황 가정 | 대부분 복구 불가 (호출부 수정 또는 전역 처리) |
| **대표 예시** | `OutOfMemoryError`, `StackOverflowError` | `IOException`, `SQLException`, `ClassNotFoundException` | `NullPointerException`, `IllegalArgumentException`, `IndexOutOfBoundsException` |

> **실무에서의 `Checked` vs `Unchecked` 예외**  
> Java 초기에는 복구 가능한 오류를 명시하기 위해 `Checked Exception`을 적극 권장했으나, 실무에서는 호출 체인 전체에 `throws`가 전파되어 결합도가 높아지고 람다(Stream API)와 함께 쓰기 어렵다는 단점이 큽니다. 따라서 현대 Java 및 Spring 환경에서는 복구할 수 없는 대부분의 예외를 **`Unchecked Exception`(`RuntimeException` 상속)으로 전환해 전역 예외 처리기에서 일괄 처리**하는 방식을 선호합니다.
{: .prompt-info }

---

## 2. Java 예외 처리 문법

### 1) `try-catch-finally`와 Multi-catch

예외가 발생할 수 있는 코드를 `try` 블록에 두고, 발생한 예외를 `catch` 블록에서 처리합니다. `finally` 블록은 예외 발생 여부와 관계없이 항상 실행됩니다.

```java
try {
    processFile("data.txt");
} catch (FileNotFoundException e) {
    // 구체적인(자식) 예외를 먼저 작성해야 함
    log.warn("파일을 찾을 수 없습니다: {}", e.getMessage());
} catch (IOException | IllegalStateException e) {
    // Java 7+ Multi-catch: 서로 상속 관계가 없는 예외를 함께 처리
    log.error("파일 처리 중 오류 발생", e);
} finally {
    // 예외 발생 여부와 무관하게 항상 실행되는 정리 코드
    cleanup();
}
```

- `catch` 블록은 위에서 아래로 순서대로 검사하므로 **자식 예외를 부모 예외보다 먼저 선언**해야 합니다.
- Multi-catch(`|`)를 사용할 때는 상속 관계에 있는 예외(`FileNotFoundException | IOException` 등)를 함께 묶을 수 없습니다.

### 2) `try-with-resources` (자동 자원 해제)

파일 스트림, 소켓, DB 커넥션처럼 사용 후 반드시 닫아야 하는 자원은 Java 7에서 도입된 **`try-with-resources`** 문법을 사용하는 것이 표준입니다. `AutoCloseable` 인터페이스를 구현한 객체를 `try (...)` 괄호 안에 선언하면, 블록이 끝날 때 자동으로 `close()`가 호출됩니다.

```java
public String readFirstLine(Path path) throws IOException {
    try (BufferedReader reader = Files.newBufferedReader(path)) {
        return reader.readLine();
    }
    // 블록 종료 시 reader.close() 자동 호출
}
```

- `finally`에서 직접 `close()`를 호출하면 `null` 체크와 중첩 `try-catch`가 필요해 코드가 장황해집니다.
- `try` 본문과 `close()` 양쪽에서 모두 예외가 발생해도, `try-with-resources`는 본문의 주 예외를 유지하면서 `close()` 예외를 **Suppressed Exception**으로 함께 보존해 디버깅에 유리합니다.

### 3) `throw`와 `throws`

- **`throw`**: 메서드 내부에서 예외 객체를 **직접 생성해 발생**시킬 때 사용합니다.
- **`throws`**: 현재 메서드에서 예외를 처리하지 않고 **호출한 쪽으로 예외 처리를 위임(전파)**할 때 메서드 시그니처에 선언합니다.

```java
public void withdraw(long amount) throws InsufficientBalanceException {
    if (amount <= 0) {
        throw new IllegalArgumentException("출금 금액은 0보다 커야 합니다.");
    }
    if (this.balance < amount) {
        throw new InsufficientBalanceException("잔액이 부족합니다.");
    }
    this.balance -= amount;
}
```

---

## 3. 실무 예외 처리 전략

예외를 마주했을 때 처리하는 방식은 크게 세 가지 전략으로 나뉩니다.

1. **예외 복구(Recovery)**: 예외 상황을 파악하고 정상 흐름으로 되돌리는 방식입니다. 외부 API 일시 장애 시 재시도(Retry)하거나, 캐시 조회 실패 시 DB 조회로 대체(Fallback)하는 사례가 대표적입니다.
2. **예외 회피(Avoidance)**: 현재 계층에서 직접 처리하지 않고 `throws`를 통해 처리 책임을 가진 상위 계층으로 위임합니다.
3. **예외 전환(Translation)**: 저수준의 기술 예외(`SQLException`, `IOException` 등)를 도메인 의미를 담은 **커스텀 비즈니스 예외**로 감싸서 던집니다.

### 커스텀 예외와 예외 전환 예시

```java
// 1. 도메인 의미를 담은 Unchecked 커스텀 예외 정의
public class OrderExportException extends RuntimeException {
    public OrderExportException(String message, Throwable cause) {
        super(message, cause);
    }
}

// 2. 저수준 Checked Exception을 도메인 예외로 전환
public void exportOrder(Order order, Path targetPath) {
    try (BufferedWriter writer = Files.newBufferedWriter(targetPath)) {
        writer.write(order.toCsvRow());
    } catch (IOException e) {
        // 원인 예외(e)를 함께 전달하여 스택 트레이스 보존
        throw new OrderExportException(
                "주문 내역 파일 내보내기에 실패했습니다. orderId=" + order.getId(), e
        );
    }
}
```

> **예외 전환 시 원인 예외(`cause`)를 반드시 전달하세요**  
> `throw new OrderExportException("실패했습니다.");`처럼 원본 예외(`e`)를 누락하면, 장애 분석 시 근본 원인(Root Cause)의 스택 트레이스가 완전히 사라집니다. 예외를 감싸서 다시 던질 때는 항상 **`super(message, cause)`** 생성자를 통해 원본 예외를 함께 체이닝해야 합니다.
{: .prompt-tip }

---

## 4. 실무 주의사항

> **Java 예외 처리 시 자주 겪는 함정**  
> 1. **빈 `catch` 블록으로 예외 삼키기(Swallowing)**: 예외를 잡고 아무 로그도 남기지 않거나 무시하면 장애가 조용히 묻혀 원인 추적이 매우 어려워집니다. 의도적으로 무시해야 하는 극소수의 경우가 아니라면 반드시 로깅하거나 적절히 전파해야 합니다.  
> 2. **포괄적인 `catch (Exception e)` 남용**: 최상위 `Exception`을 무분별하게 잡으면 예상치 못한 `NullPointerException` 같은 프로그래밍 버그까지 함께 덮어버립니다. 복구할 수 있는 구체적인 예외 타입만 잡는 것이 원칙입니다.  
> 3. **`e.printStackTrace()` 직접 사용 지양**: `printStackTrace()`는 표준 에러(`System.err`)로 직접 출력되어 로그 레벨 관리나 로그 파일 수집이 어렵고, 대량 발생 시 I/O 병목을 유발할 수 있습니다. 실무에서는 SLF4J 등 로깅 프레임워크(`log.error("메시지", e)`)를 사용해야 합니다.  
> 4. **예외를 정상 제어 흐름(Control Flow)으로 사용 지양**: 예외 객체 생성 시 현재 스레드의 스택 트레이스를 수집하는 비용이 발생합니다. 조건문(`if`)이나 `Optional`로 자연스럽게 표현할 수 있는 정상 분기에는 예외를 사용하지 않아야 합니다.  
> 5. **`finally` 블록에서 `return`이나 예외 발생 지양**: `finally` 안에서 값을 반환하거나 새로운 예외를 던지면, `try` 블록에서 발생한 원래 예외나 반환값이 덮어씌워져 사라집니다.
{: .prompt-warning }

---

## 정리

- Java의 예외는 `Throwable` 아래 **`Error`(복구 불가 시스템 오류)**, **`Checked Exception`(컴파일 시 처리 강제)**, **`Unchecked Exception`(`RuntimeException`, 런타임 오류)**으로 구분됩니다.
- 자원 해제가 필요한 코드는 `finally` 대신 **`try-with-resources`**를 사용해 누수를 방지하고 `Suppressed Exception`까지 안전하게 보존하는 것이 표준입니다.
- 실무에서는 저수준 예외를 의미 있는 **Unchecked 커스텀 예외로 전환(원인 예외 `cause` 포함)**하고, **빈 `catch` 블록·`printStackTrace()`·제어 흐름용 예외 남용**을 피하는 것이 중요합니다.
