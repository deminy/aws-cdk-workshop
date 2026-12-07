# Stack "state-machine-nested"

To test state machine execution within another state machine.

```mermaid
flowchart TD
  subgraph Parent[state-machine-nested-parent]
    S[State Start] --> Run["startExecution.sync<br/>(waits for the child)"] --> E[State End]
  end
  subgraph Child[state-machine-nested-child]
    C[State Child]
  end
  Run -.-> Child
```

```bash
cdk synth test-state-machine-nested
cdk synth test-state-machine-nested > ./test-state-machine-nested.yaml
cdk diff  test-state-machine-nested

cdk deploy --require-approval never test-state-machine-nested

aws stepfunctions start-execution --state-machine-arn arn:aws:states:${AWS_REGION}:${AWS_ACCOUNT_ID}:stateMachine:test-state-machine-nested-parent

# Use the destroy command only when needed.
# cdk destroy test-state-machine-nested
# cdk destroy test-state-machine-nested --force
```
