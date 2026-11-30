---
title: "@ExceptionHandler"
description: Spring MVC에서 컨트롤러 예외를 선언적으로 처리하는 @ExceptionHandler의 개념, ExceptionHandlerExceptionResolver 기반 동작 원리, @RestControllerAdvice 전역 처리 패턴, 그리고 실무 주의사항을 정리합니다.
date: 2026-11-30 14:40:00 +0900
categories: [Spring]
tags: [spring, spring-mvc, exception-handler, controller-advice, rest-controller-advice, exception]
mermaid: true
---

## 1. `@ExceptionHandler`란?

`@ExceptionHandler`는 Spring MVC에서 컨트롤러 실행 중 발생한 예외를 **선언적으로 가로채 처리**하기 위한 어노테이션입니다. 특정 예외 타입을 처리할 메서드에 `@ExceptionHandler`를 붙여 두면, 해당 예외가 발생했을 때 컨트롤러의 정상 흐름 대신 예외 처리 메서드가 호출되어 일관된 HTTP 상태 코드와 에러 응답을 반환할 수 있습니다.

컨트롤러 메서드마다 `try-catch`를 직접 작성하면 비즈니스 로직과 예외 응답 생성 코드가 뒤섞여 가독성과 유지보수성이 크게 떨어집니다. `@ExceptionHandler`를 활용하면 정상 처리 로직과 예외 처리 로직을 깔끔하게 분리할 수 있습니다.

> **`@ExceptionHandler`와 `@RestControllerAdvice`의 관계**  
> `@ExceptionHandler`를 일반 `@Controller` / `@RestController` 내부에 선언하면 **해당 컨트롤러에서 발생한 예외만** 처리합니다. 반면 **`@ControllerAdvice`** 또는 **`@RestControllerAdvice`**(`@ControllerAdvice` + `@ResponseBody`) 클래스 안에 선언하면 애플리케이션 **전역(또는 지정한 패키지·어노테이션 범위)의 컨트롤러 예외를 한곳에서 일괄 처리**할 수 있습니다.
{: .prompt-info }

---

## 2. 동작 원리 (`ExceptionHandlerExceptionResolver`)

Spring MVC에서 컨트롤러 실행 도중 예외가 발생하면 `DispatcherServlet`이 이를 잡아 등록된 `HandlerExceptionResolver` 체인에 위임합니다. 이 중 기본 최우선 순위로 동작하는 **`ExceptionHandlerExceptionResolver`**가 `@ExceptionHandler` 메서드를 찾아 실행합니다.

```mermaid
sequenceDiagram
    participant Client as 클라이언트
    participant DS as DispatcherServlet
    participant Ctrl as Controller
    participant Resolver as ExceptionHandlerExceptionResolver
    participant Handler as @ExceptionHandler 메서드

    Client->>DS: 1. HTTP 요청
    DS->>Ctrl: 2. 컨트롤러 메서드 실행
    Ctrl--xDS: 3. 예외 발생 (전파)
    DS->>Resolver: 4. 예외 처리 위임
    Resolver->>Handler: 5. 매칭되는 핸들러 탐색 및 호출
    Handler-->>Resolver: 6. ErrorResponse / ResponseEntity 반환
    Resolver-->>DS: 7. 예외 처리 완료 (응답 직렬화)
    DS-->>Client: 8. 표준 에러 HTTP 응답 반환
```

1. 클라이언트의 요청을 받은 `DispatcherServlet`이 컨트롤러 메서드를 실행합니다.
2. 컨트롤러(또는 하위 서비스·리포지토리)에서 예외가 발생해 `DispatcherServlet`까지 전파됩니다.
3. `DispatcherServlet`은 `HandlerExceptionResolver` 목록을 순회하며, 가장 먼저 `ExceptionHandlerExceptionResolver`에게 처리를 시도합니다.
4. `ExceptionHandlerExceptionResolver`는 **① 예외가 발생한 현재 컨트롤러 내부의 `@ExceptionHandler`**를 먼저 찾고, 없으면 **② 전역 `@ControllerAdvice` / `@RestControllerAdvice`의 `@ExceptionHandler`**를 탐색합니다.
5. 상속 관계에 있는 여러 예외 핸들러가 후보일 경우, 발생한 예외와 **가장 구체적인(가까운 자식) 타입**의 핸들러가 선택되어 실행됩니다.

---

## 3. 사용 방법과 전역 예외 처리 패턴

### 로컬 처리 vs 전역 처리 비교

| 구분 | 컨트롤러 내부 `@ExceptionHandler` | `@RestControllerAdvice` + `@ExceptionHandler` |
| :--- | :--- | :--- |
| **적용 범위** | 선언된 해당 컨트롤러 클래스 한정 | 애플리케이션 전역 (또는 `basePackages`, `assignableTypes` 등으로 제한 가능) |
| **우선순위** | **높음** (전역 핸들러보다 먼저 매칭) | 낮음 (컨트롤러 내부 핸들러가 없을 때 적용) |
| **주 용도** | 특정 컨트롤러에서만 특수한 에러 응답이 필요할 때 | API 전체의 공통 에러 응답 포맷·상태 코드 표준화 |

### 실무 전역 예외 처리 예시

실무에서는 공통 에러 응답 DTO를 정의하고, `@RestControllerAdvice`에서 **도메인 비즈니스 예외 → 입력값 검증 예외(`@Valid`) → 예상치 못한 서버 예외** 순으로 처리하는 패턴이 널리 쓰입니다.

```java
// 1. 공통 에러 응답 DTO
public record ErrorResponse(
        String code,
        String message
) {}
```

```java
// 2. 전역 예외 처리기
@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    // 도메인 비즈니스 예외 처리
    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<ErrorResponse> handleBusinessException(BusinessException e) {
        log.warn("Business exception occurred: code={}, message={}", e.getErrorCode(), e.getMessage());
        ErrorCode errorCode = e.getErrorCode();
        return ResponseEntity
                .status(errorCode.getHttpStatus())
                .body(new ErrorResponse(errorCode.getCode(), errorCode.getMessage()));
    }

    // @Valid / @Validated 요청 본문 검증 실패 처리
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> handleValidationException(MethodArgumentNotValidException e) {
        String message = e.getBindingResult().getFieldErrors().stream()
                .findFirst()
                .map(error -> error.getField() + ": " + error.getDefaultMessage())
                .orElse("잘못된 요청 값입니다.");
        log.warn("Validation failed: {}", message);
        return ResponseEntity
                .badRequest()
                .body(new ErrorResponse("INVALID_INPUT", message));
    }

    // 처리되지 않은 모든 예외의 최후방(Fallback) 처리
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> handleException(Exception e) {
        log.error("Unhandled exception occurred", e);
        return ResponseEntity
                .internalServerError()
                .body(new ErrorResponse("INTERNAL_SERVER_ERROR", "서버 내부 오류가 발생했습니다."));
    }
}
```

- `@ExceptionHandler`의 `value`를 생략하면 메서드 파라미터의 예외 타입으로 자동 추론되지만, 여러 예외를 한 메서드에서 묶어 처리할 때는 `@ExceptionHandler({IllegalArgumentException.class, IllegalStateException.class})`처럼 배열로 명시할 수 있습니다.
- HTTP 상태 코드를 정적으로 고정해도 된다면 `@ResponseStatus(HttpStatus.BAD_REQUEST)`를 함께 쓸 수 있으나, 예외 객체 내부의 상태 코드에 따라 동적으로 응답해야 할 때는 `ResponseEntity`를 반환하는 방식이 훨씬 유연합니다.

> **Spring Boot 3+의 `ProblemDetail`과 `ResponseEntityExceptionHandler`**  
> Spring Framework 6 / Spring Boot 3부터는 HTTP API 에러 응답 표준인 **RFC 9457** 기반의 **`ProblemDetail`** 클래스를 기본 지원합니다. 또한 `GlobalExceptionHandler`가 `ResponseEntityExceptionHandler`를 상속받으면 `HttpRequestMethodNotSupportedException`, `HttpMessageNotReadableException` 등 Spring MVC 기본 예외들을 일관된 형식으로 손쉽게 커스터마이징할 수 있습니다.
{: .prompt-tip }

---

## 4. 실무 주의사항

> **`@ExceptionHandler` 사용 시 자주 겪는 함정**  
> 1. **서블릿 `Filter`와 Spring Security 예외는 잡지 못함**: `@ExceptionHandler`는 `DispatcherServlet` 이후(컨트롤러 계층)에서 발생한 예외만 처리합니다. `DispatcherServlet` 앞단의 서블릿 `Filter`나 Spring Security 인증·인가 단계에서 발생한 예외는 도달하지 않으므로, `AuthenticationEntryPoint`, `AccessDeniedHandler` 또는 별도의 예외 처리 필터에서 다뤄야 합니다.  
> 2. **동일 범위 내 중복 핸들러 선언 불가**: 같은 컨트롤러나 같은 `@RestControllerAdvice` 안에 동일한 예외 타입을 처리하는 `@ExceptionHandler` 메서드를 두 개 이상 선언하면 애플리케이션 구동 시 `IllegalStateException`이 발생합니다.  
> 3. **내부 예외 메시지·스택 트레이스 노출 금지**: `Exception.class` 같은 최후방 핸들러에서 `e.getMessage()`를 그대로 응답에 담으면 SQL 구문, DB 테이블명, 내부 서버 경로 등 민감한 정보가 클라이언트에 노출될 수 있습니다. 상세 원인은 서버 로그(`log.error`)에만 남기고, 클라이언트에는 정제된 메시지만 반환해야 합니다.  
> 4. **4xx와 5xx의 로그 레벨 구분**: 잘못된 파라미터나 리소스 없음(`400`, `404`) 같은 클라이언트 오류까지 모두 `ERROR` 레벨로 기록하면 장애 알림 피로도가 높아져 실제 서버 장애(`500`)를 놓치기 쉽습니다. 예상된 비즈니스·검증 예외는 `WARN` 또는 `INFO`, 예상치 못한 서버 예외는 스택 트레이스와 함께 `ERROR`로 구분하는 것이 좋습니다.  
> 5. **다중 `@ControllerAdvice`의 우선순위 관리**: 전역 예외 처리기가 여러 개 존재하면 `@Order` 어노테이션으로 적용 순서를 명확히 지정해야 합니다. 특히 포괄적인 `Exception.class` 핸들러가 포함된 Advice는 가장 낮은 우선순위(`Ordered.LOWEST_PRECEDENCE`)로 두어야 구체적인 도메인 Advice를 가로채지 않습니다.
{: .prompt-warning }

---

## 정리

- **`@ExceptionHandler`**는 Spring MVC의 `ExceptionHandlerExceptionResolver`를 통해 컨트롤러 계층에서 발생한 예외를 선언적으로 가로채 처리하는 어노테이션입니다.
- 실무에서는 **`@RestControllerAdvice`**와 함께 사용해 도메인 예외, 검증 예외(`MethodArgumentNotValidException`), 미처리 예외(`Exception`)를 일관된 응답 형식으로 중앙 집중 처리하는 것이 표준입니다.
- **서블릿 `Filter`·Spring Security 예외 미포함, 민감 정보 노출 방지, 4xx/5xx 로그 레벨 분리, 다중 Advice 우선순위(`@Order`)**를 함께 챙겨야 안정적인 예외 처리 구조를 유지할 수 있습니다.
