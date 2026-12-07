# Stack "state-machine-map"

How to use map in state machines.

```mermaid
flowchart TD
  Iter["Iterator (Pass)<br/>result: two items"] --> Map{{"Map<br/>max concurrency 1"}}
  Map -->|each item| Pass[Pass]
  Map --> Final["Final (Pass)"]
```

```bash
cdk synth test-state-machine-map
cdk synth test-state-machine-map > ./test-state-machine-map.yaml
cdk diff  test-state-machine-map

cdk deploy --require-approval never test-state-machine-map

aws stepfunctions start-execution --state-machine-arn arn:aws:states:${AWS_REGION}:${AWS_ACCOUNT_ID}:stateMachine:test-state-machine-map

# Use the destroy command only when needed.
# cdk destroy test-state-machine-map
# cdk destroy test-state-machine-map --force
```
