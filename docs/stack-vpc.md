# Stack "vpc"

An example to create a VPC in AWS.

```mermaid
flowchart TB
  IGW[Internet gateway] --- Pub1 & Pub2
  subgraph VPC
    subgraph AZ1[AZ 1]
      Pub1["Public subnet<br/>NAT gateway"] --- Priv1[Private subnet]
    end
    subgraph AZ2[AZ 2]
      Pub2["Public subnet<br/>NAT gateway"] --- Priv2[Private subnet]
    end
  end
```

```bash
cdk synth test-vpc
cdk synth test-vpc > ./test-vpc.yaml
cdk diff  test-vpc

cdk deploy --require-approval never test-vpc

# Use the destroy command only when needed.
# cdk destroy test-vpc
# cdk destroy test-vpc --force
```
