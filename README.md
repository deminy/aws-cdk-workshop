# Workshop: AWS CDK

[![CI](https://github.com/deminy/aws-cdk-workshop/actions/workflows/ci.yml/badge.svg)](https://github.com/deminy/aws-cdk-workshop/actions/workflows/ci.yml)

Demonstration of building API services using AWS CDK, with each stack configured as Infrastructure as Code (IaC).

Small, self-contained CDK (TypeScript) stacks, one AWS feature each: Step Functions patterns, IAM roles, a VPC with
network interfaces, PHP on Lambda with Bref and Swoole, and account cost guardrails. Each stack has a page under
[docs/](docs/) with a diagram and the commands to deploy and try it.

## Layout

```
bin/setup.ts          # the CDK app: reads the environment, creates every stack
src/props.ts          # props shared by the stacks (name prefix, Lambda layer ARNs)
src/stacks/*.ts       # one file per stack
src/lambdas/          # Lambda function code that is deployed as an asset
test/stacks.test.ts   # unit tests with aws-cdk-lib/assertions
docs/stack-*.md       # one page per stack
```

## Test Without an AWS Account

```bash
npm install
npx tsc --noEmit   # type-check
npm test           # unit tests: assert on the synthesized CloudFormation templates
```

CI (GitHub Actions) runs both, then `cdk synth` for every stack with a placeholder account and no credentials.

## Setup The Project With AWS CDK

Here are the commands to setup the project with AWS CDK v2:

```bash
# To install TypeScript.
npm install -g typescript

# To install/upgrade AWS CDK.
npm install -g aws-cdk
cdk --version # To check the version of AWS CDK.

# To bootstrap the environment.
cdk bootstrap
```

## Manage The CloudFormation Stack Using AWS CDK

```bash
export AWS_PROFILE=default       # Replace with your AWS profile.
export AWS_ACCOUNT_ID=1234567890 # Replace with your AWS account ID.
export AWS_REGION=us-east-1      # Replace with your AWS region.

export AWS_STACK_PREFIX=test- # Set the stack prefix to avoid conflicts with other stacks. Default is `test-`.
```

## List of Stacks

* [test-cost-guardrails](docs/stack-cost-guardrails.md) - A monthly budget and Cost Anomaly Detection, alerting through SNS.
* [test-layer-swoole](docs/stack-layer-swoole.md) - To Test the Swoole layer of [Bref].
* [test-roles](docs/stack-roles.md) - To test AWS role creation.
* state machines:
  * [test-state-machine](docs/stack-state-machine.md) - To test state machines in AWS.
  * [test-state-machine-map](docs/stack-state-machine-map.md) - How to use map in state machines.
  * [test-state-machine-nested](docs/stack-state-machine-nested.md) - To test state machine execution within another state machine.
  * [test-state-machine-selective-execution](docs/stack-state-machine-selective-execution.md) - How to run states selectively in a state machine.
* [test-vpc](docs/stack-vpc.md) - An example to create a VPC in AWS.
* [test-eni](docs/stack-eni.md) - To create a new security group with two new network interfaces attached to it.

[Bref]: https://bref.sh
