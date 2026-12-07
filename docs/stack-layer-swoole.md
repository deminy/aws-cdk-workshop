# Stack "layer-swoole"

To test the Swoole layer of Bref.

```mermaid
flowchart LR
  Invoke([aws lambda invoke]) --> Fn["Lambda function<br/>provided.al2023, index.php"]
  Bref[Bref PHP layer] -.-> Fn
  Swoole[Swoole layer] -.-> Fn
  Fn --> Logs["CloudWatch log group<br/>1-day retention"]
```

```bash
cdk synth test-layer-swoole
cdk synth test-layer-swoole > ./test-layer-swoole.yaml
cdk diff  test-layer-swoole

cdk deploy --require-approval never test-layer-swoole

# To run the Lambda function in AWS:
aws lambda invoke --function-name test-layer-swoole --cli-binary-format raw-in-base64-out /tmp/response.json
cat /tmp/response.json | jq .

# Use the destroy command only when needed.
# cdk destroy test-layer-swoole
# cdk destroy test-layer-swoole --force
```
