# Stack "roles"

To test AWS role creation.

```mermaid
flowchart LR
  ECS([ecs-tasks]) -->|assumes| A[Role A]
  Lambda([lambda]) -->|assumes| B[Role B]
  ECS -->|assumes| C[Role C]
  Lambda -->|assumes| C
  MP["Managed policy<br/>ec2:DescribeInstances"] --- A
  MP --- B
  C -->|"inline policy: sts:AssumeRole,<br/>elasticloadbalancing:DescribeTargetHealth"| B
```

```bash
cdk synth test-roles
cdk synth test-roles > ./test-roles.yaml
cdk diff  test-roles

cdk deploy --require-approval never test-roles

# Use the destroy command only when needed.
# cdk destroy test-roles
# cdk destroy test-roles --force
```
