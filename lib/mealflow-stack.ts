import * as cdk from 'aws-cdk-lib';
import {Construct} from 'constructs';
import * as ddb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as api from 'aws-cdk-lib/aws-apigateway';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as eb from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as sources from 'aws-cdk-lib/aws-lambda-event-sources';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as path from 'path';

export class MealFlowStack extends cdk.Stack {
 constructor(scope:Construct,id:string,props?:cdk.StackProps){super(scope,id,props);
  const table=new ddb.Table(this,'Orders',{partitionKey:{name:'orderId',type:ddb.AttributeType.STRING},billingMode:ddb.BillingMode.PAY_PER_REQUEST,encryption:ddb.TableEncryption.AWS_MANAGED,pointInTimeRecovery:false,removalPolicy:cdk.RemovalPolicy.DESTROY});
  const dlq=new sqs.Queue(this,'KitchenDLQ',{retentionPeriod:cdk.Duration.days(14),encryption:sqs.QueueEncryption.SQS_MANAGED});
  const queue=new sqs.Queue(this,'KitchenQueue',{visibilityTimeout:cdk.Duration.seconds(90),deadLetterQueue:{queue:dlq,maxReceiveCount:3},encryption:sqs.QueueEncryption.SQS_MANAGED});
  const bus=new eb.EventBus(this,'MealFlowEvents');
  const common={runtime:lambda.Runtime.NODEJS_22_X,timeout:cdk.Duration.seconds(15),memorySize:256,logRetention:logs.RetentionDays.ONE_WEEK,bundling:{minify:true,sourceMap:true,target:'node22' as const}};
  const create=new nodejs.NodejsFunction(this,'CreateOrder',{...common,entry:path.join(__dirname,'../src/handlers/create-order.ts'),environment:{TABLE_NAME:table.tableName}});
  table.grantReadWriteData(create);
  const get=new nodejs.NodejsFunction(this,'GetOrder',{...common,entry:path.join(__dirname,'../src/handlers/get-order.ts'),environment:{TABLE_NAME:table.tableName}});
  table.grantReadData(get);
  const confirm=new nodejs.NodejsFunction(this,'ConfirmPayment',{...common,entry:path.join(__dirname,'../src/handlers/confirm-payment.ts'),environment:{TABLE_NAME:table.tableName,QUEUE_URL:queue.queueUrl}});
  table.grantReadWriteData(confirm);queue.grantSendMessages(confirm);
  const worker=new nodejs.NodejsFunction(this,'KitchenWorker',{...common,timeout:cdk.Duration.seconds(30),entry:path.join(__dirname,'../src/handlers/kitchen-worker.ts'),environment:{TABLE_NAME:table.tableName,EVENT_BUS_NAME:bus.eventBusName}});
  table.grantReadWriteData(worker);bus.grantPutEventsTo(worker);
  worker.addEventSource(new sources.SqsEventSource(queue,{batchSize:1,reportBatchItemFailures:true}));
  const notify=new nodejs.NodejsFunction(this,'NotifyOrder',{...common,entry:path.join(__dirname,'../src/handlers/notify-order.ts')});
  new eb.Rule(this,'OrderStatusRule',{eventBus:bus,eventPattern:{source:['mealflow.orders'],detailType:['OrderStatusChanged']},targets:[new targets.LambdaFunction(notify)]});
  const rest=new api.RestApi(this,'MealFlowApi',{deployOptions:{stageName:'demo',metricsEnabled:true,loggingLevel:api.MethodLoggingLevel.INFO},defaultCorsPreflightOptions:{allowOrigins:api.Cors.ALL_ORIGINS,allowMethods:['GET','POST','OPTIONS'],allowHeaders:['Content-Type','Idempotency-Key']}});
  const orders=rest.root.addResource('orders');orders.addMethod('POST',new api.LambdaIntegration(create));
  const order=orders.addResource('{orderId}');order.addMethod('GET',new api.LambdaIntegration(get));
  order.addResource('confirm-payment').addMethod('POST',new api.LambdaIntegration(confirm));
  new cdk.CfnOutput(this,'ApiBaseUrl',{value:rest.url});
  new cdk.CfnOutput(this,'OrdersTableName',{value:table.tableName});
  new cdk.CfnOutput(this,'KitchenQueueUrl',{value:queue.queueUrl});
  new cdk.CfnOutput(this,'KitchenDlqUrl',{value:dlq.queueUrl});
 }
}
