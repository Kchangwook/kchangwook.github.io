---
title: 암호화 알고리즘
description: 암호화(Encryption), 인코딩, 해싱의 차이와 대칭키(AES)·비대칭키(RSA, ECC)·단방향 해시의 동작 원리, 그리고 TLS 하이브리드 암호화 구조를 정리합니다.
date: 2026-12-10 15:26:00 +0900
categories: [Security]
tags: [encryption, cryptography, security, aes, rsa, ecc, hash, tls]
mermaid: true
---

## 1. 암호화(Encryption)란?

**암호화(Encryption)**는 누구나 읽을 수 있는 원본 데이터인 **평문(Plaintext)**을 정해진 알고리즘과 **키(Key)**를 이용해 제3자가 이해할 수 없는 **암호문(Ciphertext)**으로 변환하는 기술입니다. 반대로 암호문을 다시 평문으로 되돌리는 과정을 **복호화(Decryption)**라고 합니다.

현대 시스템에서 암호학(Cryptography)은 단순한 데이터 숨김을 넘어 다음 네 가지 보안 속성을 보장하기 위해 사용됩니다.

- **기밀성(Confidentiality)**: 인가된 사용자만 데이터를 읽을 수 있도록 보호합니다.
- **무결성(Integrity)**: 데이터가 전송·저장 과정에서 변조되지 않았음을 검증합니다.
- **인증(Authentication)**: 데이터를 보낸 주체가 실제 본인임을 확인합니다.
- **부인 방지(Non-repudiation)**: 송신자가 자신이 데이터를 전송하거나 서명한 사실을 나중에 부인할 수 없도록 보장합니다.

### 암호화 vs 인코딩 vs 해싱

실무에서 자주 혼동되는 세 가지 변환 방식은 **목적**과 **복원 가능 여부**, **키 사용 여부**에서 명확히 구분됩니다.

| 구분 | 암호화 (Encryption) | 인코딩 (Encoding) | 해싱 (Hashing) |
| :--- | :--- | :--- | :--- |
| **목적** | 데이터 기밀성 보호 | 데이터 전송·저장 호환성 확보 | 데이터 무결성 검증, 비밀번호 저장 |
| **복원 가능 여부** | 가능 (양방향, 키 필요) | 가능 (양방향, 키 불필요) | 불가능 (단방향) |
| **키(Key) 사용** | 사용함 | 사용하지 않음 | 일반적으로 미사용 (HMAC은 비밀키 사용) |
| **대표 예시** | AES, ChaCha20, RSA, ECC | Base64, URL Encoding, UTF-8 | SHA-256, bcrypt, Argon2 |

> **Base64는 암호화가 아닙니다**  
> Base64는 바이너리 데이터를 ASCII 문자열로 안전하게 표현하기 위한 **인코딩** 방식입니다. 별도의 키 없이 누구나 즉시 원본으로 디코딩할 수 있으므로, 민감 정보 보호 목적으로 사용해서는 안 됩니다.
{: .prompt-info }

---

## 2. 암호화 알고리즘의 분류

실무에서 다루는 암호화 기술은 크게 **복호화가 가능한 양방향 암호화(대칭키·비대칭키)**와 **복호화가 불가능한 단방향 해시**로 나뉩니다.

```mermaid
flowchart TD
    ROOT("암호학 알고리즘")
    ROOT --> TWO("양방향 · 복호화 가능")
    ROOT --> ONE("단방향 · 복호화 불가")

    TWO --> SYM("대칭키 암호화<br/>암·복호화 동일 키")
    TWO --> ASYM("비대칭키 / 공개키 암호화<br/>공개키 · 개인키 쌍")

    SYM --> S1(["AES"])
    SYM --> S2(["ChaCha20-Poly1305"])

    ASYM --> A1(["RSA"])
    ASYM --> A2(["ECC<br/>ECDSA · ECDH · Ed25519"])

    ONE --> H1(["데이터 무결성 검증<br/>SHA-256 · SHA-3"])
    ONE --> H2(["비밀번호 저장<br/>Salt · Key Stretching"])

    classDef root fill:#1e293b,stroke:#0f172a,stroke-width:2px,color:#ffffff,font-weight:bold
    classDef two fill:#dbeafe,stroke:#3b82f6,stroke-width:1.5px,color:#1e3a8a,font-weight:bold
    classDef sym fill:#eff6ff,stroke:#60a5fa,stroke-width:1.5px,color:#1e40af
    classDef symLeaf fill:#f8fafc,stroke:#93c5fd,stroke-width:1.2px,color:#1e3a8a
    classDef asym fill:#f3e8ff,stroke:#a855f7,stroke-width:1.5px,color:#581c87
    classDef asymLeaf fill:#faf5ff,stroke:#c084fc,stroke-width:1.2px,color:#581c87
    classDef one fill:#d1fae5,stroke:#10b981,stroke-width:1.5px,color:#065f46,font-weight:bold
    classDef oneLeaf fill:#ecfdf5,stroke:#34d399,stroke-width:1.2px,color:#065f46

    class ROOT root
    class TWO two
    class SYM sym
    class S1,S2 symLeaf
    class ASYM asym
    class A1,A2 asymLeaf
    class ONE one
    class H1,H2 oneLeaf
```

---

## 3. 대칭키 암호화 (Symmetric Key Encryption)

**대칭키 암호화**는 데이터를 암호화할 때와 복호화할 때 **동일한 비밀키(Secret Key)**를 사용하는 방식입니다.

```mermaid
flowchart LR
    P1(["평문<br/>Plaintext"]) --> ENC("암호화<br/>AES")
    ENC --> C(["암호문<br/>Ciphertext"])
    C --> DEC("복호화<br/>AES")
    DEC --> P2(["평문<br/>Plaintext"])

    KEY{{"공유 비밀키<br/>Secret Key"}} -.-> ENC
    KEY -.-> DEC

    classDef plain fill:#f1f5f9,stroke:#64748b,stroke-width:1.5px,color:#1e293b
    classDef proc fill:#dbeafe,stroke:#3b82f6,stroke-width:1.5px,color:#1e3a8a,font-weight:bold
    classDef cipher fill:#fee2e2,stroke:#ef4444,stroke-width:1.5px,color:#991b1b,font-weight:bold
    classDef key fill:#fef3c7,stroke:#f59e0b,stroke-width:1.5px,color:#92400e,font-weight:bold

    class P1,P2 plain
    class ENC,DEC proc
    class C cipher
    class KEY key
```

### 장단점

- **장점**: 비트 연산과 치환 기반의 단순한 구조 덕분에 **연산 속도가 매우 빠르고 CPU 부하가 적습니다.** 대용량 파일, 데이터베이스 컬럼, 네트워크 트래픽 암호화에 적합합니다.
- **단점**:
  - **키 배송 문제(Key Distribution Problem)**: 통신을 시작하기 전에 송신자와 수신자가 안전하게 동일한 비밀키를 공유해야 합니다. 키 자체가 탈취되면 모든 암호문이 해독됩니다.
  - **키 관리 복잡도**: `n`명의 사용자가 서로 안전하게 통신하려면 `n(n-1)/2`개의 서로 다른 비밀키가 필요합니다.

### 대표 알고리즘

- **AES (Advanced Encryption Standard)**: 현재 전 세계 표준 블록 암호 알고리즘입니다. 키 길이에 따라 **AES-128, AES-192, AES-256**으로 나뉘며, 대부분의 현대 CPU에 하드웨어 가속(AES-NI)이 내장되어 매우 빠릅니다.
- **ChaCha20-Poly1305**: 스트림 암호 기반 알고리즘으로, AES 하드웨어 가속이 없는 모바일·IoT 기기에서도 소프트웨어만으로 높은 성능을 발휘합니다. TLS 1.3의 표준 암호 스위트로 널리 쓰입니다.
- **레거시(사용 중단)**: **DES**(56비트 키로 무차별 대입에 취약), **3DES**(속도가 느리고 블록 크기 한계로 취약)는 신규 시스템에서 사용하지 않습니다.

---

## 4. 비대칭키 암호화 (Asymmetric / Public Key Encryption)

**비대칭키 암호화(공개키 암호화)**는 수학적으로 연결된 **공개키(Public Key)**와 **개인키(Private Key)** 한 쌍을 사용하는 방식입니다. 한쪽 키로 암호화한 데이터는 반드시 대응되는 다른 쪽 키로만 복호화할 수 있습니다.

- **공개키(Public Key)**: 외부에 자유롭게 공개하는 키입니다.
- **개인키(Private Key)**: 소유자만 안전하게 보관하며 절대 외부에 노출하지 않는 키입니다.

### 두 가지 핵심 활용 방식

비대칭키는 어느 키로 먼저 처리하느냐에 따라 **기밀성(암호화)**과 **인증·무결성(전자서명)** 두 가지 목적을 모두 달성할 수 있습니다.

```mermaid
flowchart TB
    subgraph Enc["1. 암호화 (기밀성 보장)"]
        direction LR
        E1(["평문"]) --> E2("수신자 공개키<br/>암호화") --> E3(["암호문"]) --> E4("수신자 개인키<br/>복호화") --> E5(["평문"])
    end

    subgraph Sig["2. 전자서명 (인증 · 무결성 · 부인 방지)"]
        direction LR
        S1(["데이터 해시"]) --> S2("송신자 개인키<br/>서명") --> S3(["전자서명"]) --> S4("송신자 공개키<br/>검증") --> S5(["위변조 여부<br/>확인"])
    end

    classDef data fill:#f1f5f9,stroke:#64748b,stroke-width:1.5px,color:#1e293b
    classDef pubKey fill:#dbeafe,stroke:#3b82f6,stroke-width:1.5px,color:#1e3a8a,font-weight:bold
    classDef privKey fill:#ffe4e6,stroke:#f43f5e,stroke-width:1.5px,color:#9f1239,font-weight:bold
    classDef artifact fill:#fef3c7,stroke:#f59e0b,stroke-width:1.5px,color:#92400e,font-weight:bold

    class E1,E5,S1,S5 data
    class E2,S4 pubKey
    class E4,S2 privKey
    class E3,S3 artifact

    style Enc fill:rgba(59,130,246,0.06),stroke:#3b82f6,stroke-width:1px,stroke-dasharray:4 3
    style Sig fill:rgba(244,63,94,0.06),stroke:#f43f5e,stroke-width:1px,stroke-dasharray:4 3
```

### 대표 알고리즘

- **RSA**: 두 개의 매우 큰 소수를 곱하는 것은 쉽지만, 그 곱을 다시 소인수분해하는 것은 극도로 어렵다는 수학적 원리에 기반합니다. 실무에서는 최소 **2048비트(권장 2048~4096비트)** 이상의 키 길이를 사용합니다.
- **ECC (Elliptic Curve Cryptography, 타원곡선 암호)**: 타원곡선 위의 이산대수 문제 난이도에 기반합니다. **RSA 대비 훨씬 짧은 키 길이로 동등한 보안 강도**를 제공하며 연산 속도와 메모리 효율이 뛰어납니다.
  - 키 교환: **ECDH / ECDHE** (X25519 등)
  - 전자서명: **ECDSA**, **Ed25519**
  - 참고: **ECC 256비트 ≈ RSA 3072비트** 수준의 보안 강도를 가집니다.

### 대칭키 vs 비대칭키 비교

| 구분 | 대칭키 암호화 | 비대칭키 암호화 |
| :--- | :--- | :--- |
| **사용 키** | 단일 비밀키 1개 | 공개키 + 개인키 한 쌍 |
| **연산 속도** | 매우 빠름 | 상대적으로 매우 느림 (수백~수천 배 차이) |
| **키 교환 난이도** | 어려움 (안전한 별도 채널 필요) | 쉬움 (공개키를 자유롭게 배포 가능) |
| **전자서명 지원** | 불가 (송·수신자가 같은 키 보유) | 가능 (개인키 소유자만 서명 생성) |
| **주요 용도** | 대용량 데이터, DB 컬럼, 세션 통신 암호화 | 세션 키 교환, 인증서·JWT 서명 검증 |

---

## 5. 단방향 해시(Hash)와 비밀번호 저장

**암호학적 해시 함수(Cryptographic Hash Function)**는 임의 길이의 입력 데이터를 고정된 길이의 고유한 출력값(해시값, Digest)으로 변환하는 **단방향 함수**입니다.

### 암호학적 해시 함수의 필수 조건

1. **단방향성(Pre-image Resistance)**: 해시값으로부터 원본 평문을 역산할 수 없어야 합니다.
2. **눈사태 효과(Avalanche Effect)**: 입력값이 단 1비트만 바뀌어도 출력 해시값이 완전히 달라집니다.
3. **충돌 저항성(Collision Resistance)**: 서로 다른 두 입력이 같은 해시값을 만드는 경우(충돌)를 현실적으로 찾기 어려워야 합니다.

### 비밀번호 저장 시 주의사항

비밀번호는 관리자조차 원본을 알 필요가 없으므로 복호화가 불가능한 **단방향 해시**로 저장해야 합니다. 하지만 일반적인 해시 함수는 **매우 빠르게 연산되도록 설계**되었기 때문에 단순 해싱만으로는 다음 두 가지 공격에 취약합니다.

1. **레인보우 테이블(Rainbow Table) 공격**: 자주 쓰이는 비밀번호와 해시값을 미리 계산해 둔 표로 원본을 역추적할 수 있습니다.
   - **해결책 — Salt**: 사용자마다 고유하고 무작위한 문자열(**Salt**)을 비밀번호에 덧붙여 해싱합니다. 같은 비밀번호를 쓰더라도 DB에는 완전히 다른 해시값이 저장됩니다.
2. **GPU/ASIC 기반 무차별 대입(Brute-force) 공격**: 일반 해시는 최신 GPU로 초당 수십억~수백억 회 이상 연산할 수 있어 짧은 비밀번호가 빠르게 뚫립니다.
   - **해결책 — Key Stretching**: 의도적으로 연산 시간(CPU)과 메모리 비용을 크게 높여 공격자의 시도 속도를 극단적으로 늦춥니다.

> **비밀번호는 양방향 암호화가 아니라 단방향 해시로 저장합니다**  
> 비밀번호를 양방향 암호화(AES 등)로 저장하면 암호화 키가 유출되는 순간 모든 사용자의 평문 비밀번호가 그대로 노출됩니다. 로그인 검증은 사용자가 입력한 비밀번호를 같은 Salt와 방식으로 다시 해싱한 뒤, DB에 저장된 해시값과 일치하는지만 비교하면 충분합니다.
{: .prompt-tip }

---

## 6. 실무 결합 사례: 하이브리드 암호화 (TLS / HTTPS)

실제 서비스에서는 대칭키, 비대칭키, 해시 알고리즘 중 하나만 쓰지 않고 **각자의 장점만 결합한 하이브리드(Hybrid) 방식**을 사용합니다. 가장 대표적인 사례가 HTTPS의 기반이 되는 **TLS(Transport Layer Security)**입니다.

- **비대칭키 + 해시**: 서버 인증서(전자서명) 검증과 안전한 **세션 키 교환(ECDHE)**에만 사용합니다.
- **대칭키(AES / ChaCha20-Poly1305)**: 키 교환이 완료된 뒤 주고받는 실제 HTTP 요청·응답 데이터 암호화에 사용합니다.

```mermaid
sequenceDiagram
    autonumber
    participant Client as 클라이언트 (브라우저)
    participant Server as 서버

    rect rgba(59, 130, 246, 0.08)
        Note over Client,Server: 1. Handshake (인증 및 키 교환 · 비대칭키 + 해시)
        Client->>Server: ClientHello<br/>(지원 암호 스위트, 키 교환 공개 파라미터)
        Server-->>Client: ServerHello + 서버 인증서<br/>+ 개인키 서명 + 키 교환 파라미터
        Note over Client: CA 공개키로 서버 인증서·서명 검증<br/>(RSA / ECDSA)
        Note over Client,Server: ECDHE로 양측이 동일한 대칭 세션 키 독립 도출<br/>(네트워크로 키 직접 전송 안 함)
    end

    rect rgba(16, 185, 129, 0.08)
        Note over Client,Server: 2. 암호화 데이터 통신 (대칭키 · 고속 처리)
        Client->>Server: 대칭 세션 키로 암호화된 HTTP 요청
        Server-->>Client: 동일한 세션 키로 암호화된 HTTP 응답
    end
```

이 구조를 통해 **비대칭키의 느린 속도 문제**와 **대칭키의 키 배송 문제**를 동시에 해결하며, ECDHE(임시 키 교환)를 사용하면 서버의 장기 개인키가 나중에 유출되더라도 과거 통신 내용을 복호화할 수 없는 **완전 순방향 비밀성(Perfect Forward Secrecy, PFS)**까지 보장됩니다.

---

## 정리

- **암호화(양방향·키 필요)**, **인코딩(양방향·키 불필요)**, **해싱(단방향)**은 목적이 완전히 다르며, Base64는 암호화가 아닙니다.
- **대칭키 암호화(`AES`, `ChaCha20-Poly1305`)**는 빠르고 대용량 데이터에 적합하지만 안전한 키 공유가 필요합니다.
- **비대칭키 암호화(`RSA`, `ECC`)**는 공개키·개인키 쌍으로 키 배송 문제를 해결하고 전자서명을 가능하게 하며, 현대 환경에서는 키 길이가 짧고 효율적인 **ECC**가 널리 채택되고 있습니다.
- **비밀번호**는 복호화할 수 없도록 **Salt와 Key Stretching**을 적용한 단방향 해시로 저장해야 합니다.
- 실제 통신(TLS/HTTPS)에서는 **비대칭키로 인증과 세션 키 교환을 수행하고, 대칭키로 본 데이터를 암호화하는 하이브리드 구조**가 표준으로 사용됩니다.
