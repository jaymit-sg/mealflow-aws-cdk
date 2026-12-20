import {APIGatewayProxyHandler} from 'aws-lambda';
import {DynamoDBClient} from '@aws-sdk/client-dynamodb';
import {DynamoDBDocumentClient,PutCommand,GetCommand} from '@aws-sdk/lib-dynamodb';
import {createHash,randomUUID} from 'crypto';
const db=DynamoDBDocumentClient.from(new DynamoDBClient({})),table=process.env.TABLE_NAME!;
export const handler:APIGatewayProxyHandler=async event=>{
 try{
  const b=JSON.parse(event.body||'{}'),allowed=new Set(['Dhokla','Khandvi','Thepla','Gujarati Thali','Veg Pizza']);
  if(!Array.isArray(b.items)||!b.items.length||b.items.some((x:any)=>!allowed.has(x.name)||!Number.isInteger(x.quantity)||x.quantity<1||x.quantity>20))return res(400,{message:'Choose valid menu items and quantities (1–20).'});
  const key=event.headers['Idempotency-Key']||event.headers['idempotency-key']||randomUUID(),orderId=createHash('sha256').update(key).digest('hex').slice(0,24),now=new Date().toISOString();
  const order={orderId,customerName:String(b.customerName||'Guest').slice(0,80),items:b.items,status:'PENDING_PAYMENT',createdAt:now,updatedAt:now};
  try{await db.send(new PutCommand({TableName:table,Item:order,ConditionExpression:'attribute_not_exists(orderId)'}));return res(201,order);}
  catch(e:any){if(e.name!=='ConditionalCheckFailedException')throw e;const old=await db.send(new GetCommand({TableName:table,Key:{orderId}}));return res(200,old.Item||{orderId});}
 }catch(e){console.error(e);return res(500,{message:'Unable to create order.'});}
};
//function res(statusCode:number,body:unknown){return{statusCode,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)};}

function res(statusCode:number,body:unknown){
  return {
    statusCode,
    headers:{
      'Content-Type':'application/json',
      'Access-Control-Allow-Origin':'*',
      'Access-Control-Allow-Headers':'Content-Type,Idempotency-Key',
      'Access-Control-Allow-Methods':'GET,POST,OPTIONS'
    },
    body:JSON.stringify(body)
  };
}
