import {APIGatewayProxyHandler} from 'aws-lambda';
import {DynamoDBClient} from '@aws-sdk/client-dynamodb';
import {DynamoDBDocumentClient,GetCommand,UpdateCommand} from '@aws-sdk/lib-dynamodb';
import {SQSClient,SendMessageCommand} from '@aws-sdk/client-sqs';
const db=DynamoDBDocumentClient.from(new DynamoDBClient({})),sqs=new SQSClient({});
export const handler:APIGatewayProxyHandler=async e=>{
 const orderId=e.pathParameters?.orderId;if(!orderId)return reply(400,{message:'orderId required'});
 try{const old=await db.send(new GetCommand({TableName:process.env.TABLE_NAME!,Key:{orderId}}));if(!old.Item)return reply(404,{message:'Order not found'});
 if(old.Item.status!=='PENDING_PAYMENT')return reply(200,{orderId,status:old.Item.status,message:'Already confirmed or advanced.'});
 await db.send(new UpdateCommand({TableName:process.env.TABLE_NAME!,Key:{orderId},UpdateExpression:'SET #s=:paid,updatedAt=:now',ConditionExpression:'#s=:pending',ExpressionAttributeNames:{'#s':'status'},ExpressionAttributeValues:{':paid':'PAID',':pending':'PENDING_PAYMENT',':now':new Date().toISOString()}}));
 await sqs.send(new SendMessageCommand({QueueUrl:process.env.QUEUE_URL!,MessageBody:JSON.stringify({orderId})}));
 return reply(202,{orderId,status:'PAID',message:'Mock payment accepted; kitchen queued.'});
 }catch(err:any){if(err.name==='ConditionalCheckFailedException')return reply(200,{orderId,status:'PAID'});console.error(err);return reply(500,{message:'Unable to confirm payment.'});}
};
//function reply(statusCode:number,body:unknown){return{statusCode,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)};}

function reply(statusCode:number,body:unknown){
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
