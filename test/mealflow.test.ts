import * as cdk from 'aws-cdk-lib';
import {Template} from 'aws-cdk-lib/assertions';
import {MealFlowStack} from '../lib/mealflow-stack';
test('synthesizes serverless order architecture',()=>{
 const app=new cdk.App(),stack=new MealFlowStack(app,'TestStack'),t=Template.fromStack(stack);
 t.resourceCountIs('AWS::DynamoDB::Table',1);t.resourceCountIs('AWS::SQS::Queue',2);t.resourceCountIs('AWS::ApiGateway::RestApi',1);t.resourceCountIs('AWS::Lambda::Function',5);t.resourceCountIs('AWS::Events::EventBus',1);
});
