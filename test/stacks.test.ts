import { App, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { StackProps } from '../src/props';
import { TestCostGuardrails } from '../src/stacks/cost-guardrails';
import { TestLayerSwoole } from '../src/stacks/layer-swoole';
import { TestNetworkInterfaces } from '../src/stacks/network-interfaces';
import { TestRoles } from '../src/stacks/roles';
import { TestStateMachine } from '../src/stacks/state-machine';
import { TestStateMachineMap } from '../src/stacks/state-machine-map';
import { TestStateMachineNested } from '../src/stacks/state-machine-nested';
import { TestStateMachineSelectiveExecution } from '../src/stacks/state-machine-selective-execution';
import { TestVpc } from '../src/stacks/vpc';

// No env: the stacks synthesize environment-agnostic, so no AWS account or lookups are needed.
const props: StackProps = {
  prefix: 'unit-',
  lambdaLayers: {
    bref: 'arn:aws:lambda:us-east-1:534081306603:layer:php-82:110',
    swoole: 'arn:aws:lambda:us-east-1:403367587399:layer:swoole-php-82:10',
  },
};

const template = (build: (app: App) => Stack): Template => Template.fromStack(build(new App()));

/** The parsed Amazon States Language definition of the only state machine in a template. */
const definitionOf = (t: Template, name: string): any => {
  const machine = Object.values(t.findResources('AWS::StepFunctions::StateMachine', {
    Properties: { StateMachineName: name },
  }))[0] as any;
  const def = machine.Properties.DefinitionString;
  if (typeof def === 'string') return JSON.parse(def); // No tokens in it.
  // Tokens (ARNs) become placeholders; only the structure is checked.
  return JSON.parse(def['Fn::Join'][1].map((p: unknown) => (typeof p === 'string' ? p : 'TOKEN')).join(''));
};

describe('cost-guardrails', () => {
  const build = (alertEmail?: string) => template(app => new TestCostGuardrails(app, 'cost', {
    ...props, monthlyBudgetUsd: 50, anomalyImpactUsd: 10, alertEmail,
  }));

  test('monthly budget alerts at 80% actual and 100% forecasted spend', () => {
    build().hasResourceProperties('AWS::Budgets::Budget', {
      Budget: { BudgetType: 'COST', TimeUnit: 'MONTHLY', BudgetLimit: { Amount: 50, Unit: 'USD' } },
      NotificationsWithSubscribers: [
        Match.objectLike({ Notification: Match.objectLike({ NotificationType: 'ACTUAL', Threshold: 80 }) }),
        Match.objectLike({ Notification: Match.objectLike({ NotificationType: 'FORECASTED', Threshold: 100 }) }),
      ],
    });
  });

  test('anomaly detection watches every service and alerts from $10 of impact', () => {
    const t = build();
    t.hasResourceProperties('AWS::CE::AnomalyMonitor', { MonitorType: 'DIMENSIONAL', MonitorDimension: 'SERVICE' });
    t.hasResourceProperties('AWS::CE::AnomalySubscription', {
      Frequency: 'IMMEDIATE',
      ThresholdExpression: Match.stringLikeRegexp('"Values":\\["10"\\]'),
    });
  });

  test('only Budgets and Cost Anomaly Detection may publish, from this account only', () => {
    const t = build();
    t.hasResourceProperties('AWS::SNS::TopicPolicy', {
      PolicyDocument: {
        Statement: [
          Match.objectLike({ Principal: { Service: 'budgets.amazonaws.com' }, Condition: { StringEquals: { 'aws:SourceAccount': Match.anyValue() } } }),
          Match.objectLike({ Principal: { Service: 'costalerts.amazonaws.com' }, Condition: { StringEquals: { 'aws:SourceAccount': Match.anyValue() } } }),
        ],
      },
    });
    // Created after the topic policy, or AWS rejects the SNS subscriber.
    const policyId = Object.keys(t.findResources('AWS::SNS::TopicPolicy'))[0];
    for (const type of ['AWS::Budgets::Budget', 'AWS::CE::AnomalySubscription']) {
      t.hasResource(type, { DependsOn: Match.arrayWith([policyId]) });
    }
  });

  test('email subscription only when an address is given', () => {
    build().resourceCountIs('AWS::SNS::Subscription', 0);
    build('ops@example.com').hasResourceProperties('AWS::SNS::Subscription', { Protocol: 'email', Endpoint: 'ops@example.com' });
  });
});

describe('layer-swoole', () => {
  test('PHP function on Bref with the Swoole runner and both layers', () => {
    const t = template(app => new TestLayerSwoole(app, 'swoole', props));
    t.hasResourceProperties('AWS::Lambda::Function', {
      FunctionName: 'unit-layer-swoole',
      Runtime: 'provided.al2023',
      Handler: 'index.php',
      Environment: { Variables: { BREF_PHP_RUNNER: '\\Bref\\Runner\\Swoole' } },
      Layers: [props.lambdaLayers.bref, props.lambdaLayers.swoole],
    });
    t.hasResourceProperties('AWS::Logs::LogGroup', { LogGroupName: 'unit-layer-swoole', RetentionInDays: 1 });
  });
});

describe('roles', () => {
  const t = template(app => new TestRoles(app, 'roles', props));

  test('three roles', () => {
    t.resourceCountIs('AWS::IAM::Role', 3);
  });

  test('role C may assume role B only', () => {
    t.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({ Action: 'sts:AssumeRole', Resource: { 'Fn::GetAtt': [Match.stringLikeRegexp('^RoleB'), 'Arn'] } }),
        ]),
      },
    });
  });
});

describe('state machines', () => {
  test('state-machine: start, two parallel tracks, finish', () => {
    const d = definitionOf(template(app => new TestStateMachine(app, 'sm', props)), 'unit-state-machine');
    expect(d.StartAt).toBe('Execution Started');
    expect(d.States['Parallel Running Tasks'].Branches).toHaveLength(2);
    expect(d.TimeoutSeconds).toBe(300);
  });

  test('state-machine-map: items run one at a time', () => {
    const d = definitionOf(template(app => new TestStateMachineMap(app, 'map', props)), 'unit-state-machine-map');
    expect(d.States.Map.Type).toBe('Map');
    expect(d.States.Map.MaxConcurrency).toBe(1);
  });

  test('state-machine-nested: the parent waits for the child to finish', () => {
    const t = template(app => new TestStateMachineNested(app, 'nested', props));
    t.resourceCountIs('AWS::StepFunctions::StateMachine', 2);
    const d = definitionOf(t, 'unit-state-machine-nested-parent');
    expect(d.States['State: State Machine (nested)'].Resource).toMatch(/states:startExecution\.sync/);
  });

  test('state-machine-selective-execution: B is skipped unless requested', () => {
    const d = definitionOf(template(app => new TestStateMachineSelectiveExecution(app, 'sel', props)), 'unit-state-machine-selective-execution');
    expect(d.StartAt).toBe('State A Choice');
    expect(d.States['State B Choice'].Default).toBe('State B Skipped');
  });
});

describe('vpc and eni', () => {
  const app = new App();
  const vpc = new TestVpc(app, 'vpc', props);
  const eni = new TestNetworkInterfaces(app, 'eni', { ...props, vpc: vpc.vpc });

  test('VPC with public and private subnets in two AZs', () => {
    const t = Template.fromStack(vpc);
    t.resourceCountIs('AWS::EC2::VPC', 1);
    t.resourceCountIs('AWS::EC2::Subnet', 4);
    t.resourceCountIs('AWS::EC2::NatGateway', 2);
  });

  test('one network interface per private subnet, in the new security group', () => {
    const t = Template.fromStack(eni);
    t.resourceCountIs('AWS::EC2::SecurityGroup', 1);
    t.resourceCountIs('AWS::EC2::NetworkInterface', 2);
  });
});
