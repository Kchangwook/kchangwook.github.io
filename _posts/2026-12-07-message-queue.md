---
title: Message Queue
description: Message Queue(메시지 큐)의 개념과 동작 원리, 도입 목적, 메시징 모델(Point-to-Point vs Pub/Sub), 그리고 실무 도입 시 고려사항을 정리합니다.
date: 2026-12-07 14:47:00 +0900
categories: [Infra]
tags: [message-queue, mq, async, pub-sub, dlq, msa, infra]
mermaid: true
---

## 1. Message Queue(메시지 큐)란?

**Message Queue(메시지 큐, MQ)**는 프로세스나 서비스 간에 데이터를 **비동기(Asynchronous)**로 주고받기 위해, 중간에서 메시지(작업 요청 또는 이벤트 데이터)를 임시 저장하고 전달해 주는 **미들웨어(버퍼)**입니다.

기본적으로 다음 세 가지 구성 요소로 동작합니다.

- **Producer (생산자)**: 처리해야 할 작업이나 발생한 이벤트를 메시지 형태로 생성해 큐에 전송하는 서비스
- **Queue / Broker (메시지 큐 / 브로커)**: Producer가 보낸 메시지를 안전하게 보관하고, 적절한 Consumer에게 라우팅·전달하는 중개자
- **Consumer (소비자)**: 큐에서 메시지를 가져와 실제 비즈니스 로직을 수행하는 서비스

### 동기 직접 호출 vs Message Queue 적용 비교

예를 들어 사용자가 주문을 완료했을 때 결제 처리, 재고 차감, 이메일 알림 발송을 수행해야 하는 상황을 생각해 보겠습니다.

```mermaid
flowchart LR
    subgraph Sync["동기 직접 호출 (Sync)"]
        U1["Client"] --> O1["Order Service"]
        O1 -->|"1. 요청/대기"| I1["Inventory Service"]
        O1 -->|"2. 요청/대기"| N1["Notification Service"]
    end

    subgraph Async["Message Queue 적용 (Async)"]
        U2["Client"] --> O2["Order Service (Producer)"]
        O2 -->|"메시지 발행 후 즉시 응답"| MQ["Message Queue (Broker)"]
        MQ -->|"비동기 소비"| I2["Inventory Consumer"]
        MQ -->|"비동기 소비"| N2["Notification Consumer"]
    end
```

- **동기 직접 호출**: 주문 서비스가 알림 서비스의 응답을 받을 때까지 대기해야 합니다. 만약 외부 메일 서버가 느려지거나 장애가 나면 주문 API 전체가 지연되거나 실패합니다.
- **Message Queue 적용**: 주문 서비스는 "주문이 완료되었다"는 메시지만 큐에 넣고 사용자에게 즉시 응답을 반환합니다. 이후 알림 서비스와 재고 서비스가 각자의 속도에 맞춰 메시지를 비동기로 처리합니다.

> **Message Broker vs Event Streaming 플랫폼**  
> 전통적인 Message Queue(RabbitMQ, AWS SQS 등)는 Consumer가 메시지를 처리하고 확인 응답(ACK)을 보내면 **큐에서 메시지가 삭제되는 작업 큐** 성격이 강합니다. 반면 Apache Kafka 같은 **분산 로그 기반 이벤트 스트리밍 플랫폼**은 메시지를 디스크에 일정 기간(Retention) 보관하므로, 여러 Consumer 그룹이 독립적인 오프셋(Offset)으로 같은 데이터를 읽거나 과거 데이터를 재처리(Replay)할 수 있습니다.
{: .prompt-info }

---

## 2. Message Queue를 사용하는 이유

Message Queue는 단순히 "비동기로 처리한다"를 넘어 분산 시스템과 마이크로서비스 아키텍처(MSA)의 안정성을 높이는 핵심 역할을 합니다.

1. **응답 시간 단축 (비동기 처리)**
   - 이메일·푸시 발송, 동영상 인코딩, 대용량 리포트 생성처럼 시간이 오래 걸리지만 사용자에게 즉시 결과를 보여줄 필요가 없는 작업을 백그라운드로 위임해 API 응답 속도를 크게 개선합니다.
2. **서비스 간 결합도 감소 (Decoupling)**
   - Producer는 Consumer의 IP, 포트, 내부 구현, 심지어 Consumer가 몇 대인지조차 알 필요가 없습니다. 오직 약속된 메시지 포맷(계약)과 큐에만 의존하므로 서비스별 독립 배포와 확장이 쉬워집니다.
3. **트래픽 급증 완화 (Traffic Buffering / Load Leveling)**
   - 선착순 이벤트나 프로모션으로 요청이 순간적으로 평소의 수십 배로 폭주하더라도, 큐가 앞단에서 요청을 완충(Buffer)해 줍니다. Consumer는 자신이 감당할 수 있는 속도로만 메시지를 꺼내 처리하므로 DB나 하위 서버가 과부하로 다운되는 것을 막을 수 있습니다.
4. **장애 격리 및 복원력 (Fault Tolerance)**
   - Consumer 서버에 장애가 발생하거나 배포를 위해 일시 중단되더라도 메시지는 큐에 안전하게 보관됩니다. Consumer가 복구되면 쌓여 있던 메시지를 이어서 처리하므로 데이터 유실을 방지할 수 있습니다.
5. **유연한 확장성 (Scalability)**
   - 특정 작업의 처리량이 부족해지면 Producer 코드를 수정하지 않고 Consumer 인스턴스만 수평 확장(Scale-out)해 병렬 처리 성능을 쉽게 끌어올릴 수 있습니다.

---

## 3. 주요 메시징 모델

Message Queue에서 메시지를 전달하는 방식은 크게 **Point-to-Point** 모델과 **Publish / Subscribe(Pub/Sub)** 모델로 나뉩니다.

```mermaid
flowchart LR
    subgraph P2P["Point-to-Point (Queue 모델)"]
        P1["Producer"] --> Q["Queue"]
        Q -->|"메시지 1"| C1["Consumer A"]
        Q -->|"메시지 2"| C2["Consumer B"]
    end

    subgraph PubSub["Publish / Subscribe (Topic 모델)"]
        P2["Publisher"] --> T["Topic / Exchange"]
        T -->|"사본 전달"| S1["Subscriber 1 (알림)"]
        T -->|"사본 전달"| S2["Subscriber 2 (정산)"]
        T -->|"사본 전달"| S3["Subscriber 3 (분석)"]
    end
```

### 1) Point-to-Point (Queue 모델)

- 하나의 메시지는 오직 **단 하나의 Consumer**에게만 전달되어 처리됩니다.
- 여러 Consumer가 같은 큐를 구독하는 경우, 메시지가 분배되어 병렬로 처리되는 **Competing Consumers(경쟁 소비자)** 구조로 동작합니다.
- **적합한 상황**: 결제 처리, 이메일 발송, 이미지 썸네일 생성 등 **하나의 작업을 여러 서버가 중복 처리하면 안 되는 경우**

### 2) Publish / Subscribe (Pub/Sub 모델)

- Publisher가 특정 **Topic**(또는 RabbitMQ의 Exchange)에 메시지를 발행하면, 해당 토픽을 구독 중인 **모든 Subscriber(또는 Consumer Group)**에게 메시지가 전파됩니다.
- 새로운 후속 처리 서비스가 필요할 때 기존 Publisher를 수정하지 않고 새 Subscriber만 토픽에 붙이면 됩니다.
- **적합한 상황**: "주문 완료" 이벤트를 재고 차감, 알림 발송, 포인트 적립, 실시간 데이터 분석 서비스가 동시에 수신해야 하는 **MSA 이벤트 기반 아키텍처(EDA)**

| 구분 | Point-to-Point (Queue) | Publish / Subscribe (Topic) |
| :--- | :--- | :--- |
| **메시지 수신 대상** | 여러 Consumer 중 **1개만** 소비 | 토픽을 구독하는 **모든** Subscriber에게 전달 |
| **핵심 목적** | 작업 분산(Work Distribution) 및 병렬 처리 | 이벤트 브로드캐스팅 및 서비스 간 느슨한 연동 |
| **Consumer 추가 시** | 기존 Consumer와 작업을 나누어 처리 (처리량 증가) | 동일한 메시지를 받는 독립적인 처리 파이프라인 추가 |
| **대표 활용 예** | 이메일 발송 큐, 배치 작업 큐 | 주문/회원가입 이벤트 전파, 실시간 알림 팬아웃 |

---

## 4. 실무 도입 시 핵심 고려사항

Message Queue를 도입하면 시스템의 결합도는 낮아지지만, 대신 **분산 시스템 특유의 정합성과 장애 처리 문제**를 반드시 함께 설계해야 합니다.

### 1) 메시지 전달 보장과 멱등성(Idempotency)

네트워크 장애나 타임아웃은 언제든 발생할 수 있으므로, 메시징 시스템은 보통 세 가지 전달 보장 수준 중 하나를 따릅니다.

- **At-Most-Once (최대 한 번)**: 메시지가 중복되지는 않지만, 장애 시 **유실될 수 있음**
- **At-Least-Once (최소 한 번)**: 유실은 없지만, ACK 유실 등으로 인해 **같은 메시지가 2번 이상 전달될 수 있음**
- **Exactly-Once (정확히 한 번)**: 유실도 중복도 없지만, 분산 트랜잭션 비용과 성능 오버헤드가 큼

실무에서는 대부분 **At-Least-Once**를 기본으로 채택하고, **Consumer가 같은 메시지를 여러 번 받더라도 결과가 동일하도록 멱등성(Idempotency)을 보장**하는 방식으로 해결합니다.

```java
// 멱등성 처리 예시 (메시지 ID 기반 중복 실행 방지)
@Transactional
public void handleOrderPaidEvent(OrderPaidEvent event) {
    // 1. 이미 처리된 이벤트인지 확인 (DB Unique Key 또는 Redis 활용)
    if (processedEventRepository.existsByEventId(event.getEventId())) {
        log.info("이미 처리된 이벤트입니다. eventId={}", event.getEventId());
        return;
    }

    // 2. 실제 비즈니스 로직 수행
    pointService.addPoints(event.getUserId(), event.getAmount());

    // 3. 처리 완료 이력 기록 (같은 트랜잭션으로 묶어 원자성 보장)
    processedEventRepository.save(new ProcessedEvent(event.getEventId()));
}
```

### 2) 처리 실패 대응: Retry와 DLQ(Dead Letter Queue)

Consumer가 메시지를 처리하다 예외가 발생했을 때 단순히 무한 재시도를 하면, 잘못된 포맷의 메시지(Poison Pill) 하나가 큐 전체의 처리를 막아버립니다.

```mermaid
flowchart LR
    MQ["Main Queue"] --> C["Consumer"]
    C -->|"성공"| ACK["ACK (처리 완료)"]
    C -->|"실패"| R{"최대 재시도 초과?"}
    R -->|"아니오 (Backoff)"| MQ
    R -->|"예"| DLQ["Dead Letter Queue (DLQ)"]
    DLQ --> Alert["알람 / 원인 분석 / 수동 재처리"]
```

- **일시적 장애**(외부 API 타임아웃, DB 일시 단절): **Exponential Backoff**(지수 백오프) 전략으로 일정 횟수만큼 재시도합니다.
- **영구적 장애**(역직렬화 오류, 비즈니스 규칙 위반): 최대 재시도 횟수를 초과한 메시지는 **DLQ(Dead Letter Queue)**로 격리해 메인 큐의 정상 처리를 방해하지 않도록 하고, 운영자에게 알람을 보내 원인을 분석한 뒤 재처리합니다.

### 3) DB 트랜잭션과 메시지 발행의 원자성 (Dual Write 문제)

주문 데이터를 DB에 저장한 직후 메시지 큐에 이벤트를 발행할 때, 두 시스템(DB와 Broker)은 서로 다른 트랜잭션을 가지므로 **Dual Write(이중 쓰기) 불일치**가 발생할 수 있습니다.

- DB 커밋은 성공했는데 브로커 장애로 메시지 발행이 실패 → 후속 서비스(재고/알림)가 영원히 실행되지 않음
- 메시지 발행은 성공했는데 이후 예외로 DB 트랜잭션이 롤백 → 실제로는 존재하지 않는 주문에 대한 알림/재고 차감이 실행됨

이를 해결하기 위해 실무에서는 **Transactional Outbox Pattern**을 주로 사용합니다. 비즈니스 데이터와 발행할 이벤트를 **같은 DB 트랜잭션 안의 `outbox` 테이블에 함께 저장**한 뒤, 별도의 Polling Publisher나 CDC(Debezium 등)가 `outbox` 테이블을 읽어 브로커로 안전하게 발행하는 방식입니다.

### 4) 메시지 순서 보장 (Ordering)

Consumer를 여러 대로 수평 확장하면 병렬 처리로 인해 메시지 처리 순서가 뒤바뀔 수 있습니다. 예를 들어 같은 주문에 대해 `주문 생성` 메시지보다 `주문 취소` 메시지가 먼저 처리되면 상태가 꼬이게 됩니다.

- 전체 메시지의 전역 순서를 맞추려 하면 병렬성을 잃게 되므로, **같은 엔티티 키(예: `orderId`, `userId`)를 가진 메시지만 동일한 파티션(Kafka)이나 메시지 그룹(SQS FIFO)으로 라우팅**하여 엔티티 단위의 부분 순서를 보장하는 것이 일반적입니다.

### 5) 운영 복잡도와 Consumer Lag 모니터링

- 브로커 자체가 장애가 나면 전체 비동기 파이프라인이 멈추므로 클러스터링, 디스크 영속성(Persistence), 복제(Replication) 구성이 필요합니다.
- 특히 Producer의 발행 속도가 Consumer의 소비 속도를 초과해 큐에 메시지가 계속 쌓이는 현상(**Consumer Lag**)을 실시간으로 모니터링하고, 임계치 초과 시 Consumer를 오토스케일링할 수 있어야 합니다.

> **모든 비동기 처리에 Message Queue가 정답은 아닙니다**  
> 트래픽 규모가 작고 단일 모놀리식 서버 안에서 처리되는 단순 비동기 작업에 무리하게 Kafka나 RabbitMQ를 도입하면 인프라 비용과 디버깅·장애 대응 복잡도만 커집니다. 초기에는 Spring의 `@Async`나 DB 기반 작업 테이블처럼 단순한 구조로 시작하고, **서비스 간 결합도 해소·트래픽 버퍼링·장애 격리가 실제로 필요한 시점**에 도입하는 것이 합리적입니다.
{: .prompt-warning }

---

## 정리

- **Message Queue**는 Producer와 Consumer 사이에서 메시지를 비동기로 중개하여 **응답 시간 단축, 결합도 감소, 트래픽 버퍼링, 장애 격리**를 달성하는 핵심 미들웨어입니다.
- 하나의 작업을 단일 소비자에게 분배하는 **Point-to-Point(Queue)** 모델과, 여러 서비스에 이벤트를 동시에 전파하는 **Pub/Sub(Topic)** 모델 중 요구사항에 맞게 선택합니다.
- 실무에서는 **At-Least-Once 전달을 전제로 한 Consumer 멱등성 설계**, **Retry + DLQ 기반 장애 격리**, **Transactional Outbox를 통한 데이터 정합성 확보**, 그리고 **Consumer Lag 모니터링**까지 함께 설계해야 안정적으로 운영할 수 있습니다.
