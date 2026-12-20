# MealFlow – AWS CDK End-to-End Demo

Educational serverless architecture for AWS Beyond the Basics. Includes API Gateway, Lambda, DynamoDB, SQS + DLQ, EventBridge and CloudWatch.

## Flow
1. `POST /orders` stores an order as `PENDING_PAYMENT`.
2. `POST /orders/{orderId}/confirm-payment` simulates payment and sends an SQS message.
3. SQS invokes the kitchen worker Lambda.
4. Worker changes the DynamoDB status to `PREPARING`, then `READY`.
5. Each status update is published to EventBridge; a rule invokes NotifyOrder Lambda.
6. `GET /orders/{orderId}` returns current status.

The create API derives a stable order ID from `Idempotency-Key` and uses a conditional DynamoDB put to prevent duplicate creates.

## Prerequisites
Node.js 20+, npm, AWS CLI v2 configured, CDK v2.

```bash
aws sts get-caller-identity
node --version
npm install
npm run build
npx cdk bootstrap
npx cdk synth
npx cdk deploy
```

CDK outputs the API base URL, DynamoDB table and SQS queue URLs. Keep the API URL's trailing slash.

## API test
Set your deployed URL (without final slash):

```bash
export API="https://YOUR_API_ID.execute-api.YOUR_REGION.amazonaws.com/demo"
curl -X POST "$API/orders" -H "Content-Type: application/json" -H "Idempotency-Key: class-demo-001" -d '{"customerName":"Rohan","items":[{"name":"Dhokla","quantity":2},{"name":"Thepla","quantity":1}]}'
```

Copy `orderId` from the response:

```bash
curl -X POST "$API/orders/ORDER_ID/confirm-payment"
curl "$API/orders/ORDER_ID"
```

Repeat GET after a few seconds to see `PAID` → `PREPARING` → `READY`. Repeat create with the same idempotency key to see the same order returned.

## Console walkthrough
- API Gateway: inspect POST /orders, GET /orders/{orderId}, POST confirm-payment.
- Lambda: inspect CreateOrder, ConfirmPayment, KitchenWorker, GetOrder, NotifyOrder.
- DynamoDB: inspect order data and status.
- SQS: inspect KitchenQueue and KitchenDLQ (messages may be consumed quickly).
- EventBridge: inspect MealFlowEvents bus and OrderStatusRule.
- CloudWatch: inspect Lambda log groups and API metrics.

## Teaching exercises
- Duplicate create request with same idempotency key.
- Explain why the API does not wait for kitchen processing (SQS decoupling).
- Temporarily make worker throw an error to observe retries and DLQ; restore immediately.
- Inspect Lambda IAM roles and discuss least privilege.
- Trace an order ID through API, worker logs and EventBridge events.

## Production caveats
This is not production-ready: payment is mocked, browser authentication is not implemented, CORS is permissive, and the notification handler only logs. The payment confirmation writes DynamoDB then sends SQS, leaving a dual-write failure window; production should use an outbox, DynamoDB Streams or another reliable event-publication pattern. Worker delay is for demo visibility only. The table uses DESTROY removal policy for easy cleanup; never use that for production data. Restrict CORS and add Cognito/user-level authorization before exposing the API.

## Cleanup
```bash
npx cdk destroy
```
Confirm deletion and check the AWS console for retained resources/charges. The CDK bootstrap stack is shared infrastructure and is not removed by this command.
