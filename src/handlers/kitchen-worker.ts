import {SQSEvent,SQSBatchResponse} from 'aws-lambda';
import {DynamoDBClient} from '@aws-sdk/client-dynamodb';
import {DynamoDBDocumentClient,UpdateCommand} from '@aws-sdk/lib-dynamodb';
import {EventBridgeClient,PutEventsCommand} from '@aws-sdk/client-eventbridge';
const db=DynamoDBDocumentClient.from(new DynamoDBClient({})),eb=new EventBridgeClient({});
export const handler=async(event:SQSEvent):Promise<SQSBatchResponse>=>{
 const failures:{itemIdentifier:string}[]=[];
 for(const record of event.Records){try{const{orderId}=JSON.parse(record.body);await update(orderId,'PREPARING');await new Promise(r=>setTimeout(r,1200));await update(orderId,'READY');}catch(err){console.error(err);failures.push({itemIdentifier:record.messageId});}}
 return{batchItemFailures:failures};
};
async function update(orderId:string,status:string){const now=new Date().toISOString();
 await db.send(new UpdateCommand({TableName:process.env.TABLE_NAME!,Key:{orderId},UpdateExpression:'SET #s=:s,updatedAt=:now',ExpressionAttributeNames:{'#s':'status'},ExpressionAttributeValues:{':s':status,':now':now}}));
 await eb.send(new PutEventsCommand({Entries:[{EventBusName:process.env.EVENT_BUS_NAME,Source:'mealflow.orders',DetailType:'OrderStatusChanged',Detail:JSON.stringify({orderId,status,occurredAt:now})}]}));
}
