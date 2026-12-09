---
title: Elasticsearch must와 filter
description: Elasticsearch bool 쿼리에서 must와 filter의 차이점(Query Context vs Filter Context), BM25 스코어 계산과 Bitset 기반 Node Query Cache 동작 원리, should·must_not과의 관계, 그리고 실무 쿼리 최적화 주의사항을 정리합니다.
date: 2026-12-09 16:41:00 +0900
categories: [Database, Elasticsearch]
tags: [elasticsearch, query-dsl, bool-query, must, filter, search-engine, performance]
mermaid: true
---

## 1. Bool 쿼리와 두 가지 실행 컨텍스트

Elasticsearch에서 여러 검색 조건을 조합할 때 가장 많이 사용하는 쿼리는 **`bool` 쿼리**입니다. `bool` 쿼리는 `must`, `filter`, `should`, `must_not` 네 가지 절(Clause)을 제공하며, 그중 **`must`와 `filter`는 모두 조건을 반드시 만족해야 하는 논리적 AND 연산**을 수행합니다.

결과로 반환되는 문서 집합만 보면 두 절은 동일하게 동작하는 것처럼 보이지만, Elasticsearch 내부에서는 완전히 다른 **실행 컨텍스트(Execution Context)**로 처리됩니다.

1. **Query Context (`must`, `should`)**: *"이 문서가 검색 조건과 **얼마나 잘 일치하는가?**"*를 판단합니다. 조건 일치 여부뿐 아니라 각 문서의 **연관도 점수(`_score`)**를 계산합니다.
2. **Filter Context (`filter`, `must_not`)**: *"이 문서가 검색 조건에 **일치하는가? (Yes / No)**"*만 판단합니다. 연관도 점수를 계산하지 않으며, 자주 사용되는 필터 결과를 캐싱해 재사용합니다.

```mermaid
flowchart TB
    Q["Elasticsearch Bool Query"]

    Q --> QC["Query Context (must / should)"]
    Q --> FC["Filter Context (filter / must_not)"]

    QC --> S1["문서 일치 여부 판별"]
    S1 --> S2["BM25 기반 연관도 점수(_score) 계산"]
    S2 --> S3["Node Query Cache 미사용"]

    FC --> F1["문서 일치 여부 판별 (Yes / No)"]
    F1 --> F2["_score 계산 생략 (0.0)"]
    F2 --> F3["Bitset 기반 Node Query Cache 활용"]
```

> **핵심 한 줄 정리**  
> `must`는 **점수(`_score`)를 매겨야 하는 검색 조건**에 사용하고, `filter`는 **단순 조건 필터링(참/거짓 판별)**에 사용합니다.
{: .prompt-info }

### 연관도 점수(`_score`)가 하는 일

**연관도 점수(`_score`)**는 각 문서가 사용자의 검색어와 **얼마나 관련이 깊은지**를 숫자로 채점한 값으로, 핵심 역할은 **검색 결과의 기본 정렬 순서(랭킹)를 결정하는 것**입니다.

Elasticsearch는 `sort`를 따로 지정하지 않으면 기본적으로 `_score`가 높은 순서대로(`ORDER BY _score DESC`) 결과를 반환합니다. 예를 들어 `"노트북"`을 검색했을 때 다음과 같이 점수가 매겨집니다.

- **문서 A (`"노트북"`)** → `_score: 3.8` (짧은 제목에 핵심적으로 일치 → 1등)
- **문서 B (`"가벼운 사무용 노트북 추천"`)** → `_score: 2.5` (2등)
- **문서 C (`"책상, 의자, 모니터 그리고 노트북 파우치 세트"`)** → `_score: 1.1` (긴 문장에 부수적으로 등장 → 3등)

따라서 `must`와 `filter`는 **조건에 맞는 문서 집합(전체 목록과 개수) 자체는 동일**하며, 차이는 **"관련도 순으로 줄을 세울 것인가(`must`), 아니면 점수 계산을 생략(`0.0`)하고 통과 여부만 빠르게 거를 것인가(`filter`)"**에 있습니다. 최신순·가격순처럼 별도 `sort`를 지정하거나 통계(`aggregation`)처럼 순위가 필요 없는 조회에서는 `must`를 쓰더라도 버려질 점수를 계산하느라 리소스만 낭비하게 되므로 `filter`를 사용하는 것이 유리합니다.

---

## 2. must와 filter의 핵심 차이

| 구분 | `must` | `filter` |
| :--- | :--- | :--- |
| **실행 컨텍스트** | **Query Context** | **Filter Context** |
| **논리 연산** | AND (모든 조건 필수 일치) | AND (모든 조건 필수 일치) |
| **연관도 점수(`_score`)** | **계산함** (BM25 등 스코어링 반영) | **계산하지 않음** (`0.0`, 전체 점수에 영향 없음) |
| **캐싱 (Node Query Cache)** | **사용 안 함** | **사용함** (Bitset 형태로 세그먼트별 캐싱) |
| **연산 비용 / 성능** | 상대적으로 무거움 (스코어링 연산 포함) | **빠르고 가벼움** (비트 연산 및 캐시 재사용) |
| **적합한 검색 조건** | 전문 검색(`match`), 키워드 가중치(`boost`) | 상태값(`status`), 카테고리, 날짜·가격 범위(`range`), 권한 필터 |

---

## 3. 쿼리 예시와 응답(`_score`) 비교

상품 인덱스(`products`)에서 **"제목에 `노트북`이 포함되고, 판매 중(`ACTIVE`)이며, 가격이 100만 원 이하인 상품"**을 조회하는 상황을 비교해 보겠습니다.

### 1) 모든 조건을 `must`에 넣은 경우

```json
GET /products/_search
{
  "query": {
    "bool": {
      "must": [
        { "match": { "title": "노트북" } },
        { "term": { "status": "ACTIVE" } },
        { "range": { "price": { "lte": 1000000 } } }
      ]
    }
  }
}
```

- `status`와 `price`는 단순히 필터링만 하면 되는 조건인데도 Query Context에서 실행되어 불필요한 스코어 계산에 참여하고, Node Query Cache 혜택도 받지 못합니다.

### 2) 모든 조건을 `filter`에 넣은 경우

```json
GET /products/_search
{
  "query": {
    "bool": {
      "filter": [
        { "match": { "title": "노트북" } },
        { "term": { "status": "ACTIVE" } },
        { "range": { "price": { "lte": 1000000 } } }
      ]
    }
  }
}
```

- 조건을 만족하는 문서는 동일하게 조회되지만, 모든 조건이 Filter Context에서 실행되므로 응답의 `_score`가 `0.0`으로 반환됩니다.

```json
{
  "hits": {
    "max_score": 0.0,
    "hits": [
      {
        "_id": "101",
        "_score": 0.0,
        "_source": {
          "title": "가벼운 사무용 노트북",
          "status": "ACTIVE",
          "price": 890000
        }
      }
    ]
  }
}
```

### 3) 실무 권장 조합: `must` + `filter` 함께 사용

```json
GET /products/_search
{
  "query": {
    "bool": {
      "must": [
        { "match": { "title": "노트북" } }
      ],
      "filter": [
        { "term": { "status": "ACTIVE" } },
        { "range": { "price": { "lte": 1000000 } } }
      ]
    }
  }
}
```

- `title`의 검색어 연관도 점수(`_score`)는 `must`를 통해 정확하게 계산됩니다.
- `status`와 `price`는 `filter`로 처리되어 스코어 계산을 생략하고 캐싱을 활용해 빠르게 대상을 좁힙니다.

> **내부 실행 순서 최적화**  
> `must`와 `filter`를 함께 쓰면 Lucene은 스코어 계산을 무조건 먼저 하지 않고, 비용이 낮은 필터 조건과 역색인(Inverted Index) 포스팅 리스트를 교차(Conjunction)해 **후보 문서를 먼저 걸러낸 뒤 최종 일치 문서에 대해서만 `must`의 `_score`를 계산**합니다.
{: .prompt-tip }

---

## 4. 내부 동작 원리: 왜 filter가 더 빠른가?

`filter`가 `must`보다 빠르고 리소스 효율이 높은 이유는 크게 두 가지입니다.

### 1) BM25 스코어링 연산 생략

Query Context에서는 일치하는 모든 문서에 대해 기본적으로 **BM25** 알고리즘으로 연관도 점수를 계산합니다. 이 과정에서 다음 정보를 조회하고 부동소수점 연산을 수행합니다.

- **TF (Term Frequency)**: 해당 문서 안에 검색어가 몇 번 등장했는가
- **IDF (Inverse Document Frequency)**: 전체 문서 중 해당 검색어가 얼마나 희귀한가
- **Field-length Norm**: 해당 필드의 길이가 평균 대비 얼마나 긴가

Filter Context는 이 스코어링 단계 자체를 건너뛰고 역색인에서 문서 ID(Doc ID) 매칭 여부만 확인합니다.

### 2) Bitset과 Node Query Cache

Elasticsearch는 Filter Context에서 실행된 조건 중 자주 재사용되는 필터의 결과를 **Bitset(비트셋)** 자료구조로 변환해 **Node Query Cache**에 저장합니다.

- **Bitset**은 세그먼트 내 각 문서를 **1비트(`1`: 일치, `0`: 불일치)**로 표현하는 압축 배열입니다.
- 여러 `filter` 조건을 결합할 때 캐시된 Bitset끼리 CPU 수준의 **비트 AND(`&`) 연산**만으로 최종 일치 문서를 순식간에 찾아낼 수 있습니다.
- Lucene의 **세그먼트(Segment)는 불변(Immutable)**이므로, 기존 세그먼트에 생성된 필터 캐시는 세그먼트가 병합되거나 삭제되기 전까지 무효화 없이 계속 재사용됩니다.

```mermaid
flowchart LR
    F1["filter: status = ACTIVE"] --> B1["Bitset A: 1 0 1 1 0 1"]
    F2["filter: price <= 1000000"] --> B2["Bitset B: 1 1 0 1 0 1"]
    B1 --> AND["Bitwise AND (&)"]
    B2 --> AND
    AND --> R["결과 Bitset: 1 0 0 1 0 1\n(Doc 0, 3, 5 일치)"]
```

> **모든 filter가 첫 실행부터 바로 캐싱되지는 않습니다**  
> Node Query Cache는 메모리 낭비를 막기 위해 **LRU(Least Recently Used)** 정책과 내부 히스토리(사용 빈도) 및 세그먼트 크기 조건(기본적으로 문서 10,000건 이상 또는 전체 샤드 문서의 3% 이상인 세그먼트)을 만족할 때만 Bitset으로 캐싱합니다.
{: .prompt-info }

---

## 5. bool 쿼리의 다른 절(`should`, `must_not`)과의 관계

`bool` 쿼리를 설계할 때는 `must`, `filter` 외에 `should`와 `must_not`의 컨텍스트도 함께 이해해야 합니다.

| 절(Clause) | 실행 컨텍스트 | 논리 의미 | `_score` 반영 | 캐싱 여부 |
| :--- | :--- | :--- | :--- | :--- |
| **`must`** | Query Context | 반드시 일치 (AND) | O | X |
| **`filter`** | Filter Context | 반드시 일치 (AND) | X | O |
| **`must_not`** | Filter Context | 반드시 제외 (NOT) | X | O |
| **`should`** | Query Context | 선택적 일치 (OR / 가산점) | O | X |

- **`must_not`**은 `filter`와 동일하게 **Filter Context**에서 동작하므로 스코어에 영향을 주지 않고 캐싱됩니다.

> **`should`와 `minimum_should_match` 주의사항**  
> `bool` 쿼리 안에 `must`나 `filter`가 **하나도 없으면** `should`의 `minimum_should_match` 기본값은 `1`이 되어 최소 1개 이상 일치해야 조회됩니다.  
> 반대로 `must`나 `filter`가 **하나라도 존재하면** `should`의 `minimum_should_match` 기본값은 `0`이 되어, `should` 조건을 만족하지 않아도 문서가 필터링되지 않고 단지 **일치할 때 `_score`만 높여주는 역할**을 합니다. OR 필터링이 반드시 필요하다면 `"minimum_should_match": 1`을 명시해야 합니다.
{: .prompt-warning }

---

## 6. 실무 적용 가이드와 주의사항

### 1) 정렬 기준이 `_score`가 아니라면 `filter`를 우선 사용

게시판 최신순(`created_at desc`), 가격순(`price asc`)처럼 연관도 점수를 사용하지 않는 목록 조회에서는 검색 조건을 `must`가 아닌 `filter`에 넣는 것이 유리합니다. 스코어링 비용을 제거해 응답 시간과 CPU 사용량을 크게 줄일 수 있습니다.

```json
GET /orders/_search
{
  "query": {
    "bool": {
      "filter": [
        { "term": { "user_id": "u-12345" } },
        { "term": { "order_status": "PAID" } }
      ]
    }
  },
  "sort": [
    { "created_at": { "order": "desc" } }
  ]
}
```

### 2) `now`를 사용하는 날짜 `range` 필터는 반올림(Date Math Rounding) 적용

`filter` 안에 `"gte": "now-7d"`처럼 현재 시각(`now`)을 그대로 넣으면 매 밀리초마다 쿼리 조건이 달라지므로 **Node Query Cache가 전혀 히트하지 않습니다.**

```json
// 캐싱 비효율: 매 밀리초마다 다른 값으로 평가됨
{ "range": { "created_at": { "gte": "now-7d" } } }

// 캐싱 효율적: 분(/m) 또는 시(/h), 일(/d) 단위로 반올림
{ "range": { "created_at": { "gte": "now-7d/h" } } }
```

> **날짜 반올림과 캐시 효율**  
> 실시간성이 초 단위까지 필요하지 않다면 `now-7d/d`(일 단위)나 `now-1h/m`(분 단위)처럼 Date Math Rounding을 적용해야 같은 시간 창 내의 요청들이 동일한 필터 캐시를 재사용할 수 있습니다.
{: .prompt-warning }

### 3) `must`/`filter`와 `match`/`term`을 혼동하지 않기

실무에서 자주 헷갈리는 부분이지만 두 개념은 서로 직교(독립)합니다.

- **`must` vs `filter`**: **컨텍스트(연관도 점수 계산 및 캐싱 여부)**를 결정합니다.
- **`match` vs `term`**: 검색어에 **분석기(Analyzer, 토큰화·소문자 변환 등)를 적용할지 여부**를 결정합니다.

따라서 다음과 같은 조합도 모두 가능합니다.

- `filter` + `match`: 전문 검색(형태소 분석)으로 문서를 찾되, 연관도 점수(`_score`)는 계산하지 않음.
- `must` + `term`: 정확히 일치하는 키워드(`keyword` 필드)를 찾으면서, 해당 조건에 `boost` 가중치를 부여해 `_score`에 반영함.

### 4) 필터 결과에 고정 점수가 필요할 때: `constant_score`

`filter`만 사용하면 `_score`가 `0.0`이 되지만, 특정 필터 그룹을 만족하는 문서에 일정한 점수(예: `1.0` 또는 `boost: 2.0`)를 부여하고 싶을 때는 `constant_score` 쿼리로 감싸서 활용할 수 있습니다.

```json
GET /products/_search
{
  "query": {
    "constant_score": {
      "filter": {
        "term": { "is_recommended": true }
      },
      "boost": 1.5
    }
  }
}
```

---

## 7. 핵심 요약

1. **`must`**는 **Query Context**에서 동작하며 문서 일치 여부와 함께 **연관도 점수(`_score`)를 계산**하고 캐싱하지 않는다.
2. **`filter`**는 **Filter Context**에서 동작하며 **일치 여부(Yes/No)만 판별**하고, 점수를 계산하지 않으며(`0.0`), **Bitset 기반 Node Query Cache**를 활용해 훨씬 빠르다.
3. 전문 검색(`match`)처럼 **검색어 유사도 정렬이 필요한 조건은 `must`**에, 상태·카테고리·권한·범위처럼 **단순 필터링 조건은 `filter`**에 분리해 조합하는 것이 정석이다.
4. `_score`를 쓰지 않는 정렬 조회라면 `filter`를 우선 사용하고, `now` 기반 날짜 필터에는 `now-7d/h` 같은 **날짜 반올림**을 적용해 캐시 효율을 확보해야 한다.
