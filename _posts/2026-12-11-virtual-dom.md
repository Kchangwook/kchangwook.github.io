---
title: Virtual DOM
description: DOM과 브라우저 렌더링 비용, Virtual DOM의 개념, Diffing과 Reconciliation(재조정) 동작 원리, 그리고 실제 DOM보다 무조건 빠르지 않음에도 Virtual DOM을 도입하는 이유를 정리합니다.
date: 2026-12-11 15:59:00 +0900
categories: [Web]
tags: [virtual-dom, dom, react, vue, rendering, browser, reconciliation]
mermaid: true
---

## 1. DOM과 브라우저 렌더링 비용

Virtual DOM을 이해하려면 먼저 브라우저가 화면을 그리는 방식과 **DOM(Document Object Model)** 조작 비용이 왜 문제가 되는지 알아야 합니다.

**DOM**은 브라우저가 HTML 문서를 파싱해 JavaScript로 접근·조작할 수 있도록 **트리(Tree) 구조의 객체 모델**로 표현한 것입니다. 브라우저가 HTML/CSS를 받아 화면에 픽셀로 그려내는 과정(Critical Rendering Path)은 다음과 같습니다.

```mermaid
flowchart LR
    HTML("HTML 파싱") --> DOM("DOM Tree")
    CSS("CSS 파싱") --> CSSOM("CSSOM Tree")
    DOM --> RENDER("Render Tree 결합")
    CSSOM --> RENDER
    RENDER --> LAYOUT("Layout · Reflow<br/>크기 · 위치 계산")
    LAYOUT --> PAINT("Paint · Repaint<br/>픽셀 그리기")
    PAINT --> COMP("Composite<br/>레이어 합성")

    classDef parse fill:#f1f5f9,stroke:#64748b,stroke-width:1.5px,color:#1e293b
    classDef tree fill:#dbeafe,stroke:#3b82f6,stroke-width:1.5px,color:#1e3a8a,font-weight:bold
    classDef costly fill:#fef3c7,stroke:#f59e0b,stroke-width:1.5px,color:#92400e,font-weight:bold
    classDef done fill:#d1fae5,stroke:#10b981,stroke-width:1.5px,color:#065f46,font-weight:bold

    class HTML,CSS parse
    class DOM,CSSOM,RENDER tree
    class LAYOUT,PAINT costly
    class COMP done
```

문제는 JavaScript로 실제 DOM을 수정할 때마다 브라우저가 위 렌더링 파이프라인의 후반부를 다시 실행해야 한다는 점입니다.

- **Reflow(Layout) · Repaint 비용**: 요소의 크기·위치·구조가 변경되면 브라우저는 렌더 트리를 갱신하고 요소들의 기하학적 배치를 다시 계산(**Reflow**)한 뒤 화면을 다시 그립니다(**Repaint**).
- **반복 수정 시 성능 저하**: 예를 들어 리스트 항목 100개를 반복문으로 하나씩 실제 DOM에 삽입하면, 최적화가 없을 경우 불필요한 Reflow와 Repaint가 연쇄적으로 발생해 화면이 버벅거릴 수 있습니다.
- **명령형 UI 관리의 복잡성**: 규모가 큰 SPA(Single Page Application)에서 상태가 수시로 변할 때, 개발자가 어떤 DOM 노드를 찾아 어떻게 갱신해야 할지 일일이 명령형 코드로 동기화하는 것은 버그를 유발하고 유지보수를 어렵게 만듭니다.

> **DOM 조작 자체가 느린 것은 아닙니다.**  
> JavaScript 객체로서 DOM 노드의 속성을 읽고 쓰는 연산 자체는 빠릅니다. 진짜 병목은 DOM 변경이 트리거하는 **브라우저의 Layout(Reflow)과 Paint(Repaint) 재계산 비용**입니다.
{: .prompt-info }

---

## 2. Virtual DOM이란?

**Virtual DOM(가상 DOM)**은 실제 브라우저 DOM의 구조를 **메모리 상의 가벼운 JavaScript 객체 트리**로 추상화해 표현한 프로그래밍 패턴입니다. React, Vue 등 대표적인 현대 프론트엔드 프레임워크가 핵심 렌더링 전략으로 채택했습니다.

실제 DOM 노드는 브라우저 렌더링 엔진과 직접 연결되어 수많은 프로퍼티와 메서드를 가지지만, Virtual DOM 노드는 화면에 그리는 기능 없이 태그 이름, 속성(Props), 자식 요소 정보만 담은 **순수 JavaScript 객체**입니다. 따라서 메모리에서 새 트리를 만들고 비교하는 비용이 매우 낮습니다.

예를 들어 React에서 작성한 아래 JSX 코드는:

```jsx
<div className="card">
  <h2>Virtual DOM</h2>
  <p>메모리 상의 가벼운 JS 객체 트리</p>
</div>
```

내부적으로 다음과 같은 형태의 일반 JavaScript 객체(Virtual DOM 노드)로 변환되어 관리됩니다.

```javascript
{
  type: "div",
  props: {
    className: "card",
    children: [
      {
        type: "h2",
        props: { children: "Virtual DOM" }
      },
      {
        type: "p",
        props: { children: "메모리 상의 가벼운 JS 객체 트리" }
      }
    ]
  }
}
```

### Real DOM vs Virtual DOM 비교

| 구분 | Real DOM (실제 DOM) | Virtual DOM (가상 DOM) |
| :--- | :--- | :--- |
| **존재 위치** | 브라우저 렌더링 엔진 내부 | JavaScript 메모리 (일반 객체) |
| **변경 시 동작** | 수정 즉시 브라우저 렌더링 파이프라인(Reflow/Repaint) 유발 가능 | 메모리에서 새 트리 생성 후 이전 트리와 비교(Diffing) |
| **업데이트 방식** | 변경 지점을 매번 직접 수정 | 변경된 최소 차이만 모아 실제 DOM에 일괄 반영(Batch) |
| **개발 패러다임** | **명령형(Imperative)**: "어떻게" 바꿀지 직접 지시 | **선언형(Declarative)**: 상태에 따른 "결과 UI"만 선언 |
| **메모리 사용** | 실제 DOM 트리만 유지 | 실제 DOM 외에 가상 트리를 메모리에 추가 유지 |

---

## 3. Virtual DOM 동작 원리: Diffing과 Reconciliation

상태(State)나 Props가 변경되었을 때 Virtual DOM이 실제 화면을 갱신하는 전체 과정은 **재조정(Reconciliation)**이라고 부르며, 다음 흐름으로 동작합니다.

```mermaid
flowchart LR
    STATE(["State / Props 변경"]) --> NEW_VDOM("1. 새 Virtual DOM 생성<br/>(메모리 내 JS 객체)")
    NEW_VDOM --> DIFF("2. Diffing 비교<br/>이전 VDOM vs 새 VDOM")
    PREV_VDOM("이전 Virtual DOM") --> DIFF
    DIFF --> PATCH("3. 최소 변경분(Patch) 계산")
    PATCH --> COMMIT("4. 실제 DOM 일괄 반영<br/>(Batch Update / Commit)")
    COMMIT --> RENDER(["5. 브라우저 렌더링 1회<br/>(Reflow · Repaint 최소화)"])

    classDef trigger fill:#fef3c7,stroke:#f59e0b,stroke-width:1.5px,color:#92400e,font-weight:bold
    classDef vdom fill:#dbeafe,stroke:#3b82f6,stroke-width:1.5px,color:#1e3a8a,font-weight:bold
    classDef diff fill:#ede9fe,stroke:#8b5cf6,stroke-width:1.5px,color:#4c1d95,font-weight:bold
    classDef dom fill:#d1fae5,stroke:#10b981,stroke-width:1.5px,color:#065f46,font-weight:bold

    class STATE trigger
    class NEW_VDOM,PREV_VDOM vdom
    class DIFF,PATCH diff
    class COMMIT,RENDER dom
```

1. **새 Virtual DOM 생성**: 상태가 바뀌면 UI 전체(또는 해당 컴포넌트 서브트리)를 기반으로 새로운 Virtual DOM 트리를 메모리에 생성합니다.
2. **Diffing(비교)**: 직전에 렌더링해 둔 이전 Virtual DOM 트리와 새로 만든 Virtual DOM 트리를 비교해 바뀐 부분을 찾아냅니다.
3. **Commit(일괄 반영)**: 계산된 최소한의 변경 사항(Patch)만 실제 DOM에 한 번에 적용(**Batch Update**)합니다. 결과적으로 브라우저는 여러 번의 부분 수정 대신 **최소 횟수의 Reflow와 Repaint**만 수행하게 됩니다.

---

## 4. 왜 Virtual DOM을 도입할까?

흔히 "Virtual DOM은 실제 DOM보다 빠르다"고 알고 있지만, 사실 **Virtual DOM이 무조건 실제 DOM보다 빠른 것은 아닙니다.**

Virtual DOM 역시 최종적으로는 실제 DOM을 수정하며, 그 앞에 **JS 객체 트리 생성 + Diffing 비교 + 추가 메모리 사용**이라는 오버헤드가 붙습니다. 변경 지점을 정확히 알고 수동으로 최적화한 순수 JavaScript(Vanilla JS) 코드와 단순 속도를 비교하면 실제 DOM을 직접 조작하는 쪽이 더 빠릅니다.

그럼에도 현대 프론트엔드에서 Virtual DOM을 널리 도입하는 이유는 **"절대적인 최고 속도"**가 아니라 다음 세 가지 가치 때문입니다.

### 1) 선언형 UI 개발과 높은 유지보수성

실제 DOM을 직접 다루는 **명령형(Imperative)** 방식에서는 상태가 바뀔 때마다 어떤 DOM 요소를 찾아 어떻게 수정할지 개발자가 모든 절차를 직접 작성해야 합니다. 기능이 복잡해질수록 상태와 화면이 어긋나는 버그가 쉽게 생깁니다.

반면 Virtual DOM 기반의 **선언형(Declarative)** 방식에서는 **"현재 상태일 때 화면이 어떤 모습이어야 하는지"**만 선언하면, 이전 화면에서 새 화면으로 바꾸는 번거로운 DOM 조작은 프레임워크가 대신 처리합니다.

```javascript
// 명령형 (Real DOM 직접 조작): 상태 변경 시 DOM 갱신 절차를 직접 관리
function updateCount(count) {
  const el = document.getElementById("count");
  el.textContent = count;
  el.className = count > 0 ? "positive" : "zero";
}
```

```jsx
// 선언형 (Virtual DOM): 상태에 따른 UI 결과만 선언
function Counter({ count }) {
  return (
    <span className={count > 0 ? "positive" : "zero"}>
      {count}
    </span>
  );
}
```

### 2) 수동 최적화 없이도 보장되는 일관된 성능

작은 페이지라면 개발자가 Reflow·Repaint를 피해 직접 최적화할 수 있지만, 수백 개의 컴포넌트가 실시간으로 상호작용하는 대규모 SPA에서 모든 DOM 조작을 수동으로 최적화하는 것은 현실적으로 어렵습니다.

Virtual DOM은 여러 상태 변경이 발생해도 Diffing과 **Batch Update(일괄 반영)**를 통해 실제 DOM 변경을 최소화해 주므로, 개발자가 저수준 최적화에 매달리지 않아도 **대부분의 상황에서 충분히 빠르고 일관된 렌더링 성능**을 얻을 수 있습니다.

### 3) DOM 추상화를 통한 플랫폼 확장성

UI 구조를 브라우저 DOM에 종속시키지 않고 순수 JavaScript 객체로 추상화했기 때문에, 변경 사항을 최종 반영하는 렌더러만 교체하면 브라우저 외의 환경으로도 확장할 수 있습니다.

- **웹 브라우저**: 실제 DOM 노드로 반영 (React DOM, Vue)
- **모바일 앱**: iOS/Android 네이티브 UI 컴포넌트로 반영 (React Native)
- **서버 사이드 렌더링(SSR)**: HTML 문자열로 직렬화해 클라이언트에 전달

> **Virtual DOM의 대안과 현대 프레임워크의 흐름**  
> 최근에는 Virtual DOM의 런타임 Diffing 비용마저 없애려는 시도도 활발합니다. **Svelte**는 빌드 타임 컴파일러가 상태 변경과 연결된 실제 DOM 업데이트 코드를 직접 생성하고, **SolidJS**는 Signal 기반 세밀한 반응성(Fine-Grained Reactivity)으로 바뀐 DOM 노드만 직접 갱신합니다. 다만 **선언형 UI로 개발 생산성을 높이면서 성능을 지킨다**는 본질적인 목표는 Virtual DOM과 같습니다.
{: .prompt-tip }

---

## 정리

- **DOM 조작의 병목**은 객체 연산 자체가 아니라, 변경이 유발하는 브라우저의 **Layout(Reflow)과 Paint(Repaint) 재계산 비용**에서 비롯됩니다.
- **Virtual DOM**은 실제 DOM을 메모리의 가벼운 **JavaScript 객체 트리**로 추상화해, 변경 사항을 먼저 비교(Diffing)한 뒤 최소한의 차이만 실제 DOM에 일괄 반영(Batch Update)하는 패턴입니다.
- Virtual DOM은 수동 최적화한 실제 DOM 조작보다 무조건 빠른 기술은 아닙니다.
- 그럼에도 도입하는 핵심 이유는 **선언형 UI 개발을 통한 생산성·유지보수성**, **대규모 앱에서 수동 최적화 없이 보장되는 일관된 렌더링 성능**, 그리고 **다양한 플랫폼으로의 확장성** 때문입니다.
