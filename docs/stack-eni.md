# Stack "eni"

To create a new security group with two new network interfaces attached to it.

```mermaid
flowchart LR
  subgraph VPC["VPC (stack vpc)"]
    subgraph P1["Private subnet, AZ 1"]
      ENI1[ENI 1]
    end
    subgraph P2["Private subnet, AZ 2"]
      ENI2[ENI 2]
    end
  end
  SG[Security group] --- ENI1
  SG --- ENI2
```

```bash
cdk synth test-eni
cdk synth test-eni > ./test-eni.yaml
cdk diff  test-eni

cdk deploy --require-approval never test-eni

# Use the destroy command only when needed.
# cdk destroy test-eni
# cdk destroy test-eni --force
```
