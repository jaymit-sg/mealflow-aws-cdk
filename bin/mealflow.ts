#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { MealFlowStack } from '../lib/mealflow-stack';
const app=new cdk.App();
new MealFlowStack(app,'MealFlowStack',{env:{account:process.env.CDK_DEFAULT_ACCOUNT,region:process.env.CDK_DEFAULT_REGION}});
