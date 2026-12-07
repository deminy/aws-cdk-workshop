# Stack "cost-guardrails"

A monthly cost budget and Cost Anomaly Detection for the whole account, both alerting through one SNS topic.

```mermaid
flowchart LR
  Budget["AWS Budgets<br/>monthly cost budget"] -->|"actual > 80%<br/>forecast > 100%"| Topic[SNS topic]
  Monitor["Cost Anomaly Detection<br/>monitor: every AWS service"] --> Sub["Anomaly subscription<br/>impact >= threshold"] --> Topic
  Topic --> Email([Email, optional])
```

The topic policy lets only `budgets.amazonaws.com` and `costalerts.amazonaws.com` publish, and only on behalf of
this account. The budget and the anomaly subscription are created after the policy, because both services check
that they can publish when they are created.

Settings (environment variables read by `bin/setup.ts`):

| Variable           | Default | Meaning                                                              |
| ------------------ | ------- | -------------------------------------------------------------------- |
| `COST_BUDGET_USD`  | `20`    | Monthly budget, in USD.                                              |
| `COST_ANOMALY_USD` | `10`    | Alert when an anomaly's total impact reaches this amount, in USD.    |
| `COST_ALERT_EMAIL` | (none)  | Email subscribed to the topic. AWS sends a confirmation email first. |

```bash
cdk synth test-cost-guardrails
cdk diff  test-cost-guardrails

COST_BUDGET_USD=50 COST_ALERT_EMAIL=you@example.com cdk deploy test-cost-guardrails

# Use the destroy command only when needed.
# cdk destroy test-cost-guardrails --force
```

Notes:

* An account can have only one Cost Anomaly Detection monitor for AWS services. If one already exists, the deploy
  fails; delete the old monitor first, or remove the monitor and subscription from this stack.
* Budgets and anomaly data are account-wide, whichever region the stack is deployed to.
