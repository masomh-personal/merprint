# Payment Processing

## Request Ingestion

```mermaid
flowchart LR
  Client([Web Client]):::user --> Gateway[API Gateway]:::service
  Gateway --> Valid{Valid Token?}
  Valid -- Yes --> Ledger[(Ledger DB)]:::store
  Valid -- No --> Reject[401 Unauthorized]:::danger
  Ledger --> Done[200 Accepted]:::success
```

## Settlement Sequence

```mermaid
sequenceDiagram
  participant API as API Gateway
  participant Bank as Clearing House
  API->>Bank: Submit batch
  Bank-->>API: Ack settlement
```
