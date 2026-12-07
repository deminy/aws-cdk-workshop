import { Stack } from 'aws-cdk-lib';
import { CfnBudget } from 'aws-cdk-lib/aws-budgets';
import { CfnAnomalyMonitor, CfnAnomalySubscription } from 'aws-cdk-lib/aws-ce';
import { PolicyStatement, ServicePrincipal } from 'aws-cdk-lib/aws-iam';
import { Subscription, SubscriptionProtocol, Topic } from 'aws-cdk-lib/aws-sns';
import { Construct } from 'constructs';
import { StackProps } from '../props';

export interface CostGuardrailsProps extends StackProps {
  /**
   * Monthly cost budget, in USD.
   */
  monthlyBudgetUsd: number,

  /**
   * Alerts are sent when an anomaly's total impact reaches this amount, in USD.
   */
  anomalyImpactUsd: number,

  /**
   * Email address subscribed to the alerts topic. AWS sends a confirmation email first.
   */
  alertEmail?: string,
}

/**
 * Cost guardrails for an account: a monthly budget that alerts at 80% actual and 100% forecasted spend, and
 * Cost Anomaly Detection on every AWS service. Both publish to one SNS topic.
 */
export class TestCostGuardrails extends Stack {
  public readonly topic: Topic;

  constructor(scope: Construct, id: string, props: CostGuardrailsProps) {
    super(scope, id, props);

    const name = `${props.prefix}cost-guardrails`;

    this.topic = new Topic(this, 'Alerts', { topicName: name });
    // Budgets and Cost Anomaly Detection publish as service principals, limited to this account.
    for (const service of ['budgets.amazonaws.com', 'costalerts.amazonaws.com']) {
      this.topic.addToResourcePolicy(new PolicyStatement({
        actions: ['sns:Publish'],
        principals: [new ServicePrincipal(service)],
        resources: [this.topic.topicArn],
        conditions: { StringEquals: { 'aws:SourceAccount': this.account } },
      }));
    }
    if (props.alertEmail) {
      new Subscription(this, 'Email', {
        topic: this.topic,
        protocol: SubscriptionProtocol.EMAIL,
        endpoint: props.alertEmail,
      });
    }

    const subscribers = [{ subscriptionType: 'SNS', address: this.topic.topicArn }];
    const budget = new CfnBudget(this, 'Budget', {
      budget: {
        budgetName: name,
        budgetType: 'COST',
        timeUnit: 'MONTHLY',
        budgetLimit: { amount: props.monthlyBudgetUsd, unit: 'USD' },
      },
      notificationsWithSubscribers: [
        {
          notification: { notificationType: 'ACTUAL', comparisonOperator: 'GREATER_THAN', threshold: 80, thresholdType: 'PERCENTAGE' },
          subscribers,
        },
        {
          notification: { notificationType: 'FORECASTED', comparisonOperator: 'GREATER_THAN', threshold: 100, thresholdType: 'PERCENTAGE' },
          subscribers,
        },
      ],
    });

    // An account can have only one monitor of this type (AWS services); deploying fails if one already exists.
    const monitor = new CfnAnomalyMonitor(this, 'Anomaly Monitor', {
      monitorName: name,
      monitorType: 'DIMENSIONAL',
      monitorDimension: 'SERVICE',
    });
    const anomalySubscription = new CfnAnomalySubscription(this, 'Anomaly Subscription', {
      subscriptionName: name,
      frequency: 'IMMEDIATE', // IMMEDIATE requires an SNS subscriber.
      monitorArnList: [monitor.attrMonitorArn],
      subscribers: [{ type: 'SNS', address: this.topic.topicArn }],
      thresholdExpression: JSON.stringify({
        Dimensions: {
          Key: 'ANOMALY_TOTAL_IMPACT_ABSOLUTE',
          MatchOptions: ['GREATER_THAN_OR_EQUAL'],
          Values: [String(props.anomalyImpactUsd)],
        },
      }),
    });

    // Both services check that they may publish when the resource is created, so the topic policy goes first.
    const topicPolicy = this.topic.node.findChild('Policy');
    budget.node.addDependency(topicPolicy);
    anomalySubscription.node.addDependency(topicPolicy);
  }
}
