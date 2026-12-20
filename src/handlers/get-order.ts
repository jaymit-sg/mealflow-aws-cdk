import {APIGatewayProxyHandler} from 'aws-lambda';
import {DynamoDBClient} from '@aws-sdk/client-dynamodb';
import {DynamoDBDocumentClient,GetCommand} from '@aws-sdk/lib-dynamodb';
const db=DynamoDBDocumentClient.from(new DynamoDBClient({}));
export const handler:APIGatewayProxyHandler=async e=>{const orderId=e.pathParameters?.orderId;if(!orderId)return reply(400,{message:'orderId required'});const r=await db.send(new GetCommand({TableName:process.env.TABLE_NAME!,Key:{orderId}}));return r.Item?reply(200,r.Item):reply(404,{message:'Order not found'});};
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
